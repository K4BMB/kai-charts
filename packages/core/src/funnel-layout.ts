import { KC_TEXTS, type KcTexts } from './texts.js';
import type { TooltipRow } from './bar-chart.js';
import { estimateTextWidth, round2, truncateLabel } from './text.js';
import { toneColor, type Tone } from './tone.js';
import type { ValueFormatter } from './types.js';

/** One step of a funnel, in order. */
export interface FunnelStep {
  id?: string;
  label: string;
  /** Count of the step. `0` is data (a minimal bar labelled 0); `null` = no data. */
  value: number | null;
  /** Extra detail shown in the tooltip and read by screen readers. */
  sublabel?: string;
  tone?: Tone;
  /** Custom bar color (wins over `tone`). */
  color?: string;
}

/** `center`: a funnel shape; `start`: bars aligned to the left edge. */
export type FunnelAlign = 'center' | 'start';
export type FunnelDeltaKind = 'up' | 'down' | 'flat';

export interface FunnelLayoutOptions {
  width: number;
  steps: readonly FunnelStep[];
  align?: FunnelAlign;
  /** Share of the first step in each label and the change between steps (default `true`). */
  showConversion?: boolean;
  format: ValueFormatter;
  /** Formatter of ratios (`0.46` → `46 %`). */
  percentFormat: ValueFormatter;
  /** Text of a step without data (default `sin dato`). */
  missingText?: string;
  /** Accessible name parts (default `46% del inicio`, `−12% respecto del anterior`). */
  texts?: Partial<Pick<KcTexts, 'fromStartAria' | 'fromPreviousAria'>>;
  fontSize?: number;
  /** Bar thickness in px (default 30). */
  barHeight?: number;
}

export interface FunnelStepView {
  key: string;
  index: number;
  /** The original step exactly as it was given. */
  step: FunnelStep;
  value: number | null;
  /** `value / first value` (`null` without data or when the first step is 0 or missing). */
  fromStart: number | null;
  /** `value / previous value` (`null` for the first step, without data or from 0). */
  fromPrevious: number | null;
  valueText: string;
  fromStartText: string;
  fromPreviousText: string;
  /** Drawn text (possibly cut with `…`) and the full one (`Label · value · % of the first`). */
  text: string;
  fullText: string;
  /** The text fits inside the bar; otherwise it sits below it. */
  inside: boolean;
  /** Below the bar and too long for one line: the name, then `value · share` (never cut). */
  lines?: string[];
  textX: number;
  textY: number;
  anchor: 'start' | 'middle';
  /** Bar box (zero width for a step without data). */
  x: number;
  y: number;
  w: number;
  h: number;
  color: string;
  missing: boolean;
  ariaLabel: string;
}

/** Change from the previous step, drawn in the gap above a step. */
export interface FunnelDelta {
  key: string;
  /** Index of the step the change leads to. */
  index: number;
  x: number;
  y: number;
  anchor: 'start' | 'middle';
  /** `−4.500 · −4,5 %` (relative to the previous step) or `+12.000 · +26,1 %`. */
  text: string;
  kind: FunnelDeltaKind;
}

export interface FunnelLayout {
  width: number;
  height: number;
  steps: FunnelStepView[];
  deltas: FunnelDelta[];
}

const BAR_HEIGHT = 30;
/** A zero (or tiny) value still gets a visible bar. */
const MIN_BAR = 3;
const INSIDE_PAD = 10;
const ROW_GAP = 8;
const MINUS = '\u2212';

const finite = (value: number | null | undefined): number | null =>
  typeof value === 'number' && Number.isFinite(value) ? Math.max(0, value) : null;

/**
 * Funnel layout: one horizontal bar per step, its width proportional to `value / max` (not to
 * the first step: values may go up, e.g. records that skip steps). The text `Label · value ·
 * % of the first` sits inside the bar when it fits and below it otherwise (narrow screens).
 * Between two steps, the change from the previous one: a loss (`−4.500 · −4,5 %`) or a rise
 * (`+12.000 · +26,1 %`). Height follows the steps; width follows the container.
 */
