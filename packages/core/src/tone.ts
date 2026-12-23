import { seriesColor } from './palette.js';

/** Semantic tone used by trends, progress bars and status chips. */
export type Tone = 'success' | 'warning' | 'danger' | 'info' | 'neutral';

const TONE_FALLBACK: Record<Exclude<Tone, 'neutral'>, string> = {
  success: '#16a34a',
  warning: '#f59e0b',
  danger: '#dc2626',
  info: '#0ea5e9',
};

/**
 * CSS color for a tone: `var(--kc-<tone>, fallback)` so the app theme wins. A custom color
 * takes precedence; `neutral` maps to the first palette color.
 */
export function toneColor(tone: Tone = 'neutral', custom?: string): string {
  if (custom) return custom;
  if (tone === 'neutral') return seriesColor(0);
  return `var(--kc-${tone}, ${TONE_FALLBACK[tone]})`;
}

/** Severity of an alert (academic dashboards): mapped to the `--kc-critical/attention/notice` tokens. */
export type Severity = 'critical' | 'attention' | 'notice';

/** The tone each severity token falls back to (`--kc-critical` = `--kc-danger`, …). */
export const SEVERITY_TONE: Record<Severity, Exclude<Tone, 'neutral'>> = {
  critical: 'danger',
  attention: 'warning',
  notice: 'info',
};

/** Name of the CSS token of a severity: `--kc-critical`, `--kc-attention`, `--kc-notice`. */
export function severityToken(severity: Severity): `--kc-${Severity}` {
  return `--kc-${severity}`;
}

/**
 * CSS color of a severity: `var(--kc-critical, var(--kc-danger, #dc2626))`, so an app that only
 * sets the tones still gets the right color. A custom color takes precedence.
 */
export function severityColor(severity: Severity, custom?: string): string {
  if (custom) return custom;
  const tone = SEVERITY_TONE[severity];
  return `var(${severityToken(severity)}, var(--kc-${tone}, ${TONE_FALLBACK[tone]}))`;
}

export function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

/** Colors of signed amounts: `--kc-positive` / `--kc-negative` (default success / danger). */
export const SIGN_COLORS = {
  positive: 'var(--kc-positive, var(--kc-success, #16a34a))',
  negative: 'var(--kc-negative, var(--kc-danger, #dc2626))',
} as const;
