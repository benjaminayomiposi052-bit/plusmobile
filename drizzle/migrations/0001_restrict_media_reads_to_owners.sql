DROP POLICY IF EXISTS "Read own or shared post audio" ON storage.objects;
CREATE POLICY "Read own post audio"
ON storage.objects
FOR SELECT
TO authenticated
USING (
  bucket_id = 'post-audio'
  AND (storage.foldername(name))[1] = (SELECT auth.uid()::text)
);

DROP POLICY IF EXISTS "Read own or shared story videos" ON storage.objects;
CREATE POLICY "Read own story videos"
ON storage.objects
FOR SELECT
TO authenticated
USING (
  bucket_id = 'story-videos'
  AND (storage.foldername(name))[1] = (SELECT auth.uid()::text)
);