import { createValueFormatter } from './format.js';
import { KC_DEFAULT_PALETTE, KC_PALETTE_SIZE } from './palette.js';
import { KC_TEXTS, KcTexts } from './texts.js';
import { Severity, Tone, severityColor, toneColor } from './tone.js';
import { ValueFormat } from './types.js';

/** Status of a subject in the study plan (SCA «Mi avance»). */
export type PensumStatus = 'approved' | 'in-progress' | 'failed' | 'pending' | 'blocked' | 'exempt';

/** Legend / iteration order of the statuses. */
export const PENSUM_STATUSES: readonly PensumStatus[] = [
  'approved',
  'in-progress',
  'failed',
  'pending',
  'blocked',
  'exempt',
];

/** One subject of the curriculum. `semester` is the 0-based column index. */
export interface PensumSubject {
  /** Stable code (`MAT-21215`): key of the tiles, prerequisites and chain. */
  code: string;
  name: string;
  /** 0-based index into `semesters`. Out of range → last column (reported in `outOfRange`). */
  semester: number;
  /** Credit units; `null`/`undefined` hides the credits text and adds nothing to the totals. */
  credits?: number | null;
  status: PensumStatus;
  /** Final grade; `null`/`undefined` hides it. */
  grade?: number | null;
  /** Times the subject was taken; `null`/`undefined` hides it. */
  attempts?: number | null;
  /** Codes that must be approved before this one. Unknown codes are reported, not drawn. */
  prerequisites?: readonly string[];
  /** Anything the consumer wants back in the click event. */
  meta?: unknown;
}

/** Label, colour token and hatch of a status. */
export interface PensumStatusStyle {
  label: string;
  /** Name of the CSS custom property that colours the tile: `--kc-success`. */
  token: string;
  /** `true` draws a repeating-linear-gradient over the tile colour (`--hatched`). */
  hatched?: boolean;
}

export type PensumStatusStyles = Record<PensumStatus, PensumStatusStyle>;

export const DEFAULT_PENSUM_STATUS_STYLES: PensumStatusStyles = {
  approved: { label: 'Aprobada', token: '--kc-success' },
  'in-progress': { label: 'En curso', token: '--kc-color-1' },
  failed: { label: 'Reprobada', token: '--kc-danger' },
  pending: { label: 'Pendiente', token: '--kc-muted' },
  blocked: { label: 'Bloqueada', token: '--kc-muted', hatched: true },
  exempt: { label: 'Exonerada', token: '--kc-success', hatched: true },
};

/** Statuses whose credits count as earned in the footers and totals. */
const EARNED_STATUSES: ReadonlySet<PensumStatus> = new Set<PensumStatus>(['approved', 'exempt']);

/** Texts the pensum writes by itself. */
export type PensumTexts = Pick<
  KcTexts,
  'pensumCredits' | 'pensumAttempts' | 'pensumRequires' | 'pensumUnlocks' | 'pensumFooter'
>;

export interface PensumOptions {
  /** Column headers (`['1.er', '2.º', …]`). Empty → one column per semester found in `subjects`. */
  semesters?: readonly string[] | null;
  subjects?: readonly PensumSubject[] | null;
  /** Partial override of the labels, tokens and hatches, merged over `DEFAULT_PENSUM_STATUS_STYLES`. */
  statusStyles?: Partial<Record<PensumStatus, Partial<PensumStatusStyle>>> | null;
  /** `true` (default) fills `creditsText` and the column `footerText`; `false` leaves them `''`. */
  showCredits?: boolean | null;
  /** Locale of `gradeText` and the credit numbers (default `es-VE`). */
  locale?: string;
  /** Formatter of `gradeText` (default `Intl.NumberFormat` of the locale). */
  format?: ValueFormat;
  texts?: Partial<PensumTexts> | null;
}

