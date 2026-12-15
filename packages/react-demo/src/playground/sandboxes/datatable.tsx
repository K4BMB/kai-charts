import { useMemo, useState } from 'react';
import {
  DataTable,
  type DataTableColumn,
  type DataTableRow,
  type DataTableSortChangeEvent,
  type DataTableCsvPreset,
  type DataTableExportEvent,
} from 'kai-charts-react';
import { REPORT_COLUMNS, REPORT_ROWS } from '../../sample-data';
import { Check, NumberField, RangeField, SelectField, TextField } from '../fields';
import { SandboxLayout, type LastEvent } from '../sandbox-layout';
import { constLine, jsx, literal, snippet } from '../shared';

type PageSizeKey = '5' | '10' | '25' | 'none';
type TotalsKey = 'auto' | 'none';

const EXPORT_PRESETS = [
  { value: 'rfc4180', label: 'RFC 4180 (coma y punto)' },
  { value: 'excel-es', label: 'Excel en español (punto y coma y coma)' },
] as const;
const EXPORT_MODES = [
  { value: 'download', label: 'La tabla descarga el CSV' },
  { value: 'event', label: 'La app (onExportRequest)' },
] as const;
const PAGE_SIZES = [
  { value: '5', label: '5' },
  { value: '10', label: '10' },
  { value: '25', label: '25' },
  { value: 'none', label: 'Sin paginar' },
] as const;
const TOTALS = [
  { value: 'auto', label: 'Automáticos' },
  { value: 'none', label: 'Ninguno' },
] as const;

/** Rows printed in the snippet; the rest are summarised in a comment. */
const SNIPPET_ROWS = 3;

/** A long free-text column (`wrap`): notes of 80–140 characters per trip. */
const NOTE_COLUMN: DataTableColumn = { key: 'note', header: 'Nota', wrap: true, minWidth: '22ch' };
const TRIP_NOTES = [
  'El conductor reportó retraso en la entrega por una vía cerrada; el cliente aceptó recibir al día siguiente.',
  'Carga revisada en el punto de control sin novedades; el combustible se pagó con la tarjeta de la flota.',
  'Se cambió una llanta en ruta y el tiempo de viaje subió dos horas; queda pendiente el reembolso del repuesto.',
  'Viaje sin incidencias.',
];

/**
 * Sandbox of `DataTable`: the 36 demo trips (slider to cut them), typed columns with per-row
 * currency, paging, sort, totals and CSV export; `onRowClick`, `onSortChange` and `onPageChange`.
 */
