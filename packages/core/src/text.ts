/** Average glyph width relative to the font size (sans-serif, mixed case). */
const GLYPH_RATIO = 0.6;

/** Rough text width in px. SVG text cannot be measured before it is rendered. */
export function estimateTextWidth(text: string, fontSize = 12): number {
  return text.length * fontSize * GLYPH_RATIO;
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
const ANGLE_SIN = Math.sin((Math.abs(LABEL_ANGLE) * Math.PI) / 180);
const ANGLE_COS = Math.cos((Math.abs(LABEL_ANGLE) * Math.PI) / 180);
/** Longest rotated label before it is cut with an ellipsis (the full name stays in `title`). */
const MAX_ROTATED_WIDTH = 120;

/** How the labels of a horizontal category axis (bottom) are drawn. */
export interface BottomLabelFit {
  /** `0` or `LABEL_ANGLE` (labels slant down to the left, ending at their tick). */
  rotate: number;
  labels: string[];
  /** Height the labels take below the axis, in px. */
  height: number;
  /** How far the first label reaches left of its tick, in px (0 when not rotated). */
  reachLeft: number;
  /** Indexes of the labels drawn: all of them, or one of every N on a dense axis. */
  visible: number[];
}

/** Spacing two rotated labels need so their lines do not touch (≈ 24 px at 12 px). */
const rotatedSpacing = (fontSize: number) => (fontSize * 1.15) / ANGLE_SIN;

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
): BottomLabelFit {
  const all = categories.map((_, i) => i);
  const widest = Math.max(0, ...categories.map((c) => estimateTextWidth(c, fontSize)));
  if (widest <= band - 4) {
    return { rotate: 0, labels: [...categories], height: fontSize, reachLeft: 0, visible: all };
  }
  if (band >= rotatedSpacing(fontSize)) {
    const labels = categories.map((c) => truncateLabel(c, MAX_ROTATED_WIDTH, fontSize));
    const longest = Math.max(0, ...labels.map((l) => estimateTextWidth(l, fontSize)));
    return {
      rotate: LABEL_ANGLE,
      labels,
      height: longest * ANGLE_SIN + fontSize * ANGLE_COS,
      reachLeft: estimateTextWidth(labels[0] ?? '', fontSize) * ANGLE_COS,
      visible: all,
    };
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
