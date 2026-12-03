DROP POLICY IF EXISTS "Follows are viewable by authenticated users" ON public.follows;
CREATE POLICY "Follows visible to participants"
ON public.follows
FOR SELECT
TO authenticated
USING (auth.uid() = follower_id OR auth.uid() = following_id);

DROP POLICY IF EXISTS "Listings viewable by everyone" ON public.marketplace_listings;
CREATE POLICY "Users view own listings"
ON public.marketplace_listings
FOR SELECT
TO authenticated
USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "RSVPs viewable by everyone" ON public.event_rsvps;
CREATE POLICY "RSVP owners and event hosts can view RSVPs"
ON public.event_rsvps
FOR SELECT
TO authenticated
USING (
  auth.uid() = user_id
  OR EXISTS (
    SELECT 1
    FROM public.events
    WHERE events.id = event_rsvps.event_id
      AND events.host_id = auth.uid()
  )
);

DROP POLICY IF EXISTS "Comments viewable by authenticated users" ON public.post_comments;
CREATE POLICY "Comment authors and post owners can view comments"
ON public.post_comments
FOR SELECT
TO authenticated
USING (
  auth.uid() = user_id
  OR EXISTS (
    SELECT 1
    FROM public.posts
    WHERE posts.id = post_comments.post_id
      AND posts.user_id = auth.uid()
  )
);