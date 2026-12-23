/** Average glyph width relative to the font size (sans-serif, mixed case). */
const GLYPH_RATIO = 0.6;

/** Rough text width in px. SVG text cannot be measured before it is rendered. */
export function estimateTextWidth(text: string, fontSize = 12): number {
  return text.length * fontSize * GLYPH_RATIO;
}

/** Width of a glyph relative to the font size, by character class (sans-serif, ≈ Arial). */
function glyphEm(ch: string): number {
  if (ch === ' ') return 0.28;
  if ("iljíì|!.,:;'’".includes(ch)) return 0.26;
  if ('ftrI()[]-'.includes(ch)) return 0.36;
  if ('mwMW'.includes(ch)) return 0.86;
  if (ch >= '0' && ch <= '9') return 0.56;
  if (ch !== ch.toLowerCase()) return 0.68;
  return 0.55;
}

/**
 * Closer text width in px (per character class, plus 8 % of margin for wider UI fonts). Used where
 * a label is split in lines, so that "Registrados en la estación" fits two lines of a 540 px
 * waterfall; `estimateTextWidth` stays the conservative default of every other decision.
 */
export function measureLabel(text: string, fontSize = 12): number {
  let em = 0;
  for (const ch of text) em += glyphEm(ch);
  return em * fontSize * 1.08;
}

/**
 * Word wrap into at most `maxLines` lines of `maxWidth` px, never cutting a word: `null` when the
 * text needs more lines or a single word is wider than the line.
 */
export function splitLines(
  text: string,
  maxWidth: number,
  fontSize = 12,
  maxLines = 2,
  measure: (text: string, fontSize: number) => number = measureLabel,
): string[] | null {
  const words = text.split(/\s+/).filter(Boolean);
  if (!words.length) return [text];
  const lines: string[] = [];
  let current = '';
  for (const word of words) {
    const candidate = current ? `${current} ${word}` : word;
    if (measure(candidate, fontSize) <= maxWidth) {
      current = candidate;
      continue;
    }
    if (!current || measure(word, fontSize) > maxWidth) return null;
    lines.push(current);
    current = word;
  }
  lines.push(current);
  if (lines.length > maxLines) return null;
  return lines.length === 2 ? balanceTwoLines(words, maxWidth, fontSize, measure) : lines;
}

/** The break between two lines that makes the longer one as short as possible. */
function balanceTwoLines(
  words: readonly string[],
  maxWidth: number,
  fontSize: number,
  measure: (text: string, fontSize: number) => number,
): string[] {
  let best: string[] = [];
  let bestWidth = Infinity;
  for (let i = 1; i < words.length; i++) {
    const first = words.slice(0, i).join(' ');
    const second = words.slice(i).join(' ');
    const width = Math.max(measure(first, fontSize), measure(second, fontSize));
    if (width <= maxWidth && width < bestWidth) {
      best = [first, second];
      bestWidth = width;
    }
  }
  return best;
}

/** Cuts a label at a word boundary with an ellipsis (never in the middle of a word if avoidable). */
export function truncateAtWord(text: string, maxWidth: number, fontSize = 12): string {
  if (measureLabel(text, fontSize) <= maxWidth) return text;
  const words = text.split(/\s+/).filter(Boolean);
  let kept = '';
  for (const word of words) {
    const candidate = kept ? `${kept} ${word}` : word;
    if (measureLabel(`${candidate}…`, fontSize) > maxWidth) break;
    kept = candidate;
  }
  return kept ? `${kept}…` : truncateLabel(text, maxWidth, fontSize);
}

/** Cuts a label with an ellipsis when its estimated width exceeds `maxWidth`. */
export function truncateLabel(text: string, maxWidth: number, fontSize = 12): string {
  // Half a pixel of tolerance: margins are sums of rounded floats (130.39999…), and a label that
  // measures exactly its room must not lose its last character to that noise.
  if (estimateTextWidth(text, fontSize) <= maxWidth + 0.5) return text;
  const maxChars = Math.max(1, Math.floor(maxWidth / (fontSize * GLYPH_RATIO)) - 1);
  return text.slice(0, maxChars).trimEnd() + '…';
}

/** Rounds to 2 decimals to keep SVG attributes short and stable. */
export function round2(value: number): number {
  return Math.round(value * 100) / 100;
}

/** Angle of category labels that do not fit their band (counter-clockwise, degrees). */
export const LABEL_ANGLE = -35;
/** Longest rotated label before it is cut with an ellipsis (the full name stays in `title`). */
const MAX_ROTATED_WIDTH = 120;

