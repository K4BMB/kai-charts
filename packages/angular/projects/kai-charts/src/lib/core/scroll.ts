import { ElementRef, Signal, computed, effect, signal, untracked } from '@angular/core';
import type { ScrollLayout } from 'kai-charts-core';

/** `visibleRangeChange` payload (C20): indexes of the first and last category in view. */
export interface VisibleRange {
  from: number;
  to: number;
}

const DRAG_THRESHOLD = 4;

/**
 * Shared behaviour of the scrollable category axis (C20) for kc-bar-chart and kc-line-chart: start
 * position, fades, drag with pointer, keyboard paging, visible range. The scroller element is read
 * from a signal so the controller works before the view exists (`null` while not scrolling).
 */
export class ScrollController {
  readonly scrollLeft = signal(0);
  readonly moreStart = signal(false);
  readonly moreEnd = signal(false);
  readonly dragging = signal(false);
  /** True right after a drag ended: the click that follows must not count (`barClick`). */
  justDragged = false;
  private lastDataKey: unknown = undefined;
  private lastRange: VisibleRange | null = null;
  private dragStartX = 0;
  private dragStartLeft = 0;
  private dragPointer: number | null = null;

  constructor(
    private readonly scroller: Signal<ElementRef<HTMLElement> | undefined>,
    private readonly scroll: Signal<ScrollLayout | undefined>,
    private readonly centers: Signal<number[]>,
    /** Identity of the data: when it changes the start position is applied again. */
    private readonly dataKey: Signal<unknown>,
    private readonly start: Signal<'start' | 'end'>,
    private readonly onRange: (range: VisibleRange) => void,
  ) {
    effect(() => {
      const el = this.scroller()?.nativeElement;
      const s = this.scroll();
      const key = this.dataKey();
      if (!el || !s) {
        this.lastDataKey = undefined;
        return;
      }
      untracked(() => {
        if (key !== this.lastDataKey) {
          this.lastDataKey = key;
          // After the SVG got its new width.
          requestAnimationFrame(() => {
            if (!el.isConnected) return;
            el.scrollLeft = this.start() === 'end' ? el.scrollWidth : 0;
            this.update(el);
          });
        } else {
          this.update(el);
        }
      });
    });
  }

  /** Index range of the categories whose center is inside the viewport (axis column excluded). */
  readonly visibleRange = computed<VisibleRange | null>(() => {
    const s = this.scroll();
    if (!s) return null;
    const left = this.scrollLeft() + s.axisWidth;
    const right = this.scrollLeft() + s.viewportWidth;
    const centers = this.centers();
    let from = -1;
    let to = -1;
    for (let i = 0; i < centers.length; i++) {
      if (centers[i] >= left && centers[i] <= right) {
        if (from < 0) from = i;
        to = i;
      }
    }
    return from < 0 ? null : { from, to };
  });

  /** Called from the `(scroll)` listener of the scroller. */
  onScroll(event: Event): void {
    this.update(event.currentTarget as HTMLElement);
  }

  update(el: HTMLElement): void {
    const max = el.scrollWidth - el.clientWidth;
    const left = Math.round(el.scrollLeft);
    this.scrollLeft.set(left);
    this.moreStart.set(left > 1);
    this.moreEnd.set(left < max - 1);
    const range = untracked(() => this.visibleRange());
    if (
      range &&
      (!this.lastRange || range.from !== this.lastRange.from || range.to !== this.lastRange.to)
    ) {
      this.lastRange = range;
      this.onRange(range);
    }
  }

  /** Moves one viewport (`dir` −1/1) or to an edge (`'start'`/`'end'`). */
  page(dir: -1 | 1 | 'start' | 'end'): void {
    const el = this.scroller()?.nativeElement;
    const s = this.scroll();
    if (!el || !s) return;
    const step = s.viewportWidth - s.axisWidth;
    const target =
      dir === 'start' ? 0 : dir === 'end' ? el.scrollWidth : el.scrollLeft + dir * step;
    if (typeof el.scrollTo === 'function') el.scrollTo({ left: target, behavior: 'smooth' });
    else el.scrollLeft = target;
  }

  /** Scrolls so the category `index` is fully visible (keyboard focus). */
  reveal(index: number, bandWidth: number): void {
    const el = this.scroller()?.nativeElement;
    const s = this.scroll();
    if (!el || !s) return;
    const center = this.centers()[index];
    if (center === undefined) return;
    const left = center - bandWidth / 2;
    const right = center + bandWidth / 2;
    if (left < el.scrollLeft + s.axisWidth) el.scrollLeft = left - s.axisWidth;
    else if (right > el.scrollLeft + s.viewportWidth) el.scrollLeft = right - s.viewportWidth;
  }

  // Drag with mouse or pen (touch scrolls natively).
  onPointerDown(event: PointerEvent): void {
    if (event.pointerType === 'touch' || event.button !== 0) return;
    const el = event.currentTarget as HTMLElement;
    this.dragPointer = event.pointerId;
    this.dragStartX = event.clientX;
    this.dragStartLeft = el.scrollLeft;
  }

  onPointerMove(event: PointerEvent): void {
    if (this.dragPointer !== event.pointerId) return;
    const el = event.currentTarget as HTMLElement;
    const dx = event.clientX - this.dragStartX;
    if (!this.dragging() && Math.abs(dx) < DRAG_THRESHOLD) return;
    if (!this.dragging()) {
      this.dragging.set(true);
      try {
        el.setPointerCapture(event.pointerId);
      } catch {
        // Synthetic pointers may not be capturable; the drag still works while the pointer is over the scroller.
      }
    }
    el.scrollLeft = this.dragStartLeft - dx;
    event.preventDefault();
  }

  onPointerUp(event: PointerEvent): void {
    if (this.dragPointer !== event.pointerId) return;
    this.dragPointer = null;
    if (this.dragging()) {
      this.dragging.set(false);
      this.justDragged = true;
      // The click of this pointer fires right after pointerup.
      setTimeout(() => (this.justDragged = false), 0);
    }
  }
}
