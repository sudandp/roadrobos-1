-- Customer side: protect rider data, live booking status, and linking guest
-- bookings to a Google account.
--
-- 1. rider_information had row security switched off, so the public site key
--    could read every rider's name, phone, address and ID numbers. Only admins
--    and the rider themself (signed in) may read or write a row now. Edge
--    functions and finalize_booking_intent run with full rights and are unaffected.
-- 2. customer_bookings(): the current state of a customer's bookings
--    (status, payment, fare breakdown). Signed-in customers get their own;
--    guests get the bookings saved on their device, and only when the phone
--    number on the booking matches, so booking IDs alone reveal nothing.
-- 3. claim_my_bookings(): after Google sign-in, attach guest bookings whose email
--    matches the verified Google email (or the device's saved refs + phone).
--    The browser used to try a direct UPDATE, which row security silently refused.

BEGIN;

-- ── 1. rider_information row security ────────────────────────────────────────
ALTER TABLE public.rider_information ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Users Manage Own Rider Info" ON public.rider_information;
DROP POLICY IF EXISTS "API Service Rider Info" ON public.rider_information;
DROP POLICY IF EXISTS "Admin Rider Info" ON public.rider_information;
DROP POLICY IF EXISTS "Riders Own Info" ON public.rider_information;

CREATE POLICY "Admin Rider Info" ON public.rider_information
    FOR ALL TO authenticated
    USING (COALESCE(public.is_admin(), FALSE))
    WITH CHECK (COALESCE(public.is_admin(), FALSE));

CREATE POLICY "Riders Own Info" ON public.rider_information
    FOR ALL TO authenticated
    USING (user_id IS NOT NULL AND user_id = auth.uid())
    WITH CHECK (user_id IS NOT NULL AND user_id = auth.uid());

REVOKE ALL ON public.rider_information FROM anon;

-- ── helpers ─────────────────────────────────────────────────────────────────
-- Last 10 digits: "+91 90088 85355" and "9008885355" compare equal.
CREATE OR REPLACE FUNCTION public.rr_phone_key(p TEXT)
RETURNS TEXT LANGUAGE sql IMMUTABLE AS $$
    SELECT right(regexp_replace(COALESCE(p, ''), '\D', '', 'g'), 10)
$$;

-- ── 2. customer_bookings ────────────────────────────────────────────────────
CREATE OR REPLACE FUNCTION public.customer_bookings(p_refs TEXT[] DEFAULT '{}', p_phone TEXT DEFAULT NULL)
RETURNS TABLE (
    booking_ref TEXT, bike_id INTEGER, vehicle_name TEXT, bike_type TEXT, hub TEXT,
    pickup_date TEXT, pickup_time TEXT, drop_date TEXT, drop_time TEXT,
    status TEXT, payment_mode TEXT, payment_status TEXT,
    total_payable NUMERIC, base_fare NUMERIC, discount NUMERIC, platform_fee NUMERIC, offer_code TEXT,
    transaction_id TEXT, customer_name TEXT, customer_phone TEXT, customer_email TEXT, created_at TIMESTAMPTZ)
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
DECLARE
    v_uid   UUID := auth.uid();
    v_phone TEXT := public.rr_phone_key(p_phone);
    v_refs  TEXT[] := COALESCE(p_refs[1:20], '{}');
BEGIN
    IF v_uid IS NULL AND (length(v_phone) < 10 OR cardinality(v_refs) = 0) THEN
        RETURN;
    END IF;
    RETURN QUERY
    SELECT b.booking_id, b.bike_id, COALESCE(b.vehicle_name, k.name), k.type,
           COALESCE(l.name, b.pickup_location #>> '{}'),
           b.pickup_date, b.pickup_time, b.drop_date, b.drop_time,
           lower(b.status::TEXT), upper(COALESCE(b.payment_mode, '')), lower(b.payment_status::TEXT),
           COALESCE(b.total_payable, b.fare, 0), i.base_fare, i.discount, i.platform_fee, i.offer_code,
           b.transaction_id, b.user_name, b.user_phone, b.user_email, b.created_at
      FROM public.bookings b
      LEFT JOIN public.bikes k ON k.id = b.bike_id
      LEFT JOIN public.pickup_locations l ON l.id = b.pickup_location_id
      LEFT JOIN LATERAL (
            SELECT bi.base_fare, bi.discount, bi.platform_fee, bi.offer_code
              FROM public.booking_intents bi
             WHERE bi.booking_ref = b.booking_id
             ORDER BY bi.created_at DESC LIMIT 1) i ON TRUE
     WHERE (v_uid IS NOT NULL AND b.user_id = v_uid)
        OR (length(v_phone) = 10 AND b.booking_id = ANY (v_refs) AND public.rr_phone_key(b.user_phone) = v_phone)
     ORDER BY b.created_at DESC
     LIMIT 20;
END;
$$;
REVOKE ALL ON FUNCTION public.customer_bookings(TEXT[], TEXT) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.customer_bookings(TEXT[], TEXT) TO anon, authenticated;

-- ── 3. claim_my_bookings ────────────────────────────────────────────────────
CREATE OR REPLACE FUNCTION public.claim_my_bookings(p_refs TEXT[] DEFAULT '{}', p_phone TEXT DEFAULT NULL)
RETURNS INTEGER LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, auth AS $$
DECLARE
    v_uid   UUID := auth.uid();
    v_email TEXT;
    v_phone TEXT := public.rr_phone_key(p_phone);
    v_refs  TEXT[] := COALESCE(p_refs[1:20], '{}');
    v_n     INTEGER;
BEGIN
    -- Staff sessions never take over customer bookings.
    IF v_uid IS NULL OR COALESCE(public.is_admin(), FALSE) THEN
        RETURN 0;
    END IF;
    IF NOT EXISTS (SELECT 1 FROM public.users WHERE id = v_uid) THEN
        RETURN 0;
    END IF;
    SELECT lower(u.email) INTO v_email
      FROM auth.users u WHERE u.id = v_uid AND u.email_confirmed_at IS NOT NULL;

    WITH claimed AS (
        UPDATE public.bookings b
           SET user_id = v_uid
         WHERE b.user_id IS NULL
           AND ((v_email IS NOT NULL AND lower(trim(b.user_email)) = v_email)
             OR (length(v_phone) = 10 AND b.booking_id = ANY (v_refs) AND public.rr_phone_key(b.user_phone) = v_phone))
        RETURNING b.rider_info_id)
    UPDATE public.rider_information r
       SET user_id = v_uid
     WHERE r.user_id IS NULL AND r.id IN (SELECT rider_info_id FROM claimed);

    SELECT count(*) INTO v_n FROM public.bookings WHERE user_id = v_uid;
    RETURN v_n;
END;
$$;
REVOKE ALL ON FUNCTION public.claim_my_bookings(TEXT[], TEXT) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.claim_my_bookings(TEXT[], TEXT) TO authenticated;

COMMIT;
