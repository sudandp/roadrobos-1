-- Store the rider's permanent (Aadhaar) address with each booking.
-- Until now only the local address reached rider_information; when the two
-- differed (Aadhaar outside Bangalore), the permanent address survived only on
-- the uploaded card image. The rider snapshot in booking_intents now carries
-- permanentAddress / permanentAddressProof, and finalize_booking_intent()
-- writes them. Same function as 20261129001100 otherwise.

BEGIN;

ALTER TABLE public.rider_information ADD COLUMN IF NOT EXISTS permanent_address_proof TEXT;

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
