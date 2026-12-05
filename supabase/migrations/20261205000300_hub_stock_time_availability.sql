-- Units per pickup hub, and availability by date and time.
--
-- Before: each model had one total_stock number, and a booking took a unit
-- away until staff marked it Completed or Cancelled, whatever its dates.
-- After:
--   * bike_hub_stock says how many units of each model each hub has.
--   * A booking blocks one unit at its hub only for its own pickup-drop
--     window (plus while a started rental is overdue and not yet returned).
--   * bike_slot() counts free units for a model / hub / window; the site
--     shows that count and finalize_booking_intent() refuses the booking
--     when it is 0, under a row lock, so the last unit cannot be sold twice.
--   * Models without any hub stock keep working on total_stock, also by
--     date (legacy mode), so nothing breaks before staff enter hub counts.
--   * bikes.availability is now only the staff-set status (Available,
--     Coming Soon, Archived, ...). "Booked" is computed per search.
-- Times are stored as text in local (India) time, e.g. 2026-12-05 / 10:30.

BEGIN;

-- 1. Units per hub ---------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.bike_hub_stock (
    bike_id     INTEGER NOT NULL REFERENCES public.bikes(id) ON DELETE CASCADE,
    location_id INTEGER NOT NULL REFERENCES public.pickup_locations(id) ON DELETE CASCADE,
    units       INTEGER NOT NULL DEFAULT 0 CHECK (units BETWEEN 0 AND 10000),
    updated_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
    PRIMARY KEY (bike_id, location_id)
);
ALTER TABLE public.bike_hub_stock ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Read hub stock" ON public.bike_hub_stock;
CREATE POLICY "Read hub stock" ON public.bike_hub_stock FOR SELECT USING (true);
DROP POLICY IF EXISTS "Admin hub stock" ON public.bike_hub_stock;
CREATE POLICY "Admin hub stock" ON public.bike_hub_stock FOR ALL USING (public.is_admin()) WITH CHECK (public.is_admin());
GRANT SELECT ON public.bike_hub_stock TO anon, authenticated;
GRANT INSERT, UPDATE, DELETE ON public.bike_hub_stock TO authenticated;

-- 2. Which hub a booking is at --------------------------------------------
ALTER TABLE public.booking_intents ADD COLUMN IF NOT EXISTS pickup_location_id INTEGER REFERENCES public.pickup_locations(id) ON DELETE SET NULL;
ALTER TABLE public.bookings        ADD COLUMN IF NOT EXISTS pickup_location_id INTEGER REFERENCES public.pickup_locations(id) ON DELETE SET NULL;

