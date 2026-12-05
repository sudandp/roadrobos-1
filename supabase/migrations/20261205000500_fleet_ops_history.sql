-- Fleet operations: booking hand-over / return / cancel, repairs, and a full
-- history log.
--
-- * bike_repairs: N units of a model at a hub taken out of service with a
--   reason. They are not bookable until marked fixed.
-- * bike_slot() now also subtracts units in repair (new OUT column "repair").
-- * fleet_events: append-only history. Written only by triggers and the admin
--   functions below (never directly by the browser), so every change is
--   logged however it was made: hub units, every booking and status change,
--   repairs opened and closed. Admins can read it; nobody can edit it.
-- * admin_set_booking_status(): Hand over (started), Mark returned
--   (completed) and Cancel, with allowed transitions and an optional note.
-- * admin_open_repair() / admin_close_repair().

BEGIN;

-- 0. Who is acting ----------------------------------------------------------
CREATE OR REPLACE FUNCTION public.rr_actor()
RETURNS TEXT LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public, auth AS $$
DECLARE
    v_uid   UUID := auth.uid();
    v_email TEXT;
BEGIN
    IF v_uid IS NULL THEN
        RETURN 'system';
    END IF;
    SELECT u.email INTO v_email FROM auth.users u WHERE u.id = v_uid;
    RETURN COALESCE(v_email, v_uid::TEXT);
END;
$$;

-- 1. History log ------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.fleet_events (
    id          BIGSERIAL PRIMARY KEY,
    at          TIMESTAMPTZ NOT NULL DEFAULT now(),
    event       TEXT NOT NULL,
    bike_id     INTEGER,
    location_id INTEGER,
    booking_ref TEXT,
    quantity    INTEGER,
    actor       TEXT NOT NULL DEFAULT 'system',
    details     JSONB NOT NULL DEFAULT '{}'::JSONB
);
CREATE INDEX IF NOT EXISTS fleet_events_at_idx ON public.fleet_events (at DESC);
CREATE INDEX IF NOT EXISTS fleet_events_bike_idx ON public.fleet_events (bike_id, location_id);
ALTER TABLE public.fleet_events ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Admin read fleet events" ON public.fleet_events;
CREATE POLICY "Admin read fleet events" ON public.fleet_events FOR SELECT USING (COALESCE(public.is_admin(), FALSE));
REVOKE INSERT, UPDATE, DELETE ON public.fleet_events FROM anon, authenticated;
GRANT SELECT ON public.fleet_events TO authenticated;

CREATE OR REPLACE FUNCTION public.rr_log(
    p_event TEXT, p_bike INTEGER, p_location INTEGER, p_booking TEXT, p_qty INTEGER, p_details JSONB)
RETURNS VOID LANGUAGE sql SECURITY DEFINER SET search_path = public AS $$
    INSERT INTO public.fleet_events (event, bike_id, location_id, booking_ref, quantity, actor, details)
    VALUES (p_event, p_bike, p_location, p_booking, p_qty, public.rr_actor(), COALESCE(p_details, '{}'::JSONB));
$$;
REVOKE ALL ON FUNCTION public.rr_log(TEXT, INTEGER, INTEGER, TEXT, INTEGER, JSONB) FROM PUBLIC, anon, authenticated;

-- 2. Repairs ----------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.bike_repairs (
    id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    bike_id       INTEGER NOT NULL REFERENCES public.bikes(id) ON DELETE CASCADE,
    location_id   INTEGER NOT NULL REFERENCES public.pickup_locations(id) ON DELETE CASCADE,
    units         INTEGER NOT NULL CHECK (units BETWEEN 1 AND 10000),
    reason        TEXT NOT NULL,
    notes         TEXT,
    expected_back DATE,
    status        TEXT NOT NULL DEFAULT 'in_repair' CHECK (status IN ('in_repair', 'fixed')),
    opened_at     TIMESTAMPTZ NOT NULL DEFAULT now(),
    opened_by     TEXT,
    closed_at     TIMESTAMPTZ,
    closed_by     TEXT,
    close_note    TEXT
);
CREATE INDEX IF NOT EXISTS bike_repairs_open_idx ON public.bike_repairs (bike_id, location_id) WHERE status = 'in_repair';
ALTER TABLE public.bike_repairs ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Admin read repairs" ON public.bike_repairs;
CREATE POLICY "Admin read repairs" ON public.bike_repairs FOR SELECT USING (COALESCE(public.is_admin(), FALSE));
REVOKE INSERT, UPDATE, DELETE ON public.bike_repairs FROM anon, authenticated;
GRANT SELECT ON public.bike_repairs TO authenticated;

