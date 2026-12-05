import { serve } from 'https://deno.land/std@0.168.0/http/server.ts';
import { corsHeaders, json, serviceClient } from '../_shared/booking.ts';
import { EMAIL_PATTERN, normaliseEmail } from '../_shared/emailVerification.ts';

// Staff directory for the admin console. Staff sign in with Google only, so
// adding someone needs just their Google email and a role; no password.
//   POST { action: 'list' }
//   POST { action: 'add', email, name, role }
//   POST { action: 'set-role', userId, role }
//   POST { action: 'remove', userId }
// Callers must be signed in as Admin (manager) or Super Admin. Only a Super
// Admin can give or take away Super Admin. You cannot remove or demote yourself,
// so the console always keeps at least one Super Admin.
// Every change is written to fleet_events (Fleet History).

type Supa = ReturnType<typeof serviceClient>;

const ROLE_NAMES: Record<string, string> = {
  super_admin: 'Super Admin',
  manager: 'Admin',
  generalmanager: 'General Manager',
  servicemanager: 'Service Manager',
};
const MANAGERS = ['super_admin', 'manager'];

class Refusal extends Error {
  constructor(public status: number, message: string) { super(message); }
}

async function currentStaff(req: Request, supabase: Supa) {
  const auth = req.headers.get('authorization') || '';
  const token = auth.startsWith('Bearer ') ? auth.slice(7) : '';
  if (!token) throw new Refusal(401, 'Please sign in again.');
  const { data, error } = await supabase.auth.getUser(token);
  if (error || !data.user) throw new Refusal(401, 'Please sign in again.');
  const { data: row, error: rowError } = await supabase.from('admin_users').select('role').eq('user_id', data.user.id).maybeSingle();
  if (rowError) throw rowError;
  if (!row || !MANAGERS.includes(row.role)) throw new Refusal(403, 'Only an Admin or Super Admin can manage staff.');
  return { id: data.user.id, email: data.user.email || data.user.id, role: row.role as string };
}

async function audit(supabase: Supa, event: string, actor: string, details: Record<string, unknown>) {
  const { error } = await supabase.from('fleet_events').insert({ event, actor, details });
  if (error) console.error('Audit log failed:', error.code ?? 'unknown');
}

async function roleOf(supabase: Supa, userId: string): Promise<string | null> {
  const { data, error } = await supabase.from('admin_users').select('role').eq('user_id', userId).maybeSingle();
  if (error) throw error;
  return data?.role ?? null;
}

function checkRole(role: unknown, me: { role: string }): string {
  const r = String(role ?? '');
  if (!ROLE_NAMES[r]) throw new Refusal(400, 'Pick a role.');
  if (r === 'super_admin' && me.role !== 'super_admin') throw new Refusal(403, 'Only a Super Admin can give Super Admin.');
  return r;
}

async function list(supabase: Supa) {
  const { data, error } = await supabase.from('admin_users').select('user_id, role, created_at, users(full_name, email)').order('created_at');
  if (error) throw error;
  const staff = await Promise.all((data ?? []).map(async (row: any) => {
    const { data: u } = await supabase.auth.admin.getUserById(row.user_id);
    const providers: string[] = (u?.user?.app_metadata?.providers as string[] | undefined) ?? [];
    return {
      userId: row.user_id,
      role: row.role,
      roleName: ROLE_NAMES[row.role] ?? row.role,
      name: row.users?.full_name || u?.user?.user_metadata?.full_name || u?.user?.user_metadata?.name || '',
      email: row.users?.email || u?.user?.email || '',
      googleLinked: providers.includes('google'),
      lastSignIn: u?.user?.last_sign_in_at ?? null,
    };
  }));
  return json({ ok: true, staff });
}

