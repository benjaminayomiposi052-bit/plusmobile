-- Storage bucket for generated music
INSERT INTO storage.buckets (id, name, public)
VALUES ('post-audio', 'post-audio', true)
ON CONFLICT (id) DO NOTHING;

-- Public read of audio
CREATE POLICY "Public can read post audio"
ON storage.objects
FOR SELECT
USING (bucket_id = 'post-audio');

-- Authenticated users can upload only into their own folder (uid/<file>)
CREATE POLICY "Users can upload their own post audio"
ON storage.objects
FOR INSERT
TO authenticated
WITH CHECK (
  bucket_id = 'post-audio'
  AND auth.uid()::text = (storage.foldername(name))[1]
);

CREATE POLICY "Users can delete their own post audio"
ON storage.objects
FOR DELETE
TO authenticated
USING (
  bucket_id = 'post-audio'
  AND auth.uid()::text = (storage.foldername(name))[1]
);

-- Posts: add optional audio columns
ALTER TABLE public.posts
  ADD COLUMN IF NOT EXISTS audio_url TEXT,
  ADD COLUMN IF NOT EXISTS audio_prompt TEXT;

-- Allow content to be empty when an audio_url is present
ALTER TABLE public.posts
  ALTER COLUMN content DROP NOT NULL;

ALTER TABLE public.posts
  ADD CONSTRAINT posts_text_or_audio CHECK (
    (content IS NOT NULL AND char_length(trim(content)) > 0)
    OR audio_url IS NOT NULL
  );