-- 3. Counting: units - bookings - repairs -----------------------------------
DROP FUNCTION IF EXISTS public.admin_hub_availability();
DROP FUNCTION IF EXISTS public.bike_slot(INTEGER, INTEGER, TIMESTAMP, TIMESTAMP);

CREATE FUNCTION public.bike_slot(
    p_bike_id INTEGER, p_location_id INTEGER, p_start TIMESTAMP, p_end TIMESTAMP,
    OUT units INTEGER, OUT busy INTEGER, OUT repair INTEGER, OUT free INTEGER)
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
              WHEN lower(k.status::TEXT) = 'started'
                THEN GREATEST(COALESCE(public.rr_local_ts(k.drop_date, k.drop_time), public.rr_now()), public.rr_now() + INTERVAL '1 minute')
              ELSE COALESCE(public.rr_local_ts(k.drop_date, k.drop_time),
                            public.rr_local_ts(k.pickup_date, k.pickup_time) + INTERVAL '1 hour')
            END) > v_start;

    -- Units in repair are out of service for every time window until fixed.
    SELECT COALESCE(SUM(r.units), 0) INTO repair
      FROM public.bike_repairs r
     WHERE r.bike_id = p_bike_id
       AND r.status = 'in_repair'
       AND (NOT v_hub_mode OR p_location_id IS NULL OR r.location_id = p_location_id);

    free := GREATEST(0, units - busy - repair);
END;
$$;
REVOKE ALL ON FUNCTION public.bike_slot(INTEGER, INTEGER, TIMESTAMP, TIMESTAMP) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.bike_slot(INTEGER, INTEGER, TIMESTAMP, TIMESTAMP) TO service_role;

CREATE FUNCTION public.admin_hub_availability()
RETURNS TABLE (bike_id INTEGER, location_id INTEGER, units INTEGER, on_rent INTEGER, in_repair INTEGER, free INTEGER)
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
BEGIN
    IF NOT COALESCE(public.is_admin(), FALSE) THEN
        RAISE EXCEPTION 'admin only';
    END IF;
    RETURN QUERY
    SELECT st.bike_id, st.location_id, s.units, s.busy, s.repair, s.free
      FROM public.bike_hub_stock st
      CROSS JOIN LATERAL public.bike_slot(st.bike_id, st.location_id, public.rr_now(), public.rr_now() + INTERVAL '1 minute') s
     WHERE st.units > 0;
END;
$$;
REVOKE ALL ON FUNCTION public.admin_hub_availability() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_hub_availability() TO authenticated;

-- 4. Automatic history ------------------------------------------------------
CREATE OR REPLACE FUNCTION public.rr_log_hub_stock()
RETURNS TRIGGER LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
    v_old INTEGER := CASE WHEN TG_OP = 'INSERT' THEN 0 ELSE OLD.units END;
    v_new INTEGER := CASE WHEN TG_OP = 'DELETE' THEN 0 ELSE NEW.units END;
BEGIN
    IF v_old IS DISTINCT FROM v_new THEN
        PERFORM public.rr_log('units_changed', COALESCE(NEW.bike_id, OLD.bike_id), COALESCE(NEW.location_id, OLD.location_id),
                              NULL, v_new - v_old, jsonb_build_object('from', v_old, 'to', v_new));
    END IF;
    RETURN NULL;
END;
$$;
DROP TRIGGER IF EXISTS trg_log_hub_stock ON public.bike_hub_stock;
CREATE TRIGGER trg_log_hub_stock AFTER INSERT OR UPDATE OR DELETE ON public.bike_hub_stock
    FOR EACH ROW EXECUTE FUNCTION public.rr_log_hub_stock();

CREATE OR REPLACE FUNCTION public.rr_log_booking()
RETURNS TRIGGER LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
    v_note  TEXT := NULLIF(current_setting('rr.note', TRUE), '');
    v_event TEXT;
    v_win   JSONB;