async function add(supabase: Supa, me: { id: string; email: string; role: string }, body: any) {
  const email = normaliseEmail(body?.email);
  if (!EMAIL_PATTERN.test(email)) throw new Refusal(400, 'Enter their Google email address.');
  const name = String(body?.name ?? '').trim().slice(0, 120);
  const role = checkRole(body?.role, me);

  // Find the account (public.users mirrors auth.users), or create it with no password.
  const pattern = email.replace(/[\\%_]/g, (c) => `\\${c}`);
  const { data: found, error } = await supabase.from('users').select('id, email, full_name').ilike('email', pattern).limit(5);
  if (error) throw error;
  let user = (found ?? []).find((u: any) => String(u.email ?? '').toLowerCase() === email) as any;
  if (!user) {
    const { data: created, error: createError } = await supabase.auth.admin.createUser({
      email,
      email_confirm: true, // lets their Google sign-in attach to this account
      user_metadata: name ? { full_name: name } : {},
    });
    if (createError || !created.user) throw createError ?? new Error('could not create user');
    user = { id: created.user.id, email, full_name: name || null };
    // The users-table trigger normally adds the row; make sure it is there.
    await supabase.from('users').upsert({ id: user.id, email, full_name: name || null }, { onConflict: 'id', ignoreDuplicates: true });
  }

  const existing = await roleOf(supabase, user.id);
  if (existing) throw new Refusal(409, `${email} is already staff (${ROLE_NAMES[existing] ?? existing}). Change their role instead.`);
  const { error: insertError } = await supabase.from('admin_users').insert({ user_id: user.id, role });
  if (insertError) throw insertError;
  if (name && !user.full_name) await supabase.from('users').update({ full_name: name }).eq('id', user.id);

  await audit(supabase, 'staff_added', me.email, { email, role: ROLE_NAMES[role] });
  return json({ ok: true });
}

async function setRole(supabase: Supa, me: { id: string; email: string; role: string }, body: any) {
  const userId = String(body?.userId ?? '');
  const role = checkRole(body?.role, me);
  if (userId === me.id) throw new Refusal(400, 'You cannot change your own role.');
  const current = await roleOf(supabase, userId);
  if (!current) throw new Refusal(404, 'This person is not staff any more.');
  if (current === 'super_admin' && me.role !== 'super_admin') throw new Refusal(403, 'Only a Super Admin can change a Super Admin.');
  const { error } = await supabase.from('admin_users').update({ role }).eq('user_id', userId);
  if (error) throw error;
  const { data: u } = await supabase.from('users').select('email').eq('id', userId).maybeSingle();
  await audit(supabase, 'staff_role_changed', me.email, { email: u?.email ?? userId, from: ROLE_NAMES[current] ?? current, to: ROLE_NAMES[role] });
  return json({ ok: true });
}

async function remove(supabase: Supa, me: { id: string; email: string; role: string }, body: any) {
  const userId = String(body?.userId ?? '');
  if (userId === me.id) throw new Refusal(400, 'You cannot remove yourself.');
  const current = await roleOf(supabase, userId);
  if (!current) return json({ ok: true });
  if (current === 'super_admin' && me.role !== 'super_admin') throw new Refusal(403, 'Only a Super Admin can remove a Super Admin.');
  // Only the staff role goes; the person keeps a normal customer account.
  const { error } = await supabase.from('admin_users').delete().eq('user_id', userId);
  if (error) throw error;
  // Access stops at once: every admin read and write checks admin_users.
  const { data: u } = await supabase.from('users').select('email').eq('id', userId).maybeSingle();
  await audit(supabase, 'staff_removed', me.email, { email: u?.email ?? userId, role: ROLE_NAMES[current] ?? current });
  return json({ ok: true });
}

serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response(null, { headers: corsHeaders });
  if (req.method !== 'POST') return json({ error: 'Method not allowed' }, 405);
  try {
    const supabase = serviceClient();
    const me = await currentStaff(req, supabase);
    const body = await req.json().catch(() => ({}));
    switch (body?.action) {
      case 'list': return await list(supabase);
      case 'add': return await add(supabase, me, body);
      case 'set-role': return await setRole(supabase, me, body);
      case 'remove': return await remove(supabase, me, body);
      default: return json({ error: 'Unknown action' }, 400);
    }
  } catch (err) {
    if (err instanceof Refusal) return json({ error: err.message }, err.status);
    console.error('Staff users failed:', err instanceof Error ? `${err.name}: ${err.message}` : 'unknown');
    return json({ error: 'Could not update staff. Please try again.' }, 500);
  }
});
