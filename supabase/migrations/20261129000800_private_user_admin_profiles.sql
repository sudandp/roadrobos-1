-- Public profile and admin-directory reads exposed names, contact details,
-- and privileged account metadata through the anonymous Data API.
DROP POLICY IF EXISTS "Global Users Read" ON public.users;
DROP POLICY IF EXISTS "Admin Global Readers" ON public.admin_users;

DROP POLICY IF EXISTS "Admin Read User Profiles" ON public.users;
CREATE POLICY "Admin Read User Profiles"
ON public.users FOR SELECT TO authenticated
USING (public.is_admin());

DROP POLICY IF EXISTS "Admin Read Admin Accounts" ON public.admin_users;
CREATE POLICY "Admin Read Admin Accounts"
ON public.admin_users FOR SELECT TO authenticated
USING (public.is_admin());
