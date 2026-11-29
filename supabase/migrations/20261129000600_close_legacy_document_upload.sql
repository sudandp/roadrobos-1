-- The encrypted frontend is live. Block browser uploads to both document
-- buckets; only the service role used by secure-document may write them.
DROP POLICY IF EXISTS "Encrypted booking documents insert server only" ON storage.objects;

CREATE POLICY "Booking documents insert server only"
ON storage.objects AS RESTRICTIVE FOR INSERT TO public
WITH CHECK (bucket_id NOT IN ('booking-documents', 'booking-documents-encrypted'));
