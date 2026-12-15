export const FEED_PAGE_SIZE = 10;
export const WATCH_PAGE_SIZE = 6;
export const AUTOPLAY_VISIBILITY_THRESHOLD = 0.6;

export const shouldAutoplayVideo = (intersectionRatio: number, isIntersecting: boolean) =>
  isIntersecting && intersectionRatio >= AUTOPLAY_VISIBILITY_THRESHOLD;