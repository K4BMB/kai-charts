import { useMemo, useState, type CSSProperties, type KeyboardEvent, type ReactNode } from 'react';
import {
  severityColor,
  severityToken,
  type AlertItem,
  type AlertItemView,
  type AlertListOptions,
  type AlertSort,
  alertListCsv,
  computeAlertList,
  type ValueFormat,
} from 'kai-charts-core';
import { useKaiChartsConfig, useThemedStyle } from './config';
import { downloadCsv } from './download-csv';

/** What `onSelect` reports: the original item and its index in `items`. */
export interface AlertSelectEvent {
  datum: AlertItem;
  index: number;
}

export interface AlertListProps {
  /** Alerts: `{ id, severity, title, why?, who?, count?, href?, meta? }`. */
  items?: readonly AlertItem[];
  /** `'none'` (default) keeps the order of `items`; `'severity'` is critical → attention → notice. */
  sort?: AlertSort;
  /** Partial override of the severity labels and colour tokens. */
  severities?: AlertListOptions['severities'];
  /** Show the first N rows and a «Ver todas (M)» button for the rest. `null`/0 shows every row. */
  limit?: number | null;
  /** Empty-state text (defaults to `texts.alertsEmpty`, «Sin alertas»). */
  emptyText?: string;
  /** Accessible name of the list. */
  label?: string;
  /** Replace the rows by three skeleton rows with `aria-busy`. */
  loading?: boolean;
  /** Whether the rows hidden by `limit` are shown. Omit it to let the button toggle internally. */
  showAll?: boolean;
  /** Reported when the «Ver todas» / «Ver menos» button is pressed. */
  onShowAllChange?: (showAll: boolean) => void;
  /** Show a «Descargar CSV» button (`title,severity,count,who`, every row, sort applied). */
  csv?: boolean;
  /** File name of the download (`.csv` is appended). Default `alertas`. */
  csvFileName?: string;
  /** `Intl.NumberFormat` options or a custom `(value) => string` for the count badge. */
  countFormat?: ValueFormat;
  /** Locale for `Intl` formatting (defaults to the provider config, `es-VE`). */
  locale?: string;
  /** Click, Enter or Space on a row WITHOUT `href` (rows with `href` are plain links). */
  onSelect?: (event: AlertSelectEvent) => void;
  /**
   * Builds the link of a row with `href` (router links). The returned element replaces the
   * default `<a href>` and must keep `display: contents` so the row grid keeps its layout.
   */
  renderLink?: (item: AlertItem, children: ReactNode) => ReactNode;
  /** Icon of a row (default: a filled dot in the severity colour). */
  renderIcon?: (item: AlertItem) => ReactNode;
  /** Extra classes for the root element (which always carries `kc-chart kc-alert-list`). */
  className?: string;
  style?: CSSProperties;
}

const SKELETON_ROWS = 3;

/**
 * Prioritised alert feed: severity border and icon, title, why, who and a count badge per row;
 * `limit` + «Ver todas», CSV export. Sorting, limiting and labels come from `computeAlertList`
 * in `kai-charts-core`; same DOM as the Angular `kc-alert-list`.
 *
 * ```tsx
 * <AlertList items={alerts} limit={3} csv onSelect={({ datum }) => open(datum)} />
 * ```
 */
