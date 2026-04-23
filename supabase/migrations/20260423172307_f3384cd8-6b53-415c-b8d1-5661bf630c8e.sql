DROP POLICY IF EXISTS "Public can read post audio" ON storage.objects;

CREATE POLICY "Authenticated users can read post audio"
ON storage.objects
FOR SELECT
TO authenticated
USING (bucket_id = 'post-audio');

-- Bucket no longer needs to be public since reads are auth-gated; signed URLs would still work.
UPDATE storage.buckets SET public = false WHERE id = 'post-audio';