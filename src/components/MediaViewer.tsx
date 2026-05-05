import { useEffect, useRef, useState, useCallback } from "react";
import { X, ChevronLeft, ChevronRight } from "lucide-react";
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

  useEffect(() => {
    if (!open) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => { document.body.style.overflow = prev; };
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
        if (now - gesture.current.lastTap < 300) {
          // double tap: toggle zoom
          setT((cur) => (cur.scale > 1.01 ? IDENTITY : { scale: 2, x: 0, y: 0 }));
          gesture.current.lastTap = 0;
        } else {
          gesture.current.lastTap = now;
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

  return createPortal(
    <div
      ref={containerRef}
      className="fixed inset-0 z-[100] flex touch-none select-none items-center justify-center bg-black"
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={endPointer}
      onPointerCancel={endPointer}
      onWheel={onWheel}
    >
      <button
        type="button"
        aria-label="Close"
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
              aria-label="Previous"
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
              aria-label="Next"
              onClick={(e) => { e.stopPropagation(); goNext(); }}
              onPointerDown={(e) => e.stopPropagation()}
              className="absolute right-2 top-1/2 z-10 hidden h-11 w-11 -translate-y-1/2 items-center justify-center rounded-full bg-white/15 text-white backdrop-blur-sm hover:bg-white/25 sm:flex"
            >
              <ChevronRight className="h-6 w-6" />
            </button>
          )}
          <div className="absolute bottom-4 left-1/2 z-10 -translate-x-1/2 rounded-full bg-white/15 px-3 py-1 text-xs text-white backdrop-blur-sm">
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
            src={item.url}
            controls
            playsInline
            className="max-h-full max-w-full"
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
    </div>,
    document.body,
  );
};

export default MediaViewer;