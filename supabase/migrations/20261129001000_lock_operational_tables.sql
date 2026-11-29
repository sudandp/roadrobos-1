-- Public visitors may view the fleet and published site content, but only
-- staff may edit them or inspect operational inventory and employee records.
DROP POLICY IF EXISTS "Allow Update Bikes" ON public.bikes;
DROP POLICY IF EXISTS "Allow Insert Site Content" ON public.site_content;
DROP POLICY IF EXISTS "Allow Update Site Content" ON public.site_content;
DROP POLICY IF EXISTS "Read Employees" ON public.employees;
DROP POLICY IF EXISTS "Read Parts" ON public.parts_inventory;
DROP POLICY IF EXISTS "Read Units" ON public.bike_units;

DROP POLICY IF EXISTS "Admin Read Units" ON public.bike_units;
CREATE POLICY "Admin Read Units"
ON public.bike_units FOR SELECT TO authenticated
USING (public.is_admin());