export interface PensumTileView {
  subject: PensumSubject;
  /** Position in the original `subjects` (the click event reports it). */
  index: number;
  code: string;
  name: string;
  /** Column the tile is drawn in (after clamping out-of-range semesters). */
  column: number;
  status: PensumStatus;
  /** Status label: `Aprobada`. */
  label: string;
  /** Status token: `--kc-success`. */
  token: string;
  /** CSS colour that resolves without `tokens.css`: `var(--kc-success, #16a34a)`. */
  color: string;
  hatched: boolean;
  credits: number | null;
  /** `4 UC`, or `''` without credits / `showCredits: false`. */
  creditsText: string;
  grade: number | null;
  /** `15`, or `''` without grade. */
  gradeText: string;
  attempts: number | null;
  /** `2 intentos`, or `''` without attempts. */
  attemptsText: string;
  /** Known prerequisite codes (unknown ones go to `PensumLayout.unknownCodes`). */
  prerequisites: string[];
  /** Codes that require this one (direct dependents). */
  dependents: string[];
  /** Tooltip: `name · status · grade · attempts · Requiere: … · Habilita: …`. */
  title: string;
}

export interface PensumColumnView {
  index: number;
  label: string;
  /** Credits of every subject in the column (subjects without credits add 0). */
  credits: number;
  /** Credits of the approved + exempt subjects of the column. */
  approvedCredits: number;
  /** `12 / 16 UC`, or `''` with `showCredits: false`. */
  footerText: string;
  tiles: PensumTileView[];
}

export interface PensumLegendItem {
  status: PensumStatus;
  label: string;
  token: string;
  /** Same resolved colour as the tiles. */
  color: string;
  hatched: boolean;
  count: number;
}

export interface PensumLayout {
  columns: PensumColumnView[];
  /** Every tile, in the order of `subjects`. */
  tiles: PensumTileView[];
  /** Statuses present, in `PENSUM_STATUSES` order, with their subject count. */
  legend: PensumLegendItem[];
  totals: { credits: number; approved: number };
  /** `true` without subjects. */
  empty: boolean;
  /** Prerequisite codes that match no subject (sorted, unique). */
  unknownCodes: string[];
  /** Codes whose `semester` is not a column index (they are drawn in the last column). */
  outOfRange: string[];
}

/** `DEFAULT_PENSUM_STATUS_STYLES` with the keys of `overrides` that are set. */
export function resolvePensumStatusStyles(
  overrides?: Partial<Record<PensumStatus, Partial<PensumStatusStyle>>> | null,
): PensumStatusStyles {
  const merged = { ...DEFAULT_PENSUM_STATUS_STYLES };
  if (!overrides) return merged;
  for (const status of PENSUM_STATUSES) {
    const override = overrides[status];
    if (!override) continue;
    merged[status] = {
      label: override.label ?? merged[status].label,
      token: override.token ?? merged[status].token,
      hatched: override.hatched ?? merged[status].hatched ?? false,
    };
  }
  return merged;
}

const TONES: readonly Exclude<Tone, 'neutral'>[] = ['success', 'warning', 'danger', 'info'];
const SEVERITIES: readonly Severity[] = ['critical', 'attention', 'notice'];
/** Solid grey for the tile of a muted status (`tokens.css` leaves `--kc-muted` to the app). */
const MUTED_FALLBACK = '#94a3b8';

/**
 * CSS colour of a status that resolves without `tokens.css`: `var(--kc-success, #16a34a)`,
 * `var(--kc-color-1, #2563eb)`, `var(--kc-critical, var(--kc-danger, #dc2626))`,
 * `var(--kc-muted, #94a3b8)`; any other token falls back to `currentColor`. A value that is not a
 * custom property name (`#0ea5e9`) is returned as is.
 */
export function pensumStatusColor(
  status: PensumStatus,
  styles: PensumStatusStyles = DEFAULT_PENSUM_STATUS_STYLES,
): string {
  return tokenColor(styles[status]?.token ?? DEFAULT_PENSUM_STATUS_STYLES[status].token);
}

function tokenColor(token: string): string {
  if (!token.startsWith('--')) return token;
  const tone = TONES.find((t) => token === `--kc-${t}`);
  if (tone) return toneColor(tone);
  const severity = SEVERITIES.find((s) => token === `--kc-${s}`);
  if (severity) return severityColor(severity);
  const palette = /^--kc-color-(\d+)$/.exec(token);
  if (palette) {
    const n = Number(palette[1]);
    if (n >= 1 && n <= KC_PALETTE_SIZE) return `var(${token}, ${KC_DEFAULT_PALETTE[n - 1]})`;
  }
  if (token === '--kc-muted') return `var(--kc-muted, ${MUTED_FALLBACK})`;
  return `var(${token}, currentColor)`;
}

