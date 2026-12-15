import { ElementRef, Signal, afterRenderEffect, inject, signal, untracked } from '@angular/core';
import {
  ChartFontSizes,
  DEFAULT_FONT_SIZES,
  resolveFontSizes,
  sameFontSizes,
} from 'kai-charts-core';

/**
 * Font sizes of the chart as drawn: the host, its first `.kc-tick` and its first `.kc-value`
 * (and that label's box height), read after every render that changes `track()`. The layout reads the signal, so a theme with
 * `--kc-font-size: 13px` or `--kc-tick-font-size: 14px` is laid out with those sizes, never with
 * a fixed 12. Without the kai-charts stylesheet (tests, server) the defaults stay.
 */
export function observeFontSizes(track: () => unknown): Signal<ChartFontSizes> {
  const element = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
  const sizes = signal<ChartFontSizes>(DEFAULT_FONT_SIZES);
  afterRenderEffect(() => {
    track();
    if (typeof getComputedStyle === 'undefined') return;
    // Only with the kai-charts stylesheet applied (it sets this flag on the chart root).
    if (!getComputedStyle(element).getPropertyValue('--kc-measure-fonts').trim()) return;
    const size = (el: Element | null) => (el ? getComputedStyle(el).fontSize : null);
    const value = element.querySelector<SVGGraphicsElement>('text.kc-value');
    const measured = resolveFontSizes(
      size(element),
      size(element.querySelector('.kc-tick')),
      size(value),
      value?.getBBox?.().height,
    );
    if (measured && !sameFontSizes(measured, untracked(sizes))) sizes.set(measured);
  });
  return sizes.asReadonly();
}
