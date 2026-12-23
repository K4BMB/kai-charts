import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type KeyboardEvent,
} from 'react';
import {
  computePensum,
  pensumChain,
  pensumCsv,
  pensumStatusColor,
  resolvePensumStatusStyles,
  type PensumLayout,
  type PensumOptions,
  type PensumSubject,
  type PensumTileView,
  type ValueFormat,
} from 'kai-charts-core';
import { useKaiChartsConfig, useThemedStyle } from './config';
import { downloadCsv } from './download-csv';

/** What `onSubjectClick` reports: the original subject and its index in `subjects`. */
export interface PensumSubjectClickEvent {
  datum: PensumSubject;
  index: number;
}

export interface PensumGridProps {
  /** Column headers (`['1.er', '2.º', …]`). Empty → one column per semester found in `subjects`. */
  semesters?: readonly string[];
  /** Subjects: `{ code, name, semester, credits?, status, grade?, attempts?, prerequisites?, meta? }`. */
  subjects?: readonly PensumSubject[];
  /** Partial override of the status labels, colour tokens and hatches. */
  statusStyles?: PensumOptions['statusStyles'];
  /** `true` (default): «4 UC» on the tiles and «aprobadas / del semestre» in the column footers. */
  showCredits?: boolean;
  /**
   * Code whose prerequisite chain is highlighted (controlled). Hover highlights locally without
   * emitting; a click toggles it through `onHighlightPathChange`.
   */
  highlightPath?: string | null;
  /** Reported on click (toggle): the clicked code, or `null` when it was already highlighted. */
  onHighlightPathChange?: (code: string | null) => void;
  /** Legend with one swatch + label + count per status present (default `true`). */
  showLegend?: boolean;
  /** Empty-state text (defaults to `texts.pensumEmpty`, «Sin materias»). */
  emptyText?: string;
  /** Accessible name of the grid. */
  label?: string;
  /** Replace the columns by skeleton tiles with `aria-busy`. */
  loading?: boolean;
  /** Show a «Descargar CSV» button (`code,name,semester,credits,status,grade,attempts,prerequisites`). */
  csv?: boolean;
  /** File name of the download (`.csv` is appended). Default `pensum`. */
  csvFileName?: string;
  /** Column scrolled into view after mount and marked `--current`. */
  currentSemester?: number | null;
  /** `Intl.NumberFormat` options or a custom `(value) => string` for the grade. */
  gradeFormat?: ValueFormat;
  /** Locale for `Intl` formatting (defaults to the provider config, `es-VE`). */
  locale?: string;
  /** Click, Enter or Space on a tile. */
  onSubjectClick?: (event: PensumSubjectClickEvent) => void;
  /** Extra classes for the root element (which always carries `kc-chart kc-pensum`). */
  className?: string;
  style?: CSSProperties;
}

const SKELETON_COLUMNS = 4;
const SKELETON_TILES = 3;

/**
 * Curriculum status map: semesters as columns, subjects as tiles coloured by status; the
 * prerequisite chain of a tile lights up on hover or click. Columns, tiles, legend and the chain
 * come from `computePensum` / `pensumChain` in `kai-charts-core`; same DOM as the Angular
 * `kc-pensum-grid`.
 *
 * ```tsx
 * <PensumGrid semesters={SEMESTERS} subjects={subjects} currentSemester={3} csv />
 * ```
 */
