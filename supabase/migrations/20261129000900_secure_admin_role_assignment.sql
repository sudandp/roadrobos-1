-- The previous SECURITY DEFINER function accepted anonymous callers and
-- inserted arbitrary admin_users rows. Require an existing privileged admin.
CREATE OR REPLACE FUNCTION public.assign_admin_role(target_user_id uuid, target_role text)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  caller_role text;
BEGIN
  SELECT role INTO caller_role
  FROM public.admin_users
  WHERE user_id = auth.uid();

  IF caller_role IS NULL OR caller_role NOT IN ('manager', 'super_admin') THEN
    RAISE EXCEPTION 'Not authorized to assign admin roles' USING ERRCODE = '42501';
  END IF;

  IF target_user_id IS NULL OR target_role IS NULL
    OR target_role NOT IN ('manager', 'generalmanager', 'servicemanager', 'service_manager', 'staff', 'super_admin') THEN
    RAISE EXCEPTION 'Invalid admin role' USING ERRCODE = '22023';
  END IF;

  INSERT INTO public.admin_users (user_id, role)
  VALUES (target_user_id, target_role);
END;
$$;

REVOKE ALL ON FUNCTION public.assign_admin_role(uuid, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.assign_admin_role(uuid, text) TO authenticated;
