-- Stories table
CREATE TABLE public.stories (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id UUID NOT NULL,
  kind TEXT NOT NULL CHECK (kind IN ('text', 'music')),
  text_content TEXT,
  background TEXT NOT NULL DEFAULT 'warm',
  audio_url TEXT,
  audio_prompt TEXT,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  expires_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT (now() + interval '24 hours')
);

-- Validation trigger (avoid CHECK with now())
CREATE OR REPLACE FUNCTION public.validate_story()
RETURNS TRIGGER
LANGUAGE plpgsql
SET search_path = public
AS $$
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
  END IF;
  RETURN NEW;
END;
$$;

CREATE TRIGGER stories_validate
BEFORE INSERT OR UPDATE ON public.stories
FOR EACH ROW EXECUTE FUNCTION public.validate_story();

-- Index for the rail query
CREATE INDEX idx_stories_active ON public.stories (expires_at DESC, created_at DESC);
CREATE INDEX idx_stories_user ON public.stories (user_id, created_at DESC);

-- RLS
ALTER TABLE public.stories ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Active stories viewable by authenticated users"
ON public.stories
FOR SELECT
TO authenticated
USING (expires_at > now());

CREATE POLICY "Users can create their own stories"
ON public.stories
FOR INSERT
TO authenticated
WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can update their own stories"
ON public.stories
FOR UPDATE
TO authenticated
USING (auth.uid() = user_id);

CREATE POLICY "Users can delete their own stories"
ON public.stories
FOR DELETE
TO authenticated
USING (auth.uid() = user_id);

-- Realtime
ALTER PUBLICATION supabase_realtime ADD TABLE public.stories;