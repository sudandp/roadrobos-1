-- booking_intents rows are immutable (price, rider snapshot, …). One narrow
-- exception so stored ID numbers can be encrypted after the fact: inside the
-- rider snapshot, idCardNumber may change from plain text to its encrypted form
-- ("enc1:…") or be blanked. Every other field, and every other key of the
-- rider snapshot, stays locked exactly as before.

BEGIN;

CREATE OR REPLACE FUNCTION public.booking_intents_guard()
RETURNS TRIGGER LANGUAGE plpgsql SET search_path = public AS $$
DECLARE
    v_new_rider JSONB := NEW.rider;
    v_old_id    TEXT := OLD.rider->>'idCardNumber';
    v_new_id    TEXT := NEW.rider->>'idCardNumber';
BEGIN
    -- Encrypting a plain ID number is the only allowed change to the snapshot.
    IF v_new_id IS DISTINCT FROM v_old_id
       AND COALESCE(v_old_id, '') NOT LIKE 'enc1:%'
       AND (v_new_id LIKE 'enc1:%' OR v_new_id = '')
       AND (NEW.rider - 'idCardNumber') IS NOT DISTINCT FROM (OLD.rider - 'idCardNumber') THEN
        v_new_rider := OLD.rider;
    END IF;

    IF (NEW.booking_ref, NEW.payment_mode, NEW.user_id, NEW.rider_email, NEW.bike_id, NEW.city,
        NEW.pickup_location, NEW.pickup_date, NEW.pickup_time, NEW.drop_date, NEW.drop_time,
        v_new_rider, NEW.offer_code, NEW.base_fare, NEW.discount, NEW.platform_fee,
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

COMMIT;