BEGIN
    v_win := jsonb_build_object(
        'customer', NEW.user_name, 'phone', NEW.user_phone,
        'pickup', concat_ws(' ', NEW.pickup_date, NEW.pickup_time),
        'drop', concat_ws(' ', NEW.drop_date, NEW.drop_time),
        'payment_mode', NEW.payment_mode, 'payment_status', NEW.payment_status::TEXT,
        'amount', NEW.total_payable);

    IF TG_OP = 'INSERT' THEN
        PERFORM public.rr_log('booking_created', NEW.bike_id, NEW.pickup_location_id, NEW.booking_id, 1,
                              v_win || jsonb_build_object('status', NEW.status::TEXT));
    ELSIF NEW.status IS DISTINCT FROM OLD.status THEN
        v_event := CASE lower(NEW.status::TEXT)
                     WHEN 'started'   THEN 'booking_started'
                     WHEN 'completed' THEN 'booking_returned'
                     WHEN 'cancelled' THEN 'booking_cancelled'
                     ELSE 'booking_status_changed' END;
        PERFORM public.rr_log(v_event, NEW.bike_id, NEW.pickup_location_id, NEW.booking_id, 1,
                              v_win || jsonb_build_object('from', OLD.status::TEXT, 'to', NEW.status::TEXT, 'note', v_note));
    ELSIF NEW.payment_status IS DISTINCT FROM OLD.payment_status THEN
        PERFORM public.rr_log('payment_updated', NEW.bike_id, NEW.pickup_location_id, NEW.booking_id, NULL,
                              v_win || jsonb_build_object('from', OLD.payment_status::TEXT, 'to', NEW.payment_status::TEXT));
    ELSIF (NEW.pickup_date, NEW.pickup_time, NEW.drop_date, NEW.drop_time, NEW.bike_id, NEW.pickup_location_id)
          IS DISTINCT FROM (OLD.pickup_date, OLD.pickup_time, OLD.drop_date, OLD.drop_time, OLD.bike_id, OLD.pickup_location_id) THEN
        PERFORM public.rr_log('booking_changed', NEW.bike_id, NEW.pickup_location_id, NEW.booking_id, NULL,
                              v_win || jsonb_build_object('old_pickup', concat_ws(' ', OLD.pickup_date, OLD.pickup_time),
                                                          'old_drop', concat_ws(' ', OLD.drop_date, OLD.drop_time),
                                                          'old_bike_id', OLD.bike_id, 'old_location_id', OLD.pickup_location_id));
    END IF;
    RETURN NULL;
END;
$$;
DROP TRIGGER IF EXISTS trg_log_booking ON public.bookings;
CREATE TRIGGER trg_log_booking AFTER INSERT OR UPDATE ON public.bookings
    FOR EACH ROW EXECUTE FUNCTION public.rr_log_booking();

CREATE OR REPLACE FUNCTION public.rr_log_repair()
RETURNS TRIGGER LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
    IF TG_OP = 'INSERT' THEN
        PERFORM public.rr_log('repair_opened', NEW.bike_id, NEW.location_id, NULL, NEW.units,
                              jsonb_build_object('repair_id', NEW.id, 'reason', NEW.reason, 'notes', NEW.notes, 'expected_back', NEW.expected_back));
    ELSIF NEW.status = 'fixed' AND OLD.status <> 'fixed' THEN
        PERFORM public.rr_log('repair_closed', NEW.bike_id, NEW.location_id, NULL, NEW.units,
                              jsonb_build_object('repair_id', NEW.id, 'reason', NEW.reason, 'note', NEW.close_note,
                                                 'days', round(EXTRACT(EPOCH FROM (NEW.closed_at - NEW.opened_at)) / 86400.0, 1)));
    END IF;
    -- Every open browser re-checks counts (Realtime on bikes).
    UPDATE public.bikes SET updated_at = now() WHERE id = NEW.bike_id;
    RETURN NULL;
END;
$$;
DROP TRIGGER IF EXISTS trg_log_repair ON public.bike_repairs;
CREATE TRIGGER trg_log_repair AFTER INSERT OR UPDATE ON public.bike_repairs
    FOR EACH ROW EXECUTE FUNCTION public.rr_log_repair();

-- 5. Admin actions ----------------------------------------------------------
CREATE OR REPLACE FUNCTION public.admin_set_booking_status(p_booking_ref TEXT, p_status TEXT, p_note TEXT DEFAULT NULL)
RETURNS JSONB LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
    v_b    public.bookings%ROWTYPE;
    v_from TEXT;
    v_to   TEXT := lower(trim(COALESCE(p_status, '')));
