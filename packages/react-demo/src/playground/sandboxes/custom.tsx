import { useMemo, useState } from 'react';
import {
  BarChart,
  DataTable,
  RingChart,
  type DataTableRow,
  type LegendItem,
  type RingItem,
  type TooltipState,
} from 'kai-charts-react';
import {
  CUSTOM_TABLE_COLUMNS,
  CUSTOM_TABLE_ROWS,
  RECORDS_BY_REQUEST,
  RINGS,
} from '../../sample-data';
import { Check, TextField } from '../fields';
import { SandboxLayout, type LastEvent } from '../sandbox-layout';
import { constLine, jsx, snippet } from '../shared';

const PERCENT = new Intl.NumberFormat('es-VE', { style: 'percent', maximumFractionDigits: 0 });

/** Share of the whole chart that the hovered category represents (`renderTooltip`). */
function shareOf(state: TooltipState, totals: Map<string, number>, grand: number): string {
  const own = totals.get(state.title) ?? 0;
  return grand > 0 ? PERCENT.format(own / grand) : '—';
}

/**
 * Sandbox of the render props (R13.3): each switch turns one of them on and the snippet shows
 * the function the app would write. The components keep their layout, focus and keyboard.
 */
export function CustomSandbox() {
  const [cell, setCell] = useState(true);
  const [header, setHeader] = useState(true);
  const [toolbar, setToolbar] = useState(true);
  const [emptyTpl, setEmptyTpl] = useState(true);
  const [noRows, setNoRows] = useState(false);
  const [tooltip, setTooltip] = useState(true);
  const [legendItem, setLegendItem] = useState(true);
  const [center, setCenter] = useState(true);
  const [detailText, setDetailText] = useState('Ver detalle');
  const [centerLine, setCenterLine] = useState('actas cerradas');
  const [lastEvent, setLastEvent] = useState<LastEvent | null>(null);

  /** Totals per category and overall, for «Parte del total». */
  const { totals, grand } = useMemo(() => {
    const map = new Map<string, number>();
    RECORDS_BY_REQUEST.categories.forEach((category, i) => {
      map.set(
        category,
        RECORDS_BY_REQUEST.series.reduce((sum, s) => sum + (s.data[i] ?? 0), 0),
      );
    });
    let all = 0;
    map.forEach((v) => (all += v));
    return { totals: map, grand: all };
  }, []);
  /** Share of each series over the whole chart («Masivo · 99 %»). */
  const seriesShare = useMemo(() => {
    const sums: number[] = RECORDS_BY_REQUEST.series.map((s) =>
      s.data.reduce<number>((acc, v) => acc + (v ?? 0), 0),
    );
    const all = sums.reduce<number>((acc, v) => acc + v, 0);
    return new Map<string, string>(
      RECORDS_BY_REQUEST.series.map((s, i) => [
        s.name,
        all ? PERCENT.format((sums[i] ?? 0) / all) : '—',
      ]),
    );
  }, []);
  const ringTotal = useMemo(() => RINGS.reduce((sum, r) => sum + r.value, 0) / RINGS.length, []);

  const code = useMemo(() => {
    const consts = [
      constLine('columns', CUSTOM_TABLE_COLUMNS),
      constLine('rows', CUSTOM_TABLE_ROWS),
    ];
    const table = [
      'columns={columns}',
      `rows={${noRows ? '[]' : 'rows'}}`,
      'onRowClick={onRowClick}',
    ];
    if (cell)
      table.push(
        `renderCell={{\n    office: (value, row) => (\n      <button type="button" onClick={() => open(row)}>\n        ${detailText}\n      </button>\n    ),\n  }}`,
      );
    if (header)
      table.push(
        `renderHeader={{\n    records: (text) => (\n      <span title="Actas emitidas en el período">{text} ⓘ</span>\n    ),\n  }}`,
      );
    if (toolbar) table.push(`toolbar={<button type="button">Descargar Excel</button>}`);
    if (emptyTpl)
      table.push(
        `renderEmpty={(text) => (\n    <>\n      {text} · <a href="#/">Ver todas las oficinas</a>\n    </>\n  )}`,
      );
    const bar = ['categories={categories}', 'series={series}', 'height={220}'];
    if (tooltip)
      bar.push(
        `renderTooltip={(state) => (\n    <div>\n      <strong>{state.title}</strong>\n      <div>Parte del total = {shareOf(state)}</div>\n    </div>\n  )}`,
      );
    if (legendItem)
      bar.push(`renderLegendItem={(item) => \`\${item.name} · \${shareOf(item.name)}\`}`);
    const ring = ['items={rings}', 'centerLabel="Avance"', 'centerValue={0.91}', 'size={160}'];
    if (center)
      ring.push(
        `renderCenter={(text) => (\n    <>\n      <strong>{text}</strong>\n      <small>${centerLine}</small>\n    </>\n  )}`,
      );
    return snippet(
      [
        ...consts,
        constLine('categories', RECORDS_BY_REQUEST.categories),
        constLine('series', RECORDS_BY_REQUEST.series),
        constLine('rings', RINGS),
      ],
      [jsx('DataTable', table), jsx('BarChart', bar), jsx('RingChart', ring)].join('\n\n'),
    );
  }, [
    cell,
    header,
    toolbar,
    emptyTpl,
    noRows,
    tooltip,
    legendItem,
    center,
    detailText,
    centerLine,
  ]);

  const onRowClick = (row: DataTableRow) =>
    setLastEvent({
      name: 'onRowClick',
      summary: (
        <>
          <strong>{String(row['office'])}</strong> · fila completa
        </>
      ),
    });
  const open = (row: DataTableRow) =>
    setLastEvent({
      name: 'botón de la celda',
      summary: (
        <>
          <strong>{String(row['office'])}</strong> · {detailText} (sin <code>onRowClick</code>)
        </>
      ),
    });
  const onRingClick = (item: RingItem) =>
    setLastEvent({ name: 'onRingClick', summary: <strong>{item.name}</strong> });

  return (
    <SandboxLayout
      data={
        <p className="hint">
          Oficinas, actas por tipo de solicitud y los anillos de la Vitrina. Cada interruptor
          enciende una plantilla; la tabla, las barras y el anillo conservan posición, foco y
          teclado.
        </p>
      }
      options={
        <>
          <Check label="Celda con botón (renderCell)" checked={cell} onChange={setCell} />
          <Check label="Cabecera con ayuda (renderHeader)" checked={header} onChange={setHeader} />
          <Check
            label="Botón propio en la barra (toolbar)"
            checked={toolbar}
            onChange={setToolbar}
          />
          <Check label="Vacío con enlace (renderEmpty)" checked={emptyTpl} onChange={setEmptyTpl} />
          <Check label="Tabla sin filas" checked={noRows} onChange={setNoRows} />
          <Check label="Tooltip propio (renderTooltip)" checked={tooltip} onChange={setTooltip} />
          <Check
            label="Leyenda con porcentaje (renderLegendItem)"
            checked={legendItem}
            onChange={setLegendItem}
          />
          <Check
            label="Centro de dos líneas (renderCenter)"
            checked={center}
            onChange={setCenter}
          />
          <TextField
            label="Texto del botón de la celda"
            value={detailText}
            onChange={setDetailText}
          />
          <TextField label="Segunda línea del centro" value={centerLine} onChange={setCenterLine} />
        </>
      }
      code={code}
      chart={
        <div className="stack">
          <DataTable
            columns={CUSTOM_TABLE_COLUMNS}
            rows={noRows ? [] : CUSTOM_TABLE_ROWS}
            caption="Oficinas"
            onRowClick={onRowClick}
            renderCell={
              cell
                ? {
                    office: (_value, row) => (
                      <button type="button" className="secondary" onClick={() => open(row)}>
                        {detailText}
                      </button>
                    ),
                  }
                : undefined
            }
            renderHeader={
              header
                ? {
                    records: (text) => <span title="Actas emitidas en el período">{text} ⓘ</span>,
                  }
                : undefined
            }
            toolbar={
              toolbar ? (
                <button
                  type="button"
                  onClick={() =>
                    setLastEvent({
                      name: 'toolbar',
                      summary: <>Descargar Excel (botón de la app)</>,
                    })
                  }
                >
                  Descargar Excel
                </button>
              ) : undefined
            }
            renderEmpty={
              emptyTpl
                ? (text) => (
                    <>
                      {text} · <a href="#/">Ver todas las oficinas</a>
                    </>
                  )
                : undefined
            }
          />
          <BarChart
            categories={RECORDS_BY_REQUEST.categories}
            series={RECORDS_BY_REQUEST.series}
            height={220}
            label="Actas por día y tipo de solicitud"
            renderTooltip={
              tooltip
                ? (state) => (
                    <div>
                      <strong>{state.title}</strong>
                      <div>Parte del total = {shareOf(state, totals, grand)}</div>
                    </div>
                  )
                : undefined
            }
            renderLegendItem={
              legendItem
                ? (item: LegendItem) => `${item.name} · ${seriesShare.get(item.name) ?? '—'}`
                : undefined
            }
          />
          <RingChart
            items={RINGS}
            centerLabel="Avance"
            centerValue={ringTotal}
            size={160}
            label="Atención nacional"
            onRingClick={onRingClick}
            renderCenter={
              center
                ? (text) => (
                    <>
                      <strong>{text}</strong>
                      <br />
                      <small>{centerLine}</small>
                    </>
                  )
                : undefined
            }
          />
        </div>
      }
      lastEvent={lastEvent}
      hint={
        <>
          Pasa el ratón por una barra para ver el tooltip propio; clic en «{detailText}» no dispara{' '}
          <code>onRowClick</code>, clic en el resto de la fila sí.
        </>
      }
    />
  );
}