/** Columns, tiles, legend and totals of a curriculum grid. */
export function computePensum(options: PensumOptions = {}): PensumLayout {
  const subjects = options.subjects ?? [];
  const styles = resolvePensumStatusStyles(options.statusStyles);
  const showCredits = options.showCredits ?? true;
  const format = createValueFormatter(options.locale ?? 'es-VE', options.format);
  const texts: PensumTexts = {
    pensumCredits: options.texts?.pensumCredits ?? KC_TEXTS.pensumCredits,
    pensumAttempts: options.texts?.pensumAttempts ?? KC_TEXTS.pensumAttempts,
    pensumRequires: options.texts?.pensumRequires ?? KC_TEXTS.pensumRequires,
    pensumUnlocks: options.texts?.pensumUnlocks ?? KC_TEXTS.pensumUnlocks,
    pensumFooter: options.texts?.pensumFooter ?? KC_TEXTS.pensumFooter,
  };

  const labels = resolveColumnLabels(options.semesters ?? [], subjects);
  const columnCount = labels.length;
  const known = new Set(subjects.map((s) => s.code));
  const unknown = new Set<string>();
  const outOfRange: string[] = [];
  const dependents = new Map<string, string[]>();
  for (const subject of subjects) {
    for (const code of subject.prerequisites ?? []) {
      if (!known.has(code)) {
        unknown.add(code);
        continue;
      }
      const list = dependents.get(code) ?? [];
      if (!list.includes(subject.code)) list.push(subject.code);
      dependents.set(code, list);
    }
  }

  const colors = new Map<PensumStatus, string>();
  const colorOf = (status: PensumStatus): string => {
    let color = colors.get(status);
    if (color === undefined) {
      color = pensumStatusColor(status, styles);
      colors.set(status, color);
    }
    return color;
  };

  const tiles: PensumTileView[] = subjects.map((subject, index) => {
    const status: PensumStatus = styles[subject.status] ? subject.status : 'pending';
    const style = styles[status];
    const credits = numberOf(subject.credits);
    const grade = numberOf(subject.grade);
    const attempts = numberOf(subject.attempts);
    const prerequisites = (subject.prerequisites ?? []).filter((code) => known.has(code));
    const deps = dependents.get(subject.code) ?? [];
    const creditsText = showCredits && credits !== null ? texts.pensumCredits(credits) : '';
    const gradeText = grade === null ? '' : format(grade);
    const attemptsText = attempts === null ? '' : texts.pensumAttempts(attempts);
    const inRange =
      Number.isInteger(subject.semester) && subject.semester >= 0 && subject.semester < columnCount;
    if (!inRange) outOfRange.push(subject.code);
    const column = inRange ? subject.semester : Math.max(0, columnCount - 1);
    const title = [
      subject.name,
      style.label,
      gradeText,
      attemptsText,
      prerequisites.length ? texts.pensumRequires(prerequisites.join(', ')) : '',
      deps.length ? texts.pensumUnlocks(deps.join(', ')) : '',
    ]
      .filter(Boolean)
      .join(' · ');
    return {
      subject,
      index,
      code: subject.code,
      name: subject.name,
      column,
      status,
      label: style.label,
      token: style.token,
      color: colorOf(status),
      hatched: style.hatched === true,
      credits,
      creditsText,
      grade,
      gradeText,
      attempts,
      attemptsText,
      prerequisites,
      dependents: deps,
      title,
    };
  });

  const columns: PensumColumnView[] = labels.map((label, index) => ({
    index,
    label,
    credits: 0,
    approvedCredits: 0,
    footerText: '',
    tiles: [],
  }));
  for (const tile of tiles) {
    const column = columns[tile.column];
    if (!column) continue;
    column.tiles.push(tile);
    column.credits += tile.credits ?? 0;
    if (EARNED_STATUSES.has(tile.status)) column.approvedCredits += tile.credits ?? 0;
  }
  let totalCredits = 0;
  let approved = 0;
  for (const column of columns) {
    totalCredits += column.credits;
    approved += column.approvedCredits;
    column.footerText = showCredits
      ? texts.pensumFooter(column.approvedCredits, column.credits)
      : '';
  }

  const counts = new Map<PensumStatus, number>();
  for (const tile of tiles) counts.set(tile.status, (counts.get(tile.status) ?? 0) + 1);
  const legend: PensumLegendItem[] = PENSUM_STATUSES.filter((status) => counts.has(status)).map(
    (status) => ({
      status,
      label: styles[status].label,
      token: styles[status].token,
      color: colorOf(status),
      hatched: styles[status].hatched === true,
      count: counts.get(status) ?? 0,
    }),
  );

  return {
    columns,
    tiles,
    legend,
    totals: { credits: totalCredits, approved },
    empty: subjects.length === 0,
    unknownCodes: [...unknown].sort(),
    outOfRange,
  };
}

