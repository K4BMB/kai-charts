import { createValueFormatter } from './format.js';
import { KC_TEXTS, KcTexts } from './texts.js';
import { Severity, severityToken } from './tone.js';
import { ValueFormat } from './types.js';

/** One alert of a prioritised feed (SCA / JEMA «Alertas de hoy»). */
export interface AlertItem {
  /** Stable id for events and keys. */
  id: string;
  severity: Severity;
  title: string;
  /** Why the alert exists (muted line under the title). */
  why?: string;
  /** Who acts on it (small caps). */
  who?: string;
  /** Number of cases; `null`/`undefined` hides the badge. */
  count?: number | null;
  /** When set, the whole row is a link (router-agnostic: the renderer builds it). */
  href?: string;
  /** Anything the consumer wants back in the select event. */
  meta?: unknown;
}

/** Label and colour token of each severity. */
export interface AlertSeverity {
  label: string;
  /** Name of the CSS custom property that colours the row: `--kc-critical`. */
  token: string;
}

export type AlertSeverities = Record<Severity, AlertSeverity>;

export const DEFAULT_ALERT_SEVERITIES: AlertSeverities = {
  critical: { label: 'Crítica', token: severityToken('critical') },
  attention: { label: 'Atención', token: severityToken('attention') },
  notice: { label: 'Aviso', token: severityToken('notice') },
};

export type AlertSort = 'none' | 'severity';

export interface AlertListOptions {
  /** `'none'` (default) keeps the presenter order; `'severity'` is a stable critical → attention → notice. */
  sort?: AlertSort | null;
  /** Show the first N rows; the rest count as `hidden`. `null`/`undefined`/0 shows every row. */
  limit?: number | null;
  /** Partial override of the labels and tokens, merged over `DEFAULT_ALERT_SEVERITIES`. */
  severities?: Partial<Record<Severity, Partial<AlertSeverity>>> | null;
  /** Locale of `countText` (default `es-VE`). */
  locale?: string;
  /** Formatter of `countText` (default `Intl.NumberFormat` of the locale). */
  format?: ValueFormat;
  /** Texts of `countLabel` (`alertsCount`). */
  texts?: Partial<Pick<KcTexts, 'alertsCount'>> | null;
}

export interface AlertItemView {
  item: AlertItem;
  /** Position in the original `items` (the select event reports it). */
  index: number;
  id: string;
  severity: Severity;
  /** Severity label: `Crítica`. */
  label: string;
  /** Severity token: `--kc-critical`. The renderer sets `--kc-alert-color: var(<token>)` inline. */
  token: string;
  title: string;
  why?: string;
  who?: string;
  count: number | null;
  /** `count` formatted with the locale, or `''` without count. */
  countText: string;
  /** Accessible text of the badge: `28 casos`, or `''` without count. */
  countLabel: string;
  href?: string;
}

export interface AlertListView {
  /** The rows to draw (after sort and limit). */
  items: AlertItemView[];
  /** Rows cut by `limit`. */
  hidden: number;
  /** Rows received. */
  total: number;
}

const SEVERITY_RANK: Record<Severity, number> = { critical: 0, attention: 1, notice: 2 };

/** `DEFAULT_ALERT_SEVERITIES` with the keys of `overrides` that are set. */
export function resolveAlertSeverities(
  overrides?: Partial<Record<Severity, Partial<AlertSeverity>>> | null,
): AlertSeverities {
  const merged = { ...DEFAULT_ALERT_SEVERITIES };
  if (!overrides) return merged;
  for (const severity of Object.keys(SEVERITY_RANK) as Severity[]) {
    const override = overrides[severity];
    if (!override) continue;
    merged[severity] = {
      label: override.label ?? merged[severity].label,
      token: override.token ?? merged[severity].token,
    };
  }
  return merged;
}

/** Sorts, limits and resolves the rows of an alert list. */
export function computeAlertList(
  items: readonly AlertItem[],
  options: AlertListOptions = {},
): AlertListView {
  const severities = resolveAlertSeverities(options.severities);
  const format = createValueFormatter(options.locale ?? 'es-VE', options.format);
  const countLabelOf = options.texts?.alertsCount ?? KC_TEXTS.alertsCount;
  const indexed = items.map((item, index) => ({ item, index }));
  if (options.sort === 'severity') {
    // `Array.prototype.sort` is stable: equal severities keep the original order.
    indexed.sort((a, b) => rankOf(a.item.severity) - rankOf(b.item.severity));
  }
  const limit = options.limit ?? null;
  const shown = limit !== null && limit > 0 ? indexed.slice(0, limit) : indexed;
  return {
    items: shown.map(({ item, index }) => {
      const severity = severities[item.severity] ?? severities.notice;
      const count = countOf(item.count);
      const countText = count === null ? '' : format(count);
      return {
        item,
        index,
        id: item.id,
        severity: item.severity,
        label: severity.label,
        token: severity.token,
        title: item.title,
        why: item.why,
        who: item.who,
        count,
        countText,
        countLabel: count === null ? '' : countLabelOf(count, countText),
        href: item.href,
      };
    }),
    hidden: indexed.length - shown.length,
    total: items.length,
  };
}

/**
 * CSV of an alert list (`title,severity,count,who`), one line per row in the order of the view
 * (sort applied, `limit` ignored when `items` are given: the export carries every alert). RFC 4180
 * quoting like the data table, `\r\n` line ends; the renderers add the BOM when they download it.
 */
export function alertListCsv(
  source: AlertListView | readonly AlertItem[],
  options: Pick<AlertListOptions, 'sort' | 'severities'> = {},
): string {
  const view = Array.isArray(source)
    ? computeAlertList(source as readonly AlertItem[], { ...options, limit: null })
    : (source as AlertListView);
  const lines = ['title,severity,count,who'];
  for (const row of view.items) {
    lines.push(
      [
        csvField(row.title),
        csvField(row.label),
        row.count === null ? '' : String(row.count),
        csvField(row.who ?? ''),
      ].join(','),
    );
  }
  return lines.join('\r\n') + '\r\n';
}

function rankOf(severity: Severity): number {
  return SEVERITY_RANK[severity] ?? SEVERITY_RANK.notice;
}

/** A finite count, or `null` (no data). */
function countOf(count: number | null | undefined): number | null {
  return typeof count === 'number' && Number.isFinite(count) ? count : null;
}

/** Same quoting as the data table (`csvField` there is private). */
function csvField(text: string, delimiter: string = ','): string {
  const quote = /["\r\n]/.test(text) || text.includes(delimiter);
  return quote ? `"${text.replace(/"/g, '""')}"` : text;
}
