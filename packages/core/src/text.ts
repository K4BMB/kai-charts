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
}

/**
 * Bottom category labels: straight when every label fits its band, otherwise all rotated by
 * `LABEL_ANGLE` (and cut only past `MAX_ROTATED_WIDTH`), so "ago 2026" or "Combustible" stay
 * readable on a phone instead of becoming "ago 2…".
 */
export function fitBottomLabels(
  categories: readonly string[],
  band: number,
  fontSize = 12,
): BottomLabelFit {
  const fits = categories.every((c) => estimateTextWidth(c, fontSize) <= band - 4);
  if (fits) return { rotate: 0, labels: [...categories], height: fontSize, reachLeft: 0 };
  const labels = categories.map((c) => truncateLabel(c, MAX_ROTATED_WIDTH, fontSize));
  const longest = Math.max(0, ...labels.map((l) => estimateTextWidth(l, fontSize)));
  return {
    rotate: LABEL_ANGLE,
    labels,
    height: longest * ANGLE_SIN + fontSize * ANGLE_COS,
    reachLeft: estimateTextWidth(labels[0] ?? '', fontSize) * ANGLE_COS,
  };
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
