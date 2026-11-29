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

const BUCKET = 'booking-documents-encrypted';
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

async function download(request: Request): Promise<Response> {
  const reference = new URL(request.url).searchParams.get('ref') || '';
  if (!REFERENCE_PATTERN.test(reference)) return json(400, { error: 'Invalid document reference.' });

  const authorization = request.headers.get('authorization') || '';
  const token = authorization.startsWith('Bearer ') ? authorization.slice(7) : '';
  if (!token) return json(401, { error: 'Sign in to view this document.' });

  const supabase = serviceClient();
  const { data: auth, error: authError } = await supabase.auth.getUser(token);
  if (authError || !auth.user) return json(401, { error: 'Sign in to view this document.' });

  const { data: admin, error: adminError } = await supabase
    .from('admin_users')
    .select('id')
    .eq('user_id', auth.user.id)
    .maybeSingle();
  if (adminError) throw adminError;
  if (!admin) return json(403, { error: 'You are not authorized to view this document.' });

  const path = reference.slice('encrypted:'.length);
  const { data, error } = await supabase.storage.from(BUCKET).download(path);
  if (error || !data) return json(404, { error: 'Document not found.' });

  const { bytes, mime } = await decryptDocument(new Uint8Array(await data.arrayBuffer()), await encryptionKey());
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

Deno.serve(async request => {
  if (request.method === 'OPTIONS') return new Response(null, { headers: corsHeaders });

  try {
    if (request.method === 'POST') return await upload(request);
    if (request.method === 'GET') return await download(request);
    return json(405, { error: 'Method not allowed.' });
  } catch (error) {
    // Never log document content, filenames, references, or encryption secrets.
    console.error('Secure document operation failed:', error instanceof Error ? error.name : 'unknown error');
    return json(503, { error: 'Document storage is unavailable. Please try again.' });
  }
});
