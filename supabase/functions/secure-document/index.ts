import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';
import {
  MAX_DOCUMENT_BYTES,
  decryptDocument,
  detectDocumentMime,
  documentExtension,
  encryptDocument,
  importDocumentKey,
  toArrayBuffer,
} from './crypto.ts';
import { decryptField, encryptField, fieldKeyFromEnv, isEncryptedField } from '../_shared/fieldCrypto.ts';

const BUCKET = 'booking-documents-encrypted';
const LEGACY_BUCKET = 'booking-documents';
const LEGACY_FOLDERS = ['aadhaar', 'pan', 'license', 'local-address-proof'];
const REFERENCE_PATTERN = /^encrypted:(aadhaar|pan|license|local-address-proof)\/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.rrdoc$/;
const DOCUMENT_KINDS = new Set(['aadhaar', 'pan', 'license', 'local-address-proof']);
const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
};

function json(status: number, body: Record<string, unknown>): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, 'Content-Type': 'application/json', 'Cache-Control': 'no-store' },
  });
}

function serviceClient() {
  const url = Deno.env.get('SUPABASE_URL');
  const key = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
  if (!url || !key) throw new Error('Storage service is not configured');
  return createClient(url, key, { auth: { persistSession: false } });
}

async function encryptionKey(): Promise<CryptoKey> {
  const secret = Deno.env.get('DOCUMENT_ENCRYPTION_KEY');
  if (!secret) throw new Error('Document encryption key is not configured');
  return importDocumentKey(secret);
}

async function upload(request: Request): Promise<Response> {
  const declaredSize = Number(request.headers.get('content-length') || 0);
  if (declaredSize > MAX_DOCUMENT_BYTES + 1024 * 1024) return json(413, { error: 'Document is too large (10 MB maximum).' });

  const form = await request.formData();
  const kind = form.get('kind');
  const file = form.get('file');
  if (typeof kind !== 'string' || !DOCUMENT_KINDS.has(kind) || !(file instanceof File)) {
    return json(400, { error: 'Choose a valid document to upload.' });
  }
  if (file.size === 0 || file.size > MAX_DOCUMENT_BYTES) return json(413, { error: 'Document must be 10 MB or smaller.' });

  const bytes = new Uint8Array(await file.arrayBuffer());
  const mime = detectDocumentMime(bytes);
  if (!mime) return json(415, { error: 'Only PDF, JPG and PNG documents are supported.' });

  const encrypted = await encryptDocument(bytes, mime, await encryptionKey());
  const path = `${kind}/${crypto.randomUUID()}.rrdoc`;
  const { error } = await serviceClient().storage.from(BUCKET).upload(path, encrypted, {
    contentType: 'application/octet-stream',
    cacheControl: '0',
    upsert: false,
  });
  if (error) throw error;

  return json(201, { reference: `encrypted:${path}` });
}

type Supa = ReturnType<typeof serviceClient>;

/** The signed-in admin's email, or an error response. */
async function requireAdmin(request: Request, supabase: Supa): Promise<{ email: string } | Response> {
  const authorization = request.headers.get('authorization') || '';
  const token = authorization.startsWith('Bearer ') ? authorization.slice(7) : '';
  if (!token) return json(401, { error: 'Sign in to view this document.' });
  const { data: auth, error: authError } = await supabase.auth.getUser(token);
  if (authError || !auth.user) return json(401, { error: 'Sign in to view this document.' });
  const { data: admin, error: adminError } = await supabase
    .from('admin_users')
    .select('id')
    .eq('user_id', auth.user.id)
    .maybeSingle();
  if (adminError) throw adminError;
  if (!admin) return json(403, { error: 'You are not authorized to view this document.' });
  return { email: auth.user.email || auth.user.id };
}

/** Every view of a document or an ID number is written to the fleet history. */
async function audit(supabase: Supa, event: string, actor: string, bookingRef: string | null, details: Record<string, unknown>) {
  const { error } = await supabase.from('fleet_events').insert({ event, actor, booking_ref: bookingRef, details });
  if (error) console.error('Audit log failed:', error.code ?? 'unknown');
}

const bookingRefParam = (url: URL) => {
  const ref = url.searchParams.get('booking') || '';
  return /^[A-Za-z0-9_-]{4,40}$/.test(ref) ? ref : null;
};

