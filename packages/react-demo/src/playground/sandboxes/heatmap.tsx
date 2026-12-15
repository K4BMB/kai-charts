import { useMemo, useState } from 'react';
import {
  Heatmap,
  type HeatmapCellEvent,
  type HeatmapRowGroup,
  type HeatmapRowSort,
  type HeatmapScale,
  type TooltipTheme,
} from 'kai-charts-react';
import {
  HEATMAP_HOURS,
  HEATMAP_RETURNS,
  HEATMAP_STATUS,
  type MatrixSample,
} from '../../sample-data';
import { Check, NumberField, RangeField, SelectField, TextField } from '../fields';
import { SandboxLayout, type LastEvent } from '../sandbox-layout';
import { constLine, jsx, literal, parseNumber, randomInt, snippet, useCopy } from '../shared';

const SCALES = [
  { value: 'categorical', label: 'Categórica (estados)' },
  { value: 'sequential', label: 'Secuencial (degradado)' },
  { value: 'diverging', label: 'Divergente (alrededor de 0)' },
] as const;

const ROW_SORTS = [
  { value: 'none', label: 'Como llegan' },
  { value: 'total-desc', label: 'Mayor total primero' },
  { value: 'label', label: 'Alfabético' },
] as const;

const TOOLTIP_THEMES = [
  { value: '', label: 'Por defecto (oscuro)' },
  { value: 'dark', label: 'Oscuro' },
  { value: 'light', label: 'Claro' },
] as const;

/** Weekly change of the return rate in points, centred on zero (diverging sample). */
const RETURNS_CHANGE: MatrixSample = {
  rows: HEATMAP_RETURNS.rows,
  columns: HEATMAP_RETURNS.columns.slice(1),
  data: HEATMAP_RETURNS.data.map((row) =>
    row.slice(1).map((v, c) => (v === null || row[c] === null ? null : v - (row[c] as number))),
  ),
};

/** The sample each scale starts from, with the label texts that describe it. */
const SAMPLES: Record<HeatmapScale, { sample: MatrixSample; label: string; rowHeader: string }> = {
  categorical: { sample: HEATMAP_STATUS, label: 'Cuadre diario', rowHeader: 'Estación' },
  sequential: { sample: HEATMAP_HOURS, label: 'Trámites por hora', rowHeader: 'Día' },
  diverging: {
    sample: RETURNS_CHANGE,
    label: 'Variación semanal de las devoluciones',
    rowHeader: 'Oficina',
  },
};

/** Random value of a cell for «Aleatorio», within the range the scale reads. */
function randomCell(scale: HeatmapScale): number {
  if (scale === 'categorical') return randomInt(0, HEATMAP_STATUS.categories.length - 1);
  if (scale === 'diverging') return randomInt(-20, 20);
  return randomInt(0, 120);
}

const lines = (text: string) =>
  text
    .split('\n')
    .map((line) => line.trim())
    .filter(Boolean);

/** Editable matrix: rows and columns as text (one per line), the values in a table. */
interface MatrixEditorProps {
  rowsText: string;
  columnsText: string;
  rows: string[];
  columns: string[];
  data: (number | null)[][];
  onRowsText: (text: string) => void;
  onColumnsText: (text: string) => void;
  onCell: (r: number, c: number, raw: string) => void;
  onRandom: () => void;
  json: unknown;
}

