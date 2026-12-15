import { useEffect, type RefObject } from "react";
import { playExclusive } from "@/lib/mediaPlayback";
import { shouldAutoplayVideo } from "@/lib/feedPagination";

export const useVisibleVideoAutoplay = (
  videoRef: RefObject<HTMLVideoElement | null>,
  enabled: boolean,
) => {
  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;

    video.preload = "none";
    if (!enabled || typeof IntersectionObserver === "undefined") {
      video.pause();
      return;
    }

    const observer = new IntersectionObserver(
      ([entry]) => {
        if (shouldAutoplayVideo(entry.intersectionRatio, entry.isIntersecting)) {
          video.muted = true;
          if (video.paused) playExclusive(video).catch(() => {});
        } else {
          video.pause();
        }
      },
      { threshold: [0, 0.6, 1] },
    );
    observer.observe(video);

    return () => {
      observer.disconnect();
      video.pause();
    };
  }, [enabled, videoRef]);
};