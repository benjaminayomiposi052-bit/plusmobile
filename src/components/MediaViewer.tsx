import { useEffect, useRef, useState, useCallback } from "react";
import { X, ChevronLeft, ChevronRight, Play, Pause, Volume2, VolumeX } from "lucide-react";
import { createPortal } from "react-dom";

export interface MediaItem {
  url: string;
  kind: "image" | "video";
}

interface MediaViewerProps {
  items: MediaItem[];
  startIndex?: number;
  open: boolean;
  onClose: () => void;
}

interface Transform {
  scale: number;
  x: number;
  y: number;
}

const IDENTITY: Transform = { scale: 1, x: 0, y: 0 };

const MediaViewer = ({ items, startIndex = 0, open, onClose }: MediaViewerProps) => {
  const [index, setIndex] = useState(startIndex);
  const [t, setT] = useState<Transform>(IDENTITY);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [muted, setMuted] = useState(false);
  const [vProgress, setVProgress] = useState(0);
  const [vDuration, setVDuration] = useState(0);
  const [scrubbing, setScrubbing] = useState(false);
  const closeBtnRef = useRef<HTMLButtonElement | null>(null);
  const previouslyFocused = useRef<HTMLElement | null>(null);

  // pointer / gesture state
  const pointers = useRef<Map<number, { x: number; y: number }>>(new Map());
  const gesture = useRef<{
    startDist: number;
    startScale: number;
    startMid: { x: number; y: number };
    startT: Transform;
    swipeStartX: number;
    swipeStartY: number;
    swiping: boolean;
    swipeDx: number;
    moved: boolean;
    lastTap: number;
  }>({
    startDist: 0,
    startScale: 1,
    startMid: { x: 0, y: 0 },
    startT: IDENTITY,
    swipeStartX: 0,
    swipeStartY: 0,
    swiping: false,
    swipeDx: 0,
    moved: false,
    lastTap: 0,
  });
  const [swipeDx, setSwipeDx] = useState(0);

  useEffect(() => {
    if (open) {
      setIndex(startIndex);
      setT(IDENTITY);
      setSwipeDx(0);
    }
  }, [open, startIndex]);

  // reset video state when index/open changes
  useEffect(() => {
    setVProgress(0);
    setVDuration(0);
    setIsPlaying(false);
  }, [index, open]);

  useEffect(() => {
    if (!open) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => { document.body.style.overflow = prev; };
  }, [open]);

  // Save & restore focus, and move focus into the dialog on open.
  useEffect(() => {
    if (!open) return;
    previouslyFocused.current = (document.activeElement as HTMLElement) ?? null;
    // defer to ensure portal is mounted
    const id = window.setTimeout(() => closeBtnRef.current?.focus(), 0);
    return () => {
      window.clearTimeout(id);
      const el = previouslyFocused.current;
      if (el && typeof el.focus === "function") {
        // restore focus after unmount paint
        window.setTimeout(() => el.focus(), 0);
      }
    };
  }, [open]);

  const goPrev = useCallback(() => {
    setIndex((i) => Math.max(0, i - 1));
    setT(IDENTITY);
  }, []);
  const goNext = useCallback(() => {
    setIndex((i) => Math.min(items.length - 1, i + 1));
    setT(IDENTITY);
  }, [items.length]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
      else if (e.key === "ArrowLeft") goPrev();
      else if (e.key === "ArrowRight") goNext();
      else if (e.key === "Tab") {
        // focus trap within the dialog
        const root = containerRef.current;
        if (!root) return;
        const focusables = root.querySelectorAll<HTMLElement>(
          'button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])'
        );
        const list = Array.from(focusables).filter(
          (el) => !el.hasAttribute("disabled") && el.offsetParent !== null
        );
        if (list.length === 0) {
          e.preventDefault();
          return;
        }
        const first = list[0];
        const last = list[list.length - 1];
        const active = document.activeElement as HTMLElement | null;
        if (e.shiftKey && (active === first || !root.contains(active))) {
          e.preventDefault();
          last.focus();
        } else if (!e.shiftKey && (active === last || !root.contains(active))) {
          e.preventDefault();
          first.focus();
        }
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose, goPrev, goNext]);

  const dist = (a: { x: number; y: number }, b: { x: number; y: number }) =>
    Math.hypot(a.x - b.x, a.y - b.y);
  const mid = (a: { x: number; y: number }, b: { x: number; y: number }) => ({
    x: (a.x + b.x) / 2,
    y: (a.y + b.y) / 2,
  });

  const onPointerDown = (e: React.PointerEvent) => {
    (e.target as Element).setPointerCapture?.(e.pointerId);
    pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    gesture.current.moved = false;

    if (pointers.current.size === 2) {
      const pts = Array.from(pointers.current.values());
      gesture.current.startDist = dist(pts[0], pts[1]);
      gesture.current.startScale = t.scale;
      gesture.current.startMid = mid(pts[0], pts[1]);
      gesture.current.startT = { ...t };
      gesture.current.swiping = false;
    } else if (pointers.current.size === 1) {
      gesture.current.startT = { ...t };
      gesture.current.swipeStartX = e.clientX;
      gesture.current.swipeStartY = e.clientY;
      gesture.current.swiping = t.scale <= 1.01;
      gesture.current.swipeDx = 0;
    }
  };

  const onPointerMove = (e: React.PointerEvent) => {
    if (!pointers.current.has(e.pointerId)) return;
    pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });

    if (pointers.current.size === 2) {
      const pts = Array.from(pointers.current.values());
      const d = dist(pts[0], pts[1]);
      const m = mid(pts[0], pts[1]);
      const newScale = Math.min(5, Math.max(1, gesture.current.startScale * (d / (gesture.current.startDist || 1))));
      const dx = m.x - gesture.current.startMid.x;
      const dy = m.y - gesture.current.startMid.y;
      setT({
        scale: newScale,
        x: gesture.current.startT.x + dx,
        y: gesture.current.startT.y + dy,
      });
      gesture.current.moved = true;
    } else if (pointers.current.size === 1) {
      const dx = e.clientX - gesture.current.swipeStartX;
      const dy = e.clientY - gesture.current.swipeStartY;
      if (Math.abs(dx) + Math.abs(dy) > 4) gesture.current.moved = true;
      if (t.scale > 1.01) {
        // pan
        setT((cur) => ({
          scale: cur.scale,
          x: gesture.current.startT.x + dx,
          y: gesture.current.startT.y + dy,
        }));
      } else if (gesture.current.swiping) {
        gesture.current.swipeDx = dx;
        setSwipeDx(dx);
      }
    }
  };

  const endPointer = (e: React.PointerEvent) => {
    pointers.current.delete(e.pointerId);
    if (pointers.current.size === 0) {
      // tap to close
      if (!gesture.current.moved) {
        const now = Date.now();
        const isVideo = items[index]?.kind === "video";
        if (now - gesture.current.lastTap < 300) {
          // double tap: toggle zoom
          setT((cur) => (cur.scale > 1.01 ? IDENTITY : { scale: 2, x: 0, y: 0 }));
          gesture.current.lastTap = 0;
        } else {
          gesture.current.lastTap = now;
          if (isVideo) {
            // single tap on video toggles play/pause
            const v = videoRef.current;
            if (v) {
              if (v.paused) v.play().catch(() => {});
              else v.pause();
            }
          }
        }
      } else if (gesture.current.swiping && Math.abs(swipeDx) > 80) {
        if (swipeDx > 0 && index > 0) goPrev();
        else if (swipeDx < 0 && index < items.length - 1) goNext();
      }
      gesture.current.swiping = false;
      setSwipeDx(0);
    }
  };

  const onWheel = (e: React.WheelEvent) => {
    if (!e.ctrlKey && !e.metaKey) return;
    e.preventDefault();
    const delta = -e.deltaY * 0.01;
    setT((cur) => ({ ...cur, scale: Math.min(5, Math.max(1, cur.scale + delta)) }));
  };

  if (!open) return null;

  const item = items[index];
  if (!item) return null;

  const fmt = (s: number) => {
    if (!isFinite(s) || s < 0) return "0:00";
    const m = Math.floor(s / 60);
    const ss = Math.floor(s % 60).toString().padStart(2, "0");
    return `${m}:${ss}`;
  };

  const seekFromClientX = (clientX: number, rect: DOMRect) => {
    const v = videoRef.current;
    if (!v || !vDuration) return;
    const ratio = Math.min(1, Math.max(0, (clientX - rect.left) / rect.width));
    v.currentTime = ratio * vDuration;
    setVProgress(v.currentTime);
  };

  return createPortal(
    <div
      ref={containerRef}
      role="dialog"
      aria-modal="true"
      aria-label={item.kind === "video" ? "Video viewer" : "Image viewer"}
      className="fixed inset-0 z-[100] flex touch-none select-none items-center justify-center bg-black"
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={endPointer}
      onPointerCancel={endPointer}
      onWheel={onWheel}
    >
      <button
        ref={closeBtnRef}
        type="button"
        aria-label="Close media viewer"
        onClick={(e) => { e.stopPropagation(); onClose(); }}
        onPointerDown={(e) => e.stopPropagation()}
        className="absolute right-3 top-3 z-10 flex h-10 w-10 items-center justify-center rounded-full bg-white/15 text-white backdrop-blur-sm hover:bg-white/25"
      >
        <X className="h-5 w-5" />
      </button>

      {items.length > 1 && (
        <>
          {index > 0 && (
            <button
              type="button"
              aria-label={`Previous media (${index} of ${items.length})`}
              onClick={(e) => { e.stopPropagation(); goPrev(); }}
              onPointerDown={(e) => e.stopPropagation()}
              className="absolute left-2 top-1/2 z-10 hidden h-11 w-11 -translate-y-1/2 items-center justify-center rounded-full bg-white/15 text-white backdrop-blur-sm hover:bg-white/25 sm:flex"
            >
              <ChevronLeft className="h-6 w-6" />
            </button>
          )}
          {index < items.length - 1 && (
            <button
              type="button"
              aria-label={`Next media (${index + 2} of ${items.length})`}
              onClick={(e) => { e.stopPropagation(); goNext(); }}
              onPointerDown={(e) => e.stopPropagation()}
              className="absolute right-2 top-1/2 z-10 hidden h-11 w-11 -translate-y-1/2 items-center justify-center rounded-full bg-white/15 text-white backdrop-blur-sm hover:bg-white/25 sm:flex"
            >
              <ChevronRight className="h-6 w-6" />
            </button>
          )}
          <div
            aria-live="polite"
            aria-atomic="true"
            className="absolute bottom-4 left-1/2 z-10 -translate-x-1/2 rounded-full bg-white/15 px-3 py-1 text-xs text-white backdrop-blur-sm"
          >
            {index + 1} / {items.length}
          </div>
        </>
      )}

      <div
        className="flex h-full w-full items-center justify-center"
        style={{
          transform: `translate3d(${t.x + swipeDx}px, ${t.y}px, 0) scale(${t.scale})`,
          transition: pointers.current.size === 0 ? "transform 200ms ease" : "none",
          willChange: "transform",
        }}
      >
        {item.kind === "video" ? (
          <video
            ref={videoRef}
            src={item.url}
            playsInline
            muted={muted}
            className="max-h-full max-w-full"
            onPlay={() => setIsPlaying(true)}
            onPause={() => setIsPlaying(false)}
            onEnded={() => setIsPlaying(false)}
            onTimeUpdate={(e) => !scrubbing && setVProgress(e.currentTarget.currentTime)}
            onLoadedMetadata={(e) => setVDuration(e.currentTarget.duration)}
          />
        ) : (
          <img
            src={item.url}
            alt="media"
            draggable={false}
            className="max-h-full max-w-full object-contain"
          />
        )}
      </div>

      {item.kind === "video" && (
        <div
          className="absolute inset-x-0 bottom-0 z-20 flex flex-col gap-2 bg-gradient-to-t from-black/70 to-transparent px-4 pb-4 pt-8 text-white"
          onPointerDown={(e) => e.stopPropagation()}
          onPointerMove={(e) => e.stopPropagation()}
          onPointerUp={(e) => e.stopPropagation()}
        >
          <div
            role="slider"
            aria-label="Seek"
            aria-valuemin={0}
            aria-valuemax={vDuration || 0}
            aria-valuenow={vProgress}
            className="group relative h-6 w-full cursor-pointer"
            onPointerDown={(e) => {
              setScrubbing(true);
              (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
              seekFromClientX(e.clientX, e.currentTarget.getBoundingClientRect());
            }}
            onPointerMove={(e) => {
              if (!scrubbing) return;
              seekFromClientX(e.clientX, e.currentTarget.getBoundingClientRect());
            }}
            onPointerUp={() => setScrubbing(false)}
            onPointerCancel={() => setScrubbing(false)}
          >
            <div className="absolute left-0 right-0 top-1/2 h-1 -translate-y-1/2 overflow-hidden rounded-full bg-white/25">
              <div
                className="h-full rounded-full bg-white"
                style={{ width: `${vDuration ? (vProgress / vDuration) * 100 : 0}%` }}
              />
            </div>
          </div>
          <div className="flex items-center justify-between text-[11px]">
            <div className="flex items-center gap-3">
              <button
                type="button"
                aria-label={isPlaying ? "Pause" : "Play"}
                onClick={() => {
                  const v = videoRef.current;
                  if (!v) return;
                  if (v.paused) v.play().catch(() => {});
                  else v.pause();
                }}
                className="flex h-8 w-8 items-center justify-center rounded-full bg-white/15 hover:bg-white/25"
              >
                {isPlaying ? <Pause className="h-4 w-4" /> : <Play className="ml-0.5 h-4 w-4 fill-current" />}
              </button>
              <button
                type="button"
                aria-label={muted ? "Unmute" : "Mute"}
                onClick={() => setMuted((m) => !m)}
                className="flex h-8 w-8 items-center justify-center rounded-full bg-white/15 hover:bg-white/25"
              >
                {muted ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
              </button>
            </div>
            <span className="tabular-nums opacity-90">
              {fmt(vProgress)} / {fmt(vDuration)}
            </span>
          </div>
        </div>
      )}
    </div>,
    document.body,
  );
};

export default MediaViewer;