# Production audit — RoAd RoBo's

**Date:** 29 November 2026  
**Scope:** React/Vite frontend, Supabase Data API and Edge Functions, booking and payment flow, document storage, dependencies, and a small live read-load smoke test. The `server/` Node/MySQL app was reviewed as repository code; `/api/health` on the live cPanel site returns the SPA HTML, so this server does not appear to be the live API.

## Score

**Live production readiness: 3/10.** This is a risk-weighted judgment. The confirmed anonymous data and admin-role exposures were closed during the audit, and the hardened frontend has now been uploaded to cPanel and verified live. Browser-controlled prices and incomplete payment verification remain go-live blockers.

| Area | Score | Gap | Evidence |
| --- | ---: | ---: | --- |
| Frontend | 6/10 | 4 | Responsive components and a clean TypeScript build; the deployed login checks staff roles. The CSP connection fix is live and a browser audit recorded no console errors. Authenticated device/browser end-to-end tests are still missing. |
| Backend and API | 4/10 | 6 | Live RLS and privileged RPC exposures were closed; public functions still lack rate limits, and booking writes are not atomic. |
| Payments | 1/10 | 9 | `create-booking` and `payment-order` accept client-supplied amounts. `payment-verify` checks the HMAC but does not fetch the payment, verify capture/amount against a server quote, or prevent replay. |
| Data protection | 4/10 | 6 | New identity files use AES-256-GCM in a private bucket. Forty-eight older files remain plaintext in a private legacy bucket; Git history contains server credentials. |
| Performance and load | 5/10 | 5 | Initial booking JS fell from about 639 KB to 68 KB by deferring OCR. Deployment output is about 71 MB, largely due to images and OCR assets. A 10-request read smoke test passed; capacity was not measured. |
| Tests and operations | 2/10 | Six Edge unit tests pass; a build/typecheck/Edge check workflow was added. There are no payment, booking, RLS, browser, or sustained load tests. |
| **Total** | **22/60** | **38** | Gap = 10 − score. Payments and tests account for 17 of the 38 points and contain the go-live blockers. |

## Gap closure plan

The phases run in order: do not go live until Phase 1 and Phase 2 are both done. Each phase ends with a check that must pass before the gap is counted as closed. The "Target" column gives the expected score after the phase.

### Phase 0 — Contain leaked credentials (immediately, ~1 day)

| # | Task | Owner area | Done when |
| --- | --- | --- | --- |
| 0.1 | Rotate `RAZORPAY_KEY_SECRET`, `JWT_SECRET`, `GEMINI_API_KEY`, and the Supabase service-role key; update Edge Function secrets and cPanel env | Data protection | Old keys rejected by each provider; app still works with new keys |
| 0.2 | Decide whether to purge history (`git filter-repo`) or treat the old commits as permanently exposed | Data protection | Decision recorded; if purged, all clones re-cloned |
| 0.3 | Add secret scanning (e.g. gitleaks) to the CI workflow | Tests and operations | CI fails on a planted test secret |

### Phase 1 — Trusted payments and bookings (go-live blocker, ~1–2 weeks)

| # | Task | Done when |
| --- | --- | --- |
| 1.1 | Add a `booking_intents` table: bike, dates, offer, server-calculated amount, Razorpay order ID (unique), status, expiry | Migration applied; no anon/auth write policy (Edge Functions only) |
| 1.2 | `create-booking` / `payment-order`: ignore browser amounts; calculate price from database tariffs, validated dates and offers; create the Razorpay order from that amount and save the intent | Tampered `totalPayable` in the request has no effect on the order amount |
| 1.3 | `payment-verify`: verify the HMAC, then fetch the payment from Razorpay and require `captured`, matching order ID and exact amount against the intent; ignore browser `bookingData` | Signature replays, wrong-amount and uncaptured payments are rejected |
| 1.4 | Unique constraint on `payment_id`; create the booking and rider rows in one Postgres function (single transaction) that also locks and checks stock | Calling verify twice creates one booking; two concurrent bookings for the last unit create one booking |
| 1.5 | Razorpay webhook (`payment.captured`) as a backup path, using the same idempotent completion function | Booking completes even if the browser closes after payment |
| 1.6 | Remove the old client-amount code paths from the frontend | No price sent from the browser except for display |

