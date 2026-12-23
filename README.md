# kai-charts

Dependency-free SVG chart components for management dashboards, with one headless core and two
renderers that share the same API, the same CSS and the same theme tokens:

| Package                              | For                 | Install                     |
| ------------------------------------ | ------------------- | --------------------------- |
| [`kai-charts`](packages/angular)     | Angular 20+         | `pnpm add kai-charts`       |
| [`kai-charts-react`](packages/react) | React 18+           | `pnpm add kai-charts-react` |
| [`kai-charts-core`](packages/core)   | Any (layouts, Intl) | `pnpm add kai-charts-core`  |

**Live demos (GitHub Pages):** [landing](https://k4bmb.github.io/kai-charts/) ·
[Angular demo + playground](https://k4bmb.github.io/kai-charts/angular/) ·
[React demo + playground](https://k4bmb.github.io/kai-charts/react/). Each playground has an
editable data panel (categories, series, every number) and generates the code to paste in your app.

- **Zero dependencies** beyond the framework. Pure SVG, no canvas, no d3.
- **Theme-aware**: colors come from `--kc-color-1..8` and `currentColor`, so charts inherit your
  app theme (light/dark/brand) without configuration.
- **Responsive** through `ResizeObserver`; fixed height, fluid width.
- **Accessible**: labelled SVG, keyboard-focusable data points with `aria-label`, visual tooltip,
  and an optional mirror `<table>` (`showTable`) for screen readers and print.
- **Intl formatting** with `es-VE` by default; any locale, Intl options or custom formatter.
- Loading and empty states built in. Zeros are data; only `null`/`undefined` is "no data".

## Components

| Component      | Angular              | React            | Status   |
| -------------- | -------------------- | ---------------- | -------- |
| Bar chart      | `kc-bar-chart`       | `BarChart`       | ✅ v0.1  |
| KPI card       | `kc-kpi-card`        | `KpiCard`        | ✅ v0.2  |
| Progress list  | `kc-progress-list`   | `ProgressList`   | ✅ v0.2  |
| Ranking list   | `kc-ranking-list`    | `RankingList`    | ✅ v0.2  |
| Venezuela map  | `kc-venezuela-map`   | `VenezuelaMap`   | ✅ v0.3  |
| Line chart     | `kc-line-chart`      | `LineChart`      | ✅ v0.3  |
| Ring chart     | `kc-ring-chart`      | `RingChart`      | ✅ v0.3  |
| Month calendar | `kc-month-calendar`  | `MonthCalendar`  | ✅ v0.4  |
| Ranking table  | `kc-ranking-table`   | `RankingTable`   | ✅ v0.4  |
| State map      | `kc-state-map`       | `StateMap`       | ✅ v0.6  |
| Data table     | `kc-data-table`      | `DataTable`      | ✅ v0.9  |
| Waterfall      | `kc-waterfall-chart` | `WaterfallChart` | ✅ v0.9  |
| Period picker  | `kc-period-picker`   | `PeriodPicker`   | ✅ v0.9  |
| Funnel         | `kc-funnel-chart`    | `FunnelChart`    | ✅ v0.11 |
| Gauge          | `kc-gauge-chart`     | `GaugeChart`     | ✅ v0.17 |

Every component exists in both renderers with the same inputs, the same DOM and the same `.kc-*`
CSS. The DOM/props/tests contract each pair follows lives in [`docs/contract.md`](docs/contract.md).
Requirements from consumer apps: [`docs/roadmap-reporting.md`](docs/roadmap-reporting.md) (management/financial reports),
[`docs/roadmap-academic.md`](docs/roadmap-academic.md) (academic control: alerts, timetable, pensum grid) and the small API
fixes in [`docs/requests.md`](docs/requests.md).

**Venezuela map.** A choropleth of the 24 states (Guayana Esequiba included, as Venezuelan law
establishes) + Distrito Capital + Dependencias Federales — 26 regions — that fills in as data
arrives: states without a value stay grey, states with data get the fill color with an opacity
proportional to the value. Every state shares the same thin border; nothing is hatched, dashed or
thickened on hover. Ids accept ISO 3166-2 codes (`VE-V`, `VE-GE` for Guayana Esequiba) or names
(`Zulia`, `Dtto. Capital`, `Vargas`). State capitals are drawn as small dots (name in the
tooltip), optional markers by `lat`/`lng` (mobile units), legend min → max with the filled/total
counter.
Geometry comes from Natural Earth (public domain), simplified with shared borders so neighbouring
states never overlap or leave gaps, and ships inside `kai-charts-core` (≈35 KB) — no external
data files.

**State map.** The same choropleth one level down: one state filled in **municipality by
municipality** — all 26 regions of the national map, 335 municipalities in total. The only dot is
the **state capital**; the professional reading of capitals and municipalities lives in the
tooltip, `Name = value` style: on the national map a state reads `Ciudadanos = 5.260` ·
`Capital = Maracaibo` · `Municipios = 21`, on a state map a municipality reads `Ciudadanos = 1.200`
· `Capital = <its seat>` (`showSeats` draws the seats as small dots if you want them). Ids accept
the municipality name (`Maracaibo`, accents optional), its slug (`san-francisco`) or its INE code
(`2313` = Maracaibo). Guayana Esequiba and Dependencias Federales have no municipal division, so
their maps are a single region; Distrito Capital and La Guaira have one municipality each. Each
state is a lazy chunk (2–46 KB) loaded on demand with `loadStateMap('Zulia')`, so an app that only
shows the national map ships none of them. Municipality polygons come from the OCHA Common
Operational Dataset for Venezuela (INE boundaries, via geoBoundaries, CC BY 3.0 IGO); names, INE
codes and seats from GeoNames (CC BY 4.0).

**Your style without your own CSS (v0.15).** Bars with a fixed thickness and gap in pixels
(`barThicknessPx`, `barGapPx`) and gradients from light to full color in bars (`fill="gradient"`,
per chart or per series) and in ranking and progress lists (`barFill="gradient"`).

**Explain the number (v0.18).** Line series can be `dashed` / `dotted` and project to the close
(`forecastFrom`: dotted stretch, hollow points, `Proyectado` in the tooltip); bar and line charts
take `annotations` (numbered flags on a category with tooltip, keyboard and a printable list); the
KPI card draws a `spark` mini trend and a `target` bar; maps get real `colorScale`s (linear, steps
or quantiles with a class legend); calendar, tables and tooltip gain their customisation inputs
and tokens.

**Your own content and a scatter chart (v0.19).** `kc-scatter-chart` / `ScatterChart` draws one
cloud per series (shape per series, log axes, sizes, medians, one tab stop). Templates put your
content inside the components: Angular `<ng-template kcCell="office" let-value let-row="row">`,
`kcHeader`, `kcToolbar`, `kcEmpty`, `kcTooltip`, `kcLegendItem`, `kcCenter`; React `renderCell`,
`renderHeader`, `toolbar`, `renderEmpty`, `renderTooltip`, `renderLegendItem`, `renderCenter`.
`tooltipRows` and `legendFormat` rewrite the texts without a template; `tooltipShared` opens one
tooltip per category. The core layouts are public API (see «Using the core without components»).

**Heatmap (v0.20).** `kc-heatmap` / `Heatmap` draws a matrix: categorical cells with a symbol
(`✓ ! – ·`) so a traffic light reads in black and white, or a sequential/diverging gradient with
its legend; row groups, today, partial columns, low-count hatching (`counts` + `minCount`),
totals, row sorting, a sticky label column and one tab stop with arrow keys.

**Today, shortcuts and bounds; horizontal waterfall (v0.21).** `kc-period-picker` / `PeriodPicker`
gains the chips «Hoy», «Ayer» and «Últimos 7 días» (`presets`), chips of your own
(`customPresets`) and `min` / `max`, which keep chips, arrows and calendar days inside your data.
`kc-waterfall-chart` / `WaterfallChart` takes `orientation="horizontal"` for long step names, and
every `tooltipRows` receives the `index` of the category, step or point it describes.

**One theme, stable parts, a gauge and table search (v0.17).** `provideKaiCharts({ theme: 'soft' })`
(or `<KaiChartsProvider config={{ theme }}>`) gives the whole app one look from public `--kc-*`
tokens and a few input defaults; every piece carries a stable `data-kc-part` name (`KC_PARTS`) to
style it without internal classes. New `kc-gauge-chart` / `GaugeChart` with traffic-light bands,
a goal and `role="meter"`; a compact KPI; rank styles, track height and font sizes in lists; half
rings, track color and center sizes in the ring. Data tables search as you type (any word order,
no accents) and draw a bar under a number.

**Measured fonts, legend, tables for the phone and Excel, every text (v0.16).** Charts lay out
with the font they are drawn with (`--kc-font-size`, `--kc-tick-font-size`, `--kc-value-font-size`,
or `tickFontSize` / `valueFontSize`), so a bigger font never overlaps; `endLabel="auto"`; the legend
on top, aligned and with round or line markers (`legendPosition`, `legendAlign`, `legendMarker`).
Data tables fix their first columns on the phone (`stickyColumns`), export a CSV that Excel in
Spanish opens in columns (`exportPreset="excel-es"`) or hand the rows to your app
(`exportMode="event"`). Every text the library writes by itself lives in one dictionary,
`KcTexts`, that you change once for the whole app.

**At the cut-off and against the goal (v0.14).** `partialFrom` hatches today's bar and dashes the
line up to it, so half a day does not read as a drop; ranking and progress lists take a `target`
per item (a goal mark) and a `projected` close.

**Reliable reading (v0.13).** End labels that never overlap (`endLabel="both"` replaces the
legend), never «-0» anywhere, waterfall step names in two lines, long text columns in data tables
(`wrap`) and map clicks that return your own datum, catalog id included.

**Goals, bands and percentiles (v0.12).** `referenceLines` draws a labelled goal on bar and line
charts, `reference` wraps a line in a ± tolerance band and flags the points outside it (with
sustained alerts), and `markers` puts a p90 mark over a median bar. Dense axes (90 days) draw one
label of every N, and the funnel never cuts its share on a phone.

**Axes for small screens (v0.10).** Category labels that do not fit rotate −35° (bars, lines,
waterfall) and long names of horizontal bars wrap into two lines, so a 390 px phone reads «ago
2026» and «Sala Resolutoria» whole. `axisFormat` formats only the value axis (compact amounts),
`colorBySign` paints gains and losses, and `KpiCard` `variant="card"` brings its own card frame.

**Reporting pack (v0.9).** Three pieces for financial and operational reports:

- **Data table** — an accounting grid: typed columns (`number`, `money` with the currency taken
  per row or per column, `percent` in percentage points, `date`, `badge` with tone colors), a
  totals row that sums every page (a money column that mixes currencies shows `—`, never a wrong
  sum), sort by any column (asc → desc → input order), paging, sticky header and CSV export (UTF-8
  with BOM, the same columns and order as on screen). Missing values read `—`, never `0`.
- **Waterfall chart** — how an amount turns into a result step by step: totals stand on the axis,
  the other steps float from the running total (up when positive, down when negative) joined by
  connectors; a `null` step reads «sin dato» and is never drawn as 0.
- **Period picker** — preset chips (week, fortnight, month, quarter, year, custom), ‹ › navigation
  and a human label (`Sem 42`, `1–15 oct 2026`, `Oct 2026`, `T4 2026`); the custom range uses two
  month calendars with the range drawn as a band, and invalid or too long ranges are never emitted.

Every tooltip in the library reads `Name = value` (names and values aligned in columns) on a
translucent background; both are pure CSS (`--kc-tooltip-opacity`).

Out of scope for v1: zoom, complex animations, image/PDF export (the data table exports CSV).

## Usage

### Angular

```ts
import { Component } from '@angular/core';
import { ChartPointEvent, ChartSeries, KcBarChart } from 'kai-charts';

@Component({
  selector: 'app-procedures',
  imports: [KcBarChart],
  template: `
    <kc-bar-chart
      orientation="horizontal"
      [categories]="categories"
      [series]="series"
      label="Trámites por tipo"
      showValues
      showTable
      (barClick)="onBarClick($event)"
    />
  `,
})
export class Procedures {
  categories = ['Nacimiento', 'Matrimonio', 'Defunción'];
  series: ChartSeries[] = [{ name: 'Trámites', data: [148, 22, 31] }];
  onBarClick(e: ChartPointEvent) {}
}
```

Styles are embedded in the components (`ViewEncapsulation.None`, `.kc-` prefixed): nothing to
import. Global defaults, texts and theme:

```ts
provideKaiCharts({ locale: 'en-US', texts: { emptyText: 'No data' }, theme: 'soft' });
```

### React

```tsx
import { BarChart } from 'kai-charts-react';
import 'kai-charts-react/styles.css';

export function Procedures() {
  return (
    <BarChart
      orientation="horizontal"
      categories={['Nacimiento', 'Matrimonio', 'Defunción']}
      series={[{ name: 'Trámites', data: [148, 22, 31] }]}
      label="Trámites por tipo"
      showValues
      showTable
      onBarClick={(e) => console.log(e)}
    />
  );
}
```

Global defaults, texts and theme: wrap the app in
`<KaiChartsProvider config={{ locale: 'en-US', texts: { emptyText: 'No data' }, theme: 'soft' }}>`.

Charts are presentation-only: they receive data already shaped by your presenters/view models
(`categories` + `series`) and never call services, so they fit a hexagonal architecture as a
pure UI adapter.

### Bar chart options (same names in both frameworks)

| Option           | Type                                        | Default    | Description                                           |
| ---------------- | ------------------------------------------- | ---------- | ----------------------------------------------------- |
| `categories`     | `string[]`                                  | `[]`       | Category labels                                       |
| `series`         | `ChartSeries[]`                             | `[]`       | `{ name, data: (number \| null)[], color? }`          |
| `orientation`    | `'vertical' \| 'horizontal'`                | `vertical` | Use horizontal for long category names                |
| `stacked`        | `boolean`                                   | `false`    | Stack series instead of grouping them                 |
| `height`         | `number`                                    | `280`      | px; width follows the container                       |
| `showLegend`     | `boolean \| 'auto'`                         | `'auto'`   | `'auto'` = only with 2+ series. Legend toggles series |
| `showValues`     | `boolean`                                   | `false`    | Value at the end of each bar (total when stacked)     |
| `showGrid`       | `boolean`                                   | `true`     |                                                       |
| `showTable`      | `boolean`                                   | `false`    | Mirror table below the chart (a11y, print)            |
| `barRadius`      | `number`                                    | `2`        | Far-end corners only; stack seams stay square         |
| `loading`        | `boolean`                                   | `false`    | Skeleton with `aria-busy`                             |
| `label`          | `string`                                    | `''`       | Accessible name; also the table caption               |
| `categoryHeader` | `string`                                    | config     | First column header of the table                      |
| `emptyText`      | `string`                                    | config     | Shown when every value is `null`/`undefined`          |
| `locale`         | `string`                                    | config     | BCP 47 locale for `Intl`                              |
| `valueFormat`    | `Intl.NumberFormatOptions \| (v) => string` | —          | e.g. `{ style: 'percent' }`                           |

Event: `barClick` (Angular output) / `onBarClick` (React prop) with
`{ seriesIndex, categoryIndex, series, category, value }` on click, Enter or Space.

### Region names and official codes

Both maps accept region names the way official catalogs write them — `EDO. MIRANDA`,
`EDO.NVA.ESPARTA`, `DTTO. FEDERAL`, `MP. BARUTA`, `MP. A JOSE DE SUCRE` — besides ids, plain
names and INE codes. Numeric codes go through `regionFromCode('1316', 'cne')` →
`{ level: 'municipality', stateId: 'VE-M', regionId: 'baruta' }` (CNE and INE numberings, never
mixed), and `cleanRegionName('EDO.NVA.ESPARTA')` → `Nueva Esparta` gives a display name.

## Theming

Components read CSS custom properties and fall back to sensible defaults, so nothing is required.
Define the tokens on `:root` (or any ancestor) to inherit your theme:

```css
:root {
  --kc-color-1: #2563eb; /* … --kc-color-8 */
  --kc-font-size: 12px;
  --kc-radius: 6px;
}
[data-theme='dark'] {
  --kc-tooltip-bg: #e2e8f0;
  --kc-tooltip-text: #0b1220;
}
```

Text, grid, axis and skeleton colors derive from `currentColor`, so a chart inside a dark card
is readable without extra work. The full token list with defaults lives in
[`packages/core/styles/tokens.css`](packages/core/styles/tokens.css) (shipped as
`kai-charts-core/styles/tokens.css` and `kai-charts/styles/tokens.css`). Tailwind 4 users can
map tokens from `@theme` variables: `--kc-color-1: var(--color-primary)`.

## Upgrading from an older 0.x

See «Migration 0.12 → 0.29» at the top of [CHANGELOG.md](CHANGELOG.md): no prop was renamed or
removed, one `data-kc-part` selector change (0.17), the defaults that moved, and the minimum
React/Angular versions.

## Using the core without components

`kai-charts-core` has no DOM dependency: every layout is a pure function that takes data and a
size and returns geometry (pixels, paths, labels). It runs in Node as-is, so a server can render the
same charts to SVG for a PDF, a PNG or an e-mail. The layouts are public API and follow semver.

Each example below runs with `node example.mjs` after `npm i kai-charts-core` (ESM; `.js` and
`.cjs` builds are both published). `createValueFormatter('es-VE')` gives the same number format
as the components.

### Bars — `computeBarLayout`

```js
import { computeBarLayout, createValueFormatter, resolveSeries } from 'kai-charts-core';

const format = createValueFormatter('es-VE');
const series = resolveSeries([{ name: 'Actas', data: [120, 340, 260] }]);
const layout = computeBarLayout({
  width: 600,
  height: 300,
  categories: ['Lun', 'Mar', 'Mié'],
  series,
  format,
});
for (const bar of layout.bars) {
  console.log(
    `<rect x="${bar.x}" y="${bar.y}" width="${bar.w}" height="${bar.h}" fill="${bar.color}"/>`,
  );
}
console.log(layout.categoryTicks.map((t) => t.label)); // ['Lun', 'Mar', 'Mié']
```

### Lines — `computeLineLayout`

```js
import { computeLineLayout, createValueFormatter, resolveSeries } from 'kai-charts-core';

const format = createValueFormatter('es-VE');
const layout = computeLineLayout({
  width: 600,
  height: 300,
  categories: ['D1', 'D2', 'D3', 'D4'],
  series: resolveSeries([{ name: 'Acumulado', data: [260, 590, 940, 1290], forecastFrom: 3 }]),
  format,
  showEndValues: true,
});
console.log(layout.series[0].d); // 'M…' path of the solid stretch
console.log(layout.series[0].forecastD); // the dotted projection
console.log(layout.endLabels[0].text); // '1.290 (proyectado)'
```

### Rings — `computeRingLayout`

```js
import { computeRingLayout, createValueFormatter } from 'kai-charts-core';

const layout = computeRingLayout({
  size: 200,
  items: [
    { name: 'Civil', value: 60 },
    { name: 'Penal', value: 40 },
  ],
  format: createValueFormatter('es-VE'),
});
console.log(layout.rings.map((r) => [r.name, r.r, r.dash, r.valueText])); // radius, arc length, '60'
```

### Funnel, waterfall and gauge — `computeFunnelLayout`, `computeWaterfallLayout`, `computeGaugeLayout`

```js
import {
  computeFunnelLayout,
  computeGaugeLayout,
  computeWaterfallLayout,
  createValueFormatter,
} from 'kai-charts-core';

const format = createValueFormatter('es-VE');
const percent = createValueFormatter('es-VE', { style: 'percent' });
const funnel = computeFunnelLayout({
  width: 600,
  steps: [
    { label: 'Solicitudes', value: 1000 },
    { label: 'Actas', value: 561 },
  ],
  format,
  percentFormat: percent,
});
const waterfall = computeWaterfallLayout({
  width: 600,
  height: 300,
  categories: ['Inicio', 'Altas', 'Bajas'],
  data: [100, 30, -12],
  format,
});
const gauge = computeGaugeLayout({
  width: 300,
  value: 56.1,
  max: 100,
  format: (v) => `${format(v)}%`,
});
console.log(funnel.steps.length, waterfall.steps.length, gauge.valueText); // 2 3 '56,1%'
```

### Scatter — `computeScatterLayout`

```js
import { computeScatterLayout, createValueFormatter } from 'kai-charts-core';

const format = createValueFormatter('es-VE');
const layout = computeScatterLayout({
  width: 600,
  height: 300,
  series: [
    {
      name: 'Masivo',
      points: [
        { x: 1, y: 200, size: 100 },
        { x: 2, y: 240, size: 400 },
      ],
    },
    {
      name: 'Ciudadano',
      points: [
        { x: 1, y: 0.8, size: 3 },
        { x: 2, y: 0 },
      ],
    },
  ],
  yScale: 'log',
  showMedian: true,
  xFormat: format,
  yFormat: (v) => `${format(v)} h`,
});
console.log(layout.points.map((p) => [p.series, p.x, p.y, p.r, p.d ?? 'circle']));
console.log(layout.medians.map((m) => m.text)); // ['Mediana Masivo = 220 h', …]
console.log(layout.excludedNote); // '1 punto con valor ≤ 0 no se dibuja en escala logarítmica'
```

### Calendar, map, KPI and tables

- `buildMonthGrid(year, month, events, kinds, { locale })` → title, weekdays, weeks of days
  (`iso`, `dots`, `ariaLabel`) and the kinds with their totals.
- `buildMapModel(data, markers, format, { colorScale, scaleType })` → one `MapRegionView` per
  state with `fill`, `path` and `ariaLabel`, plus the legend.
- `computeSparkline(values, { width, height })` and `describeTarget(value, target, locale)` → the
  KPI card pieces (`'90% de la meta'`).
- `buildDataTableModel(columns, rows, options)` and `buildTableModel(rows, columns, format, locale,
options)` → headers, rows, totals and the CSV (`dataTableCsv`).
- Annotations: `layoutAnnotations(notes, categories, { centers, plot })` → flags; `annotationListItems`
  and `annotationNotes` → the printed list and the mirror-table column.

The repository keeps these examples in `packages/core/examples/` (importing `../dist/index.js`)
and runs them in CI: `pnpm --filter kai-charts-core examples`.

## Using it without npm

- **Angular**: copy `packages/angular/projects/kai-charts/src/lib` into your app (e.g.
  `src/app/shared/ui/charts`) and install only `kai-charts-core`. The folder has no path aliases
  and uses only Angular 20+ APIs.
- **React**: copy `packages/react/src` the same way; import `styles.css` once.
- **Local package**: `pnpm build` then `pnpm add file:../kai-charts/packages/angular/dist/kai-charts`
  (or `file:../kai-charts/packages/react`).

## Repository layout

```
packages/core        kai-charts-core  · layouts, scales, Intl, palette, shared CSS (+ Vitest)
packages/angular     kai-charts       · Angular CLI workspace: library + demo/playground
packages/react       kai-charts-react · Vite library: components + hooks (+ Vitest/RTL)
packages/react-demo  React demo/playground (Vite)
site/                landing page deployed with both demos to GitHub Pages
```

## Development

```bash
pnpm install
pnpm build          # core → angular lib → react lib → react demo
pnpm test           # 65 specs across core, angular and react
pnpm dev:angular    # http://localhost:4200  (showcase, #/playground)
pnpm dev:react      # http://localhost:5173  (showcase, #/playground)
pnpm format         # Prettier, 100 columns
```

CI runs format, build and tests on every push; `main` deploys the landing and both demos to GitHub
Pages. Releases are published to npm with the manual **Publish to npm** workflow (needs the
`NPM_TOKEN` repository secret). Commits follow
[Conventional Commits](https://www.conventionalcommits.org/) in English; changes are tracked in
[CHANGELOG.md](CHANGELOG.md).

## License

[MIT](LICENSE) © Kaissar Mahfoud
