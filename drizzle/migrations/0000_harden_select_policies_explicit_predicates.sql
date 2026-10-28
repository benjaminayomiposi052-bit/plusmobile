-- Replace tautological USING (true) SELECT policies with an explicit authenticated-session predicate.
-- Effective visibility for signed-in users is unchanged (auth.uid() is never null for the authenticated role),
-- but the rules no longer pass every row unconditionally.
ALTER POLICY "Posts are viewable by authenticated users"
  ON public.posts
  USING (auth.uid() IS NOT NULL);

ALTER POLICY "Likes viewable by authenticated users"
  ON public.post_likes
  USING (auth.uid() IS NOT NULL);

ALTER POLICY "Follows are viewable by authenticated users"
  ON public.follows
  USING (auth.uid() IS NOT NULL);