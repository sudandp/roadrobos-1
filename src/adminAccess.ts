import { supabase } from './supabaseClient';

export type PortalRole = 'manager' | 'super_admin' | 'generalmanager' | 'servicemanager' | 'service_manager';

/** Verify portal access against the server-owned admin directory after sign-in. */
export async function requirePortalRole(userId: string, allowedRoles: readonly PortalRole[]): Promise<PortalRole | null> {
    const { data, error } = await supabase
        .from('admin_users')
        .select('role')
        .eq('user_id', userId)
        .maybeSingle();

    if (error || !data || !allowedRoles.includes(data.role as PortalRole)) {
        await supabase.auth.signOut();
        return null;
    }

    return data.role as PortalRole;
}