export function AlertList({
  items = [],
  sort = 'none',
  severities,
  limit = null,
  emptyText,
  label = '',
  loading = false,
  showAll: showAllProp,
  onShowAllChange,
  csv = false,
  csvFileName = 'alertas',
  countFormat,
  locale,
  onSelect,
  renderLink,
  renderIcon,
  className,
  style: styleProp,
}: AlertListProps) {
  const style = useThemedStyle(styleProp);
  const config = useKaiChartsConfig();
  const texts = config.texts;
  const resolvedLocale = locale ?? config.locale;
  // Uncontrolled unless `showAll` is given (then the host decides on `onShowAllChange`).
  const [internalShowAll, setInternalShowAll] = useState(false);
  const showAll = showAllProp ?? internalShowAll;
  const limitActive = limit !== null && limit !== undefined && limit > 0 && items.length > limit;
  const view = useMemo(
    () =>
      computeAlertList(items, {
        sort,
        limit: showAll ? null : limit,
        severities,
        locale: resolvedLocale,
        format: countFormat,
        texts: { alertsCount: texts.alertsCount },
      }),
    [items, sort, showAll, limit, severities, resolvedLocale, countFormat, texts],
  );

  const toggleShowAll = () => {
    const next = !showAll;
    if (showAllProp === undefined) setInternalShowAll(next);
    onShowAllChange?.(next);
  };
  const exportCsv = () => {
    downloadCsv(alertListCsv(items, { sort, severities }), csvFileName);
  };
  const select = (row: AlertItemView, event?: KeyboardEvent<HTMLLIElement>) => {
    event?.preventDefault();
    onSelect?.({ datum: row.item, index: row.index });
  };
  const onRowKeyDown = (row: AlertItemView, event: KeyboardEvent<HTMLLIElement>) => {
    if (event.key === 'Enter' || event.key === ' ') select(row, event);
  };

  const rootClass = className ? `kc-chart kc-alert-list ${className}` : 'kc-chart kc-alert-list';
  const showList = !loading && view.items.length > 0;
  const showEmpty = !loading && view.items.length === 0;

  return (
    <div className={rootClass} style={style}>
      <ul
        data-kc-part="list"
        className="kc-alerts"
        role={showList ? 'list' : undefined}
        aria-label={label || undefined}
        aria-busy={loading ? 'true' : undefined}
      >
        {showList &&
          view.items.map((row) => {
            const isLink = row.href !== undefined && row.href !== '';
            const clickable = !isLink && onSelect !== undefined;
            const classes = ['kc-alerts__item'];
            if (isLink) classes.push('kc-alerts__item--link');
            if (clickable) classes.push('kc-alerts__item--clickable');
            const content = (
              <>
                <span data-kc-part="icon" className="kc-alerts__icon" aria-hidden="true">
                  {renderIcon ? renderIcon(row.item) : <span className="kc-alerts__dot" />}
                </span>
                <span data-kc-part="title" className="kc-alerts__title">
                  {row.title}
                </span>
                {row.why && (
                  <span data-kc-part="why" className="kc-alerts__why">
                    {row.why}
                  </span>
                )}
                {row.who && (
                  <span data-kc-part="who" className="kc-alerts__who">
                    {row.who}
                  </span>
                )}
                {row.count !== null && (
                  <span
                    data-kc-part="count"
                    className="kc-alerts__count"
                    aria-label={row.countLabel}
                    title={row.countLabel}
                  >
                    {row.countText}
                  </span>
                )}
              </>
            );
            return (
              <li
                key={row.id}
                data-kc-part="item"
                data-severity={row.severity}
                className={classes.join(' ')}
                style={
                  {
                    '--kc-alert-color': severityColor(
                      row.severity,
                      row.token === severityToken(row.severity)
                        ? undefined
                        : `var(${row.token}, ${severityColor(row.severity)})`,
                    ),
                  } as CSSProperties
                }
                role={clickable ? 'button' : undefined}
                tabIndex={clickable ? 0 : undefined}
                onClick={clickable ? () => select(row) : undefined}
                onKeyDown={clickable ? (event) => onRowKeyDown(row, event) : undefined}
              >
                {isLink ? (
                  renderLink ? (
                    renderLink(row.item, content)
                  ) : (
                    <a href={row.href} className="kc-alerts__link" style={{ display: 'contents' }}>
                      {content}
                    </a>
                  )
                ) : (
                  content
                )}
              </li>
            );
          })}
      </ul>
      {loading && (
        <div
          data-kc-part="loading"
          className="kc-alerts__loading"
          role="status"
          aria-label={config.loadingText}
        >
          {Array.from({ length: SKELETON_ROWS }, (_, i) => (
            <div key={i} className="kc-alerts__skeleton" aria-hidden="true" />
          ))}
        </div>
      )}
      {showEmpty && (
        <p data-kc-part="empty" className="kc-alerts__empty" role="status">
          {emptyText ?? texts.alertsEmpty}
        </p>
      )}
      {!loading && (limitActive || csv) && (
        <div className="kc-alerts__actions">
          {limitActive && (
            <button
              type="button"
              data-kc-part="more"
              className="kc-alerts__more"
              aria-expanded={showAll}
              onClick={toggleShowAll}
            >
              {showAll
                ? texts.alertsShowLess
                : texts.alertsShowAll(items.length - view.items.length)}
            </button>
          )}
          {csv && (
            <button
              type="button"
              data-kc-part="csv"
              className="kc-alerts__csv"
              disabled={items.length === 0}
              onClick={exportCsv}
            >
              {texts.alertsCsv}
            </button>
          )}
        </div>
      )}
    </div>
  );
}
