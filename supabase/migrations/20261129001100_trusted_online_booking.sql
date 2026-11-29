-- Trusted booking and payment completion (audit Phase 1).
--
-- * booking_intents stores the server-calculated price before any payment is
--   taken. Price, bike, dates, rider and coupon cannot change after insert.
-- * finalize_booking_intent() is the only way an intent becomes a booking. It
--   runs in one transaction, locks the intent and the bike row, checks stock,
--   and is idempotent per intent/payment.
-- * Razorpay payment IDs are unique across intents and transactions, so one
--   payment can never confirm two bookings.
-- * The bookings -> bikes.booked_count trigger from 20261129000300 was never
--   applied live; it is recreated here using the live booking_status enum
--   (pending, accepted, started, completed, cancelled).
--
-- Written against the LIVE schema (bookings.status/payment_status and
-- transactions.status are enums; transactions.booking_id is uuid).

BEGIN;

-- The live bookings table still has NOT NULL columns from an older ride-hailing
-- schema that the rental app never fills (guest user_id, drop_location), so
-- every booking insert failed. Align it with the app: guests are allowed and
-- user_id already has ON DELETE SET NULL.
ALTER TABLE public.bookings ALTER COLUMN user_id DROP NOT NULL;
ALTER TABLE public.bookings ALTER COLUMN pickup_location DROP NOT NULL;
ALTER TABLE public.bookings ALTER COLUMN drop_location DROP NOT NULL;

CREATE TABLE IF NOT EXISTS public.booking_intents (
    id                  UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    booking_ref         TEXT NOT NULL UNIQUE,
    payment_mode        TEXT NOT NULL CHECK (payment_mode IN ('ONLINE', 'CASH')),
    status              TEXT NOT NULL DEFAULT 'created'
                        CHECK (status IN ('created', 'completed', 'needs_refund', 'refunded')),
    user_id             UUID,
    rider_email         TEXT NOT NULL,
    bike_id             INTEGER NOT NULL REFERENCES public.bikes(id),
    city                TEXT,
    pickup_location     TEXT,
    pickup_date         TEXT NOT NULL,
    pickup_time         TEXT NOT NULL,
    drop_date           TEXT NOT NULL,
    drop_time           TEXT NOT NULL,
    rider               JSONB NOT NULL,
    offer_code          TEXT,
    base_fare           NUMERIC(12,2) NOT NULL CHECK (base_fare >= 0),
    discount            NUMERIC(12,2) NOT NULL DEFAULT 0 CHECK (discount >= 0),
    platform_fee        NUMERIC(12,2) NOT NULL CHECK (platform_fee >= 0),
    total_payable       NUMERIC(12,2) NOT NULL CHECK (total_payable >= 0),
    amount_paise        INTEGER NOT NULL CHECK (amount_paise >= 0),
    razorpay_order_id   TEXT UNIQUE,
    razorpay_payment_id TEXT UNIQUE,
    booking_uuid        UUID REFERENCES public.bookings(id) ON DELETE SET NULL,
    failure_reason      TEXT,
    created_at          TIMESTAMPTZ NOT NULL DEFAULT now(),
    completed_at        TIMESTAMPTZ,
    CHECK (payment_mode = 'CASH' OR amount_paise >= 100)
);

CREATE INDEX IF NOT EXISTS booking_intents_offer_usage_idx
    ON public.booking_intents (offer_code, status, rider_email);
CREATE INDEX IF NOT EXISTS booking_intents_offer_user_idx
    ON public.booking_intents (offer_code, status, user_id);

-- Only Edge Functions (service role) write intents; staff may read them for support.
ALTER TABLE public.booking_intents ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.booking_intents FROM anon, authenticated;
GRANT SELECT ON public.booking_intents TO authenticated;
DROP POLICY IF EXISTS booking_intents_staff_read ON public.booking_intents;
CREATE POLICY booking_intents_staff_read ON public.booking_intents
    FOR SELECT TO authenticated USING (public.is_admin());

-- Immutable quote: only payment linkage and lifecycle fields may change.
CREATE OR REPLACE FUNCTION public.booking_intents_guard()
RETURNS TRIGGER LANGUAGE plpgsql SET search_path = public AS $$
BEGIN
    IF (NEW.booking_ref, NEW.payment_mode, NEW.user_id, NEW.rider_email, NEW.bike_id, NEW.city,
        NEW.pickup_location, NEW.pickup_date, NEW.pickup_time, NEW.drop_date, NEW.drop_time,
        NEW.rider, NEW.offer_code, NEW.base_fare, NEW.discount, NEW.platform_fee,
        NEW.total_payable, NEW.amount_paise, NEW.created_at)
       IS DISTINCT FROM
       (OLD.booking_ref, OLD.payment_mode, OLD.user_id, OLD.rider_email, OLD.bike_id, OLD.city,
        OLD.pickup_location, OLD.pickup_date, OLD.pickup_time, OLD.drop_date, OLD.drop_time,
        OLD.rider, OLD.offer_code, OLD.base_fare, OLD.discount, OLD.platform_fee,
        OLD.total_payable, OLD.amount_paise, OLD.created_at) THEN
        RAISE EXCEPTION 'booking intent quote is immutable';
    END IF;
    IF OLD.razorpay_order_id IS NOT NULL AND NEW.razorpay_order_id IS DISTINCT FROM OLD.razorpay_order_id THEN
        RAISE EXCEPTION 'razorpay_order_id is already set';
    END IF;
    IF OLD.razorpay_payment_id IS NOT NULL AND NEW.razorpay_payment_id IS DISTINCT FROM OLD.razorpay_payment_id THEN
        RAISE EXCEPTION 'razorpay_payment_id is already set';
    END IF;
    IF OLD.status <> NEW.status AND NOT (
        (OLD.status = 'created' AND NEW.status IN ('completed', 'needs_refund')) OR
        (OLD.status = 'needs_refund' AND NEW.status = 'refunded')) THEN
        RAISE EXCEPTION 'invalid booking intent status change % -> %', OLD.status, NEW.status;
    END IF;
    RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_booking_intents_guard ON public.booking_intents;
