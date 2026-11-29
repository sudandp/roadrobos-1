-- Allow admin users to insert, update, and delete pickup_locations
-- (Previously only SELECT was permitted under RLS, which blocked Add/Edit/Remove Hub in Admin Console)
DROP POLICY IF EXISTS "Admin Locations" ON public.pickup_locations;
CREATE POLICY "Admin Locations"
    ON public.pickup_locations
    FOR ALL
    USING (public.is_admin())
    WITH CHECK (public.is_admin());
