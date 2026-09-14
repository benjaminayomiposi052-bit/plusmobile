DROP POLICY IF EXISTS "Authenticated users can read post audio" ON storage.objects;
DROP POLICY IF EXISTS "Authenticated users can read story videos" ON storage.objects;

CREATE POLICY "Read own or shared post audio"
ON storage.objects FOR SELECT TO authenticated
USING (
  bucket_id = 'post-audio'
  AND (
    (auth.uid())::text = (storage.foldername(name))[1]
    OR EXISTS (
      SELECT 1 FROM public.posts p
      WHERE p.audio_url IS NOT NULL AND p.audio_url LIKE '%' || storage.objects.name || '%'
    )
    OR EXISTS (
      SELECT 1 FROM public.posts p
      WHERE p.media_url IS NOT NULL AND p.media_url LIKE '%' || storage.objects.name || '%'
    )
  )
);

CREATE POLICY "Read own or shared story videos"
ON storage.objects FOR SELECT TO authenticated
USING (
  bucket_id = 'story-videos'
  AND (
    (auth.uid())::text = (storage.foldername(name))[1]
    OR EXISTS (
      SELECT 1 FROM public.stories s
      WHERE s.expires_at > now()
        AND (
          (s.video_url IS NOT NULL AND s.video_url LIKE '%' || storage.objects.name || '%')
          OR (s.audio_url IS NOT NULL AND s.audio_url LIKE '%' || storage.objects.name || '%')
        )
    )
    OR EXISTS (
      SELECT 1 FROM public.posts p
      WHERE p.media_url IS NOT NULL AND p.media_url LIKE '%' || storage.objects.name || '%'
    )
  )
);