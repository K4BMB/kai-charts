import type { ChartSeries, ValueFormatter } from 'kai-charts-core';

export interface ChartTableProps {
  categories: readonly string[];
  series: readonly ChartSeries[];
  /** Formatter shared with the chart so cells match the axis and the tooltip. */
  format: ValueFormatter;
  /** Per-column formatters (e.g. a percent column); `format` for the others. */
  formats?: readonly (ValueFormatter | undefined)[];
  /** Table caption; usually the chart label. Omitted when empty. */
  caption?: string;
  /** Header of the first (category) column. */
  categoryHeader?: string;
  /** Cell text for `null`/`undefined` values (default `—`). */
  emptyText?: string;
  /** Suffix per cell (`(seriesIndex, categoryIndex) => ' (proyectado)'`); `null` adds nothing. */
  cellSuffix?: ((seriesIndex: number, categoryIndex: number) => string) | null;
  /** «Nota» column: one text per category (`annotationNotes`); `null` draws no column. */
  notes?: readonly string[] | null;
  notesHeader?: string;
}

/**
 * Mirror table of a chart: the same data as an accessible, printable `<table>`.
 * Rendered by charts when `showTable` is on.
 */
export function ChartTable({
  categories,
  series,
  format,
  formats,
  caption = '',
  categoryHeader = '',
  emptyText = '—',
  cellSuffix = null,
  notes = null,
  notesHeader = 'Nota',
}: ChartTableProps) {
  return (
    <div className="kc-table-wrap" data-kc-part="mirror-table">
      <table className="kc-table">
        {caption ? <caption>{caption}</caption> : null}
        <thead>
          <tr>
            <th scope="col">{categoryHeader}</th>
            {series.map((s, index) => (
              <th key={index} scope="col">
                {s.name}
              </th>
            ))}
            {notes && <th scope="col">{notesHeader}</th>}
          </tr>
        </thead>
        <tbody>
          {categories.map((category, rowIndex) => (
            <tr key={rowIndex}>
              <th scope="row">{category}</th>
              {series.map((s, colIndex) => {
                const value = s.data[rowIndex];
                const cellFormat = formats?.[colIndex] ?? format;
                const text = value == null ? emptyText : cellFormat(value);
                return (
                  <td key={colIndex}>
                    {value == null || !cellSuffix ? text : text + cellSuffix(colIndex, rowIndex)}
                  </td>
                );
              })}
              {notes && <td className="kc-table__note">{notes[rowIndex] ?? ''}</td>}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