export function PensumGrid({
  semesters = [],
  subjects = [],
  statusStyles,
  showCredits = true,
  highlightPath = null,
  onHighlightPathChange,
  showLegend = true,
  emptyText,
  label = '',
  loading = false,
  csv = false,
  csvFileName = 'pensum',
  currentSemester = null,
  gradeFormat,
  locale,
  onSubjectClick,
  className,
  style: styleProp,
}: PensumGridProps) {
  const style = useThemedStyle(styleProp);
  const config = useKaiChartsConfig();
  const texts = config.texts;
  const resolvedLocale = locale ?? config.locale;
  const scrollRef = useRef<HTMLDivElement>(null);
  // Hover highlight lives here; the click one is controlled by the host through `highlightPath`.
  const [hovered, setHovered] = useState<string | null>(null);

  const layout = useMemo(
    () =>
      computePensum({
        semesters,
        subjects,
        statusStyles,
        showCredits,
        locale: resolvedLocale,
        format: gradeFormat,
        texts: {
          pensumCredits: texts.pensumCredits,
          pensumAttempts: texts.pensumAttempts,
          pensumRequires: texts.pensumRequires,
          pensumUnlocks: texts.pensumUnlocks,
          pensumFooter: texts.pensumFooter,
        },
      }),
    [semesters, subjects, statusStyles, showCredits, resolvedLocale, gradeFormat, texts],
  );
  const styles = useMemo(() => resolvePensumStatusStyles(statusStyles), [statusStyles]);
  const active = hovered ?? highlightPath;
  const chain = useMemo(() => pensumChain(layout, active), [layout, active]);
  const upstream = useMemo(() => upstreamOf(layout, active), [layout, active]);
  const highlighting = chain.size > 0;

  // Scroll the current semester's column into view once the grid is drawn.
  useEffect(() => {
    if (loading || layout.empty || currentSemester === null || currentSemester === undefined) {
      return;
    }
    const column = scrollRef.current?.querySelector<HTMLElement>(
      `[data-kc-part="column"][data-index="${currentSemester}"]`,
    );
    if (column && typeof column.scrollIntoView === 'function') {
      column.scrollIntoView({ block: 'nearest', inline: 'start' });
    }
    // Only on first render with data (the host scrolls afterwards).
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [loading, layout.empty]);

  const exportCsv = () => {
    downloadCsv(pensumCsv(subjects, { statusStyles, semesters }), csvFileName);
  };
  const select = (tile: PensumTileView, event?: KeyboardEvent<HTMLButtonElement>) => {
    event?.preventDefault();
    onSubjectClick?.({ datum: tile.subject, index: tile.index });
    onHighlightPathChange?.(highlightPath === tile.code ? null : tile.code);
  };
  const onTileKeyDown = (tile: PensumTileView, event: KeyboardEvent<HTMLButtonElement>) => {
    if (event.key === 'Enter' || event.key === ' ') select(tile, event);
  };

  const rootClass = className ? `kc-chart kc-pensum ${className}` : 'kc-chart kc-pensum';
  const showGrid = !loading && !layout.empty;
  const showEmpty = !loading && layout.empty;

  return (
    <div className={rootClass} style={style}>
      {showGrid && (
        <div
          ref={scrollRef}
          data-kc-part="scroll"
          className="kc-pensum__scroll"
          role="group"
          aria-label={label || undefined}
        >
          {layout.columns.map((column) => (
            <div
              key={column.index}
              data-kc-part="column"
              data-index={column.index}
              className={
                column.index === currentSemester
                  ? 'kc-pensum__column kc-pensum__column--current'
                  : 'kc-pensum__column'
              }
            >
              <div data-kc-part="column-header" className="kc-pensum__column-header">
                {column.label}
              </div>
              {column.tiles.map((tile) => {
                const inChain = chain.has(tile.code);
                const isActive = inChain && tile.code === active;
                const classes = ['kc-pensum__tile'];
                if (tile.hatched) classes.push('kc-pensum__tile--hatched');
                if (highlighting && !inChain) classes.push('kc-pensum__tile--dim');
                if (isActive) classes.push('kc-pensum__tile--active');
                else if (inChain) {
                  classes.push(
                    upstream.has(tile.code)
                      ? 'kc-pensum__tile--upstream'
                      : 'kc-pensum__tile--downstream',
                  );
                }
                return (
                  <button
                    key={tile.code}
                    type="button"
                    data-kc-part="tile"
                    data-code={tile.code}
                    data-status={tile.status}
                    className={classes.join(' ')}
                    style={
                      {
                        '--kc-pensum-color': pensumStatusColor(tile.status, styles),
                      } as CSSProperties
                    }
                    title={tile.title}
                    aria-pressed={highlightPath === tile.code}
                    onClick={() => select(tile)}
                    onKeyDown={(event) => onTileKeyDown(tile, event)}
                    onMouseEnter={() => setHovered(tile.code)}
                    onMouseLeave={() => setHovered(null)}
                    onFocus={() => setHovered(tile.code)}
                    onBlur={() => setHovered(null)}
                  >
                    <span data-kc-part="code" className="kc-pensum__code">
                      {tile.code}
                    </span>
                    {tile.gradeText && (
                      <span data-kc-part="grade" className="kc-pensum__grade">
                        {tile.gradeText}
                      </span>
                    )}
                    <span data-kc-part="name" className="kc-pensum__name">
                      {tile.name}
                    </span>
                    {tile.creditsText && (
                      <span data-kc-part="credits" className="kc-pensum__credits">
                        {tile.creditsText}
                      </span>
                    )}
                  </button>
                );
              })}
              {column.footerText && (
                <div data-kc-part="column-footer" className="kc-pensum__column-footer">
                  {column.footerText}
                </div>
              )}
            </div>
          ))}
        </div>
      )}
      {loading && (
        <div
          data-kc-part="loading"
          className="kc-pensum__loading"
          role="status"
          aria-busy="true"
          aria-label={config.loadingText}
        >
          {Array.from({ length: SKELETON_COLUMNS }, (_, c) => (
            <div key={c} className="kc-pensum__skeleton-column" aria-hidden="true">
              {Array.from({ length: SKELETON_TILES }, (_, t) => (
                <div key={t} className="kc-pensum__skeleton" />
              ))}
            </div>
          ))}
        </div>
      )}
      {showEmpty && (
        <p data-kc-part="empty" className="kc-pensum__empty" role="status">
          {emptyText ?? texts.pensumEmpty}
        </p>
      )}
      {showGrid && showLegend && layout.legend.length > 0 && (
        <ul data-kc-part="legend" className="kc-pensum__legend">
          {layout.legend.map((item) => (
            <li
              key={item.status}
              data-kc-part="legend-item"
              data-status={item.status}
              className="kc-pensum__legend-item"
              style={{ '--kc-pensum-color': item.color } as CSSProperties}
            >
              <span
                data-kc-part="legend-marker"
                className={
                  item.hatched
                    ? 'kc-pensum__legend-marker kc-pensum__legend-marker--hatched'
                    : 'kc-pensum__legend-marker'
                }
                aria-hidden="true"
              />
              <span className="kc-pensum__legend-label">{item.label}</span>
              <span className="kc-pensum__legend-count">{item.count}</span>
            </li>
          ))}
        </ul>
      )}
      {!loading && csv && (
        <div className="kc-pensum__actions">
          <button
            type="button"
            data-kc-part="csv"
            className="kc-pensum__csv"
            disabled={subjects.length === 0}
            onClick={exportCsv}
          >
            {texts.pensumCsv}
          </button>
        </div>
      )}
    </div>
  );
}

/**
 * Codes reached from `active` walking prerequisites only (upstream, transitive). Chain members
 * that are not here (nor `active` itself) are downstream (dependents).
 */
function upstreamOf(layout: PensumLayout, active: string | null | undefined): Set<string> {
  const seen = new Set<string>();
  if (!active) return seen;
  const byCode = new Map(layout.tiles.map((tile) => [tile.code, tile]));
  const stack = [active];
  while (stack.length) {
    const tile = byCode.get(stack.pop() as string);
    if (!tile) continue;
    for (const prerequisite of tile.prerequisites) {
      if (!seen.has(prerequisite)) {
        seen.add(prerequisite);
        stack.push(prerequisite);
      }
    }
  }
  return seen;
}