export function DataTableSandbox() {
  const [count, setCount] = useState(REPORT_ROWS.length);
  const [pageSize, setPageSize] = useState<PageSizeKey>('10');
  const [sortable, setSortable] = useState(true);
  const [stickyHeader, setStickyHeader] = useState(true);
  const [dense, setDense] = useState(false);
  const [totals, setTotals] = useState<TotalsKey>('auto');
  const [exportable, setExportable] = useState(true);
  /** Fixed first columns, CSV flavour and who builds the file (`stickyColumns`, `export*`). */
  const [stickyColumns, setStickyColumns] = useState<number | null>(null);
  const [exportPreset, setExportPreset] = useState<DataTableCsvPreset>('rfc4180');
  const [exportMode, setExportMode] = useState<'download' | 'event'>('download');
  const [caption, setCaption] = useState('Viajes del período');
  const [loading, setLoading] = useState(false);
  /** Text printed instead of «Bs.S» for bolívares (`currencyLabels`); empty = the default. */
  const [vesLabel, setVesLabel] = useState('');
  const currencyLabels = useMemo(() => (vesLabel ? { VES: vesLabel } : undefined), [vesLabel]);
  const [lastEvent, setLastEvent] = useState<LastEvent | null>(null);

  /** Adds the long «Nota» column with `wrap: true`. */
  const [wrapNotes, setWrapNotes] = useState(false);
  /** Search box, marks and bars under «Km» and «Margen» (`searchable`, `highlightMatches`, `bar`). */
  const [searchable, setSearchable] = useState(false);
  const [highlight, setHighlight] = useState(false);
  const [bars, setBars] = useState(false);
  const columns = useMemo<DataTableColumn[]>(() => {
    const base = wrapNotes ? [...REPORT_COLUMNS, NOTE_COLUMN] : REPORT_COLUMNS;
    return bars
      ? base.map((c) => (c.key === 'km' || c.key === 'margin' ? { ...c, bar: true } : c))
      : base;
  }, [wrapNotes, bars]);
  const rows = useMemo(() => {
    const cut = REPORT_ROWS.slice(0, count);
    return wrapNotes
      ? cut.map((row, i) => ({ ...row, note: TRIP_NOTES[i % TRIP_NOTES.length] }))
      : cut;
  }, [count, wrapNotes]);
  const size = pageSize === 'none' ? null : Number(pageSize);

  const code = useMemo(() => {
    const props = ['columns={columns}', 'rows={rows}', `pageSize={${size ?? 'null'}}`];
    if (!sortable) props.push('sortable={false}');
    if (!stickyHeader) props.push('stickyHeader={false}');
    if (dense) props.push('dense');
    if (totals === 'none') props.push('totals={null}');
    if (exportable) props.push('exportFileName="viajes"');
    if (stickyColumns) props.push(`stickyColumns={${stickyColumns}}`);
    if (exportPreset !== 'rfc4180') props.push(`exportPreset="${exportPreset}"`);
    if (exportMode === 'event')
      props.push('exportMode="event"', 'onExportRequest={onExportRequest}');
    if (searchable) props.push('searchable', 'onSearchChange={onSearchChange}');
    if (highlight) props.push('highlightMatches');
    if (caption) props.push(`caption="${caption}"`);
    if (vesLabel) props.push(`currencyLabels={${literal({ VES: vesLabel })}}`);
    if (loading) props.push('loading');
    props.push(
      'onRowClick={onRowClick}',
      'onSortChange={onSortChange}',
      'onPageChange={onPageChange}',
    );
    const rest = rows.length - SNIPPET_ROWS;
    const rowsConst =
      constLine('rows', rows.slice(0, SNIPPET_ROWS)) +
      (rest > 0 ? `\n// … y ${rest} filas más con la misma forma` : '');
    return snippet([constLine('columns', columns), rowsConst], jsx('DataTable', props));
  }, [
    columns,
    rows,
    size,
    sortable,
    stickyHeader,
    dense,
    totals,
    exportable,
    stickyColumns,
    exportPreset,
    exportMode,
    searchable,
    highlight,
    caption,
    loading,
    vesLabel,
  ]);

  const onRowClick = (row: DataTableRow, index: number) =>
    setLastEvent({
      name: 'onRowClick',
      summary: (
        <>
          <strong>{String(row['id'])}</strong> · {String(row['route'])} (fila {index + 1})
        </>
      ),
    });
  const onSortChange = ({ key, direction }: DataTableSortChangeEvent) =>
    setLastEvent({
      name: 'onSortChange',
      summary: (
        <>
          <strong>{key}</strong> · {direction ?? 'sin orden'}
        </>
      ),
    });
  const onExportRequest = ({ rows, sort }: DataTableExportEvent) =>
    setLastEvent({
      name: 'onExportRequest',
      summary: (
        <>
          <strong>{rows.length} filas</strong> ·{' '}
          {sort ? `${sort.key} ${sort.direction}` : 'orden de entrada'}
        </>
      ),
    });
  const onPageChange = (page: number) =>
    setLastEvent({ name: 'onPageChange', summary: <>página {page}</> });
  const onSearchChange = (search: string) =>
    setLastEvent({
      name: 'onSearchChange',
      summary: search ? <strong>«{search}»</strong> : <>búsqueda vacía</>,
    });

  return (
    <SandboxLayout
      data={
        <>
          <div className="options">
            <RangeField
              label="Filas"
              value={count}
              min={0}
              max={REPORT_ROWS.length}
              onChange={setCount}
              valueText={`${count} de ${REPORT_ROWS.length}`}
            />
          </div>
          <p className="hint">
            Viajes de octubre a diciembre: dos de octubre cobrados en bolívares (el total de Ingreso
            sale «—», monedas mixtas) y los ingresos de fin de diciembre aún sin dato.
          </p>
        </>
      }
      options={
        <>
          <SelectField
            label="Por página (pageSize)"
            value={pageSize}
            options={PAGE_SIZES}
            onChange={setPageSize}
          />
          <SelectField
            label="Totales (totals)"
            value={totals}
            options={TOTALS}
            onChange={setTotals}
          />
          <Check label="Ordenable" checked={sortable} onChange={setSortable} />
          <Check label="Cabecera fija" checked={stickyHeader} onChange={setStickyHeader} />
          <Check label="Compacta" checked={dense} onChange={setDense} />
          <Check label="Exportar CSV" checked={exportable} onChange={setExportable} />
          <NumberField
            label="Columnas fijas (stickyColumns)"
            value={stickyColumns}
            onChange={setStickyColumns}
            placeholder="0"
            min={0}
          />
          <SelectField
            label="Formato del CSV (exportPreset)"
            value={exportPreset}
            options={EXPORT_PRESETS}
            onChange={setExportPreset}
          />
          <SelectField
            label="Quién arma el archivo (exportMode)"
            value={exportMode}
            options={EXPORT_MODES}
            onChange={setExportMode}
          />
          <Check
            label="Caja de búsqueda (searchable)"
            checked={searchable}
            onChange={setSearchable}
          />
          <Check
            label="Marcar lo encontrado (highlightMatches)"
            checked={highlight}
            onChange={setHighlight}
          />
          <Check label="Barra bajo «Km» y «Margen» (bar)" checked={bars} onChange={setBars} />
          <Check label="Cargando" checked={loading} onChange={setLoading} />
          <Check label="Columna «Nota» larga (wrap)" checked={wrapNotes} onChange={setWrapNotes} />
          <TextField
            label="Etiqueta de VES (currencyLabels)"
            value={vesLabel}
            onChange={setVesLabel}
            placeholder="Bs.S"
          />
          <TextField label="Título visible (caption)" value={caption} onChange={setCaption} wide />
        </>
      }
      code={code}
      chart={
        <DataTable
          columns={columns}
          rows={rows}
          pageSize={size}
          sortable={sortable}
          stickyHeader={stickyHeader}
          dense={dense}
          totals={totals === 'none' ? null : 'auto'}
          exportFileName={exportable ? 'viajes' : null}
          stickyColumns={stickyColumns ?? 0}
          exportPreset={exportPreset}
          exportMode={exportMode}
          onExportRequest={onExportRequest}
          searchable={searchable}
          highlightMatches={highlight}
          onSearchChange={onSearchChange}
          caption={caption}
          currencyLabels={currencyLabels}
          loading={loading}
          label="Viajes"
          onRowClick={onRowClick}
          onSortChange={onSortChange}
          onPageChange={onPageChange}
        />
      }
      lastEvent={lastEvent}
      hint={
        <>
          Clic en una cabecera para ordenar (<code>onSortChange</code>), en ‹ › para cambiar de
          página (<code>onPageChange</code>) o en una fila para ver <code>onRowClick</code>.
        </>
      }
    />
  );
}