CREATE TRIGGER trg_booking_intents_guard
    BEFORE UPDATE ON public.booking_intents
    FOR EACH ROW EXECUTE FUNCTION public.booking_intents_guard();

-- One Razorpay payment can be recorded once. Live tables are empty, so no dedupe is needed.
CREATE UNIQUE INDEX IF NOT EXISTS transactions_razorpay_payment_id_key
    ON public.transactions (razorpay_payment_id) WHERE razorpay_payment_id IS NOT NULL;

-- Keep bikes.booked_count in sync with active bookings (enum-aware version of 20261129000300).
CREATE OR REPLACE FUNCTION public.sync_bike_on_booking()
RETURNS TRIGGER LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
    was_active BOOLEAN := FALSE;
    is_active  BOOLEAN := FALSE;
BEGIN
    IF TG_OP IN ('UPDATE', 'DELETE') THEN
        was_active := lower(COALESCE(OLD.status::text, '')) IN ('pending', 'accepted', 'started');
    END IF;
    IF TG_OP IN ('INSERT', 'UPDATE') THEN
        is_active := lower(COALESCE(NEW.status::text, '')) IN ('pending', 'accepted', 'started');
    END IF;

    IF TG_OP IN ('UPDATE', 'DELETE') AND was_active AND OLD.bike_id IS NOT NULL
       AND (TG_OP = 'DELETE' OR NOT is_active OR OLD.bike_id IS DISTINCT FROM NEW.bike_id) THEN
        UPDATE public.bikes SET booked_count = GREATEST(0, COALESCE(booked_count, 0) - 1) WHERE id = OLD.bike_id;
    END IF;
    IF TG_OP IN ('INSERT', 'UPDATE') AND is_active AND NEW.bike_id IS NOT NULL
       AND (TG_OP = 'INSERT' OR NOT was_active OR OLD.bike_id IS DISTINCT FROM NEW.bike_id) THEN
        UPDATE public.bikes SET booked_count = COALESCE(booked_count, 0) + 1 WHERE id = NEW.bike_id;
    END IF;
    RETURN NULL;
END;
$$;

REVOKE ALL ON FUNCTION public.sync_bike_on_booking() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS trg_sync_bike_on_booking ON public.bookings;
CREATE TRIGGER trg_sync_bike_on_booking
    AFTER INSERT OR UPDATE OF status, bike_id OR DELETE ON public.bookings
    FOR EACH ROW EXECUTE FUNCTION public.sync_bike_on_booking();

-- The single, atomic way to turn an intent into a booking.
-- ONLINE: caller must already have confirmed with Razorpay that p_payment_id is
-- captured for this intent's order and exactly p_paid_paise.
-- Returns jsonb {status, booking_ref, booking_uuid?}; status is one of
-- completed | already_completed | duplicate_payment | no_stock | needs_refund.
CREATE OR REPLACE FUNCTION public.finalize_booking_intent(
    p_intent_id   UUID,
    p_payment_id  TEXT DEFAULT NULL,
    p_paid_paise  INTEGER DEFAULT NULL
) RETURNS JSONB
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
    v_intent   public.booking_intents%ROWTYPE;
    v_bike     public.bikes%ROWTYPE;
    v_user_id  UUID;
    v_rider_id UUID;
    v_booking  UUID;
    v_online   BOOLEAN;
    r          JSONB;