UPDATE public.bookings b
   SET pickup_location_id = l.id
  FROM public.pickup_locations l
 WHERE b.pickup_location_id IS NULL
   AND jsonb_typeof(b.pickup_location) = 'string'
   AND lower(trim(b.pickup_location #>> '{}')) = lower(trim(l.name));

UPDATE public.booking_intents i
   SET pickup_location_id = l.id
  FROM public.pickup_locations l
 WHERE i.pickup_location_id IS NULL
   AND lower(trim(i.pickup_location)) = lower(trim(l.name));

CREATE INDEX IF NOT EXISTS bookings_bike_hub_idx ON public.bookings (bike_id, pickup_location_id);

-- 3. Time helpers ------------------------------------------------------------
-- '2026-12-05' + '10:30' -> timestamp (local). NULL if it cannot be read.
CREATE OR REPLACE FUNCTION public.rr_local_ts(d TEXT, t TEXT)
RETURNS TIMESTAMP LANGUAGE plpgsql IMMUTABLE AS $$
DECLARE
    dm TEXT[] := regexp_match(COALESCE(d, ''), '^(\d{4})-(\d{2})-(\d{2})');
    tm TEXT[] := regexp_match(COALESCE(t, ''), '^(\d{1,2}):(\d{2})');
BEGIN
    IF dm IS NULL THEN RETURN NULL; END IF;
    RETURN make_timestamp(dm[1]::INT, dm[2]::INT, dm[3]::INT,
                          COALESCE(tm[1]::INT, 0), COALESCE(tm[2]::INT, 0), 0);
EXCEPTION WHEN others THEN
    RETURN NULL;
END;
$$;

CREATE OR REPLACE FUNCTION public.rr_now() RETURNS TIMESTAMP LANGUAGE sql STABLE AS $$
    SELECT (now() AT TIME ZONE 'Asia/Kolkata')::TIMESTAMP;
$$;

-- 4. Free units for a model at a hub in a time window ---------------------
-- p_location_id NULL = all hubs together.
CREATE OR REPLACE FUNCTION public.bike_slot(
    p_bike_id INTEGER, p_location_id INTEGER, p_start TIMESTAMP, p_end TIMESTAMP,
    OUT units INTEGER, OUT busy INTEGER, OUT free INTEGER)
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
DECLARE
    v_hub_mode BOOLEAN;
    v_start    TIMESTAMP := COALESCE(p_start, public.rr_now());
    v_end      TIMESTAMP := COALESCE(p_end, COALESCE(p_start, public.rr_now()) + INTERVAL '1 hour');
BEGIN
    IF v_end <= v_start THEN v_end := v_start + INTERVAL '1 minute'; END IF;

    SELECT EXISTS (SELECT 1 FROM public.bike_hub_stock s WHERE s.bike_id = p_bike_id AND s.units > 0)
      INTO v_hub_mode;

    IF v_hub_mode THEN
        SELECT COALESCE(SUM(s.units), 0) INTO units
          FROM public.bike_hub_stock s
         WHERE s.bike_id = p_bike_id
           AND (p_location_id IS NULL OR s.location_id = p_location_id);
    ELSE
        SELECT COALESCE(b.total_stock, 1) INTO units FROM public.bikes b WHERE b.id = p_bike_id;
        units := COALESCE(units, 0);
    END IF;

    SELECT COUNT(*) INTO busy
      FROM public.bookings k
     WHERE k.bike_id = p_bike_id
       AND lower(k.status::TEXT) IN ('pending', 'accepted', 'started')
       AND (NOT v_hub_mode OR p_location_id IS NULL OR k.pickup_location_id = p_location_id)
       AND public.rr_local_ts(k.pickup_date, k.pickup_time) < v_end
       AND (CASE
              -- A rental that has started is busy until it comes back, even if overdue.
              WHEN lower(k.status::TEXT) = 'started'
                THEN GREATEST(COALESCE(public.rr_local_ts(k.drop_date, k.drop_time), public.rr_now()), public.rr_now() + INTERVAL '1 minute')
              ELSE COALESCE(public.rr_local_ts(k.drop_date, k.drop_time),
                            public.rr_local_ts(k.pickup_date, k.pickup_time) + INTERVAL '1 hour')
            END) > v_start;

    free := GREATEST(0, units - busy);
END;
$$;
REVOKE ALL ON FUNCTION public.bike_slot(INTEGER, INTEGER, TIMESTAMP, TIMESTAMP) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.bike_slot(INTEGER, INTEGER, TIMESTAMP, TIMESTAMP) TO service_role;

-- 5. Public: free units of every model for a customer's search --------------
-- Returns counts only, never booking details.
CREATE OR REPLACE FUNCTION public.bike_availability(
    p_location TEXT, p_pickup_date TEXT, p_pickup_time TEXT, p_drop_date TEXT, p_drop_time TEXT)
RETURNS TABLE (bike_id INTEGER, units INTEGER, available INTEGER)
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
DECLARE
    v_loc   INTEGER;
    v_start TIMESTAMP := COALESCE(public.rr_local_ts(p_pickup_date, p_pickup_time), public.rr_now());
    v_end   TIMESTAMP := public.rr_local_ts(p_drop_date, p_drop_time);
BEGIN
    IF NULLIF(trim(COALESCE(p_location, '')), '') IS NOT NULL THEN
        SELECT l.id INTO v_loc FROM public.pickup_locations l
         WHERE lower(trim(l.name)) = lower(trim(p_location)) ORDER BY l.id LIMIT 1;
    END IF;
    IF v_end IS NULL OR v_end <= v_start THEN v_end := v_start + INTERVAL '1 hour'; END IF;

    RETURN QUERY
    SELECT b.id, s.units, s.free
      FROM public.bikes b
      CROSS JOIN LATERAL public.bike_slot(b.id, v_loc, v_start, v_end) s;
END;
$$;
GRANT EXECUTE ON FUNCTION public.bike_availability(TEXT, TEXT, TEXT, TEXT, TEXT) TO anon, authenticated;

-- 6. Admin: units, on rent now and free now, per model and hub -------------
CREATE OR REPLACE FUNCTION public.admin_hub_availability()
RETURNS TABLE (bike_id INTEGER, location_id INTEGER, units INTEGER, on_rent INTEGER, free INTEGER)
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
BEGIN
    IF NOT COALESCE(public.is_admin(), FALSE) THEN
        RAISE EXCEPTION 'admin only';
    END IF;
    RETURN QUERY
    SELECT st.bike_id, st.location_id, s.units, s.busy, s.free
      FROM public.bike_hub_stock st
      CROSS JOIN LATERAL public.bike_slot(st.bike_id, st.location_id, public.rr_now(), public.rr_now() + INTERVAL '1 minute') s
     WHERE st.units > 0;
END;
$$;
REVOKE ALL ON FUNCTION public.admin_hub_availability() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_hub_availability() TO authenticated;

-- 7. "Booked" is no longer a stored, all-dates status ----------------------
-- total_stock follows the hub counts once a model has any.
CREATE OR REPLACE FUNCTION public.sync_bike_total_from_hubs()
RETURNS TRIGGER LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
    v_bike INTEGER := COALESCE(NEW.bike_id, OLD.bike_id);
BEGIN
    UPDATE public.bikes b
       SET total_stock = (SELECT COALESCE(SUM(s.units), 0) FROM public.bike_hub_stock s WHERE s.bike_id = v_bike),
           updated_at = now()
     WHERE b.id = v_bike
       AND EXISTS (SELECT 1 FROM public.bike_hub_stock s WHERE s.bike_id = v_bike);
    RETURN NULL;
END;
$$;
DROP TRIGGER IF EXISTS trg_sync_bike_total_from_hubs ON public.bike_hub_stock;
CREATE TRIGGER trg_sync_bike_total_from_hubs
    AFTER INSERT OR UPDATE OR DELETE ON public.bike_hub_stock
    FOR EACH ROW EXECUTE FUNCTION public.sync_bike_total_from_hubs();

CREATE OR REPLACE FUNCTION public.sync_bike_available_count()
RETURNS TRIGGER LANGUAGE plpgsql AS $$
BEGIN
    IF TG_OP = 'DELETE' THEN
        RETURN OLD;
    END IF;
    NEW.booked_count := 0;
    NEW.available_count := GREATEST(0, COALESCE(NEW.total_stock, 0));
    IF NEW.availability = 'Booked' THEN
        NEW.availability := 'Available';
    END IF;
    RETURN NEW;
END;
$$;

-- Bookings no longer change stock; they only "touch" the model so every open
-- browser (Realtime on bikes) re-checks availability straight away.
CREATE OR REPLACE FUNCTION public.sync_bike_on_booking()
RETURNS TRIGGER LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
    UPDATE public.bikes SET updated_at = now()
     WHERE id IN (
        CASE WHEN TG_OP IN ('UPDATE', 'DELETE') THEN OLD.bike_id END,
        CASE WHEN TG_OP IN ('INSERT', 'UPDATE') THEN NEW.bike_id END);
    RETURN NULL;
END;
$$;
DROP TRIGGER IF EXISTS trg_sync_bike_on_booking ON public.bookings;
CREATE TRIGGER trg_sync_bike_on_booking
    AFTER INSERT OR UPDATE OF status, bike_id, pickup_date, pickup_time, drop_date, drop_time, pickup_location_id OR DELETE
    ON public.bookings
    FOR EACH ROW EXECUTE FUNCTION public.sync_bike_on_booking();

UPDATE public.bikes
   SET booked_count = 0,
       availability = CASE WHEN availability = 'Booked' THEN 'Available' ELSE availability END;

-- 8. Booking completion checks the hub and time window --------------------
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
    -- The lock serialises bookings for the same model, so two customers can
    -- never take the last free unit at a hub for overlapping times.
    SELECT * INTO v_bike FROM public.bikes WHERE id = v_intent.bike_id FOR UPDATE;
    IF NOT FOUND
       OR lower(COALESCE(v_bike.availability, '')) NOT IN ('available', 'limited')
       OR (SELECT s.free FROM public.bike_slot(
               v_intent.bike_id, v_intent.pickup_location_id,
               public.rr_local_ts(v_intent.pickup_date, v_intent.pickup_time),
               public.rr_local_ts(v_intent.drop_date, v_intent.drop_time)) s) <= 0 THEN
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
        local_address_proof, local_address_proof_doc_url, permanent_address, permanent_address_proof)
    VALUES (
        v_user_id, r->>'userName', r->>'emailId', r->>'contactNumber', NULLIF(r->>'altContactNumber', ''),
        NULLIF(r->>'address', ''), COALESCE(NULLIF(r->>'idCardType', ''), 'Aadhaar Card'), NULLIF(r->>'idCardNumber', ''),
        r->>'aadhaarDocumentUrl', r->>'panDocumentUrl', NULLIF(r->>'licenseDocumentUrl', ''),
        NULLIF(r->>'localAddressProof', ''), NULLIF(r->>'localAddressProofDocumentUrl', ''),
        NULLIF(r->>'permanentAddress', ''), NULLIF(r->>'permanentAddressProof', ''))
    RETURNING id INTO v_rider_id;

    INSERT INTO public.bookings (
        booking_id, user_id, rider_info_id, bike_id, status, payment_status, payment_mode,
        fare, total_fare, total_payable, pickup_location, pickup_date, pickup_time, drop_date, drop_time,
        city, user_name, user_email, user_phone, rider_name, vehicle_name, transaction_id, pickup_location_id)
    VALUES (
        v_intent.booking_ref, v_user_id, v_rider_id, v_intent.bike_id,
        (CASE WHEN v_online THEN 'accepted' ELSE 'pending' END)::public.booking_status,
        (CASE WHEN v_online THEN 'completed' ELSE 'pending' END)::public.payment_status,
        v_intent.payment_mode,
        v_intent.total_payable, v_intent.base_fare, v_intent.total_payable,
        CASE WHEN v_intent.pickup_location IS NULL THEN NULL ELSE to_jsonb(v_intent.pickup_location) END,
        v_intent.pickup_date, v_intent.pickup_time, v_intent.drop_date, v_intent.drop_time,
        v_intent.city, r->>'userName', r->>'emailId', r->>'contactNumber', r->>'userName', v_bike.name,
        CASE WHEN v_online THEN p_payment_id ELSE 'CASH-' || v_intent.booking_ref END,
        v_intent.pickup_location_id)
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