async function download(request: Request): Promise<Response> {
  const url = new URL(request.url);
  const reference = url.searchParams.get('ref') || '';
  if (!REFERENCE_PATTERN.test(reference)) return json(400, { error: 'Invalid document reference.' });

  const supabase = serviceClient();
  const admin = await requireAdmin(request, supabase);
  if (admin instanceof Response) return admin;

  const path = reference.slice('encrypted:'.length);
  const { data, error } = await supabase.storage.from(BUCKET).download(path);
  if (error || !data) return json(404, { error: 'Document not found.' });

  const { bytes, mime } = await decryptDocument(new Uint8Array(await data.arrayBuffer()), await encryptionKey());
  await audit(supabase, 'document_viewed', admin.email, bookingRefParam(url), { kind: path.split('/')[0] });
  return new Response(new Blob([toArrayBuffer(bytes)], { type: mime }), {
    headers: {
      ...corsHeaders,
      'Content-Type': mime,
      'Content-Disposition': `attachment; filename="booking-document.${documentExtension(mime)}"`,
      'Cache-Control': 'no-store',
      'Pragma': 'no-cache',
      'X-Content-Type-Options': 'nosniff',
    },
  });
}

/** Admin only: the full ID number of a rider (decrypted), logged. */
async function revealIdNumber(request: Request): Promise<Response> {
  const url = new URL(request.url);
  const riderId = url.searchParams.get('rider') || '';
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/.test(riderId)) return json(400, { error: 'Invalid rider.' });
  const supabase = serviceClient();
  const admin = await requireAdmin(request, supabase);
  if (admin instanceof Response) return admin;
  const { data, error } = await supabase.from('rider_information').select('id_number, id_proof').eq('id', riderId).maybeSingle();
  if (error) throw error;
  if (!data?.id_number) return json(404, { error: 'No ID number on file.' });
  const value = isEncryptedField(data.id_number) ? await decryptField(data.id_number, await fieldKeyFromEnv()) : String(data.id_number);
  await audit(supabase, 'id_number_viewed', admin.email, bookingRefParam(url), { id_type: data.id_proof || null });
  return json(200, { idNumber: value, idType: data.id_proof || null });
}

function sameSecret(a: string, b: string): boolean {
  const x = new TextEncoder().encode(a);
  const y = new TextEncoder().encode(b);
  if (x.length !== y.length) return false;
  let diff = 0;
  for (let i = 0; i < x.length; i++) diff |= x[i] ^ y[i];
  return diff === 0;
}

async function sha256Hex(bytes: Uint8Array): Promise<string> {
  const digest = new Uint8Array(await crypto.subtle.digest('SHA-256', toArrayBuffer(bytes)));
  return Array.from(digest, b => b.toString(16).padStart(2, '0')).join('');
}

/**
 * One-time job (service role key only): encrypt documents uploaded before
 * encryption existed, and ID numbers stored in plain text.
 * Each file is encrypted, uploaded, read back, decrypted and compared byte for
 * byte (SHA-256) before the plain copy is deleted; a record is kept in
 * legacy_document_archive. Body: { dryRun?: boolean, limit?: number }.
 */