/** Sine and cosine of a rotation angle (its absolute value, in degrees). */
function trig(angle: number): { sin: number; cos: number } {
  const rad = (Math.abs(angle) * Math.PI) / 180;
  return { sin: Math.sin(rad), cos: Math.cos(rad) };
}

/**
 * How bottom labels may rotate (R2): `auto` = `LABEL_ANGLE` when they do not fit (default);
 * `0` = never (two lines when possible, else one of every N); `35` / `45` = that angle.
 */
export type LabelRotation = 'auto' | 0 | 35 | 45;

/** How the labels of a horizontal category axis (bottom) are drawn. */
export interface BottomLabelFit {
  /** `0`, `LABEL_ANGLE` or the `rotation` asked for (labels slant down to the left, ending at their tick). */
  rotate: number;
  labels: string[];
  /** Height the labels take below the axis, in px. */
  height: number;
  /** How far the first label reaches left of its tick, in px (0 when not rotated). */
  reachLeft: number;
  /** Indexes of the labels drawn: all of them, or one of every N on a dense axis. */
  visible: number[];
  /** `wrap` mode or `rotation: 0`: the lines of each label (`undefined` for a label drawn in one line). */
  lines?: (string[] | undefined)[];
}

export interface BottomLabelOptions {
  /**
   * Split a label that does not fit in up to two lines (at word boundaries) before rotating it,
   * and rotate in up to two lines instead of cutting it (waterfall step names).
   */
  wrap?: boolean;
  /**
   * `auto` (default): rotate by `LABEL_ANGLE` when the labels do not fit; `0`: never rotate —
   * wrap in two lines when every label fits that way, otherwise draw one of every N; `35` or
   * `45`: rotate by that angle when they do not fit.
   */
  rotation?: LabelRotation;
}

/** Spacing two rotated labels need so their lines do not touch (≈ 24 px at 12 px and 35°). */
const rotatedSpacing = (fontSize: number, sin: number) => (fontSize * 1.15) / sin;

/**
 * Bottom category labels: straight when every label fits its band; otherwise all rotated by
 * `LABEL_ANGLE` (and cut only past `MAX_ROTATED_WIDTH`), so "ago 2026" or "Combustible" stay
 * readable on a phone instead of becoming "ago 2…". When the axis is too dense even for rotated
 * labels (e.g. 90 days), the labels stay straight and only one of every N is drawn, so that no
 * two labels overlap; tooltips and the mirror table keep every category.
 */
export function fitBottomLabels(
  categories: readonly string[],
  band: number,
  fontSize = 12,
  options: BottomLabelOptions = {},
): BottomLabelFit {
  const all = categories.map((_, i) => i);
  const widest = Math.max(0, ...categories.map((c) => estimateTextWidth(c, fontSize)));
  if (widest <= band - 4) {
    return { rotate: 0, labels: [...categories], height: fontSize, reachLeft: 0, visible: all };
  }
  const rotation = options.rotation ?? 'auto';
  const angle = rotation === 'auto' ? LABEL_ANGLE : rotation === 0 ? 0 : -rotation;
  if (options.wrap) {
    const wrapped = wrapBottomLabels(categories, band, fontSize, angle);
    if (wrapped) return wrapped;
  }
  if (angle === 0) {
    // Never rotated: two straight lines when every label fits that way, else one of every N.
    const straight = straightLines(categories, band, fontSize);
    if (straight) return straight;
  } else {
    const { sin, cos } = trig(angle);
    if (band >= rotatedSpacing(fontSize, sin)) {
      const labels = categories.map((c) => truncateLabel(c, MAX_ROTATED_WIDTH, fontSize));
      const longest = Math.max(0, ...labels.map((l) => estimateTextWidth(l, fontSize)));
      return {
        rotate: angle,
        labels,
        height: longest * sin + fontSize * cos,
        reachLeft: estimateTextWidth(labels[0] ?? '', fontSize) * cos,
        visible: all,
      };
    }
  }
  const step = Math.max(1, Math.ceil((widest + 8) / Math.max(band, 0.01)));
  return {
    rotate: 0,
    labels: [...categories],
    height: fontSize,
    reachLeft: 0,
    visible: all.filter((i) => i % step === 0),
  };
}

/** Line height of a label split in lines, relative to the font size (the renderers' `1.2em`). */
export const LINE_HEIGHT = 1.2;

/** Straight labels in up to two lines when every one fits its band that way; `null` otherwise. */
function straightLines(
  categories: readonly string[],
  band: number,
  fontSize: number,
): BottomLabelFit | null {
  const straight = categories.map((c) => splitLines(c, band - 4, fontSize, 2));
  if (!straight.every((l) => l !== null)) return null;
  const twoLines = straight.some((l) => l!.length > 1);
  return {
    rotate: 0,
    labels: [...categories],
    height: fontSize + (twoLines ? LINE_HEIGHT * fontSize : 0),
    reachLeft: 0,
    visible: categories.map((_, i) => i),
    lines: straight.map((l) => (l!.length > 1 ? l! : undefined)),
  };
}