/**
 * The code, every prerequisite transitively (upstream) and every subject that requires it
 * transitively (downstream). Cycle-safe. Empty when `code` is not a tile.
 */
export function pensumChain(layout: PensumLayout, code: string | null | undefined): Set<string> {
  const chain = new Set<string>();
  if (code === null || code === undefined) return chain;
  const byCode = new Map(layout.tiles.map((tile) => [tile.code, tile]));
  if (!byCode.has(code)) return chain;
  const walk = (start: string, next: (tile: PensumTileView) => readonly string[]): void => {
    const stack = [start];
    while (stack.length) {
      const current = stack.pop() as string;
      const tile = byCode.get(current);
      if (!tile) continue;
      for (const other of next(tile)) {
        if (chain.has(other)) continue;
        chain.add(other);
        stack.push(other);
      }
    }
  };
  chain.add(code);
  walk(code, (tile) => tile.prerequisites);
  walk(code, (tile) => tile.dependents);
  return chain;
}

export interface PensumCsvOptions {
  /** Labels the `status` column (default `DEFAULT_PENSUM_STATUS_STYLES`). */
  statusStyles?: Partial<Record<PensumStatus, Partial<PensumStatusStyle>>> | null;
  /** When given, the `semester` column carries the header instead of the index. */
  semesters?: readonly string[] | null;
}

/**
 * CSV of the subjects (`code,name,semester,credits,status,grade,attempts,prerequisites`), one line
 * per subject in the given order; prerequisites joined with `; `. RFC 4180 quoting like the data
 * table, `\r\n` line ends; the renderers add the BOM when they download it.
 */
export function pensumCsv(
  subjects: readonly PensumSubject[],
  options: PensumCsvOptions = {},
): string {
  const styles = resolvePensumStatusStyles(options.statusStyles);
  const semesters = options.semesters ?? null;
  const lines = ['code,name,semester,credits,status,grade,attempts,prerequisites'];
  for (const subject of subjects) {
    const semester = semesters?.[subject.semester] ?? String(subject.semester);
    lines.push(
      [
        csvField(subject.code),
        csvField(subject.name),
        csvField(semester),
        numberField(subject.credits),
        csvField(styles[subject.status]?.label ?? subject.status),
        numberField(subject.grade),
        numberField(subject.attempts),
        csvField((subject.prerequisites ?? []).join('; ')),
      ].join(','),
    );
  }
  return lines.join('\r\n') + '\r\n';
}

/** Column labels: the given ones, or `1…n` from the semesters found in the subjects. */
function resolveColumnLabels(
  semesters: readonly string[],
  subjects: readonly PensumSubject[],
): string[] {
  if (semesters.length) return [...semesters];
  let max = -1;
  for (const subject of subjects) {
    if (Number.isInteger(subject.semester) && subject.semester > max) max = subject.semester;
  }
  return Array.from({ length: max + 1 }, (_, i) => String(i + 1));
}

/** A finite number, or `null` (no data). */
function numberOf(value: number | null | undefined): number | null {
  return typeof value === 'number' && Number.isFinite(value) ? value : null;
}

function numberField(value: number | null | undefined): string {
  const n = numberOf(value);
  return n === null ? '' : String(n);
}

/** Same quoting as the data table (`csvField` there is private). */
function csvField(text: string, delimiter: string = ','): string {
  const quote = /["\r\n]/.test(text) || text.includes(delimiter);
  return quote ? `"${text.replace(/"/g, '""')}"` : text;
}