export function computeFunnelLayout(o: FunnelLayoutOptions): FunnelLayout {
  const fontSize = o.fontSize ?? 12;
  const h = o.barHeight ?? BAR_HEIGHT;
  const center = (o.align ?? 'center') === 'center';
  const showConversion = o.showConversion ?? true;
  const missingText = o.missingText ?? 'sin dato';
  const width = Math.max(0, o.width);
  const plotW = Math.max(1, width - 2);
  const values = o.steps.map((step) => finite(step.value));
  const max = Math.max(0, ...values.filter((v): v is number => v !== null));
  const first = values[0] ?? null;
  const deltaGap = showConversion ? fontSize + 14 : ROW_GAP;
  const anchor = center ? 'middle' : 'start';
  const textOrigin = center ? round2(width / 2) : 1;

  const steps: FunnelStepView[] = [];
  const deltas: FunnelDelta[] = [];
  let y = 1;
  o.steps.forEach((step, i) => {
    const value = values[i];
    const prev = i > 0 ? values[i - 1] : null;
    let deltaText = '';
    if (i > 0) {
      if (showConversion && value !== null && prev !== null) {
        const diff = value - prev;
        const kind: FunnelDeltaKind = diff > 0 ? 'up' : diff < 0 ? 'down' : 'flat';
        const sign = kind === 'up' ? '+' : kind === 'down' ? MINUS : '';
        const share = prev > 0 ? ` · ${sign}${o.percentFormat(Math.abs(diff) / prev)}` : '';
        deltaText = `${sign}${o.format(Math.abs(diff))}${share}`;
        deltas.push({
          key: `d${i}`,
          index: i,
          x: center ? textOrigin : 5,
          y: round2(y + deltaGap / 2),
          anchor,
          text: deltaText,
          kind,
        });
      }
      y += deltaGap;
    }

    const missing = value === null;
    const w = missing ? 0 : max > 0 ? Math.max(MIN_BAR, (value / max) * plotW) : MIN_BAR;
    const x = center ? (width - w) / 2 : 1;
    const fromStart = !missing && first !== null && first > 0 ? value / first : null;
    const fromPrevious = !missing && prev !== null && prev > 0 ? value / prev : null;
    const valueText = missing ? missingText : o.format(value);
    const fromStartText = fromStart === null ? '' : o.percentFormat(fromStart);
    const fromPreviousText = fromPrevious === null ? '' : o.percentFormat(fromPrevious);
    const parts = [step.label, valueText];
    if (showConversion && fromStartText) parts.push(fromStartText);
    const fullText = parts.join(' · ');
    const inside = !missing && estimateTextWidth(fullText, fontSize) + INSIDE_PAD * 2 <= w;

    let textX = textOrigin;
    let textY = y + h / 2;
    let rowH = h;
    if (inside && !center) textX = x + INSIDE_PAD;
    let lines: string[] | undefined;
    if (!missing && !inside) {
      textY = y + h + 4 + fontSize / 2;
      rowH = h + fontSize + 6;
      if (parts.length > 1 && estimateTextWidth(fullText, fontSize) > plotW) {
        lines = [
          truncateLabel(parts[0], plotW, fontSize),
          truncateLabel(parts.slice(1).join(' · '), plotW, fontSize),
        ];
        rowH += Math.round(fontSize * 1.2);
      }
    }
    const text = inside
      ? fullText
      : lines
        ? lines.join(' ')
        : truncateLabel(fullText, plotW, fontSize);

    const aria = [`${step.label}: ${valueText}`];
    if (fromStartText) aria.push((o.texts?.fromStartAria ?? KC_TEXTS.fromStartAria)(fromStartText));
    if (deltaText) aria.push((o.texts?.fromPreviousAria ?? KC_TEXTS.fromPreviousAria)(deltaText));
    const ariaLabel = aria.join(', ') + (step.sublabel ? `. ${step.sublabel}` : '');

    steps.push({
      key: step.id ?? `s${i}`,
      index: i,
      step,
      value,
      fromStart,
      fromPrevious,
      valueText,
      fromStartText,
      fromPreviousText,
      text,
      fullText,
      inside,
      ...(lines ? { lines } : {}),
      textX: round2(textX),
      textY: round2(textY),
      anchor,
      x: round2(x),
      y: round2(y),
      w: round2(w),
      h,
      color: toneColor(step.tone, step.color),
      missing,
      ariaLabel,
    });
    y += rowH;
  });

  return { width, height: round2(y + 1), steps, deltas };
}

/** Tooltip rows of a step: `Valor`, then `Del inicio` and `Del anterior` when they exist. */
export function funnelTooltipRows(
  view: FunnelStepView,
  valueName = KC_TEXTS.valueHeader,
  texts: Partial<Pick<KcTexts, 'fromStartHeader' | 'fromPreviousHeader' | 'detailHeader'>> = {},
): TooltipRow[] {
  const rows: TooltipRow[] = [
    { name: valueName, value: view.valueText, ...(view.missing ? {} : { color: view.color }) },
  ];
  const t = { ...KC_TEXTS, ...texts };
  if (view.fromStartText) rows.push({ name: t.fromStartHeader, value: view.fromStartText });
  if (view.fromPreviousText)
    rows.push({ name: t.fromPreviousHeader, value: view.fromPreviousText });
  if (view.step.sublabel) rows.push({ name: t.detailHeader, value: view.step.sublabel });
  return rows;
}