async function migrateLegacy(request: Request): Promise<Response> {
  // Server keys: the legacy service_role JWT and/or the new sb_secret_ keys.
  const keys: string[] = [];
  const legacy = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
  if (legacy) keys.push(legacy);
  try {
    const parsed = JSON.parse(Deno.env.get('SUPABASE_SECRET_KEYS') || '{}');
    for (const v of Object.values(parsed)) if (typeof v === 'string' && v) keys.push(v);
  } catch { /* not configured */ }
  const authorization = request.headers.get('authorization') || '';
  const presented = [authorization.startsWith('Bearer ') ? authorization.slice(7) : '', request.headers.get('apikey') || ''].filter(Boolean);
  if (!presented.some(t => keys.some(k => sameSecret(t, k)))) return json(401, { error: 'Unauthorized' });

  const body = await request.json().catch(() => ({}));
  const dryRun = body?.dryRun !== false;
  const limit = Math.min(Math.max(Number(body?.limit) || 10, 1), 25);
  const supabase = serviceClient();
  const docKey = await encryptionKey();

  // 1. Documents
  const pending: string[] = [];
  for (const folder of LEGACY_FOLDERS) {
    const { data, error } = await supabase.storage.from(LEGACY_BUCKET).list(folder, { limit: 1000 });
    if (error) throw error;
    for (const item of data || []) if (item.id) pending.push(`${folder}/${item.name}`);
  }
  const result = { dryRun, filesPending: pending.length, filesMigrated: 0, filesSkipped: [] as string[], idNumbersEncrypted: 0, intentsScrubbed: 0 };

  if (!dryRun) {
    for (const oldPath of pending.slice(0, limit)) {
      const kind = oldPath.split('/')[0];
      const { data: blob, error } = await supabase.storage.from(LEGACY_BUCKET).download(oldPath);
      if (error || !blob) { result.filesSkipped.push(`${oldPath}: download failed`); continue; }
      const bytes = new Uint8Array(await blob.arrayBuffer());
      const mime = detectDocumentMime(bytes);
      if (!mime || bytes.length > MAX_DOCUMENT_BYTES) { result.filesSkipped.push(`${oldPath}: not a PDF/JPG/PNG under 10 MB`); continue; }
      const digest = await sha256Hex(bytes);
      const newPath = `${kind}/${crypto.randomUUID()}.rrdoc`;
      const sealed = await encryptDocument(bytes, mime, docKey);
      const up = await supabase.storage.from(BUCKET).upload(newPath, sealed, { contentType: 'application/octet-stream', cacheControl: '0', upsert: false });
      if (up.error) { result.filesSkipped.push(`${oldPath}: upload failed`); continue; }
      // Verify the stored copy before removing the plain file.
      const back = await supabase.storage.from(BUCKET).download(newPath);
      let ok = false;
      if (!back.error && back.data) {
        try {
          const opened = await decryptDocument(new Uint8Array(await back.data.arrayBuffer()), docKey);
          ok = opened.mime === mime && (await sha256Hex(opened.bytes)) === digest;
        } catch { ok = false; }
      }
      if (!ok) {
        await supabase.storage.from(BUCKET).remove([newPath]);
        result.filesSkipped.push(`${oldPath}: verification failed, plain copy kept`);
        continue;
      }
      const { error: recordError } = await supabase.from('legacy_document_archive').insert({
        old_path: oldPath, new_ref: `encrypted:${newPath}`, kind, mime, bytes: bytes.length, sha256: digest,
      });
      if (recordError) {
        await supabase.storage.from(BUCKET).remove([newPath]);
        result.filesSkipped.push(`${oldPath}: could not record, plain copy kept`);
        continue;
      }
      const { error: removeError } = await supabase.storage.from(LEGACY_BUCKET).remove([oldPath]);
      if (removeError) { result.filesSkipped.push(`${oldPath}: encrypted, but plain copy could not be deleted`); continue; }
      result.filesMigrated++;
    }
  }

  // 2. ID numbers in rider records
  const fieldKey = await fieldKeyFromEnv();
  const { data: riders, error: riderError } = await supabase
    .from('rider_information')
    .select('id, id_number')
    .not('id_number', 'is', null)
    .not('id_number', 'like', 'enc1:%');
  if (riderError) throw riderError;
  for (const r of riders || []) {
    if (!/[A-Za-z0-9]/.test(r.id_number || '')) continue;
    if (!dryRun) {
      const { error } = await supabase.from('rider_information').update({ id_number: await encryptField(r.id_number, fieldKey) }).eq('id', r.id);
      if (error) throw error;
    }
    result.idNumbersEncrypted++;
  }

  // 3. Rider snapshots kept on booking attempts
  const { data: intents, error: intentError } = await supabase
    .from('booking_intents')
    .select('id, rider')
    .not('rider->>idCardNumber', 'is', null)
    .not('rider->>idCardNumber', 'like', 'enc1:%')
    .neq('rider->>idCardNumber', '');
  if (intentError) throw intentError;
  for (const it of intents || []) {
    const plain = String(it.rider?.idCardNumber || '');
    if (!plain) continue;
    if (!dryRun) {
      const sealedId = /[A-Za-z0-9]/.test(plain) ? await encryptField(plain, fieldKey) : '';
      const { error } = await supabase.from('booking_intents').update({ rider: { ...it.rider, idCardNumber: sealedId } }).eq('id', it.id);
      if (error) throw error;
    }
    result.intentsScrubbed++;
  }

  if (!dryRun && (result.filesMigrated || result.idNumbersEncrypted || result.intentsScrubbed)) {
    await audit(supabase, 'documents_encrypted', 'system', null, {
      files: result.filesMigrated, id_numbers: result.idNumbersEncrypted, booking_attempts: result.intentsScrubbed,
    });
  }
  return json(200, { ...result, filesRemaining: dryRun ? pending.length : pending.length - result.filesMigrated });
}

Deno.serve(async request => {
  if (request.method === 'OPTIONS') return new Response(null, { headers: corsHeaders });

  try {
    const action = new URL(request.url).searchParams.get('action');
    if (request.method === 'POST' && action === 'migrate-legacy') return await migrateLegacy(request);
    if (request.method === 'POST') return await upload(request);
    if (request.method === 'GET' && action === 'reveal-id') return await revealIdNumber(request);
    if (request.method === 'GET') return await download(request);
    return json(405, { error: 'Method not allowed.' });
  } catch (error) {
    // Never log document content, filenames, references, or encryption secrets.
    console.error('Secure document operation failed:', error instanceof Error ? error.name : 'unknown error');
    return json(503, { error: 'Document storage is unavailable. Please try again.' });
  }
});
