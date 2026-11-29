-- New documents are encrypted by the secure-document Edge Function before storage.
-- Existing plaintext objects are made private here; they still require a separate
-- one-time re-encryption migration before they can be called encrypted at rest.
INSERT INTO storage.buckets (id, name, public)
VALUES ('booking-documents-encrypted', 'booking-documents-encrypted', false)
ON CONFLICT (id) DO UPDATE SET public = false;

UPDATE storage.buckets
SET public = false
WHERE id = 'booking-documents';

-- Even if another broad Storage policy exists, browser clients may never read,
-- upload, update, or delete objects in either booking-document bucket.
DROP POLICY IF EXISTS "Booking documents server only" ON storage.objects;
CREATE POLICY "Booking documents server only"
ON storage.objects
AS RESTRICTIVE
FOR ALL
TO public
USING (bucket_id NOT IN ('booking-documents', 'booking-documents-encrypted'))
WITH CHECK (bucket_id NOT IN ('booking-documents', 'booking-documents-encrypted'));
