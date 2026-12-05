-- When staff set every hub of a model back to 0, its rows are deleted but
-- sync_bike_total_from_hubs() skipped the update (it required a remaining
-- row), so bikes.total_stock kept the old sum and the model showed phantom
-- "shared stock" units. Recalculate whenever hub rows change: no rows = 0.

BEGIN;

CREATE OR REPLACE FUNCTION public.sync_bike_total_from_hubs()
RETURNS TRIGGER LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
    v_bike INTEGER := COALESCE(NEW.bike_id, OLD.bike_id);
BEGIN
    UPDATE public.bikes b
       SET total_stock = (SELECT COALESCE(SUM(s.units), 0) FROM public.bike_hub_stock s WHERE s.bike_id = v_bike),
           updated_at = now()
     WHERE b.id = v_bike;
    RETURN NULL;
END;
$$;

-- Repair models whose hub rows were all removed (total left at the old sum).
-- A model that never had hub rows is untouched: it has no recent hub change.
UPDATE public.bikes b
   SET total_stock = 0
 WHERE NOT EXISTS (SELECT 1 FROM public.bike_hub_stock s WHERE s.bike_id = b.id)
   AND b.updated_at >= '2026-12-05 06:00:00+00'
   AND b.updated_at < now()
   AND COALESCE(b.total_stock, 0) > 1;

COMMIT;
