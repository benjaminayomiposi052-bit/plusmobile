
-- 1) Realtime: restrict channel subscriptions to user-scoped topics
ALTER TABLE realtime.messages ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Authenticated users subscribe to own topics" ON realtime.messages;
CREATE POLICY "Authenticated users subscribe to own topics"
ON realtime.messages
FOR SELECT
TO authenticated
USING (
  realtime.topic() = ('user:' || auth.uid()::text)
  OR realtime.topic() LIKE 'public:%'
);

-- 2) Posts: allow owners to update their own posts
DROP POLICY IF EXISTS "Users can update their own posts" ON public.posts;
CREATE POLICY "Users can update their own posts"
ON public.posts
FOR UPDATE
TO authenticated
USING (auth.uid() = user_id)
WITH CHECK (auth.uid() = user_id);

-- 3) Storage: allow owners to update their own files in post-audio bucket
DROP POLICY IF EXISTS "Users can update their own post audio" ON storage.objects;
CREATE POLICY "Users can update their own post audio"
ON storage.objects
FOR UPDATE
TO authenticated
USING (bucket_id = 'post-audio' AND (auth.uid())::text = (storage.foldername(name))[1])
WITH CHECK (bucket_id = 'post-audio' AND (auth.uid())::text = (storage.foldername(name))[1]);

-- 4) Lock down SECURITY DEFINER trigger helpers from direct API calls
REVOKE EXECUTE ON FUNCTION public.handle_new_user() FROM anon, authenticated, public;
REVOKE EXECUTE ON FUNCTION public.notify_on_like() FROM anon, authenticated, public;
REVOKE EXECUTE ON FUNCTION public.notify_on_comment() FROM anon, authenticated, public;
REVOKE EXECUTE ON FUNCTION public.notify_on_follow() FROM anon, authenticated, public;
REVOKE EXECUTE ON FUNCTION public.set_updated_at() FROM anon, authenticated, public;
REVOKE EXECUTE ON FUNCTION public.validate_story() FROM anon, authenticated, public;
-- increment_post_plays must remain callable (it enforces auth inside)
