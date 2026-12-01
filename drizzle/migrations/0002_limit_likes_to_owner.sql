DROP POLICY IF EXISTS "Likes viewable by authenticated users" ON public.post_likes;
CREATE POLICY "Users can view their own likes"
ON public.post_likes
FOR SELECT
TO authenticated
USING (auth.uid() = user_id);