import type { Rect } from './bar-layout.js';
import { toneColor, type Tone } from './tone.js';

/** A note on a category: `category` is its label or its index. */
export interface ChartAnnotation {
  category: string | number;
  label: string;
  detail?: string;
  tone?: Tone;
}

/** Height reserved above the plot for the flags (`ANNOTATION_ROOM` px). */
export const ANNOTATION_ROOM = 26;
/** Radius of a flag; its hit area is at least 24 × 24 px (`r` + stroke + the focus ring). */
export const ANNOTATION_RADIUS = 9;

/** One numbered flag per annotated category (several notes share a flag). */
export interface AnnotationFlag {
  key: string;
  /** Category index. */
  index: number;
  /** Category label. */
  category: string;
  /** Center of the flag. */
  x: number;
  y: number;
  r: number;
  /** Thin vertical line across the plot (horizontal bars: across the band, drawn horizontally). */
  line: { x1: number; y1: number; x2: number; y2: number };
  /** `①` style number: the flag number, or the count when several notes share the category. */
  text: string;
  /** Running number of the first note in the flag (1-based). */
  number: number;
  items: ChartAnnotation[];
  color: string;
  /** `9 dic: Falla del lector…` (several: `9 dic: 2 notas — A; B`). */
  ariaLabel: string;
}

export interface AnnotationLayout {
  flags: AnnotationFlag[];
  /** Notes whose category exists in no label and no index (ignored, warned in development). */
  unmatched: ChartAnnotation[];
}

export interface AnnotationLayoutOptions {
  /** Centers of the categories along the category axis (x, or y for horizontal bars). */
  centers: readonly number[];
  plot: Rect;
  /** Horizontal bar chart: the category axis is vertical, flags sit at the left edge. */
  horizontal?: boolean;
  /** `console.warn` of unmatched categories (default: when `process.env.NODE_ENV !== 'production'`). */
  warn?: boolean;
}

/** Index of `category` among `categories`: a number is an index, a string is matched by label. */
export function resolveAnnotationIndex(
  category: string | number,
  categories: readonly string[],
): number | null {
  if (typeof category === 'number') {
    return Number.isInteger(category) && category >= 0 && category < categories.length
      ? category
      : null;
  }
  const i = categories.indexOf(category);
  return i >= 0 ? i : null;
}

/** Flags of `annotations` over `categories`, in category order, numbered from 1. */
export function layoutAnnotations(
  annotations: readonly ChartAnnotation[],
  categories: readonly string[],
  o: AnnotationLayoutOptions,
): AnnotationLayout {
  const byIndex = new Map<number, ChartAnnotation[]>();
  const unmatched: ChartAnnotation[] = [];
  for (const a of annotations) {
    const i = resolveAnnotationIndex(a.category, categories);
    if (i === null) {
      unmatched.push(a);
      continue;
    }
    const list = byIndex.get(i);
    if (list) list.push(a);
    else byIndex.set(i, [a]);
  }
  if (unmatched.length && (o.warn ?? isDevelopment())) {
    console.warn(
      `kai-charts: ${unmatched.length} annotation(s) point to no category: ${unmatched
        .map((a) => JSON.stringify(a.category))
        .join(', ')}`,
    );
  }
  const flags: AnnotationFlag[] = [];
  let number = 1;
  const { plot } = o;
  for (const index of [...byIndex.keys()].sort((a, b) => a - b)) {
    const items = byIndex.get(index)!;
    const center = o.centers[index] ?? 0;
    const text = items.length > 1 ? String(items.length) : String(number);
    const color = toneColor(items[0].tone ?? 'neutral');
    const category = categories[index];
    const ariaLabel =
      items.length === 1
        ? `${category}: ${items[0].label}`
        : `${category}: ${items.length} notas — ${items.map((a) => a.label).join('; ')}`;
    const flag: AnnotationFlag = o.horizontal
      ? {
          key: `a-${index}`,
          index,
          category,
          x: plot.x - ANNOTATION_RADIUS - 2,
          y: center,
          r: ANNOTATION_RADIUS,
          line: { x1: plot.x, y1: center, x2: plot.x + plot.w, y2: center },
          text,
          number,
          items,
          color,
          ariaLabel,
        }
      : {
          key: `a-${index}`,
          index,
          category,
          x: center,
          y: plot.y - ANNOTATION_RADIUS - 3,
          r: ANNOTATION_RADIUS,
          line: { x1: center, y1: plot.y, x2: center, y2: plot.y + plot.h },
          text,
          number,
          items,
          color,
          ariaLabel,
        };
    flags.push(flag);
    number += items.length;
  }
  return { flags, unmatched };
}

/** Lines of the printed list under a chart: `① 9 dic · Falla del lector…`. */
export function annotationListItems(
  flags: readonly AnnotationFlag[],
): {
  key: string;
  number: number;
  category: string;
  label: string;
  detail?: string;
  color: string;
}[] {
  const items: ReturnType<typeof annotationListItems> = [];
  for (const flag of flags) {
    flag.items.forEach((a, i) => {
      items.push({
        key: `${flag.key}-${i}`,
        number: flag.number + i,
        category: flag.category,
        label: a.label,
        ...(a.detail ? { detail: a.detail } : {}),
        color: toneColor(a.tone ?? 'neutral'),
      });
    });
  }
  return items;
}

function isDevelopment(): boolean {
  try {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const env = (globalThis as any).process?.env?.NODE_ENV;
    return env !== 'production';
  } catch {
    return true;
  }
}
