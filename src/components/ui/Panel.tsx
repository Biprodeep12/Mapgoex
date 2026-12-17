import { useCallback, useEffect, useRef, useState } from "react";

export type Snap = "peek" | "half" | "full";

interface PanelProps {
  children: React.ReactNode;
  /** Stays visible above the scrolling body; on phones it is also the drag handle. */
  header?: React.ReactNode;
  footer?: React.ReactNode;
  snap?: Snap;
  onSnapChange?: (snap: Snap) => void;
  /** Height of the collapsed sheet on phones, in px. */
  peek?: number;
}

/** Room kept clear above the sheet on phones (search bar) and below it (tab bar). */
const TOP_GAP = 84;
export const TAB_BAR = 64;

/**
 * The app's content column: docked to the left of the map under the header on wide
 * screens, and a draggable bottom sheet (peek / half / full) above the tab bar on phones.
 */
export function Panel({ children, header, footer, snap: controlled, onSnapChange, peek = 148 }: PanelProps) {
  const [inner, setInner] = useState<Snap>("half");
  const snap = controlled ?? inner;
  const [viewport, setViewport] = useState(800);
  const [dragHeight, setDragHeight] = useState<number | null>(null);
  const drag = useRef<{ startY: number; startHeight: number; moved: boolean } | null>(null);

  useEffect(() => {
    const update = () => setViewport(window.innerHeight);
    update();
    window.addEventListener("resize", update);
    return () => window.removeEventListener("resize", update);
  }, []);

  const usable = viewport - TAB_BAR;
  const heights: Record<Snap, number> = {
    peek: Math.min(peek, usable - TOP_GAP),
    half: Math.round(usable * 0.5),
    full: usable - TOP_GAP,
  };
  const height = dragHeight ?? heights[snap];

  const setSnap = useCallback(
    (next: Snap) => {
      setInner(next);
      onSnapChange?.(next);
    },
    [onSnapChange],
  );

  const onPointerDown = (e: React.PointerEvent) => {
    if (window.innerWidth >= 768) return;
    if ((e.target as HTMLElement).closest("button, a, input, select, textarea")) return;
    drag.current = { startY: e.clientY, startHeight: height, moved: false };
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
  };
  const onPointerMove = (e: React.PointerEvent) => {
    if (!drag.current) return;
    const delta = drag.current.startY - e.clientY;
    if (Math.abs(delta) > 4) drag.current.moved = true;
    if (drag.current.moved) setDragHeight(Math.max(heights.peek, Math.min(heights.full, drag.current.startHeight + delta)));
  };
  const onPointerUp = () => {
    const state = drag.current;
    drag.current = null;
    if (!state) return;
    if (!state.moved) {
      // A tap on the handle steps the sheet up, or back down from full.
      setSnap(snap === "peek" ? "half" : snap === "half" ? "full" : "half");
    } else if (dragHeight !== null) {
      const nearest = (Object.keys(heights) as Snap[]).reduce((best, key) =>
        Math.abs(heights[key] - dragHeight) < Math.abs(heights[best] - dragHeight) ? key : best,
      );
      setSnap(nearest);
    }
    setDragHeight(null);
  };

  return (
    <section
      style={{ height }}
      className={`fixed inset-x-0 bottom-16 z-20 flex flex-col overflow-hidden rounded-t-3xl bg-white shadow-[0_-6px_24px_rgb(0_0_0/0.12)] md:inset-x-auto md:bottom-4 md:left-4 md:top-[88px] md:h-auto! md:w-[460px] md:rounded-xl md:shadow-[0_2px_10px_rgb(0_0_0/0.08)] ${
        dragHeight === null ? "transition-[height] duration-300 ease-out" : ""
      }`}
    >
      <div
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerUp}
        className="shrink-0 touch-none select-none md:touch-auto md:select-auto"
      >
        <div className="flex justify-center pb-1 pt-2.5 md:hidden" aria-hidden>
          <span className="h-1 w-10 rounded-full bg-ink-300" />
        </div>
        {header}
      </div>
      <div className="scroll-thin min-h-0 flex-1 overflow-y-auto">{children}</div>
      {footer && <div className="shrink-0 border-t border-ink-100 bg-white px-6 py-4">{footer}</div>}
    </section>
  );
}
