// Tables, calendar, map, KPI and annotations: `node examples/tables-calendar-map.mjs`.
import {
  annotationListItems,
  annotationNotes,
  buildDataTableModel,
  buildMapModel,
  buildMonthGrid,
  buildTableModel,
  computeSparkline,
  createValueFormatter,
  dataTableCsv,
  describeTarget,
  layoutAnnotations,
} from '../dist/index.js';

const format = createValueFormatter('es-VE');
const columns = [
  { key: 'office', header: 'Oficina' },
  { key: 'total', header: 'Actas', type: 'number', total: true },
];
const rows = [
  { office: 'Chacao', total: 5 },
  { office: 'Baruta', total: 7 },
];
const table = buildDataTableModel(columns, rows, { locale: 'es-VE' });
console.log(
  table.headers.map((h) => h.header),
  table.rows.length,
  table.totals?.map((c) => c.text),
);
console.log(dataTableCsv(columns, rows, null, 'es-VE').split('\n')[0]);

const ranking = buildTableModel(
  [{ id: 'r1', label: 'Caracas', values: { total: 10 } }],
  [{ key: 'total', header: 'Total' }],
  format,
  'es-VE',
);
console.log(ranking.rows[0].cells[0].text);

const grid = buildMonthGrid(
  2026,
  11,
  [{ date: '2026-11-03', kind: 'ok', count: 3 }],
  [{ kind: 'ok', name: 'Con datos' }],
);
console.log(
  grid.title,
  grid.weeks.length,
  grid.kinds.map((k) => [k.name, k.total]),
);

const map = buildMapModel([{ id: 'VE-A', value: 120 }], [], format);
console.log(map.regions.length, map.regions.find((r) => r.id === 'VE-A')?.ariaLabel);

console.log(computeSparkline([3, 5, null, 8], { width: 100, height: 28 }).d);
console.log(describeTarget(4672, 5200)?.text);

const flags = layoutAnnotations(
  [
    { category: 'D2', label: 'Falla' },
    { category: 'D2', label: 'Corte', tone: 'danger' },
  ],
  ['D1', 'D2', 'D3'],
  { centers: [50, 150, 250], plot: { x: 0, y: 30, w: 300, h: 200 } },
).flags;
console.log(
  annotationListItems(flags).map((i) => [i.number, i.label]),
  annotationNotes([{ category: 'D2', label: 'Falla' }], ['D1', 'D2']),
);