/**
 * `wrap` mode of `fitBottomLabels`: straight in up to two lines when every label fits its band
 * that way; otherwise rotated by `angle` in up to two lines of `MAX_ROTATED_WIDTH` (words are
 * never cut) when the band leaves room for two rotated lines; `null` to fall back to the default
 * rules (always when `angle` is 0 and the straight lines do not fit).
 */
function wrapBottomLabels(
  categories: readonly string[],
  band: number,
  fontSize: number,
  angle: number,
): BottomLabelFit | null {
  const all = categories.map((_, i) => i);
  const straight = straightLines(categories, band, fontSize);
  if (straight) return straight;
  if (angle === 0) return null;
  const { sin, cos } = trig(angle);
  const rotated = categories.map(
    (c) =>
      splitLines(c, MAX_ROTATED_WIDTH, fontSize, 2) ?? [
        truncateLabel(c, MAX_ROTATED_WIDTH, fontSize),
      ],
  );
  const lineCount = Math.max(1, ...rotated.map((l) => l.length));
  // Two rotated lines need the room of a second line between neighbours; without it, one rotated
  // line cut at a word boundary.
  const spacing =
    rotatedSpacing(fontSize, sin) + (lineCount - 1) * ((LINE_HEIGHT * fontSize) / sin);
  if (band < spacing) {
    if (band < rotatedSpacing(fontSize, sin)) return null;
    const labels = categories.map((c) => truncateAtWord(c, MAX_ROTATED_WIDTH, fontSize));
    const longest = Math.max(0, ...labels.map((l) => measureLabel(l, fontSize)));
    return {
      rotate: angle,
      labels,
      height: longest * sin + fontSize * cos,
      reachLeft: measureLabel(labels[0] ?? '', fontSize) * cos,
      visible: all,
      lines: labels.map(() => undefined),
    };
  }
  const longest = Math.max(0, ...rotated.flat().map((l) => measureLabel(l, fontSize)));
  const first = Math.max(0, ...(rotated[0] ?? ['']).map((l) => measureLabel(l, fontSize)));
  return {
    rotate: angle,
    labels: rotated.map((l) => l.join(' ')),
    height: longest * sin + (fontSize + (lineCount - 1) * LINE_HEIGHT * fontSize) * cos,
    reachLeft: first * cos,
    visible: all,
    lines: rotated.map((l) => (l.length > 1 ? l : undefined)),
  };
}

/** Keeps a straight label of `width` px centred on `x` inside `[0, total]`. */
export function clampLabelX(x: number, width: number, total: number): number {
  const half = width / 2;
  if (total <= width) return round2(total / 2);
  return round2(Math.min(Math.max(x, half + 1), total - half - 1));
}

/**
 * Splits a label into at most `maxLines` lines of `maxWidth` px at word boundaries
 * ("Sala Resolutoria" → ["Sala", "Resolutoria"]); what still does not fit is cut with "…".
 */
export function wrapLabel(text: string, maxWidth: number, fontSize = 12, maxLines = 2): string[] {
  if (estimateTextWidth(text, fontSize) <= maxWidth || maxLines <= 1) {
    return [truncateLabel(text, maxWidth, fontSize)];
  }
  const lines: string[] = [];
  let current = '';
  for (const word of text.split(/\s+/).filter(Boolean)) {
    const candidate = current ? `${current} ${word}` : word;
    if (!current || estimateTextWidth(candidate, fontSize) <= maxWidth) current = candidate;
    else {
      lines.push(current);
      current = word;
    }
  }
  if (current) lines.push(current);
  const kept = lines.slice(0, maxLines - 1);
  kept.push(lines.slice(maxLines - 1).join(' '));
  return kept.filter(Boolean).map((line) => truncateLabel(line, maxWidth, fontSize));
}

/**
 * Indexes of the axis ticks whose labels are drawn: one of every N when the labels (of
 * `labelSize` px along the axis) would overlap at `spacing` px apart. Grid lines keep every tick.
 */
export function visibleTickIndexes(count: number, spacing: number, labelSize: number): number[] {
  const step = spacing > 0 ? Math.max(1, Math.ceil((labelSize + 8) / spacing)) : 1;
  const kept: number[] = [];
  for (let i = 0; i < count; i += step) kept.push(i);
  return kept;
}
