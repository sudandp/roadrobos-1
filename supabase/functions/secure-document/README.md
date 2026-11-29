# Encrypted booking documents

The booking form sends Aadhaar, PAN, licence, and local address proof files to the `secure-document` Edge Function. The function checks the file signature and 10 MB limit, encrypts the bytes with AES-256-GCM using a fresh IV, and stores only ciphertext in the private `booking-documents-encrypted` bucket. Booking rows store opaque `encrypted:<path>` references instead of public URLs. The encryption key stays in the Edge Function environment, never in the web build or database.

## Required setup

1. Generate a random 32-byte key, for example with `node -e "console.log(require('node:crypto').randomBytes(32).toString('base64'))"`.
2. Set `DOCUMENT_ENCRYPTION_KEY` to that base64 value in Supabase Edge Function Secrets. For local development, put it in the ignored `supabase/functions/.env` file. Back up the key in a secure secrets manager; losing it makes stored documents unrecoverable.
3. Apply migrations `20261129000400_encrypt_booking_documents.sql` through `20261129000700_booking_document_columns.sql`, deploy `secure-document` with its `verify_jwt = false` config, and deploy the updated `create-booking`, `create-booking-cash`, and `payment-verify` functions with the matching web build. The upload route accepts guest bookings; the download route independently checks a Supabase user session and membership in `admin_users`.

## cPanel transition

Migration `20261129000500_legacy_booking_upload_transition.sql` briefly allowed the old cPanel frontend to upload to the private legacy bucket. After the encrypted frontend was published, migration `20261129000600_close_legacy_document_upload.sql` blocked browser uploads to both document buckets. Booking functions now accept only encrypted references. The obsolete `ALLOW_LEGACY_DOCUMENT_URLS` secret should remain unset or `false`.

Staff can retrieve a document by calling `GET /functions/v1/secure-document?ref=<encoded-reference>` with their Supabase session JWT in the `Authorization: Bearer` header. The function returns a decrypted attachment with `Cache-Control: no-store`. The browser cannot download directly from Storage.

The migration makes the old `booking-documents` bucket private and blocks browser access. It does **not** re-encrypt files that were uploaded before this change. Those files need a one-time, access-controlled backfill or deletion under the project's retention policy.
