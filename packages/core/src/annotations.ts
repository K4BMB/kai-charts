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
  /** The flag number (1-based, in category order) as drawn: `3`. */
  text: string;
  /** The flag number (1-based, in category order); the list repeats it on every note. */
  number: number;
  /** Position in the `annotations` input of the first note of the flag (what the click emits). */
  firstIndex: number;
  /** Positions in `annotations` of every note of the flag. */
  indices: number[];
  items: ChartAnnotation[];
  /** Color of the most serious tone among the notes (`danger` > `warning` > `info` > `neutral`). */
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
  const byIndex = new Map<number, { items: ChartAnnotation[]; indices: number[] }>();
  const unmatched: ChartAnnotation[] = [];
  annotations.forEach((a, position) => {
    const i = resolveAnnotationIndex(a.category, categories);
    if (i === null) {
      unmatched.push(a);
      return;
    }
    const group = byIndex.get(i);
    if (group) {
      group.items.push(a);
      group.indices.push(position);
    } else byIndex.set(i, { items: [a], indices: [position] });
  });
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
    const { items, indices } = byIndex.get(index)!;
    const center = o.centers[index] ?? 0;
    const text = String(number);
    const color = toneColor(mostSeriousTone(items));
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
          firstIndex: indices[0],
          indices,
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
          firstIndex: indices[0],
          indices,
          items,
          color,
          ariaLabel,
        };
    flags.push(flag);
    number += 1;
  }
  return { flags, unmatched };
}

/**
 * «Nota» column of the mirror table: the notes of each category joined with `; ` (`''` when none).
 * `null` when there is no annotation at all, so the column is not drawn.
 */
export function annotationNotes(
  annotations: readonly ChartAnnotation[] | undefined,
  categories: readonly string[],
): string[] | null {
  if (!annotations?.length) return null;
  const notes: string[][] = categories.map(() => []);
  for (const a of annotations) {
    const i = resolveAnnotationIndex(a.category, categories);
    if (i !== null) notes[i].push(a.label);
  }
  return notes.map((n) => n.join('; '));
}

const TONE_RANK: Record<string, number> = { danger: 3, warning: 2, info: 1, neutral: 0 };

/** The most serious tone among the notes: `danger` > `warning` > `info` > `neutral`. */
export function mostSeriousTone(items: readonly ChartAnnotation[]): Tone {
  let best: Tone = 'neutral';
  for (const a of items) {
    const tone = a.tone ?? 'neutral';
    if ((TONE_RANK[tone] ?? 0) > (TONE_RANK[best] ?? 0)) best = tone;
  }
  return best;
}

/**
 * Lines of the printed list under a chart: `③ 9 dic · Falla del lector…`. Every note repeats the
 * number of its flag, so the reader matches lines and flags; `index` is the position in the
 * `annotations` input.
 */
export function annotationListItems(flags: readonly AnnotationFlag[]): {
  key: string;
  number: number;
  /** Position of the note in the `annotations` input. */
  index: number;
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
        number: flag.number,
        index: flag.indices[i],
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
