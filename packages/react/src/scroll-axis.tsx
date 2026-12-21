import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type KeyboardEvent,
  type PointerEvent as ReactPointerEvent,
  type UIEvent,
} from 'react';
import type { AxisTick, ScrollLayout } from 'kai-charts-core';

/** `onVisibleRangeChange` payload (C20): indexes of the first and last category in view. */
export interface VisibleRange {
  from: number;
  to: number;
}

const DRAG_THRESHOLD = 4;

/** `true` while the document prints (C20): charts drop the scrollable layout. */
export function usePrinting(): boolean {
  const [printing, setPrinting] = useState(false);
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const on = () => setPrinting(true);
    const off = () => setPrinting(false);
    window.addEventListener('beforeprint', on);
    window.addEventListener('afterprint', off);
    const media = typeof window.matchMedia === 'function' ? window.matchMedia('print') : null;
    const onMedia = (e: MediaQueryListEvent) => setPrinting(e.matches);
    media?.addEventListener?.('change', onMedia);
    return () => {
      window.removeEventListener('beforeprint', on);
      window.removeEventListener('afterprint', off);
      media?.removeEventListener?.('change', onMedia);
    };
  }, []);
  return printing;
}

export interface ScrollAxisOptions {
  scroll: ScrollLayout | undefined;
  centers: number[];
  /** Identity of the data: when it changes the start position is applied again. */
  dataKey: unknown;
  start: 'start' | 'end';
  onRange?: (range: VisibleRange) => void;
  /** `data-kc-part` of the focusable items (`bar` / `point`) for the keyboard. */
  itemPart: 'bar' | 'point';
}

/**
 * Shared behaviour of the scrollable category axis (C20) for BarChart and LineChart: start
 * position, fades, drag with pointer, keyboard paging, visible range and tooltip shifting.
 */
export function useScrollAxis(o: ScrollAxisOptions) {
  const scrollerRef = useRef<HTMLDivElement>(null);
  const [scrollLeft, setScrollLeft] = useState(0);
  const [moreStart, setMoreStart] = useState(false);
  const [moreEnd, setMoreEnd] = useState(false);
  const [dragging, setDragging] = useState(false);
  const justDragged = useRef(false);
  const drag = useRef<{ id: number; x: number; left: number } | null>(null);
  const lastRange = useRef<VisibleRange | null>(null);
  const onRangeRef = useRef(o.onRange);
  onRangeRef.current = o.onRange;
  const { scroll, centers } = o;

  const rangeOf = useCallback(
    (left: number): VisibleRange | null => {
      if (!scroll) return null;
      const lo = left + scroll.axisWidth;
      const hi = left + scroll.viewportWidth;
      let from = -1;
      let to = -1;
      for (let i = 0; i < centers.length; i++) {
        if (centers[i] >= lo && centers[i] <= hi) {
          if (from < 0) from = i;
          to = i;
        }
      }
      return from < 0 ? null : { from, to };
    },
    [scroll, centers],
  );

  const update = useCallback(
    (el: HTMLElement) => {
      const max = el.scrollWidth - el.clientWidth;
      const left = Math.round(el.scrollLeft);
      setScrollLeft(left);
      setMoreStart(left > 1);
      setMoreEnd(left < max - 1);
      const range = rangeOf(left);
      const prev = lastRange.current;
      if (range && (!prev || prev.from !== range.from || prev.to !== range.to)) {
        lastRange.current = range;
        onRangeRef.current?.(range);
      }
    },
    [rangeOf],
  );

  // Start position when the data changes; keep it when only the width changes.
  const lastKey = useRef<unknown>(undefined);
  const pendingStart = useRef(false);
  const scrolling = !!scroll;
  useEffect(() => {
    if (!scrolling) {
      lastKey.current = undefined;
      return;
    }
    if (o.dataKey !== lastKey.current) {
      lastKey.current = o.dataKey;
      pendingStart.current = true;
    }
  }, [scrolling, o.dataKey]);
  // After every render while scrolling: apply the pending start position (once the SVG has its
  // width) or refresh the fades and range for the current layout.
  useEffect(() => {
    const el = scrollerRef.current;
    if (!el || !scroll) return;
    if (pendingStart.current) {
      pendingStart.current = false;
      el.scrollLeft = o.start === 'end' ? el.scrollWidth : 0;
    }
    update(el);
  }, [scroll, o.start, update]);

  const visibleRange = useMemo(() => rangeOf(scrollLeft), [rangeOf, scrollLeft]);

  const page = useCallback(
    (dir: -1 | 1 | 'start' | 'end') => {
      const el = scrollerRef.current;
      if (!el || !scroll) return;
      const step = scroll.viewportWidth - scroll.axisWidth;
      const target =
        dir === 'start' ? 0 : dir === 'end' ? el.scrollWidth : el.scrollLeft + dir * step;
      if (typeof el.scrollTo === 'function') el.scrollTo({ left: target, behavior: 'smooth' });
      else el.scrollLeft = target;
    },
    [scroll],
  );

  const reveal = useCallback(
    (index: number, bandWidth: number) => {
      const el = scrollerRef.current;
      if (!el || !scroll) return;
      const center = centers[index];
      if (center === undefined) return;
      const left = center - bandWidth / 2;
      const right = center + bandWidth / 2;
      if (left < el.scrollLeft + scroll.axisWidth) el.scrollLeft = left - scroll.axisWidth;
      else if (right > el.scrollLeft + scroll.viewportWidth)
        el.scrollLeft = right - scroll.viewportWidth;
    },
    [scroll, centers],
  );

  const onScroll = (event: UIEvent<HTMLDivElement>) => update(event.currentTarget);
  const onPointerDown = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (event.pointerType === 'touch' || event.button !== 0) return;
    drag.current = { id: event.pointerId, x: event.clientX, left: event.currentTarget.scrollLeft };
  };
  const onPointerMove = (event: ReactPointerEvent<HTMLDivElement>) => {
    const d = drag.current;
    if (!d || d.id !== event.pointerId) return;
    const dx = event.clientX - d.x;
    if (!dragging && Math.abs(dx) < DRAG_THRESHOLD) return;
    if (!dragging) {
      setDragging(true);
      try {
        event.currentTarget.setPointerCapture?.(event.pointerId);
      } catch {
        // Synthetic pointers may not be capturable; the drag still works over the scroller.
      }
    }
    event.currentTarget.scrollLeft = d.left - dx;
    event.preventDefault();
  };
  const onPointerUp = (event: ReactPointerEvent<HTMLDivElement>) => {
    const d = drag.current;
    if (!d || d.id !== event.pointerId) return;
    drag.current = null;
    if (dragging) {
      setDragging(false);
      justDragged.current = true;
      setTimeout(() => (justDragged.current = false), 0);
    }
  };

  /** Keyboard on the plot: ← → category, PageUp/PageDown viewport, Home/End. */
  const onPlotKeyDown = (event: KeyboardEvent<HTMLDivElement>, bandWidth: number) => {
    if (!scroll) return;
    const target = event.target as Element | null;
    const item = target?.closest<SVGElement>(`[data-kc-part="${o.itemPart}"]`);
    const count = centers.length;
    const focusItem = (categoryIndex: number) => {
      const i = Math.max(0, Math.min(count - 1, categoryIndex));
      reveal(i, bandWidth);
      const series = item?.getAttribute('data-series') ?? '0';
      const svg = event.currentTarget.querySelector('svg');
      const next =
        svg?.querySelector<SVGElement>(
          `[data-kc-part="${o.itemPart}"][data-category="${i}"][data-series="${series}"]`,
        ) ?? svg?.querySelector<SVGElement>(`[data-kc-part="${o.itemPart}"][data-category="${i}"]`);
      next?.focus();
    };
    const current = item ? Number(item.getAttribute('data-category')) : null;
    switch (event.key) {
      case 'ArrowRight':
        if (current !== null) focusItem(current + 1);
        break;
      case 'ArrowLeft':
        if (current !== null) focusItem(current - 1);
        break;
      case 'PageDown':
        page(1);
        if (visibleRange) focusItem(Math.min(count - 1, visibleRange.to + 1));
        break;
      case 'PageUp':
        page(-1);
        if (visibleRange) focusItem(Math.max(0, visibleRange.from - 1));
        break;
      case 'Home':
        page('start');
        focusItem(0);
        break;
      case 'End':
        page('end');
        focusItem(count - 1);
        break;
      default:
        return;
    }
    event.preventDefault();
  };

  return {
    scrollerRef,
    scrollLeft,
    moreStart,
    moreEnd,
    dragging,
    justDragged,
    visibleRange,
    page,
    reveal,
    onScroll,
    onPointerDown,
    onPointerMove,
    onPointerUp,
    onPlotKeyDown,
  };
}

