import { useEffect, useLayoutEffect, useState, type CSSProperties, type RefObject } from 'react';
import {
  DEFAULT_FONT_SIZES,
  resolveFontSizes,
  sameFontSizes,
  type ChartFontSizes,
} from 'kai-charts-core';

const useIsomorphicLayoutEffect = typeof window === 'undefined' ? useEffect : useLayoutEffect;

/**
 * Font sizes of the chart as drawn: the root, its first `.kc-tick` and its first `.kc-value`
 * (and that label's box height), read after every render. The layout uses them, so a theme with `--kc-font-size: 13px` or
 * `--kc-tick-font-size: 14px` is laid out with those sizes, never with a fixed 12. Without the
 * kai-charts stylesheet (tests, server) the defaults stay. Same rule as the Angular `observeFontSizes`.
 */
export function useFontSizes(ref: RefObject<HTMLElement | null>): ChartFontSizes {
  const [sizes, setSizes] = useState<ChartFontSizes>(DEFAULT_FONT_SIZES);
  useIsomorphicLayoutEffect(() => {
    const element = ref.current;
    if (!element || typeof getComputedStyle === 'undefined') return;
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
    if (measured) setSizes((current) => (sameFontSizes(current, measured) ? current : measured));
  });
  return sizes;
}

/** The root style plus `--kc-tick-font-size` / `--kc-value-font-size` for the sizes given. */
export function fontStyle(
  style: CSSProperties | undefined,
  tick: number | undefined,
  value: number | undefined,
): CSSProperties | undefined {
  if (tick == null && value == null) return style;
  return {
    ...style,
    ...(tick != null ? { '--kc-tick-font-size': `${tick}px` } : {}),
    ...(value != null ? { '--kc-value-font-size': `${value}px` } : {}),
  } as CSSProperties;
}
