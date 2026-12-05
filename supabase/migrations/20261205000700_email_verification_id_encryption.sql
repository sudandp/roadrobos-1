-- 1. email_verifications: one row per emailed code. Only HMAC hashes of the
--    code and of the token are stored. Server-only (Edge Functions).
-- 2. legacy_document_archive: record of documents uploaded before encryption
--    existed, re-encrypted by the secure-document migrate-legacy job.
-- 3. rider_information ID numbers are stored encrypted ("enc1:<last4>:…");
--    id_number_last4 keeps the last 4 characters for staff. Plain ID numbers
--    sent from a browser are reduced to their last 4; the unused
--    aadhaar_number / pan_number columns are always cleared.

BEGIN;

-- ── 1. email_verifications ──────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS public.email_verifications (
    id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    email       TEXT NOT NULL,
    code_hash   TEXT NOT NULL,
    token_hash  TEXT UNIQUE,
    attempts    INTEGER NOT NULL DEFAULT 0,
    ip          TEXT,
    created_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
    expires_at  TIMESTAMPTZ NOT NULL,
    verified_at TIMESTAMPTZ
);
CREATE INDEX IF NOT EXISTS email_verifications_email_idx ON public.email_verifications (email, created_at DESC);
CREATE INDEX IF NOT EXISTS email_verifications_ip_idx ON public.email_verifications (ip, created_at DESC);
ALTER TABLE public.email_verifications ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.email_verifications FROM anon, authenticated;

-- ── 2. legacy_document_archive ──────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS public.legacy_document_archive (
    id          BIGSERIAL PRIMARY KEY,
    old_path    TEXT NOT NULL UNIQUE,
    new_ref     TEXT NOT NULL,
    kind        TEXT NOT NULL,
    mime        TEXT NOT NULL,
    bytes       INTEGER NOT NULL,
    sha256      TEXT NOT NULL,
    migrated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
ALTER TABLE public.legacy_document_archive ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Admin read legacy archive" ON public.legacy_document_archive;
CREATE POLICY "Admin read legacy archive" ON public.legacy_document_archive
    FOR SELECT TO authenticated USING (COALESCE(public.is_admin(), FALSE));
REVOKE INSERT, UPDATE, DELETE ON public.legacy_document_archive FROM anon, authenticated;
REVOKE ALL ON public.legacy_document_archive FROM anon;
GRANT SELECT ON public.legacy_document_archive TO authenticated;

-- ── 3. rider_information ID numbers ─────────────────────────────────────────
ALTER TABLE public.rider_information ADD COLUMN IF NOT EXISTS id_number_last4 TEXT;

CREATE OR REPLACE FUNCTION public.rr_guard_rider_ids()
RETURNS TRIGGER LANGUAGE plpgsql AS $$
DECLARE
    v_clean TEXT;
BEGIN
    IF NULLIF(trim(COALESCE(NEW.id_number, '')), '') IS NULL THEN
        NEW.id_number := NULL;
        NEW.id_number_last4 := NULL;
    ELSIF NEW.id_number LIKE 'enc1:%' THEN
        NEW.id_number_last4 := NULLIF(split_part(NEW.id_number, ':', 2), '');
    ELSE
        v_clean := upper(regexp_replace(NEW.id_number, '[^A-Za-z0-9]', '', 'g'));
        NEW.id_number_last4 := NULLIF(right(v_clean, 4), '');
        -- Only the server (which encrypts) may write a full number; a plain
        -- number from a browser session keeps its last 4 characters only.
        IF current_user IN ('anon', 'authenticated') THEN
            NEW.id_number := NULL;
        END IF;
    END IF;
    IF NEW.aadhaar_number IS NOT NULL AND NEW.aadhaar_number NOT LIKE 'enc1:%' THEN NEW.aadhaar_number := NULL; END IF;
    IF NEW.pan_number IS NOT NULL AND NEW.pan_number NOT LIKE 'enc1:%' THEN NEW.pan_number := NULL; END IF;
    RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_guard_rider_ids ON public.rider_information;
CREATE TRIGGER trg_guard_rider_ids
    BEFORE INSERT OR UPDATE OF id_number, aadhaar_number, pan_number ON public.rider_information
    FOR EACH ROW EXECUTE FUNCTION public.rr_guard_rider_ids();

-- Fill last4 for existing rows (the encryption job then encrypts plain ones).
UPDATE public.rider_information
   SET id_number_last4 = CASE WHEN id_number LIKE 'enc1:%' THEN NULLIF(split_part(id_number, ':', 2), '')
                              ELSE NULLIF(right(upper(regexp_replace(id_number, '[^A-Za-z0-9]', '', 'g')), 4), '') END
 WHERE id_number IS NOT NULL;
UPDATE public.rider_information SET aadhaar_number = NULL WHERE aadhaar_number IS NOT NULL AND aadhaar_number NOT LIKE 'enc1:%';
UPDATE public.rider_information SET pan_number = NULL WHERE pan_number IS NOT NULL AND pan_number NOT LIKE 'enc1:%';

COMMIT;