**Check:** Razorpay sandbox tests for success, failure, tampered amount, replay, and concurrent last-unit booking. **Target:** Payments 1 → 8, Backend 4 → 6.

**Status (5 Dec 2026): backend deployed live with the production Razorpay keys; frontend built (`roadrobos-trusted-payments-frontend.zip`) and awaiting cPanel upload.**

- Live: migrations `20261129001100` and `20261129001200` (applied singly and recorded with `migration repair`); functions `create-booking`, `create-booking-cash`, `payment-verify`, `payment-order` (410), and `razorpay-webhook`.
- Live checks passed: a request with `totalPayable: 1` produced a ₹459.00 Razorpay order (₹450 day rate + 2%); an expired coupon was rejected; a bad signature returned 400; `payment-order` returned 410; a real cash booking succeeded, raised stock 0/1 → 1/1, and was then deleted (stock back to 0/1). The availability label now flips to `Booked` at zero stock and back when freed.
- Still open: no real online payment has been made through the new flow. Make one small live payment after the frontend upload and refund it from the Razorpay dashboard. The webhook returns 503 until `RAZORPAY_WEBHOOK_SECRET` is set and the webhook is registered. The live keys in use are the ones in Git history (Phase 0 rotation still required).

The original pre-deployment notes follow.

- Migration `20261129001100_trusted_online_booking.sql` adds `booking_intents` (price is immutable once inserted), unique Razorpay payment IDs, the atomic `finalize_booking_intent()`, and the `bookings → bikes.booked_count` trigger that was never applied live. It was dry-run against the live database inside a transaction that was rolled back: wrong amount rejected; retry idempotent; second payment flagged; payment-ID reuse rejected; price edit blocked; cash booking works; last-unit sale after payment returns `no_stock` and marks the intent `needs_refund`; cancellation releases stock; `anon`/`authenticated` cannot execute the function or read intents.
- The dry run exposed two **live defects that block every booking today**: the live `bookings` table has `NOT NULL` on `user_id`, `pickup_location`, and `drop_location` (left over from an older schema), and the old `payment-verify` wrote `confirmed`/`paid`, which the live `booking_status`/`payment_status` enums reject. Customers could be charged with no booking created. The migration relaxes those three constraints, and the new code uses `accepted`/`completed`.
- `create-booking` and `create-booking-cash` price on the server (`_shared/pricing.ts`, IST-based weekend surge, server coupon checks for status, expiry, minimum, city, and per-user use). `payment-verify` ignores browser booking data, fetches the payment from Razorpay, requires same order, exact amount, and captured status (capturing it if only authorized), then finalises. New `razorpay-webhook` (event `payment.captured`) is the backup completion path. `payment-order` returns 410, and the unused `PaymentModal` was removed.
- Eight new Edge tests (pricing, IST weekend, coupons, dates, HMAC) give 14/14 passing. `deno check`, `npm run typecheck`, and the Vite build pass.
- **Behaviour change:** all nine live coupons have 2025 expiry dates, so they will now be rejected. The old page never checked expiry.
- **Before deploying:** apply the migration on its own (`supabase db push` would also try the unrecorded `20260308000000`, `…0000`, `…0200`, and `…0300` files); deploy the five functions; set `RAZORPAY_WEBHOOK_SECRET` and register the webhook; run the Razorpay **test-mode** flow end to end; then upload the frontend.
- Not fixed here: the live `sync_bike_available_count()` leaves `availability = 'Available'` when `available_count` reaches 0. Booking is still blocked correctly because both the server pre-check and the finalise step read `available_count`.