BEGIN
    SELECT * INTO v_intent FROM public.booking_intents WHERE id = p_intent_id FOR UPDATE;
    IF NOT FOUND THEN
        RAISE EXCEPTION 'booking intent not found';
    END IF;
    v_online := v_intent.payment_mode = 'ONLINE';

    IF v_intent.status = 'completed' THEN
        IF v_online AND v_intent.razorpay_payment_id IS DISTINCT FROM p_payment_id THEN
            RETURN jsonb_build_object('status', 'duplicate_payment', 'booking_ref', v_intent.booking_ref);
        END IF;
        RETURN jsonb_build_object('status', 'already_completed', 'booking_ref', v_intent.booking_ref,
                                  'booking_uuid', v_intent.booking_uuid);
    ELSIF v_intent.status IN ('needs_refund', 'refunded') THEN
        RETURN jsonb_build_object('status', 'needs_refund', 'booking_ref', v_intent.booking_ref);
    END IF;

    IF v_online THEN
        IF p_payment_id IS NULL OR v_intent.razorpay_order_id IS NULL OR p_paid_paise IS DISTINCT FROM v_intent.amount_paise THEN
            RAISE EXCEPTION 'payment does not match booking intent';
        END IF;
    ELSIF p_payment_id IS NOT NULL THEN
        RAISE EXCEPTION 'cash booking cannot take a payment id';
    END IF;

    -- Serialise bookings for the same bike so the last unit cannot be sold twice.
    SELECT * INTO v_bike FROM public.bikes WHERE id = v_intent.bike_id FOR UPDATE;
    IF NOT FOUND
       OR lower(COALESCE(v_bike.availability, '')) NOT IN ('available', 'limited')
       OR COALESCE(v_bike.available_count, COALESCE(v_bike.total_stock, 1) - COALESCE(v_bike.booked_count, 0)) <= 0 THEN
        IF v_online THEN
            -- Money was taken but stock is gone: keep the payment on record for a refund.
            UPDATE public.booking_intents
               SET status = 'needs_refund', razorpay_payment_id = p_payment_id,
                   failure_reason = 'no_stock', completed_at = now()
             WHERE id = v_intent.id;
            RETURN jsonb_build_object('status', 'no_stock', 'booking_ref', v_intent.booking_ref);
        END IF;
        RAISE EXCEPTION 'no_stock';
    END IF;

    SELECT id INTO v_user_id FROM public.users WHERE id = v_intent.user_id;
    r := v_intent.rider;

    INSERT INTO public.rider_information (
        user_id, user_name, email_id, contact_number, alternate_number, local_address,
        id_proof, id_number, aadhaar_document_url, pan_document_url, license_document_url,
        local_address_proof, local_address_proof_doc_url)
    VALUES (
        v_user_id, r->>'userName', r->>'emailId', r->>'contactNumber', NULLIF(r->>'altContactNumber', ''),
        NULLIF(r->>'address', ''), COALESCE(NULLIF(r->>'idCardType', ''), 'Aadhaar Card'), NULLIF(r->>'idCardNumber', ''),
        r->>'aadhaarDocumentUrl', r->>'panDocumentUrl', NULLIF(r->>'licenseDocumentUrl', ''),
        NULLIF(r->>'localAddressProof', ''), NULLIF(r->>'localAddressProofDocumentUrl', ''))
    RETURNING id INTO v_rider_id;

    INSERT INTO public.bookings (
        booking_id, user_id, rider_info_id, bike_id, status, payment_status, payment_mode,
        fare, total_fare, total_payable, pickup_location, pickup_date, pickup_time, drop_date, drop_time,
        city, user_name, user_email, user_phone, rider_name, vehicle_name, transaction_id)
    VALUES (
        v_intent.booking_ref, v_user_id, v_rider_id, v_intent.bike_id,
        (CASE WHEN v_online THEN 'accepted' ELSE 'pending' END)::public.booking_status,
        (CASE WHEN v_online THEN 'completed' ELSE 'pending' END)::public.payment_status,
        v_intent.payment_mode,
        v_intent.total_payable, v_intent.base_fare, v_intent.total_payable,
        CASE WHEN v_intent.pickup_location IS NULL THEN NULL ELSE to_jsonb(v_intent.pickup_location) END,
        v_intent.pickup_date, v_intent.pickup_time, v_intent.drop_date, v_intent.drop_time,
        v_intent.city, r->>'userName', r->>'emailId', r->>'contactNumber', r->>'userName', v_bike.name,
        CASE WHEN v_online THEN p_payment_id ELSE 'CASH-' || v_intent.booking_ref END)
    RETURNING id INTO v_booking;

    IF v_online THEN
        INSERT INTO public.transactions (
            booking_id, user_id, customer_name, amount, payment_method, status,
            razorpay_order_id, razorpay_payment_id, transaction_id)
        VALUES (
            v_booking, v_user_id, COALESCE(r->>'userName', 'Guest'), v_intent.total_payable, 'ONLINE', 'completed',
            v_intent.razorpay_order_id, p_payment_id, p_payment_id);
    END IF;

    IF v_intent.offer_code IS NOT NULL THEN
        UPDATE public.offers SET total_uses = COALESCE(total_uses, 0) + 1 WHERE code = v_intent.offer_code;
    END IF;

    UPDATE public.booking_intents
       SET status = 'completed', razorpay_payment_id = p_payment_id,
           booking_uuid = v_booking, completed_at = now()
     WHERE id = v_intent.id;

    RETURN jsonb_build_object('status', 'completed', 'booking_ref', v_intent.booking_ref, 'booking_uuid', v_booking);
END;
$$;

REVOKE ALL ON FUNCTION public.finalize_booking_intent(UUID, TEXT, INTEGER) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.finalize_booking_intent(UUID, TEXT, INTEGER) TO service_role;

COMMIT;