export interface ScrollChromeProps {
  scroll: ScrollLayout;
  height: number;
  valueTicks: AxisTick[];
  buttons: boolean;
  texts: { scrollPrevious: string; scrollNext: string };
  page: (dir: -1 | 1) => void;
}

/** Fixed value axis, fades and optional ‹ › buttons of a scrollable plot (C20). */
export function ScrollChrome({
  scroll,
  height,
  valueTicks,
  buttons,
  texts,
  page,
}: ScrollChromeProps) {
  return (
    <>
      <svg
        data-kc-part="value-axis"
        className="kc-value-axis"
        viewBox={`0 0 ${scroll.axisWidth} ${height}`}
        width={scroll.axisWidth}
        height={height}
        aria-hidden="true"
      >
        {valueTicks.map((t) => (
          <text key={t.key} className="kc-tick" x={t.x} y={t.y} textAnchor={t.anchor}>
            {t.label}
          </text>
        ))}
      </svg>
      <div className="kc-scroll-fade kc-scroll-fade--start" aria-hidden="true" />
      <div className="kc-scroll-fade kc-scroll-fade--end" aria-hidden="true" />
      {buttons && (
        <>
          <button
            type="button"
            data-kc-part="scroll-button"
            className="kc-scroll-button kc-scroll-button--prev"
            aria-label={texts.scrollPrevious}
            onClick={() => page(-1)}
          >
            ‹
          </button>
          <button
            type="button"
            data-kc-part="scroll-button"
            className="kc-scroll-button kc-scroll-button--next"
            aria-label={texts.scrollNext}
            onClick={() => page(1)}
          >
            ›
          </button>
        </>
      )}
    </>
  );
}

/** Class list of the plot box while scrolling. */
export function plotScrollClass(
  scroll: ScrollLayout | undefined,
  moreStart: boolean,
  moreEnd: boolean,
): string {
  if (!scroll) return 'kc-plot';
  return (
    'kc-plot kc-plot--scroll' +
    (moreStart ? ' kc-plot--more-start' : '') +
    (moreEnd ? ' kc-plot--more-end' : '')
  );
}