BEGIN
    IF NOT COALESCE(public.is_admin(), FALSE) THEN
        RAISE EXCEPTION 'admin only';
    END IF;
    SELECT * INTO v_b FROM public.bookings WHERE booking_id = p_booking_ref FOR UPDATE;
    IF NOT FOUND THEN
        RAISE EXCEPTION 'Booking not found';
    END IF;
    v_from := lower(v_b.status::TEXT);

    IF NOT (
        (v_to = 'started'   AND v_from IN ('pending', 'accepted')) OR
        (v_to = 'completed' AND v_from IN ('started', 'pending', 'accepted')) OR
        (v_to = 'cancelled' AND v_from IN ('pending', 'accepted'))
    ) THEN
        RAISE EXCEPTION 'Cannot change a % booking to %', v_from, v_to;
    END IF;
    IF v_to = 'cancelled' AND NULLIF(trim(COALESCE(p_note, '')), '') IS NULL THEN
        RAISE EXCEPTION 'A reason is required to cancel';
    END IF;

    PERFORM set_config('rr.note', COALESCE(left(trim(p_note), 500), ''), TRUE);
    UPDATE public.bookings SET status = v_to::public.booking_status, updated_at = now() WHERE id = v_b.id;

    RETURN jsonb_build_object(
        'booking_ref', p_booking_ref, 'from', v_from, 'to', v_to,
        'refund_due', v_to = 'cancelled' AND upper(COALESCE(v_b.payment_mode, '')) = 'ONLINE'
                      AND lower(v_b.payment_status::TEXT) = 'completed');
END;
$$;
REVOKE ALL ON FUNCTION public.admin_set_booking_status(TEXT, TEXT, TEXT) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_set_booking_status(TEXT, TEXT, TEXT) TO authenticated;

CREATE OR REPLACE FUNCTION public.admin_open_repair(
    p_bike_id INTEGER, p_location_id INTEGER, p_units INTEGER, p_reason TEXT,
    p_notes TEXT DEFAULT NULL, p_expected_back DATE DEFAULT NULL)
RETURNS UUID LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
    v_stock  INTEGER;
    v_open   INTEGER;
    v_id     UUID;
BEGIN
    IF NOT COALESCE(public.is_admin(), FALSE) THEN
        RAISE EXCEPTION 'admin only';
    END IF;
    IF COALESCE(p_units, 0) < 1 THEN RAISE EXCEPTION 'Units must be at least 1'; END IF;
    IF NULLIF(trim(COALESCE(p_reason, '')), '') IS NULL THEN RAISE EXCEPTION 'A reason is required'; END IF;

    SELECT units INTO v_stock FROM public.bike_hub_stock WHERE bike_id = p_bike_id AND location_id = p_location_id;
    SELECT COALESCE(SUM(units), 0) INTO v_open FROM public.bike_repairs
     WHERE bike_id = p_bike_id AND location_id = p_location_id AND status = 'in_repair';
    IF COALESCE(v_stock, 0) - v_open < p_units THEN
        RAISE EXCEPTION 'Only % unit(s) at this hub are not already in repair', GREATEST(0, COALESCE(v_stock, 0) - v_open);
    END IF;

    INSERT INTO public.bike_repairs (bike_id, location_id, units, reason, notes, expected_back, opened_by)
    VALUES (p_bike_id, p_location_id, p_units, left(trim(p_reason), 200), NULLIF(left(trim(COALESCE(p_notes, '')), 1000), ''),
            p_expected_back, public.rr_actor())
    RETURNING id INTO v_id;
    RETURN v_id;
END;
$$;
REVOKE ALL ON FUNCTION public.admin_open_repair(INTEGER, INTEGER, INTEGER, TEXT, TEXT, DATE) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_open_repair(INTEGER, INTEGER, INTEGER, TEXT, TEXT, DATE) TO authenticated;

CREATE OR REPLACE FUNCTION public.admin_close_repair(p_repair_id UUID, p_note TEXT DEFAULT NULL)
RETURNS VOID LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
    IF NOT COALESCE(public.is_admin(), FALSE) THEN
        RAISE EXCEPTION 'admin only';
    END IF;
    UPDATE public.bike_repairs
       SET status = 'fixed', closed_at = now(), closed_by = public.rr_actor(),
           close_note = NULLIF(left(trim(COALESCE(p_note, '')), 500), '')
     WHERE id = p_repair_id AND status = 'in_repair';
    IF NOT FOUND THEN
        RAISE EXCEPTION 'Repair not found or already fixed';
    END IF;
END;
$$;
REVOKE ALL ON FUNCTION public.admin_close_repair(UUID, TEXT) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_close_repair(UUID, TEXT) TO authenticated;

-- 6. Live updates for the admin pages ---------------------------------------
DO $$
DECLARE
    t TEXT;
BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_publication WHERE pubname = 'supabase_realtime') THEN
        RETURN;
    END IF;
    FOREACH t IN ARRAY ARRAY['fleet_events', 'bike_repairs', 'bike_hub_stock'] LOOP
        IF NOT EXISTS (SELECT 1 FROM pg_publication_tables
                        WHERE pubname = 'supabase_realtime' AND schemaname = 'public' AND tablename = t) THEN
            EXECUTE format('ALTER PUBLICATION supabase_realtime ADD TABLE public.%I', t);
        END IF;
    END LOOP;
END $$;

COMMIT;
