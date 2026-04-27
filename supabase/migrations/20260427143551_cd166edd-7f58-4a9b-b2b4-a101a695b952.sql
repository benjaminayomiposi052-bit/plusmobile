-- 1. Allow 'video' as a story kind
ALTER TABLE public.stories DROP CONSTRAINT IF EXISTS stories_kind_check;
ALTER TABLE public.stories
  ADD CONSTRAINT stories_kind_check CHECK (kind IN ('text', 'music', 'video'));

-- 2. Add video_url column
ALTER TABLE public.stories
  ADD COLUMN IF NOT EXISTS video_url TEXT;

-- 3. Update validation trigger to handle video
CREATE OR REPLACE FUNCTION public.validate_story()
RETURNS trigger
LANGUAGE plpgsql
SET search_path TO 'public'
AS $function$
BEGIN
  IF NEW.kind = 'text' THEN
    IF NEW.text_content IS NULL OR length(trim(NEW.text_content)) = 0 THEN
      RAISE EXCEPTION 'Text stories require text content';
    END IF;
    IF length(NEW.text_content) > 280 THEN
      RAISE EXCEPTION 'Text stories must be 280 characters or fewer';
    END IF;
  ELSIF NEW.kind = 'music' THEN
    IF NEW.audio_url IS NULL OR length(trim(NEW.audio_url)) = 0 THEN
      RAISE EXCEPTION 'Music stories require audio_url';
    END IF;
  ELSIF NEW.kind = 'video' THEN
    IF NEW.video_url IS NULL OR length(trim(NEW.video_url)) = 0 THEN
      RAISE EXCEPTION 'Video stories require video_url';
    END IF;
  END IF;
  RETURN NEW;
END;
$function$;

-- 4. Create private bucket for story videos
INSERT INTO storage.buckets (id, name, public)
VALUES ('story-videos', 'story-videos', false)
ON CONFLICT (id) DO NOTHING;

-- 5. Storage policies for story-videos
DROP POLICY IF EXISTS "Authenticated users can read story videos" ON storage.objects;
CREATE POLICY "Authenticated users can read story videos"
ON storage.objects FOR SELECT
TO authenticated
USING (bucket_id = 'story-videos');

DROP POLICY IF EXISTS "Users can upload their own story videos" ON storage.objects;
CREATE POLICY "Users can upload their own story videos"
ON storage.objects FOR INSERT
TO authenticated
WITH CHECK (
  bucket_id = 'story-videos'
  AND auth.uid()::text = (storage.foldername(name))[1]
);

DROP POLICY IF EXISTS "Users can update their own story videos" ON storage.objects;
CREATE POLICY "Users can update their own story videos"
ON storage.objects FOR UPDATE
TO authenticated
USING (
  bucket_id = 'story-videos'
  AND auth.uid()::text = (storage.foldername(name))[1]
);

DROP POLICY IF EXISTS "Users can delete their own story videos" ON storage.objects;
CREATE POLICY "Users can delete their own story videos"
ON storage.objects FOR DELETE
TO authenticated
USING (
  bucket_id = 'story-videos'
  AND auth.uid()::text = (storage.foldername(name))[1]
);