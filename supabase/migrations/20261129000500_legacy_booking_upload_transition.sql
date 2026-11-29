-- Temporary compatibility for the cPanel frontend until its encrypted-upload
-- build is published. Old uploads may enter the legacy bucket, but it remains
-- private and browser downloads stay blocked. The encrypted bucket is always
-- server-only. Remove the legacy INSERT allowance after the frontend rollout.
DROP POLICY IF EXISTS "Booking documents server only" ON storage.objects;

CREATE POLICY "Booking documents read server only"
ON storage.objects AS RESTRICTIVE FOR SELECT TO public
USING (bucket_id NOT IN ('booking-documents', 'booking-documents-encrypted'));

CREATE POLICY "Encrypted booking documents insert server only"
ON storage.objects AS RESTRICTIVE FOR INSERT TO public
WITH CHECK (bucket_id <> 'booking-documents-encrypted');

CREATE POLICY "Booking documents update server only"
ON storage.objects AS RESTRICTIVE FOR UPDATE TO public
USING (bucket_id NOT IN ('booking-documents', 'booking-documents-encrypted'))
WITH CHECK (bucket_id NOT IN ('booking-documents', 'booking-documents-encrypted'));

CREATE POLICY "Booking documents delete server only"
ON storage.objects AS RESTRICTIVE FOR DELETE TO public
USING (bucket_id NOT IN ('booking-documents', 'booking-documents-encrypted'));