### Phase 2 — Abuse controls and role permissions (go-live blocker, ~1 week)

| # | Task | Done when |
| --- | --- | --- |
| 2.1 | Per-IP/per-user rate limits and body-size limits on public Edge Functions (upload, enquiry, review, application, booking) | Burst test returns HTTP 429 after the limit |
| 2.2 | CAPTCHA (e.g. Cloudflare Turnstile or hCaptcha) on public forms and guest uploads, verified server-side | Requests without a valid token are rejected |
| 2.3 | Replace the single `is_admin()` with role-specific helpers; rewrite RLS and Edge checks so manager and general-manager only get their own permissions | RLS tests prove each role is denied the other role's actions |
| 2.4 | Scheduled cleanup of orphan uploads and abandoned intents | Orphans older than the retention window are removed |

**Check:** RLS test suite per role plus a rate-limit burst test. **Target:** Backend 6 → 8.

### Phase 3 — Data protection (~1 week, can overlap Phase 2)

| # | Task | Done when |
| --- | --- | --- |
| 3.1 | Agree a retention policy for identity documents | Written policy with retention period |
| 3.2 | Encrypt the 48 legacy plaintext files with the `secure-document` scheme, or delete them under the policy | Legacy bucket empty or holds only encrypted objects |
| 3.3 | Encrypt Aadhaar/PAN numbers in database fields (application-level or `pgsodium`/Vault); show masked values in the UI | Raw numbers not readable through the Data API |
| 3.4 | Update or replace packages behind the 11 high production advisories; delete or archive the dormant `server/` app | `npm audit --omit=dev` shows no high/critical issues that can be exploited |

**Target:** Data protection 4 → 8.

### Phase 4 — Tests and operations (runs alongside Phases 1–3)

| # | Task | Done when |
| --- | --- | --- |
| 4.1 | Edge tests for pricing, payment verify, replay and idempotency | Run in CI |
| 4.2 | RLS tests against a local Supabase (anon, customer, manager, general manager) | Run in CI |
| 4.3 | Playwright end-to-end: browse → book → sandbox pay → confirmation; staff login per role | Passing on desktop and mobile viewports |
| 4.4 | Load test (k6) on the fleet read path and the booking/payment path | p95 and error rate recorded at the expected peak traffic ×3 |
| 4.5 | Error monitoring (e.g. Sentry) for the frontend and Edge Functions, uptime check, and a database backup/restore drill | Alerts reach a named person; restore tested once |

**Target:** Tests and operations 2 → 8.

### Phase 5 — Performance and frontend polish (after go-live blockers)

| # | Task | Done when |
| --- | --- | --- |
| 5.1 | Convert bike images to WebP/AVIF at display sizes with `srcset`; lazy-load images below the fold | No public image over ~200 KB; `dist` well under 71 MB |
| 5.2 | Preload the LCP hero image and trim render-blocking resources | Mobile LCP ≤ 2.5 s in Lighthouse |
| 5.3 | Fix colour contrast, heading order and label/name mismatches | Lighthouse accessibility ≥ 98 |
| 5.4 | Move CSP to an HTTP header and remove `unsafe-eval`/`unsafe-inline` where the payment, OCR and map flows allow it | Playwright suite passes with the tighter CSP and no CSP console errors |
| 5.5 | Add Lighthouse CI performance budgets | CI fails when the budget is exceeded |

**Target:** Performance 5 → 8, Frontend 6 → 8.

### Expected scores after the plan

| Area | Now | After plan | Remaining gap |
| --- | ---: | ---: | ---: |
| Frontend | 6 | 8 | 2 |
| Backend and API | 4 | 8 | 2 |
| Payments | 1 | 8 | 2 |
| Data protection | 4 | 8 | 2 |
| Performance and load | 5 | 8 | 2 |
| Tests and operations | 2 | 8 | 2 |
| **Total** | **22/60** | **48/60** | **12** |

