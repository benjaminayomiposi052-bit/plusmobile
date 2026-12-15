let activeMedia: HTMLMediaElement | null = null;

export const claimExclusivePlayback = (media: HTMLMediaElement) => {
  if (activeMedia && activeMedia !== media) {
    const previous = activeMedia;
    activeMedia = null;
    previous.pause();
  }
  activeMedia = media;
}

export const playExclusive = (media: HTMLMediaElement) => {
  claimExclusivePlayback(media);
  return media.play();
}

if (typeof document !== "undefined") {
  document.addEventListener(
    "play",
    (event) => {
      const target = event.target;
      if (target instanceof HTMLMediaElement) claimExclusivePlayback(target);
    },
    true,
  );

  document.addEventListener(
    "pause",
    (event) => {
      if (event.target === activeMedia) activeMedia = null;
    },
    true,
  );

  document.addEventListener(
    "ended",
    (event) => {
      if (event.target === activeMedia) activeMedia = null;
    },
    true,
  );
}