function HeatmapMatrixEditor({
  rowsText,
  columnsText,
  rows,
  columns,
  data,
  onRowsText,
  onColumnsText,
  onCell,
  onRandom,
  json,
}: MatrixEditorProps) {
  const [copied, copy] = useCopy();
  return (
    <>
      <div className="options">
        <label className="field">
          Filas (una por línea)
          <textarea rows={6} value={rowsText} onChange={(e) => onRowsText(e.target.value)} />
        </label>
        <label className="field">
          Columnas (una por línea)
          <textarea rows={6} value={columnsText} onChange={(e) => onColumnsText(e.target.value)} />
        </label>
      </div>
      <div className="values-wrap">
        <table className="values">
          <thead>
            <tr>
              <th>Fila</th>
              {columns.map((c, ci) => (
                <th key={ci}>{c}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((row, r) => (
              <tr key={r}>
                <th>{row}</th>
                {columns.map((col, c) => (
                  <td key={c}>
                    <input
                      type="number"
                      value={data[r]?.[c] ?? ''}
                      onChange={(e) => onCell(r, c, e.target.value)}
                      aria-label={`${row} · ${col}`}
                    />
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="actions">
        <button type="button" onClick={onRandom}>
          Aleatorio
        </button>
        <button type="button" onClick={() => copy(JSON.stringify(json, null, 2))}>
          {copied ? '¡Copiado!' : 'Copiar JSON'}
        </button>
      </div>
    </>
  );
}

/**
 * Sandbox of `Heatmap`: three scales (the daily balance by category, procedures per hour as a
 * gradient, weekly change as a diverging gradient), the matrix editable cell by cell, totals,
 * groups, today/partial, low-sample hatch, order, sizes and `onCellClick`.
 */
export function HeatmapSandbox() {
  const [scale, setScale] = useState<HeatmapScale>('categorical');
  const [rowsText, setRowsText] = useState(HEATMAP_STATUS.rows.join('\n'));
  const [columnsText, setColumnsText] = useState(HEATMAP_STATUS.columns.join('\n'));
  const [data, setData] = useState<(number | null)[][]>(HEATMAP_STATUS.data);
  const [cellLabel, setCellLabel] = useState(false);
  const [rowTotals, setRowTotals] = useState(true);
  const [columnTotals, setColumnTotals] = useState(true);
  const [showLegend, setShowLegend] = useState(true);
  const [showTable, setShowTable] = useState(false);
  const [wrap, setWrap] = useState(false);
  const [groups, setGroups] = useState(true);
  const [details, setDetails] = useState(true);
  const [today, setToday] = useState<number | null>(HEATMAP_STATUS.today);
  const [partialFrom, setPartialFrom] = useState<number | null>(HEATMAP_STATUS.partialFrom);
  const [minCount, setMinCount] = useState<number | null>(null);
  /** `0` = the component default (28 px). */
  const [cellSize, setCellSize] = useState(0);
  const [rowSort, setRowSort] = useState<HeatmapRowSort>('none');
  const [label, setLabel] = useState(SAMPLES.categorical.label);
  const [rowHeader, setRowHeader] = useState(SAMPLES.categorical.rowHeader);
  const [tooltipTheme, setTooltipTheme] = useState<'' | TooltipTheme>('');
  const [loading, setLoading] = useState(false);
  const [empty, setEmpty] = useState(false);
  const [lastEvent, setLastEvent] = useState<LastEvent | null>(null);

  const rows = useMemo(() => lines(rowsText), [rowsText]);
  const columns = useMemo(() => lines(columnsText), [columnsText]);
  /** The matrix the chart receives: aligned to the rows and columns, blanks as `null`. */
  const matrix = useMemo(
    () => rows.map((_, r) => columns.map((_, c) => data[r]?.[c] ?? null)),
    [rows, columns, data],
  );

  /** Changing the scale loads its sample and the options that make sense for it. */
  const changeScale = (next: HeatmapScale) => {
    const { sample, label: nextLabel, rowHeader: nextHeader } = SAMPLES[next];
    setScale(next);
    setRowsText(sample.rows.join('\n'));
    setColumnsText(sample.columns.join('\n'));
    setData(sample.data);
    setLabel(nextLabel);
    setRowHeader(nextHeader);
    setToday(next === 'categorical' ? HEATMAP_STATUS.today : null);
    setPartialFrom(next === 'categorical' ? HEATMAP_STATUS.partialFrom : null);
    setMinCount(null);
    setCellLabel(next !== 'categorical');
    setRowTotals(next !== 'sequential');
    setCellSize(next === 'sequential' ? 22 : 0);
  };
  const setCell = (r: number, c: number, raw: string) =>
    setData((current) => {
      const next = rows.map((_, ri) => columns.map((_, ci) => current[ri]?.[ci] ?? null));
      next[r][c] = parseNumber(raw);
      return next;
    });
  const randomize = () => setData(rows.map(() => columns.map(() => randomCell(scale))));

  const categories = scale === 'categorical' ? HEATMAP_STATUS.categories : undefined;
  const rowGroups = useMemo<HeatmapRowGroup[] | undefined>(
    () => (groups && scale === 'categorical' ? HEATMAP_STATUS.rowGroups : undefined),
    [groups, scale],
  );
  /** The sample details, aligned to the current matrix (new rows or columns have none). */
  const detailsMatrix = useMemo(
    () =>
      details && scale === 'categorical'
        ? rows.map((_, r) => columns.map((_, c) => HEATMAP_STATUS.details[r]?.[c] ?? null))
        : undefined,
    [details, scale, rows, columns],
  );
  /** Sample sizes: the return-rate sample where it fits, 100 elsewhere; two cells with n = 2. */
  const counts = useMemo(
    () =>
      minCount === null
        ? undefined
        : rows.map((_, r) =>
            columns.map((_, c) => {
              if ((r === 2 && c === 1) || (r === 5 && c === 3)) return 2;
              return HEATMAP_RETURNS.counts[r]?.[c] ?? 100;
            }),
          ),
    [minCount, rows, columns],
  );

  const code = useMemo(() => {
    const consts = [
      constLine('rows', rows),
      constLine('columns', columns),
      constLine('data', matrix),
    ];
    const props = ['rows={rows}', 'columns={columns}', 'data={data}'];
    if (scale !== 'categorical') props.push(`scale="${scale}"`);
    if (categories) {
      consts.push(constLine('categories', categories));
      props.push('categories={categories}');
    }
    if (scale === 'diverging') props.push('center={0}');
    if (rowGroups) props.push(`rowGroups={${literal(rowGroups)}}`);
    if (detailsMatrix) {
      consts.push(constLine('details', detailsMatrix));
      props.push('details={details}');
    }
    if (today !== null) props.push(`today={${today}}`);
    if (partialFrom !== null) props.push(`partialFrom={${partialFrom}}`);
    if (counts && minCount !== null) {
      consts.push(constLine('counts', counts));
      props.push('counts={counts}', `minCount={${minCount}}`);
    }
    if (cellLabel) props.push('cellLabel');
    if (rowTotals) props.push('rowTotals');
    if (columnTotals) props.push('columnTotals');
    if (rowSort !== 'none') props.push(`rowSort="${rowSort}"`);
    if (wrap) props.push('wrap');
    if (cellSize > 0) props.push(`cellSize={${cellSize}}`);
    if (!showLegend) props.push('showLegend={false}');
    if (showTable) props.push('showTable');
    if (tooltipTheme) props.push(`tooltipTheme="${tooltipTheme}"`);
    if (label) props.push(`label="${label}"`);
    if (rowHeader) props.push(`rowHeader="${rowHeader}"`);
    if (loading) props.push('loading');
    props.push('onCellClick={onCellClick}');
    return snippet(consts, jsx('Heatmap', props));
  }, [
    rows,
    columns,
    matrix,
    scale,
    categories,
    rowGroups,
    detailsMatrix,
    today,
    partialFrom,
    counts,
    minCount,
    cellLabel,
    rowTotals,
    columnTotals,
    rowSort,
    wrap,
    cellSize,
    showLegend,
    showTable,
    tooltipTheme,
    label,
    rowHeader,
    loading,
  ]);

  const onCellClick = (e: HeatmapCellEvent) =>
    setLastEvent({
      name: 'onCellClick',
      summary: (
        <>
          <strong>{e.rowLabel}</strong> · {e.colLabel} ={' '}
          {e.category ? e.category.label : (e.value ?? 'sin dato')} (fila {e.row}, columna {e.col})
        </>
      ),
    });

  return (
    <SandboxLayout
      data={
        <HeatmapMatrixEditor
          rowsText={rowsText}
          columnsText={columnsText}
          rows={rows}
          columns={columns}
          data={data}
          onRowsText={setRowsText}
          onColumnsText={setColumnsText}
          onCell={setCell}
          onRandom={randomize}
          json={{ rows, columns, data: matrix }}
        />
      }
      options={
        <>
          <SelectField
            label="Escala (scale)"
            value={scale}
            options={SCALES}
            onChange={changeScale}
            wide
          />
          <Check
            label="Valor en la celda (cellLabel)"
            checked={cellLabel}
            onChange={setCellLabel}
          />
          <Check label="Totales por fila (rowTotals)" checked={rowTotals} onChange={setRowTotals} />
          <Check
            label="Totales por columna (columnTotals)"
            checked={columnTotals}
            onChange={setColumnTotals}
          />
          <Check label="Leyenda (showLegend)" checked={showLegend} onChange={setShowLegend} />
          <Check label="Tabla espejo (showTable)" checked={showTable} onChange={setShowTable} />
          <Check label="Nombres en dos líneas (wrap)" checked={wrap} onChange={setWrap} />
          {scale === 'categorical' && (
            <>
              <Check label="Grupos por jornada (rowGroups)" checked={groups} onChange={setGroups} />
              <Check
                label="Detalle en el tooltip (details)"
                checked={details}
                onChange={setDetails}
              />
            </>
          )}
          <NumberField
            label="Hoy, índice de columna (today)"
            value={today}
            min={0}
            step={1}
            placeholder="Sin hoy"
            onChange={setToday}
          />
          <NumberField
            label="Parcial desde (partialFrom)"
            value={partialFrom}
            min={0}
            step={1}
            placeholder="Sin parcial"
            onChange={setPartialFrom}
          />
          <NumberField
            label="Muestra mínima (minCount)"
            value={minCount}
            min={0}
            step={1}
            placeholder="Sin counts"
            onChange={setMinCount}
          />
          <SelectField
            label="Orden de filas (rowSort)"
            value={rowSort}
            options={ROW_SORTS}
            onChange={setRowSort}
          />
          <RangeField
            label="Celda (cellSize)"
            value={cellSize}
            min={0}
            max={48}
            step={2}
            unit="px"
            auto
            onChange={setCellSize}
          />
          <SelectField
            label="Tooltip (tooltipTheme)"
            value={tooltipTheme}
            options={TOOLTIP_THEMES}
            onChange={setTooltipTheme}
          />
          <Check label="Cargando" checked={loading} onChange={setLoading} />
          <Check label="Sin datos" checked={empty} onChange={setEmpty} />
          <TextField label="Etiqueta accesible (label)" value={label} onChange={setLabel} wide />
          <TextField
            label="Cabecera de las filas (rowHeader)"
            value={rowHeader}
            onChange={setRowHeader}
            wide
          />
        </>
      }
      code={code}
      chart={
        <Heatmap
          rows={empty ? [] : rows}
          columns={empty ? [] : columns}
          data={empty ? [] : matrix}
          scale={scale}
          categories={categories}
          center={scale === 'diverging' ? 0 : undefined}
          rowGroups={rowGroups}
          details={detailsMatrix}
          today={today}
          partialFrom={partialFrom}
          counts={counts}
          minCount={minCount ?? undefined}
          cellLabel={cellLabel}
          rowTotals={rowTotals}
          columnTotals={columnTotals}
          rowSort={rowSort}
          wrap={wrap}
          cellSize={cellSize || undefined}
          showLegend={showLegend}
          showTable={showTable}
          tooltipTheme={tooltipTheme || undefined}
          label={label}
          rowHeader={rowHeader}
          loading={loading}
          onCellClick={onCellClick}
        />
      }
      lastEvent={lastEvent}
      hint={
        <>
          Cambia la escala para cargar otra muestra; edita filas, columnas y celdas y la matriz se
          actualiza al instante. Tab entra en la matriz y las flechas recorren las celdas; clic,
          Enter o Espacio muestran <code>onCellClick</code>.
        </>
      }
    />
  );
}
