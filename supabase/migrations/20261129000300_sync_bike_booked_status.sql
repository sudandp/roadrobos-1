-- Automatically keep bikes.booked_count, bikes.available_count, and bikes.availability
-- in sync whenever bookings are created, updated, or deleted.

CREATE OR REPLACE FUNCTION public.sync_bike_available_count()
RETURNS TRIGGER LANGUAGE plpgsql AS $$
BEGIN
    NEW.booked_count := GREATEST(0, COALESCE(NEW.booked_count, 0));
    NEW.available_count := GREATEST(0, COALESCE(NEW.total_stock, 1) - NEW.booked_count);

    IF NEW.available_count <= 0 AND NEW.availability IN ('Available', 'Limited') THEN
        NEW.availability := 'Booked';
    ELSIF NEW.available_count > 0 AND NEW.availability = 'Booked' THEN
        NEW.availability := 'Available';
    END IF;

    RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_sync_bike_available_count ON public.bikes;
CREATE TRIGGER trg_sync_bike_available_count
    BEFORE INSERT OR UPDATE ON public.bikes
    FOR EACH ROW EXECUTE FUNCTION public.sync_bike_available_count();

CREATE OR REPLACE FUNCTION public.sync_bike_on_booking()
RETURNS TRIGGER LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
    was_active BOOLEAN := FALSE;
    is_active  BOOLEAN := FALSE;
BEGIN
    IF TG_OP IN ('UPDATE', 'DELETE') THEN
        was_active := lower(COALESCE(OLD.status, '')) IN ('pending', 'confirmed', 'active', 'rented');
    END IF;

    IF TG_OP IN ('INSERT', 'UPDATE') THEN
        is_active := lower(COALESCE(NEW.status, '')) IN ('pending', 'confirmed', 'active', 'rented');
    END IF;

    IF TG_OP = 'INSERT' THEN
        IF is_active AND NEW.bike_id IS NOT NULL THEN
            UPDATE public.bikes
               SET booked_count = COALESCE(booked_count, 0) + 1
             WHERE id = NEW.bike_id;
        END IF;
    ELSIF TG_OP = 'DELETE' THEN
        IF was_active AND OLD.bike_id IS NOT NULL THEN
            UPDATE public.bikes
               SET booked_count = GREATEST(0, COALESCE(booked_count, 0) - 1)
             WHERE id = OLD.bike_id;
        END IF;
    ELSIF TG_OP = 'UPDATE' THEN
        IF OLD.bike_id IS DISTINCT FROM NEW.bike_id THEN
            IF was_active AND OLD.bike_id IS NOT NULL THEN
                UPDATE public.bikes
                   SET booked_count = GREATEST(0, COALESCE(booked_count, 0) - 1)
                 WHERE id = OLD.bike_id;
            END IF;
            IF is_active AND NEW.bike_id IS NOT NULL THEN
                UPDATE public.bikes
                   SET booked_count = COALESCE(booked_count, 0) + 1
                 WHERE id = NEW.bike_id;
            END IF;
        ELSIF was_active <> is_active AND NEW.bike_id IS NOT NULL THEN
            UPDATE public.bikes
               SET booked_count = CASE
                   WHEN is_active THEN COALESCE(booked_count, 0) + 1
                   ELSE GREATEST(0, COALESCE(booked_count, 0) - 1)
               END
             WHERE id = NEW.bike_id;
        END IF;
    END IF;

    RETURN NULL;
END;
$$;

DROP TRIGGER IF EXISTS trg_sync_bike_on_booking ON public.bookings;
CREATE TRIGGER trg_sync_bike_on_booking
    AFTER INSERT OR UPDATE OF status, bike_id OR DELETE ON public.bookings
    FOR EACH ROW EXECUTE FUNCTION public.sync_bike_on_booking();
