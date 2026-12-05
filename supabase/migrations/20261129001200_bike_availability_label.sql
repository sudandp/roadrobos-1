-- The live sync_bike_available_count() only recalculated available_count and
-- left availability = 'Available' when a bike sold out, so the site kept
-- offering sold-out bikes. Restore the label logic from 20261129000300.
CREATE OR REPLACE FUNCTION public.sync_bike_available_count()
RETURNS TRIGGER LANGUAGE plpgsql AS $$
BEGIN
    IF TG_OP = 'DELETE' THEN
        RETURN OLD;
    END IF;

    NEW.booked_count := GREATEST(0, COALESCE(NEW.booked_count, 0));
    NEW.available_count := GREATEST(0, COALESCE(NEW.total_stock, 0) - NEW.booked_count);

    IF NEW.available_count <= 0 AND NEW.availability IN ('Available', 'Limited') THEN
        NEW.availability := 'Booked';
    ELSIF NEW.available_count > 0 AND NEW.availability = 'Booked' THEN
        NEW.availability := 'Available';
    END IF;

    RETURN NEW;
END;
$$;