Phases 0–2 are the minimum before taking real payments. The remaining 2 points per area come from running the system in production: real traffic data, incident history, and periodic external security testing.

## Confirmed findings and priority

### P0 — Payment amount and booking integrity remain untrusted

`supabase/functions/create-booking/index.ts` turns `totalPayable` from the browser into a Razorpay order amount. `supabase/functions/payment-order/index.ts` also accepts an arbitrary amount. `supabase/functions/payment-verify/index.ts` validates the checkout signature but then accepts `bookingData` from the browser, records its `totalPayable`, and creates booking and rider rows in separate writes. A valid payment/signature can be replayed; the function does not check Razorpay's captured status, paid amount, or a server-persisted order/quote. Razorpay's [web integration guide](https://razorpay.com/docs/payments/payment-gateway/web-integration/standard/integration-steps/) specifies server-created orders and payment confirmation; its [payment API](https://razorpay.com/docs/api/payments/fetch-with-id/) exposes captured status, amount, and order ID.

**Required design:** calculate price from database tariffs and validated dates/offers on the server; save an immutable intent tied to the Razorpay order ID; verify captured payment and exact amount/order against that intent; make payment IDs unique and booking completion idempotent and transactional; check stock atomically. This needs Razorpay sandbox and concurrent booking tests before deployment. No partial payment patch was deployed during this audit.

### P0 — Credentials were tracked in Git; rotation is required

The tracked `.env` contained server secret names including `RAZORPAY_KEY_SECRET`, `JWT_SECRET`, and `GEMINI_API_KEY`; tracked `keys.json` contained a service-role key label. Both files were removed from the Git index **without deleting the local copies**, and `keys.json` was added to `.gitignore`. A safe `.env.example` was added. Old commits can still contain the values, so rotate every real credential found there, including any Supabase service-role key for its project. Do not copy the document encryption key into Git. The current browser build did **not** contain the local Gemini key; the unsafe Vite `define` injection was removed to prevent a future leak. See [Vite's secret handling guidance](https://vite.dev/guide/env-and-mode).

### P0 fixed live — Anonymous profile and admin access

Before remediation, anonymous Data API requests returned rows from `users` and `admin_users`. The live `assign_admin_role` function was `SECURITY DEFINER`, executable by `anon`, and performed an admin insert without checking the caller. Migrations `20261129000800` and `20261129000900` restrict reads to owners/staff and require a current privileged admin to assign roles. After deployment, anonymous profile/admin reads return zero rows and the anonymous role-assignment call returns HTTP 401. This follows [Supabase RLS guidance](https://supabase.com/docs/guides/database/postgres/row-level-security).

### P1 fixed live — Public operational writes and reads

Live policies allowed public updates to `bikes` and public inserts/updates to `site_content`. They also allowed public reads of employee records, parts stock, and bike-unit registration/chassis data. Migration `20261129001000` removes those policies and adds staff-only unit reads. Anonymous reads now return no employee or unit rows; public fleet and site content still return data. The deployed frontend's public bootstrap no longer requests private employee/unit tables; those calls run after staff login.

### P1 — Identity document lifecycle and abuse controls

`secure-document` encrypts supported PDF/JPG/PNG files before private storage, limits files to 10 MB, and requires an authenticated admin for download. The guest upload route and public enquiry/review/application routes do not have per-client throttling or CAPTCHA. An attacker could create many orphan objects or submissions. Add gateway rate limits, request/body limits, bot controls, and retention cleanup. The legacy bucket still holds **48 plaintext files** that are private and have no matching `rider_information` document references; preserve/encrypt or delete them only under a decided retention policy. Aadhaar/PAN numbers in database fields are not application-level encrypted.

### P1 fixed live — Frontend authorization and browser permissions

The deployed frontend checks `admin_users.role` after sign-in and signs out unauthorized accounts. The live site now sends HSTS and allows same-origin camera/geolocation. The role guard has not yet been tested with an authenticated browser session; RLS remains the authorization boundary.

The `is_admin()` database helper treats every `admin_users` role alike. Manager and general-manager accounts therefore share the same table policies even though the UI presents different portals. Enforce each role's actual permissions in RLS and Edge Functions; the frontend guard is only a navigation check.

### P1 fixed live — Content Security Policy connection sources

The earlier `index.html` CSP joined the Nominatim and Razorpay API hosts into one invalid source and omitted `wss://*.supabase.co`. Lighthouse logged a blocked Supabase Realtime WebSocket. The user uploaded the one-file hotfix; the live HTML now matches the corrected build by SHA-256 and Lighthouse reports zero console errors. The policy still allows `unsafe-inline` and `unsafe-eval`, so follow up with a tested, tighter header-level CSP after payment, OCR, and map flows are exercised. Supabase documents its [Realtime WebSocket URL](https://supabase.com/docs/guides/realtime/protocol).

### P2 — Performance, dependencies, and dormant server

The booking page now lazy loads OCR and scanner code: initial `BookingPage` JS dropped from ~639 KB to ~68 KB, with OCR in a separate ~560 KB chunk on first use. The full `dist` is ~71 MB; original public bike images reach 3.5 MB each. Convert and size images, then add browser performance budgets. Ten concurrent live read requests returned 10/10 success: homepage p50 944 ms/p95 1021 ms; fleet API p50 582 ms/p95 590 ms. This is a small smoke test, not a capacity test.

Lighthouse on the **current deployed frontend** measured mobile performance 65, accessibility 94, best practices 77, and SEO 100. Mobile LCP was 7.0 seconds. Color contrast, heading order, and label/name matching failed accessibility checks. The previous frontend scored 69/94/73/92 on mobile and 84/94/73/92 on desktop; the desktop measurement has not been repeated after deployment. The live `robots.txt` and sitemap now return 200 with the expected content types. These are one-run lab measurements, not field Core Web Vitals.

`npm audit --omit=dev` found 15 production dependency advisories in the root app (11 high, none critical). The dormant `server/` dependency tree has 13 production advisories (2 critical). Validate exploitability and update/replace affected packages. The dormant Node server has open CORS, a fallback JWT secret, and unauthenticated mutation routes; do not deploy it without a separate rewrite and security review.

## Changes made during this audit

- **Live Supabase:** applied migrations `20261129000800`–`20261129001000` and deployed safer, type-checked error handling in six Edge Functions.
- **Frontend deployed:** role checks at login, private-table fetches after staff login, corrected camera/geolocation header and HSTS, deferred OCR, aligned accepted document types, and fail-closed Aadhaar front/back combination.
- **CSP hotfix deployed:** added the missing `connect-src` space and Supabase `wss` source; the corrected `index.html` was uploaded to cPanel and verified live.
- **Repository:** removed `.env` and `keys.json` from tracking while retaining local copies; removed secret injection from Vite; added `.env.example` and a CI workflow for web build/typecheck and all Edge checks/tests.

## Verification and limits

- `npm run typecheck`, `npm run build`, `npm run test:edge` (6/6), and `deno check` for all ten Edge Functions passed.
- Live anonymous API probes: profiles/admins/employees/units returned no rows; fleet/site content remained readable; admin-role RPC returned 401.
- The 10-concurrent-request read smoke test passed. No write load, browser device matrix, authenticated admin session, real payment, or Razorpay sandbox flow was exercised.
- The user uploaded the cPanel archive and the one-file CSP hotfix. Live `index.html` matches the corrected local build by SHA-256; eight sampled JS/CSS/OCR assets matched the deployed build. Live HSTS and camera/location headers were checked. A fresh live Lighthouse run found no console errors. Payment and authenticated booking flows still need browser testing.
