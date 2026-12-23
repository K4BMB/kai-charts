# Component contract (shared by the Angular and React renderers)

Every component is implemented twice (Angular `Kc*`, React function component) on top of the same
`kai-charts-core` helpers and the same `.kc-*` CSS. **This document is the source of truth for the
DOM, class names, props and behaviour**; both renderers must produce the same markup so one
stylesheet serves both and the demos look identical.

Conventions that apply to every component:

- Root element gets `kc-chart kc-<component>` (Angular: `host: { class }`; React: `className` on
  the root `div`, plus the user's `className`). React also accepts `style`.
- Inputs mirror 1:1: Angular `input()`/`output()`, React props (events as `onXxx`). Booleans use
  `booleanAttribute` in Angular so `<kc-x stacked />` works; numbers use `numberAttribute`.
- Defaults for `locale`, `emptyText`, `loadingText`, `categoryHeader` come from the global config
  (`KC_CONFIG` / `KaiChartsProvider`) → `KC_DEFAULTS` of the core.
- Numbers are formatted with `createValueFormatter(locale, valueFormat)` from the core; never
  with `toLocaleString` directly.
- `loading` replaces the content by a skeleton (`role="status" aria-busy="true"`); an empty data
  set shows `<kc-chart-state kind="empty">` / `<ChartState kind="empty">` with `emptyText`.
- Colors never hardcoded in markup: use the strings returned by the core (`seriesColor`,
  `toneColor`) as inline styles or `--kc-row-color` custom properties.
- Interactive rows/points: `tabindex="0"`, `aria-label`, Enter/Space trigger the click handler
  (`preventDefault` on keys), clickable class only when a handler is attached.
- Stylesheets live in `packages/core/styles/<component>.css`; Angular inlines them with
  `styles: "@import 'kai-charts-core/styles/<component>.css';"` + `ViewEncapsulation.None`; React
  imports them in `packages/react/src/styles.css`.
- Tests mirror each other (Angular `*.spec.ts` with TestBed, React `*.spec.tsx` with Testing
  Library) and cover the cases listed under each component.

---

## Trend chip (shared fragment, not a component)

Produced from `describeTrend(value, locale, format?, invert?)` → `{ text, direction, tone }`.

```html
<span class="kc-trend kc-trend--up kc-tone--success">
  <svg
    class="kc-trend__arrow"
    viewBox="0 0 12 12"
    aria-hidden="true"
    fill="none"
    stroke="currentColor"
    stroke-width="1.6"
    stroke-linecap="round"
    stroke-linejoin="round"
  >
    <path d="M3 9 9 3M4.5 3H9v4.5" />
  </svg>
  <span>+12%</span>
</span>
```

- Modifier `kc-trend--<direction>` (`up` | `down` | `flat`) and `kc-tone--<tone>`
  (`success` | `danger` | `neutral`). The CSS rotates the arrow for `down`; for `flat` render the
  same markup (muted color).

---

## KPI card — `kc-kpi-card` / `KpiCard`

| Input / prop  | Type                                                                                                                  | Default           | Notes                                           |
| ------------- | --------------------------------------------------------------------------------------------------------------------- | ----------------- | ----------------------------------------------- |
| `label`       | `string`                                                                                                              | —                 | Required                                        |
| `value`       | `number \| string`                                                                                                    | —                 | Numbers formatted; strings rendered as-is       |
| `subtext`     | `string`                                                                                                              | `''`              | Secondary line (`en el período`)                |
| `trend`       | `number`                                                                                                              | —                 | Variation (ratio by default, see `trendFormat`) |
| `trendFormat` | `ValueFormat`                                                                                                         | `KC_TREND_FORMAT` | Intl options or function for the trend          |
| `invertTrend` | `boolean`                                                                                                             | `false`           | Down is good (costs, incidents)                 |
| `valueFormat` | `ValueFormat`                                                                                                         | —                 |                                                 |
| `locale`      | `string`                                                                                                              | config            |                                                 |
| `color`       | `string`                                                                                                              | —                 | Accent for the icon circle (`--kc-kpi-accent`)  |
| `loading`     | `boolean`                                                                                                             | `false`           | Skeleton                                        |
| icon          | Angular: `<ng-content select="[kcIcon]">` (export directive `KcIcon`, selector `[kcIcon]`); React: `icon?: ReactNode` | —                 | Wrapper rendered only when an icon exists       |

DOM:

```html
<div class="kc-chart kc-kpi" style="--kc-kpi-accent: <color>">
  <!-- style only when color given; add kc-kpi--loading when loading -->
  <div class="kc-kpi__icon" aria-hidden="true">…projected svg…</div>
  <!-- only with icon -->
  <div class="kc-kpi__body">
    <div class="kc-kpi__label">Jornadas ejecutadas</div>
    <div class="kc-kpi__value">128</div>
    <div class="kc-kpi__meta">
      <!-- only when trend or subtext -->
      <span class="kc-trend …">…</span>
      <!-- only when trend is a number -->
      <span class="kc-kpi__subtext">vs período anterior</span>
      <!-- only when subtext -->
    </div>
  </div>
</div>
```

Loading: same structure with `kc-kpi--loading` on the root, `role="status" aria-busy="true"` on
the root, label/value/meta texts replaced by non-breaking spaces (the CSS paints skeleton blocks).

Tests (both renderers):

1. renders label, formatted value (`40415` → `40.415` with es-VE) and subtext;
2. renders a string value verbatim (`'Bs. 386,40'`);
3. `trend=0.12` → `.kc-trend.kc-trend--up.kc-tone--success` with text `+12%`;
4. `trend=-0.05 invertTrend` → `.kc-tone--success`; `trend=-0.05` alone → `.kc-tone--danger`;
5. no trend and no subtext → no `.kc-kpi__meta`;
6. icon provided → `.kc-kpi__icon` exists; absent otherwise;
7. `color="#b45309"` → root style contains `--kc-kpi-accent`;
8. `loading` → root has `aria-busy="true"` and `.kc-kpi--loading`.

---

## Progress list — `kc-progress-list` / `ProgressList`

Core: `buildProgressRows(items, format, max?)` → `ProgressRowView[]`.

| Input / prop  | Type                                                   | Default | Notes                                                                                                                                                                                                              |
| ------------- | ------------------------------------------------------ | ------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `items`       | `ProgressItem[]`                                       | `[]`    | `{ label, value, max?, tone?, color?, caption?, valueText? }`                                                                                                                                                      |
| `max`         | `number`                                               | —       | List maximum (default: largest value)                                                                                                                                                                              |
| `showValues`  | `boolean`                                              | `true`  |                                                                                                                                                                                                                    |
| `valueFormat` | `ValueFormat`                                          | —       |                                                                                                                                                                                                                    |
| `locale`      | `string`                                               | config  |                                                                                                                                                                                                                    |
| `label`       | `string`                                               | `''`    | `aria-label` of the list                                                                                                                                                                                           |
| `loading`     | `boolean`                                              | `false` |                                                                                                                                                                                                                    |
| `emptyText`   | `string`                                               | config  |                                                                                                                                                                                                                    |
| event         | `itemClick` / `onItemClick(item: ProgressItem, index)` | —       | Rows become focusable/clickable only when attached (React: prop defined; Angular: always attach handlers, add the clickable class when `itemClick` has observers — simpler: always clickable/focusable in Angular) |

DOM:

```html
<ul class="kc-chart kc-progress" role="list" aria-label="…">
  <li
    class="kc-progress__item kc-tone--danger [kc-progress__item--clickable]"
    style="--kc-row-color: var(--kc-danger, #dc2626)"
    tabindex="0"
    aria-label="Amazonas: 1,7"
  >
    <div class="kc-progress__head">
      <span class="kc-progress__dot" aria-hidden="true"></span>
      <span class="kc-progress__label">Amazonas</span>
      <span class="kc-progress__value">1,7</span>
      <!-- only when showValues -->
    </div>
    <div
      class="kc-progress__track"
      role="progressbar"
      aria-valuemin="0"
      aria-valuemax="21.3"
      aria-valuenow="1.7"
      aria-label="Amazonas: 1,7"
    >
      <div class="kc-progress__bar" style="width: 7.98%"></div>
    </div>
    <div class="kc-progress__caption">Desatendida · 280 trámites</div>
    <!-- only when caption -->
  </li>
</ul>
```

Loading → `<kc-chart-state kind="loading" [height]="items().length * 56 || 160">` (React same
numbers). Empty (`items.length === 0`) → `kind="empty"` with `emptyText`, height 120.

Tests:

1. renders one `li` per item with label, value and caption;
2. bar widths relative to the largest value (`21.3` → `100%`, `1.7` → `7.98%`), `max` input respected;
3. tone class and `--kc-row-color` from the core (`var(--kc-danger, #dc2626)`), custom `color` wins;
4. `role="progressbar"` with `aria-valuenow`/`aria-valuemax`;
5. `showValues=false` hides `.kc-progress__value`;
6. empty → `.kc-state--empty`; loading → `[aria-busy="true"]`;
7. click and Enter on a row emit `(item, index)`.

---

## Ranking list — `kc-ranking-list` / `RankingList`

Core: `buildRankingRows(items, format, { limit, sort })` → `RankingRowView[]`.

| Input / prop  | Type                                                  | Default | Notes                                          |
| ------------- | ----------------------------------------------------- | ------- | ---------------------------------------------- |
| `items`       | `RankingItem[]`                                       | `[]`    | `{ id?, label, sublabel?, value, color? }`     |
| `limit`       | `number`                                              | —       | Top N                                          |
| `sort`        | `'desc' \| 'asc' \| 'none'`                           | `desc`  |                                                |
| `showBars`    | `boolean`                                             | `true`  |                                                |
| `showRank`    | `boolean`                                             | `true`  |                                                |
| `valueFormat` | `ValueFormat`                                         | —       |                                                |
| `locale`      | `string`                                              | config  |                                                |
| `label`       | `string`                                              | `''`    | `aria-label`                                   |
| `loading`     | `boolean`                                             | `false` |                                                |
| `emptyText`   | `string`                                              | config  |                                                |
| event         | `itemClick` / `onItemClick(item: RankingItem, index)` | —       | `item` is the ORIGINAL item (find by id/label) |

DOM:

```html
<ol class="kc-chart kc-ranking" aria-label="…">
  <li
    class="kc-ranking__item kc-ranking__item--first [kc-ranking__item--clickable]"
    style="--kc-row-color: var(--kc-color-1, #2563eb)"
    tabindex="0"
    aria-label="1. Zulia: 5.260"
  >
    <span class="kc-ranking__rank" aria-hidden="true">1</span>
    <!-- only when showRank -->
    <div class="kc-ranking__body">
      <div class="kc-ranking__head">
        <span class="kc-ranking__label">Zulia</span>
        <span class="kc-ranking__sublabel">UM-ZUL-02</span>
        <!-- only when sublabel -->
        <span class="kc-ranking__value">5.260</span>
      </div>
      <div class="kc-ranking__track" aria-hidden="true">
        <!-- only when showBars -->
        <div class="kc-ranking__bar" style="width: 100%"></div>
      </div>
    </div>
  </li>
</ol>
```

`kc-ranking__item--first` only on rank 1. Loading/empty like the progress list (row height 52).

Tests:

1. sorts descending by default and numbers ranks 1..N; `sort="none"` keeps the input order;
2. `limit=5` renders 5 of 7 items;
3. bar widths relative to the first row (second row `93.92%`);
4. first row has `kc-ranking__item--first`, others not;
5. value formatted with es-VE (`5.260`); sublabel rendered when present;
6. `showBars=false` → no `.kc-ranking__track`; `showRank=false` → no `.kc-ranking__rank`;
7. click/Enter emit the original item and index;
8. empty → `.kc-state--empty`; loading → `[aria-busy="true"]`.

---

## Showcase additions (both demos, same wording)

Restructure the showcase page into titled blocks, in this order:

1. **Indicadores** — a responsive grid (`repeat(auto-fit, minmax(260px, 1fr))`, each KPI inside a
   `.card`) with the six KPIs below. The demo-level checkboxes "Cargando" applies to them too.
2. **Barras** — the existing six bar-chart cards, unchanged.
3. **Listas** — two cards side by side: "Densidad de atención por región" (hint: `Atenciones por
1.000 habitantes · semáforo decidido por el presenter`) with the progress list, and
   "Ciudadanos atendidos por estado" (hint: `Top 5 · últimos 6 meses`) with the ranking list
   (`limit=5`). "Sin datos" checkbox → pass `[]`; "Cargando" → `loading`.

Block markup: `<section class="block"><h2 class="block__title">Indicadores</h2>…</section>`;
`.block + .block { margin-top: 28px }`, `.block__title { font-size: 1.15rem; margin: 0 0 12px }`.

Sample data to add to `sample-data.ts` (identical in both demos):

```ts
export type KpiIcon = 'calendar' | 'file' | 'users' | 'user-plus' | 'card' | 'alert';

export interface KpiSample {
  label: string;
  value: number | string;
  subtext?: string;
  trend?: number;
  invertTrend?: boolean;
  valueFormat?: Intl.NumberFormatOptions;
  icon: KpiIcon;
}

export const KPIS: KpiSample[] = [
  {
    label: 'Jornadas ejecutadas',
    value: 128,
    trend: 0.12,
    subtext: 'vs período anterior',
    icon: 'calendar',
  },
  { label: 'Actas emitidas / procesadas', value: 40415, subtext: 'en el período', icon: 'file' },
  { label: 'Ciudadanos atendidos', value: 31480, subtext: 'personas únicas', icon: 'users' },
  {
    label: 'Subregistro regularizado',
    value: 2946,
    subtext: 'personas formalizadas',
    icon: 'user-plus',
  },
  {
    label: 'Costo por trámite',
    value: 386.4,
    valueFormat: { style: 'currency', currency: 'VES', maximumFractionDigits: 2 },
    subtext: 'promedio operacional por acta',
    icon: 'card',
  },
  {
    label: 'Incidencias técnicas',
    value: 117,
    trend: -0.05,
    invertTrend: true,
    subtext: '0,9 por jornada',
    icon: 'alert',
  },
];

export const DENSITY: ProgressItem[] = [
  { label: 'Amazonas', value: 1.7, tone: 'danger', caption: 'Desatendida · 280 trámites' },
  { label: 'Delta Amacuro', value: 1.9, tone: 'danger', caption: 'Desatendida · 340 trámites' },
  { label: 'Bolívar', value: 4.1, tone: 'warning', caption: 'Cobertura baja · 2.340 trámites' },
  { label: 'Apure', value: 5.5, tone: 'warning', caption: 'Cobertura baja · 1.180 trámites' },
  {
    label: 'Miranda',
    value: 21.3,
    tone: 'success',
    caption: 'Cobertura adecuada · 6.840 trámites',
  },
];

export const CITIZENS_BY_STATE: RankingItem[] = [
  { id: 'VE-V', label: 'Zulia', value: 5260 },
  { id: 'VE-M', label: 'Miranda', value: 4940 },
  { id: 'VE-A', label: 'Distrito Capital', value: 3830 },
  { id: 'VE-G', label: 'Carabobo', value: 3540 },
  { id: 'VE-K', label: 'Lara', value: 3390 },
  { id: 'VE-B', label: 'Anzoátegui', value: 2980 },
  { id: 'VE-F', label: 'Bolívar', value: 2340 },
];
```

Icons for the KPI cards (hand-drawn, no license concerns). All share
`<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">`:

| icon        | inner markup                                                                                                                                |
| ----------- | ------------------------------------------------------------------------------------------------------------------------------------------- |
| `calendar`  | `<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M8 3v4M16 3v4M3 10h18"/>`                                                        |
| `file`      | `<rect x="5" y="3" width="14" height="18" rx="2"/><path d="M9 8h6M9 12h6M9 16h4"/>`                                                         |
| `users`     | `<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20a6.5 6.5 0 0 1 13 0"/><circle cx="17" cy="9" r="2.5"/><path d="M15.5 14.5a5 5 0 0 1 6 5"/>` |
| `user-plus` | `<circle cx="10" cy="8" r="3.5"/><path d="M3.5 20a6.5 6.5 0 0 1 13 0M19 8v6M16 11h6"/>`                                                     |
| `card`      | `<rect x="3" y="6" width="18" height="13" rx="2"/><path d="M3 10h18M7 15h4"/>`                                                              |
| `alert`     | `<path d="M12 4 2.5 20h19L12 4z"/><path d="M12 10v4M12 17.5v.5"/>`                                                                          |

Angular: a small demo component `app-kpi-icon [name]` with a `@switch` renders them; React: a
`KpiIcon({ name })` component. In the KPI card: Angular `<svg kcIcon …>` is awkward through a
wrapper component, so project the demo component itself: `<app-kpi-icon kcIcon [name]="k.icon" />`
(the `kcIcon` attribute on the host is what the `select="[kcIcon]"` slot needs; the inner svg must
be `display:block`). React: `icon={<KpiIcon name={k.icon} />}`.

---

## Tooltip rows read `Name = value` (shared, both renderers, no DOM change)

`kai-charts-core/styles/tooltip.css` lays the tooltip out as a 3-column grid (swatch · name ·
value) with `.kc-tooltip__row { display: contents }` and `.kc-tooltip__value::before { content: '= ' }`,
so every tooltip in the library reads `Ciudadanos = 5.260` / `Capital = Maracaibo` with the names
and the values aligned across rows. The DOM stays exactly as before (`.kc-tooltip__title`,
`.kc-tooltip__row[--active]` > optional `.kc-tooltip__swatch` + `.kc-tooltip__name` + `.kc-tooltip__value`),
so `textContent` assertions see no `=`; rows without a swatch (capital, municipalities) leave the
first column empty. Translucent background: `--kc-tooltip-opacity` (0.82). Nothing to do in the
renderers besides keeping that DOM.

## Venezuela map — `kc-venezuela-map` / `VenezuelaMap`

Choropleth of the 24 states (Guayana Esequiba included — a Venezuelan state by law, drawn exactly
like the others; id `VE-GE`, it has no ISO code) + Distrito Capital + Dependencias Federales — 26
regions — that **fills in as data arrives**: regions without a value stay grey, regions with data
are painted with one color whose opacity grows with the value (`buildMapModel` → `opacity` 0.18–1).
Every region shares one border style (same color and width, never dashed, never thickened on
hover: hover darkens the fill instead). Geometry ships in the core (`VENEZUELA_STATES`,
`VENEZUELA_VIEWBOX` 800×614, Natural Earth, public domain). Optional markers (mobile units) are projected with `projectVenezuela(lat, lng)`.

Core: `buildMapModel(data, markers, format, { highlight, emptyText, minOpacity })` → `MapModel`
(`regions`, `markers`, `legend`, `unmatched`, `filled`, `total`); `regionAnchor(region, width)`
gives the tooltip anchor in px; `normalizeRegionId()` accepts ISO codes or names.

| Input / prop                       | Type                                                                                          | Default          | Notes                                                                                                                                                  |
| ---------------------------------- | --------------------------------------------------------------------------------------------- | ---------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `data`                             | `MapDatum[]`                                                                                  | `[]`             | `{ id: 'VE-V' \| 'Zulia', value, label? }`                                                                                                             |
| `markers`                          | `MapMarker[]`                                                                                 | `[]`             | `{ id, lat, lng, label?, value?, color? }`                                                                                                             |
| `color`                            | `string`                                                                                      | `seriesColor(0)` | Fill color for regions with data                                                                                                                       |
| `highlight`                        | `string \| string[]`                                                                          | `[]`             | Ids (or names) drawn with a strong outline                                                                                                             |
| `showLegend`                       | `boolean`                                                                                     | `true`           | Gradient min→max + empty swatch + `filled/total`                                                                                                       |
| `showLabels`                       | `boolean`                                                                                     | `false`          | Short state names at their label points                                                                                                                |
| `showTable`                        | `boolean`                                                                                     | `false`          | Mirror table: state · value (all 26 regions)                                                                                                           |
| `showCapitals`                     | `boolean`                                                                                     | `true`           | Small dot on every state capital (24; Dependencias Federales and Guayana Esequiba have none). Dots only: the tooltip rows do not depend on it          |
| `capitalHeader`                    | `string`                                                                                      | `'Capital'`      | Name of the `Capital = Maracaibo` tooltip row (no swatch); `''` hides the row                                                                          |
| `municipalitiesHeader`             | `string`                                                                                      | `'Municipios'`   | Name of the `Municipios = 21` tooltip row (count from `municipalityCount`; absent for Guayana Esequiba and Dependencias Federales); `''` hides the row |
| `valueHeader`                      | `string`                                                                                      | `'Valor'`        | Table column header                                                                                                                                    |
| `emptyText`                        | `string`                                                                                      | config           | Tooltip/table text for regions without data                                                                                                            |
| `minOpacity`                       | `number`                                                                                      | `0.18`           |                                                                                                                                                        |
| `label`                            | `string`                                                                                      | `''`             | `aria-label` of the svg                                                                                                                                |
| `locale`, `valueFormat`, `loading` | as usual                                                                                      |                  |                                                                                                                                                        |
| events                             | `regionClick` / `onRegionClick({ id, name, value })`, `markerClick` / `onMarkerClick(marker)` |                  |                                                                                                                                                        |

DOM:

```html
<div class="kc-chart kc-map" style="--kc-map-fill: <color>; --kc-map-min: 18%">
  <div class="kc-plot">
    <svg class="kc-svg kc-map__svg" viewBox="0 0 800 614" role="group" aria-label="…">
      <!-- regions: those without data first, with data next, highlighted last (so outlines stay visible) -->
      <path
        class="kc-map__region kc-map__region--empty"
        d="…"
        role="img"
        tabindex="0"
        aria-label="Lara: Sin datos"
        data-id="VE-K"
      />
      <path
        class="kc-map__region [kc-map__region--highlighted] [kc-map__region--clickable]"
        d="…"
        style="fill: <color>"
        fill-opacity="0.63"
        role="img"
        tabindex="0"
        aria-label="Zulia: 5.260"
        data-id="VE-V"
      />
      <text class="kc-map__label" x y>Zulia</text>
      <!-- showLabels, one per region, after all paths -->
      <circle class="kc-map__capital" cx cy r="3" aria-hidden="true" />
      <!-- showCapitals: one per region with a capital, after labels and before markers -->
      <g
        class="kc-map__marker [kc-map__marker--clickable]"
        transform="translate(x y)"
        style="--kc-marker-color: <color>"
        role="img"
        tabindex="0"
        aria-label="UM-ZUL-02: 14"
      >
        <circle class="kc-map__marker-halo" r="9" />
        <circle class="kc-map__marker-dot" r="4.5" />
      </g>
    </svg>
    <kc-tooltip /> <Tooltip />
    <!-- title = region/marker name, one row: value -->
  </div>
  <div class="kc-map__legend">
    <!-- showLegend && legend.visible -->
    <span class="kc-map__legend-min">0</span>
    <span class="kc-map__legend-bar"></span>
    <span class="kc-map__legend-max">5.260</span>
    <span class="kc-map__legend-empty"><i class="kc-map__legend-swatch"></i>Sin datos · 13/26</span>
  </div>
  <kc-chart-table … />
  <!-- showTable: categories = names, series = [{ name: valueHeader, data: values }] -->
</div>
```

Behaviour: hover/focus on a region or marker → tooltip anchored at `regionAnchor(region, width)`
(marker: its x/y scaled the same way), placement `mapTooltipPlacement(anchor.x, width)` (`right`
near the west edge, `left` near the east edge, `top` elsewhere), rows from the core:
`mapTooltipRows(region, { valueHeader, color, capitalHeader, municipalitiesHeader })` →
`Ciudadanos = 5.260` · `Capital = Maracaibo` (regions with a capital) · `Municipios = 21` (states
with a municipal division; never on a state map). Markers keep one row `[{ name: valueHeader, value: valueText, color }]`;
leave/blur hides it. Click, Enter, Space → `regionClick` with `{ id, name, value }` (value `null`
without data). `loading` → `kc-chart-state kind="loading"` with height `round(width × 614 / 800)`.
There is **no empty state**: an empty `data` array still draws the grey map (that is the point).
Width comes from `observeWidth` / `useContainerWidth`.

Tests (both renderers):

1. renders 26 `.kc-map__region` paths, `VE-GE` (Guayana Esequiba) among them as a regular,
   focusable region; no `<pattern>`, no `.kc-map__claim` path, no `stroke-dasharray`;
2. regions without data have `kc-map__region--empty` and no inline fill; with data they carry
   `fill-opacity` (max value → `1`) and the fill color;
3. `highlight="Zulia"` → that path has `kc-map__region--highlighted` and is the last `path`;
4. tooltip on focus of Zulia shows the title `Zulia` and the rows `Ciudadanos 5.260`, `Capital
Maracaibo`, `Municipios 21` (textContent; the `=` is CSS); Guayana Esequiba shows the value
   row only; `showCapitals=false` removes the 24 dots but keeps the rows; hides on blur;
5. `regionClick` on click and Enter with `{ id: 'VE-V', name: 'Zulia', value: 5260 }`;
6. markers: one `g.kc-map__marker` per marker with `aria-label`, `markerClick` on click;
7. legend shows min/max texts and `filled/total` (`3/26`); hidden when no data or `showLegend=false`;
8. `showLabels` renders 26 `.kc-map__label` texts; `showTable` renders 26 rows;
9. `loading` → `[aria-busy="true"]` and no svg.

Showcase (both demos): block **Mapa** between _Indicadores_ and _Barras_: one wide card
"Ciudadanos atendidos por estado" with a two-column body (map 1.4fr · ranking list 1fr, stacking
under 760px). Map: `data` starts **empty** (every state grey), no `markers`, no `highlight`,
`valueHeader="Ciudadanos"`, `label="Ciudadanos atendidos por estado"`; the only dots are the
capitals. 800 ms after the page shows up the map fills in by itself, one state every 400 ms, in
`ARRIVAL_SEQUENCE` order (the `CITIZENS_MAP` states first, then the rest with deterministic values
below the Top 5) so the "se va llenando" behaviour is seen without clicking. **Simular llegada de
datos** replays it from empty; **Reiniciar** empties the map. The ranking list shows
`CITIZENS_BY_STATE` (`limit=5`). "Cargando" checkbox → `loading`; "Tabla espejo" → `showTable`.

```ts
export const CITIZENS_MAP: MapDatum[] = [
  { id: 'VE-V', value: 5260 },
  { id: 'VE-M', value: 4940 },
  { id: 'VE-A', value: 3830 },
  { id: 'VE-G', value: 3540 },
  { id: 'VE-K', value: 3390 },
  { id: 'VE-B', value: 2980 },
  { id: 'VE-F', value: 2340 },
  { id: 'VE-D', value: 2210 },
  { id: 'VE-S', value: 1870 },
  { id: 'VE-L', value: 1420 },
  { id: 'VE-I', value: 1310 },
  { id: 'VE-N', value: 1190 },
];

export const MOBILE_UNITS: MapMarker[] = [
  { id: 'UM-ZUL-02', lat: 10.6427, lng: -71.6125, label: 'UM-ZUL-02 · Maracaibo', value: 14 },
  { id: 'UM-ZUL-05', lat: 10.3981, lng: -71.4451, label: 'UM-ZUL-05 · Cabimas', value: 9 },
  { id: 'UM-LAR-04', lat: 10.0678, lng: -69.3467, label: 'UM-LAR-04 · Barquisimeto', value: 11 },
  { id: 'UM-CAR-04', lat: 10.162, lng: -68.0077, label: 'UM-CAR-04 · Valencia', value: 11 },
  { id: 'UM-ARA-01', lat: 10.2469, lng: -67.5958, label: 'UM-ARA-01 · Maracay', value: 8 },
  { id: 'UM-DC-04', lat: 10.4806, lng: -66.9036, label: 'UM-DC-04 · Caracas', value: 10 },
  { id: 'UM-MIR-04', lat: 10.2442, lng: -66.5906, label: 'UM-MIR-04 · Los Teques', value: 13 },
  { id: 'UM-BOL-01', lat: 8.2906, lng: -62.7205, label: 'UM-BOL-01 · Puerto Ordaz', value: 7 },
  { id: 'UM-TAC-01', lat: 7.7669, lng: -72.225, label: 'UM-TAC-01 · San Cristóbal', value: 6 },
];
```

---

## State map — `kc-state-map` / `StateMap`

The same choropleth as the Venezuela map, one level down: **one state, filled in municipality by
municipality**. 26 maps (24 states incl. Guayana Esequiba, Distrito Capital, Dependencias
Federales): 335 municipalities in total, plus Guayana Esequiba and Dependencias Federales as
single-region maps (no municipal division). Distrito Capital (Libertador) and La Guaira (Vargas)
also have one municipality. Every map carries the **state capital** (`geometry.capital`, none for
Dependencias Federales and Guayana Esequiba) and every municipality its **seat**
(`regions[].capital`, 332 of 335). The professional reading of both lives in the **tooltip**
(`Ciudadanos = 1.200` · `Capital = Maracaibo`), not in extra dots: by default the only dot is the
state capital; the seats are drawn only with `showSeats`.

Core (`kai-charts-core`): `loadStateMap(state)` → `Promise<RegionMapGeometry>` by id (`VE-V`),
name (`Zulia`) or alias (`Esequibo`); each state is a lazy chunk (2–46 KB), cached after the first
load; rejects for unknown states (`hasStateMap()` checks first). `STATE_MAPS` lists
`{ id, name, regions }` for pickers. `buildMapModel(data, markers, format, { geometry })` joins
data with THAT geometry (`resolveRegionId(geometry, input)` accepts the slug id `maracaibo`, the
name with any accents/case `Maracaibo`, the short name `J. E. Lossada` and the INE code `2313`).
The model has `capital` (state capital projected in px) besides `regions[].capitalPoint` (seats).
`regionAnchor(region, width, geometry.viewBox.width)` and `projectPoint(geometry.projection, lat,
lng)` replace the national-map-only helpers inside the renderer. Municipality ids are slugs of the
official name (`san-francisco`); `code` is the 4-digit INE code (state + municipality).

Inputs / props: **all of the Venezuela map's** (`data`, `markers`, `color`, `highlight`,
`showLegend`, `showLabels`, `showTable`, `showCapitals`, `capitalHeader`, `valueHeader`,
`emptyText`, `minOpacity`, `label`, `locale`, `valueFormat`, `loading`, events) plus:

| Input / prop       | Type                | Default                  | Notes                                                                                                       |
| ------------------ | ------------------- | ------------------------ | ----------------------------------------------------------------------------------------------------------- |
| `state`            | `string`            | `''`                     | State id, name or alias; the geometry is loaded with `loadStateMap` (skeleton meanwhile)                    |
| `showSeats`        | `boolean`           | `false`                  | Small dot (`.kc-map__capital`, r=3) on every municipal seat; `showCapitals` only governs the state capital  |
| `geometry`         | `RegionMapGeometry` | `undefined`              | Preloaded geometry (sync render, no skeleton); when set, `state` is ignored                                 |
| `regionHeader`     | `string`            | `'Municipio'`            | Header of the first table column (the Venezuela map keeps the config `categoryHeader`)                      |
| `unknownStateText` | `string`            | `'Estado no disponible'` | Text of the empty state shown when `state` is unknown (`hasStateMap` false) or the load fails               |
| `regionClick`      | event               |                          | `{ id, name, value, code? }` — `code` is the INE code of the municipality (`undefined` on the national map) |

DOM: **identical to the Venezuela map** (`.kc-chart.kc-map`, `.kc-map__region[data-id=<slug>]`,
labels, markers, tooltip, legend `filled/total`, table) with the state's own `viewBox`
(`0 0 800 <height>`). Dots, in this order after the labels and before the markers: the seats
(`showSeats`, one `circle.kc-map__capital r="3"` per municipality with a seat) and then the state
capital — same size as every other capital dot, just solid:

```html
<circle class="kc-map__capital kc-map__capital--state" cx cy r="3" aria-hidden="true" />
<!-- showCapitals && model.capital (state maps only; the national map never renders it) -->
```

Both renderers reuse the Venezuela map's implementation instead of copying it: Angular keeps one
template (`venezuela-map.html`) and one abstract `@Directive() KcRegionMapBase` with every input,
output, computed and handler, parameterised by an abstract `geometry` signal;
`KcVenezuelaMap extends KcRegionMapBase` (constant `VENEZUELA_MAP`) and `KcStateMap extends
KcRegionMapBase` (loaded geometry). React exports an internal `RegionMap({ geometry, …props })`
that `VenezuelaMap` (geometry `VENEZUELA_MAP`) and `StateMap` (hook `useStateMap(state, geometry)`)
render. Skeleton height while the geometry loads: `round(width × 614 / 800)`; once loaded,
`round(width × viewBox.height / viewBox.width)`. Changing `state` shows the skeleton again and
swaps the regions when the new chunk arrives (stale responses are ignored: keep a request token).
Tooltip rows on a municipality come from `mapTooltipRows(region, { valueHeader, color, capitalHeader, geometry })`:
`Ciudadanos = 1.200` and `Capital = <seat>` (when the municipality has one; independent of the
dots; `capitalHeader=""` hides it); there is never a `Municipios` row on a state map. Everything else (hover,
focus, click, Enter, Space, `highlight`, `showLabels` with `short`, table, legend) behaves exactly
as on the national map.

Tests (both renderers; load Zulia once with `await loadStateMap('Zulia')` in `beforeAll` and pass
it as `geometry` for the sync cases):

1. `geometry` = Zulia → 21 `.kc-map__region` with slug `data-id`s (`maracaibo`,
   `jesus-enrique-lossada`), svg `viewBox="0 0 800 <zulia.viewBox.height>"`, no skeleton;
2. `state="Zulia"` (no `geometry`) → `[aria-busy="true"]` skeleton first, 21 regions after the
   promise resolves (`await fixture.whenStable()` / `await findBy…`); `state="Falcón"` afterwards →
   skeleton again, then 25 regions;
3. data by name and INE code (`{ id: 'Maracaibo', value: 5260 }`, `{ id: <code of cabimas>, value: 900 }`)
   paints those two (fill-opacity `1` on the max), legend reads `2/21`;
4. by default exactly one `circle.kc-map__capital` and it is `.kc-map__capital--state`
   (Maracaibo, r=3); `showSeats` adds the 21 seat dots (22 in total); `showCapitals=false` removes
   the state capital (the seats stay when `showSeats`);
5. tooltip on focus of `maracaibo`: title `Maracaibo`, rows `Ciudadanos 5.260` and `Capital
Maracaibo` (also with `showCapitals=false`); no `Municipios` row;
6. `regionClick` on click and Enter with `{ id: 'maracaibo', name: 'Maracaibo', value: 5260, code: <code> }`;
7. `state="Narnia"` → `kc-chart-state kind="empty"` with `Estado no disponible` and no svg;
8. `showTable` → 21 rows, first header `Municipio` (`regionHeader`), caption = `label`;
9. `geometry` = Guayana Esequiba (`await loadStateMap('VE-GE')`) → 1 region
   `guayana-esequiba`, no `.kc-map__capital--state` (no capital), legend `0/1` hidden without data;
10. the Venezuela map still renders no `.kc-map__capital--state` and its tests are untouched.

Showcase (both demos): card **"Municipios por estado"** right after the _Mapa_ card, same width.
Header row: a `<select>` labelled `Estado` with the 26 `STATE_MAPS` names (value = id, default
`VE-V`), buttons **Simular llegada de datos** / **Reiniciar** (same wording as the national map).
Body: `kc-state-map` / `<StateMap>` with `valueHeader="Ciudadanos"`, `label="Ciudadanos atendidos
por municipio"`, data starting **empty** and filling in by itself 800 ms after the geometry loads,
one municipality every 400 ms in geometry order with deterministic values
`300 + ((i * 157) % 2500)`; selecting another state empties and restarts the arrival. Clicking a
state on the national map above selects it here (drill-down). Hint: "Mismo mapa un nivel más
abajo: cada estado se llena por municipios. Punto = capital del estado; la capital de cada
municipio y la cantidad de municipios van en el tooltip. Guayana Esequiba y Dependencias Federales
no tienen división municipal oficial, así que se dibujan como una sola región."

Playground: new sandbox **`state`** (label `Estado`, after `map` in the picker): options
`state` (select of `STATE_MAPS`, default `VE-V`) · `color` · `highlight` (text) · `showLegend` ·
`showLabels` · `showCapitals` · `showSeats` · `showTable` · `minOpacity` · `valueHeader` · Locale/Format ·
`loading`; data: rows editor `Municipios` with columns municipality (select of the loaded
geometry's regions by name, value = id) · value, prefilled with the first 5 municipalities of the
selected state and random values 300–2.800; when the state changes the rows are rebuilt for the new
geometry. Generated code shows `<kc-state-map state="VE-V" [data]="data" …>` /
`<StateMap state="VE-V" data={data} …/>`. Status shows `regionClick` with the municipality
`code`.

---

Core: `computeLineLayout(options)` → `LineLayout` (`series[]` with `d`, `areaD`, `points[]`;
`gridLines`, `valueTicks`, `categoryTicks`, `axisLine`, `endLabels`, `baselineY`);
`categoryTooltip(series, categoryIndex, activeSeriesIndex, title, x, y, format)`.

| Input / prop                                                                            | Type                                           | Default    | Notes                                            |
| --------------------------------------------------------------------------------------- | ---------------------------------------------- | ---------- | ------------------------------------------------ |
| `categories`, `series`                                                                  | as bar chart                                   |            | `null` values break the line (gap)               |
| `curve`                                                                                 | `'linear' \| 'smooth'`                         | `'smooth'` | smooth = monotone cubic, never overshoots        |
| `area`                                                                                  | `boolean`                                      | `false`    | Soft fill under each line (`fill-opacity` 0.12)  |
| `includeZero`                                                                           | `boolean`                                      | `true`     | `false` zooms the value axis into the data range |
| `height`                                                                                | `number`                                       | `280`      |                                                  |
| `showLegend`                                                                            | `boolean \| 'auto'`                            | `'auto'`   | Toggles series like the bar chart                |
| `showGrid`                                                                              | `boolean`                                      | `true`     |                                                  |
| `showValueAxis`                                                                         | `boolean`                                      | `true`     | `false` = the mockup look (no y axis)            |
| `showCategoryAxis`                                                                      | `boolean`                                      | `true`     |                                                  |
| `showEndValues`                                                                         | `boolean`                                      | `false`    | Last value of each series printed at its end     |
| `pointRadius`                                                                           | `number`                                       | `3`        | Points stay focusable even when tiny             |
| `showTable`, `loading`, `label`, `categoryHeader`, `emptyText`, `locale`, `valueFormat` | as bar chart                                   |            |                                                  |
| event                                                                                   | `pointClick` / `onPointClick(ChartPointEvent)` |            | click, Enter, Space on a point                   |

DOM (inside `.kc-chart.kc-line-chart > .kc-plot > svg.kc-svg[role=group][aria-label]`, same
skeleton/empty/legend/table wrappers as the bar chart):

```html
<line class="kc-grid" … />
<!-- showGrid -->
<text class="kc-tick" …>…</text>
<!-- value ticks, then category ticks (with <title>) -->
<line class="kc-axis" … />
<!-- baseline -->
<path class="kc-area" d="…" style="fill: <color>" data-series="0" />
<!-- area, per series, before the lines -->
<path class="kc-line" d="…" style="stroke: <color>" data-series="0" />
<!-- per series -->
<circle
  class="kc-point"
  cx
  cy
  r
  style="fill: <color>"
  data-series
  data-category
  role="img"
  tabindex="0"
  aria-label="May, S1: 10"
  …events
/>
<text class="kc-value" …>30</text>
<!-- endLabels -->
```

Tooltip: `categoryTooltip(visibleSeries, point.categoryIndex, point.seriesIndex, point.category, point.x, point.y, format)`.

Tests: (1) one `circle.kc-point` per finite value and one `path.kc-line` per series; (2) gaps split
the path (`d` contains two `M`); (3) `area` adds `path.kc-area`; (4) default curve emits `C`
commands, `curve="linear"` does not; (5) es-VE ticks; `showValueAxis=false` → no value ticks;
(6) `showEndValues` prints the last values; (7) empty/null data → empty state; loading → skeleton;
(8) legend auto + toggling hides a series' line and points; (9) `pointClick` payload on click and
Enter; (10) tooltip on focus with one row per series, hidden on blur.

Showcase card (block **Barras** renamed **Barras y líneas**): "Ciudadanos atendidos por jornada"
— two series `LINE_SAMPLE` (`Jornadas ejecutadas` 20,22,26,24,28,31 · `Actas por jornada (%)` no,
use `Saldo fiscal` 48,45,43,40,38,36 over May..Oct), `curve="smooth"`, `area`, `showEndValues`,
hint "Curva monótona (sin rebotes), área suave y valor final de cada serie".

---

## Ring chart — `kc-ring-chart` / `RingChart`

Core: `computeRingLayout({ size, items, format, thickness?, gap? })` → `RingLayout`
(`cx`, `cy`, `thickness`, `innerRadius`, `rings[]` with `r`, `circumference`, `dash`, `percent`,
`valueText`, `ariaLabel`, `color`).

| Input / prop                              | Type                                     | Default                                          | Notes                                |
| ----------------------------------------- | ---------------------------------------- | ------------------------------------------------ | ------------------------------------ |
| `items`                                   | `RingItem[]`                             | `[]`                                             | `{ name, value, max? (1), color? }`  |
| `size`                                    | `number`                                 | `200`                                            | viewBox side; rendered width ≤ size  |
| `thickness`, `gap`                        | `number`                                 | auto / `4`                                       |                                      |
| `centerLabel`                             | `string`                                 | `''`                                             | Small text above the center value    |
| `centerValue`                             | `number \| string`                       | —                                                | Numbers formatted with `valueFormat` |
| `centerTrend`                             | `number`                                 | —                                                | Trend chip under the value           |
| `invertTrend`                             | `boolean`                                | `false`                                          |                                      |
| `showLegend`                              | `boolean`                                | `true`                                           | Name + value per ring                |
| `valueFormat`                             | `ValueFormat`                            | `{ style: 'percent', maximumFractionDigits: 1 }` | Applied to `value`                   |
| `locale`, `label`, `loading`, `emptyText` | as usual                                 |                                                  |                                      |
| event                                     | `ringClick` / `onRingClick(item, index)` |                                                  |                                      |

DOM:

```html
<div class="kc-chart kc-ring">
  <div class="kc-ring__figure" style="max-width: 200px">
    <svg class="kc-svg kc-ring__svg" viewBox="0 0 200 200" role="group" aria-label="…">
      <!-- per ring, outer first -->
      <circle class="kc-ring__track" cx cy r stroke-width="<thickness>" style="stroke: <color>" />
      <circle
        class="kc-ring__arc [kc-ring__arc--empty]"
        cx
        cy
        r
        stroke-width="<thickness>"
        style="stroke: <color>"
        stroke-dasharray="<dash> <circumference>"
        transform="rotate(-90 cx cy)"
        role="img"
        tabindex="0"
        aria-label="Saldo: 91,7%"
        …events
      />
    </svg>
    <div class="kc-ring__center">
      <!-- when centerLabel/centerValue/centerTrend -->
      <div class="kc-ring__center-label">Saldo</div>
      <div class="kc-ring__center-value">91,7%</div>
      <span class="kc-trend …">…</span>
    </div>
    <kc-tooltip /> <Tooltip />
    <!-- anchored at (cx, cy - r) scaled to rendered width -->
  </div>
  <ul class="kc-ring__legend">
    <!-- showLegend -->
    <li class="kc-ring__legend-item">
      <i class="kc-ring__legend-swatch" style="background: <color>"></i
      ><span class="kc-ring__legend-name">Emitidas</span
      ><span class="kc-ring__legend-value">94,2%</span>
    </li>
  </ul>
</div>
```

`kc-ring__arc--empty` when `dash === 0`. Tooltip rows: `[{ name, value: valueText, color, active: true }]`.

Tests: (1) one track + one arc per ring, outer radius larger; (2) `stroke-dasharray` = dash and
circumference, full circle at ≥ 100 %; (3) zero → `kc-ring__arc--empty`; (4) center label/value/
trend rendered when given, absent otherwise; (5) legend with names and formatted percents,
hidden with `showLegend=false`; (6) `ringClick` on click/Enter with the item; (7) tooltip on
focus/blur; (8) empty → empty state; loading → skeleton.

Showcase card (block **Listas** renamed **Listas y anillos**): "Atención nacional" with
`RINGS = [{ name: 'Saldo', value: 0.917 }, { name: 'Emitidas', value: 0.942 }, { name: 'Recibidas', value: 0.871 }]`,
`centerLabel="Saldo"`, `centerValue={0.917}`, `centerTrend={0.038}`; hint "Anillos concéntricos
con valor central y leyenda con cifras (más legible que anillos sin etiqueta)".

---

## Bar chart additions (both renderers, same input names)

New inputs mapped straight to `computeBarLayout` options: `barWidth` (number, default 0.7),
`showValueAxis` (true), `showCategoryAxis` (true). Add one test: `showValueAxis=false` renders no
value ticks and the bars start further left. Showcase: the "Estado de sincronización" card uses
`barRadius="6"`.

### Bar corners (v0.7)

Each bar is a `<path class="kc-bar" d="…">` (no longer `<rect>`): `BarShape.d` comes from the
core (`barPath(rect, radius, end)`), so both renderers draw the exact same shape. `barRadius`
rounds **only the two corners at the far end** of the bar — the end away from the baseline: top
for positive vertical bars, bottom for negative ones, right/left when horizontal. The base on the
baseline is square. Stacked: only the outermost segment on each side (last positive, last
negative, zero-length segments ignored) gets the radius; every seam between segments is a
straight line, so a stack reads as one bar and never as a pile of pills. The radius is clamped
to half the thickness and to the segment length (`BarShape.radius` is the effective value; inner
segments report `0`). `roundStackTop` is gone — a stack's far end is always rounded when
`barRadius > 0`. `x/y/w/h` stay on `BarShape` for tooltip anchors and tests.

---

## Month calendar — `kc-month-calendar` / `MonthCalendar`

Core: `buildMonthGrid(year, month, events, kinds, { weekStartsOn, today, selected, locale, weekdayFormat })`
→ `MonthGrid` (`title`, `weekdays[7]`, `weeks[6][7]` of `CalendarDayView`, `kinds[]` with totals,
`unknownKinds`); `shiftMonth(year, month, delta)`; `monthTitle()`.

| Input / prop        | Type                                                                                              | Default       | Notes                                                                                                                                      |
| ------------------- | ------------------------------------------------------------------------------------------------- | ------------- | ------------------------------------------------------------------------------------------------------------------------------------------ |
| `year`, `month`     | `number`                                                                                          | current month | `month` 1–12. Controlled: the host changes them on `monthChange`                                                                           |
| `events`            | `CalendarEvent[]`                                                                                 | `[]`          | `{ date: 'YYYY-MM-DD', kind, label?, count? }`                                                                                             |
| `kinds`             | `CalendarKind[]`                                                                                  | `[]`          | `{ kind, name, tone?, color? }` → legend + dot colors                                                                                      |
| `selected`          | `string`                                                                                          | —             | ISO date highlighted                                                                                                                       |
| `today`             | `string`                                                                                          | local today   | Override for tests/snapshots                                                                                                               |
| `weekStartsOn`      | `number`                                                                                          | `1`           | 0 = Sunday                                                                                                                                 |
| `showLegend`        | `boolean`                                                                                         | `true`        | Kinds with totals                                                                                                                          |
| `showNav`           | `boolean`                                                                                         | `true`        | Previous/next month buttons                                                                                                                |
| `footer`            | `string`                                                                                          | `''`          | Free text under the legend (`Cumplimiento: 89,3 %`), rendered with `<strong>` around the part after the colon by the host — here just text |
| `label`             | `string`                                                                                          | `''`          | `aria-label` of the grid table                                                                                                             |
| `locale`, `loading` | as usual                                                                                          |               |                                                                                                                                            |
| events              | `dayClick` / `onDayClick(day: CalendarDayView)`, `monthChange` / `onMonthChange({ year, month })` |               |                                                                                                                                            |

DOM:

```html
<div class="kc-chart kc-calendar">
  <div class="kc-calendar__head">
    <button type="button" class="kc-calendar__nav" aria-label="Mes anterior">
      ‹svg chevron-left›
    </button>
    <!-- showNav -->
    <h3 class="kc-calendar__title" aria-live="polite">octubre de 2026</h3>
    <button type="button" class="kc-calendar__nav" aria-label="Mes siguiente">
      ‹svg chevron-right›
    </button>
  </div>
  <table class="kc-calendar__grid" role="grid" aria-label="…">
    <thead>
      <tr>
        <th scope="col" class="kc-calendar__weekday" abbr="lunes">lun</th>
        …×7
      </tr>
    </thead>
    <tbody>
      <tr>
        <!-- ×6 -->
        <td class="kc-calendar__cell">
          <button
            type="button"
            class="kc-calendar__day [kc-calendar__day--outside] [kc-calendar__day--today] [kc-calendar__day--selected] [kc-calendar__day--weekend] [kc-calendar__day--clickable]"
            [aria-pressed]="isSelected"
            aria-label="lunes 5: 2 Ejecutadas"
            data-date="2026-10-05"
          >
            <span class="kc-calendar__number">5</span>
            <span class="kc-calendar__dots" aria-hidden="true">
              <i
                class="kc-calendar__dot [kc-calendar__dot--many]"
                style="--kc-dot-color: <color>"
              ></i>
              <!-- one per kind; --many when count > 1 -->
            </span>
          </button>
        </td>
      </tr>
    </tbody>
  </table>
  <ul class="kc-calendar__legend">
    <!-- showLegend && kinds.length -->
    <li class="kc-calendar__legend-item">
      <i class="kc-calendar__legend-swatch" style="background: <color>"></i>Ejecutadas
      <span class="kc-calendar__legend-total">3</span>
    </li>
  </ul>
  <p class="kc-calendar__footer">Cumplimiento: <strong>89,3 %</strong></p>
  <!-- footer: text before the first ':' plain, the rest in <strong>; whole text plain when no ':' -->
</div>
```

Chevrons: `<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M10 3 5 8l5 5"/></svg>` (mirror `M6 3l5 5-5 5` for next).
Clicking nav emits `monthChange` with `shiftMonth(year, month, ±1)` — the component does NOT
change its own month (controlled), but the demo host does. The `kc-calendar__day--clickable`
class only with a handler (React) / always (Angular). Loading → `kc-chart-state kind="loading"` height 320.

Tests: (1) 7 weekday headers starting `lun`, 42 day buttons, first `28` outside, `1` inside;
(2) title `octubre de 2026`; `locale="en-US" weekStartsOn=0` → `S M T W T F S`, `October 2026`;
(3) dots per kind with colors, `--many` when count > 1, `aria-label` text; (4) `today`/`selected`
classes and `aria-pressed`; (5) legend totals `3 / 4 / 1`, hidden with `showLegend=false`;
(6) nav buttons emit `monthChange` `{ year: 2026, month: 9 }` / `{ 2026, 11 }` and December → January
of the next year; `showNav=false` removes them; (7) `dayClick` on click and Enter with the day
view (`iso: '2026-10-05'`); (8) footer splits at the colon into `<strong>`; (9) loading → skeleton.

Showcase card (block **Listas y anillos**): "Calendario de jornadas", `CALENDAR_KINDS`,
`CALENDAR_EVENTS`, initial month 2026-10, `selected="2026-10-09"`, `today="2026-10-09"`,
`footer="Cumplimiento: 89,3 %"`, host state for year/month updated on `monthChange`, hint
"Puntos por tipo de evento, mes navegable; el host controla el mes y recibe el día clicado".

```ts
export const CALENDAR_KINDS: CalendarKind[] = [
  { kind: 'done', name: 'Ejecutadas', tone: 'success' },
  { kind: 'pending', name: 'Pendientes', tone: 'info' },
  { kind: 'moved', name: 'Reprogramadas', tone: 'danger' },
];

export const CALENDAR_EVENTS: CalendarEvent[] = [
  { date: '2026-09-28', kind: 'done' },
  { date: '2026-09-30', kind: 'pending' },
  { date: '2026-10-02', kind: 'pending' },
  { date: '2026-10-05', kind: 'done', count: 2 },
  { date: '2026-10-07', kind: 'pending' },
  { date: '2026-10-09', kind: 'pending' },
  { date: '2026-10-12', kind: 'done' },
  { date: '2026-10-14', kind: 'pending' },
  { date: '2026-10-16', kind: 'pending' },
  { date: '2026-10-19', kind: 'done' },
  { date: '2026-10-21', kind: 'pending' },
  { date: '2026-10-23', kind: 'pending' },
  { date: '2026-10-23', kind: 'moved' },
  { date: '2026-10-26', kind: 'done' },
  { date: '2026-10-28', kind: 'pending' },
  { date: '2026-10-30', kind: 'pending' },
];
```

---

## Playground v2 — one sandbox per component (both demos)

Route `#/playground` keeps working and shows the bar sandbox; `#/playground/<chart>` opens the
sandbox of one chart. Chart ids and labels (in this order):

| id         | label (ES) | component                             |
| ---------- | ---------- | ------------------------------------- |
| `bar`      | Barras     | `kc-bar-chart` / `BarChart`           |
| `line`     | Líneas     | `kc-line-chart` / `LineChart`         |
| `ring`     | Anillos    | `kc-ring-chart` / `RingChart`         |
| `kpi`      | KPI        | `kc-kpi-card` / `KpiCard`             |
| `progress` | Progreso   | `kc-progress-list` / `ProgressList`   |
| `ranking`  | Ranking    | `kc-ranking-list` / `RankingList`     |
| `table`    | Tabla      | `kc-ranking-table` / `RankingTable`   |
| `calendar` | Calendario | `kc-month-calendar` / `MonthCalendar` |
| `map`      | Mapa       | `kc-venezuela-map` / `VenezuelaMap`   |
| `state`    | Estado     | `kc-state-map` / `StateMap`           |

Unknown ids fall back to `bar`. Angular: routes `playground` → redirect to `playground/bar`,
`playground/:chart` → `Playground` (reads the param with `input()` via `withComponentInputBinding()`
or `ActivatedRoute`). React: `parseRoute` returns `{ name: 'showcase' } | { name: 'playground'; chart: ChartId }`.

Layout (same classes as today): a picker above the existing `.play` grid.

```html
<nav class="chart-picker" aria-label="Gráfico">
  <a class="chip chip--active" href="#/playground/bar" aria-current="page">Barras</a>
  <a class="chip" href="#/playground/line">Líneas</a> …
</nav>
<div class="play">
  <aside class="panel">
    <section>Datos…</section>
    <section>Opciones…</section>
    <section>Código…</section>
  </aside>
  <div class="stage">
    <div class="card">…the chart…</div>
    <p class="status" aria-live="polite">…</p>
  </div>
</div>
```

Picker CSS: `.chart-picker { display: flex; flex-wrap: wrap; gap: 6px; margin-bottom: 14px }`,
`.chip { padding: 6px 12px; border-radius: 999px; border: 1px solid var(--border); background: var(--card); color: inherit; text-decoration: none; font-size: 0.9rem }`,
`.chip--active { background: var(--accent); border-color: var(--accent); color: #fff }` (use the
demo's existing CSS variables; mirror what the header nav uses).

Editors. Two reusable editors cover every chart:

- **Matrix editor** (the existing one: categories textarea, series name/color list, value table,
  "Aleatorio", "Copiar JSON") → used by `bar` and `line`.
- **Rows editor**: an editable table with typed columns (`text` | `number` | `color` | `select`),
  a "Quitar" button per row, "+ Fila" and "Aleatorio" (re-rolls the numeric columns) and
  "Copiar JSON". Column sets:

| chart      | rows editor columns                                                                                                                                                                | initial rows                                                                                                     |
| ---------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------- |
| `ring`     | name (text) · value (number) · max (number, default 1) · color (color)                                                                                                             | `RINGS`                                                                                                          |
| `progress` | label (text) · value (number) · tone (select neutral/success/warning/danger/info) · caption (text)                                                                                 | `DENSITY`                                                                                                        |
| `ranking`  | label (text) · sublabel (text) · value (number) · color (color)                                                                                                                    | `CITIZENS_BY_STATE`                                                                                              |
| `table`    | label (text) · sublabel (text) · procedures (number) · avg (number) · days (number)                                                                                                | `RANKING_TABLE_ROWS`                                                                                             |
| `calendar` | date (text, `YYYY-MM-DD`) · kind (select from `CALENDAR_KINDS`) · count (number)                                                                                                   | `CALENDAR_EVENTS`                                                                                                |
| `map`      | state (select: the 26 `VENEZUELA_STATES` by `name`, value = id) · value (number); **second** rows editor "Marcadores": label (text) · lat (number) · lng (number) · value (number) | `CITIZENS_MAP` / markers **empty** (the big pins are opt-in: the sandbox opens like the showcase, capitals only) |
| `state`    | municipality (select: the regions of the loaded `loadStateMap(state)` geometry by `name`, value = id) · value (number); rebuilt when `state` changes                               | first 5 municipalities of `VE-V`, values 300–2.800                                                               |
| `kpi`      | no rows: fields label (text) · value (number) · subtext (text) · trend (number, ratio) in the "Datos" section                                                                      | `KPIS[0]`                                                                                                        |

Options per chart (all charts that format numbers also get **Locale** `es-VE/en-US/pt-BR/de-DE`
and **Formato** `number/percent/currency/compact` as today; `ring` and `kpi` trend default to
`percent`; every chart gets **Cargando**; charts with an empty state get **Sin datos**; charts
with a table get **Tabla espejo**; `label` text where the component accepts it):

- `bar`: today's options + `barWidth` (range 0.1–1 step 0.05) · `showValueAxis` · `showCategoryAxis`.
- `line`: `curve` (select smooth/linear) · `area` · `includeZero` · `showEndValues` · `showGrid` · `showValueAxis` · `showCategoryAxis` · legend mode · `height` (range) · `pointRadius` (range 0–8).
- `ring`: `size` (range 120–320) · `thickness` (range 0 = auto … 24) · `gap` (range 0–12) · `centerLabel` · `centerValue` (number) · `centerTrend` (number) · `invertTrend` · `showLegend`.
- `kpi`: `invertTrend` · `color` (color) · value format; the stage shows the card inside a 320 px wide box with the `calendar` demo icon projected.
- `progress`: `max` (number, blank = auto) · `showValues`.
- `ranking`: `limit` (number) · `sort` (desc/asc/none) · `showBars` · `showRank`.
- `table`: `sortBy` (select none/procedures/avg/days) · `sortDirection` (desc/asc) · `limit` · `showRank` · `entityHeader` (text) · `caption` (text). Header clicks update `sortBy`/`sortDirection` (controlled, as in the showcase).
- `calendar`: `year` (number) · `month` (1–12) · `selected` (text) · `today` (text, default `2026-10-09`) · `weekStartsOn` (select lunes=1/domingo=0) · `showLegend` · `showNav` · `footer` (text). Nav clicks update year/month.
- `map`: `color` (color) · `highlight` (text, comma-separated ids or names) · `showLegend` · `showLabels` · `showCapitals` · `minOpacity` (range 0–0.6) · `valueHeader` (text).
- `state`: `state` (select of `STATE_MAPS`, default `VE-V`) · `color` · `highlight` (text) · `showLegend` · `showLabels` · `showCapitals` · `showSeats` · `minOpacity` (range 0–0.6) · `valueHeader` (text). Changing `state` reloads the geometry and rebuilds the rows.

Stage: the chart with the current data/options; `.status` shows the last event as
`Último evento: <eventName> · <summary>` (bar/line: `category · series = value`; ring/progress/
ranking/table: `label = value`; calendar `dayClick`: `iso · N eventos`, `monthChange`: `year-month`;
map `regionClick`: `name = value`, `markerClick`: `label`). Before any event: the current hint text.

Code section: snippet for the framework with the data constant and the element/JSX with only the
non-default props, like today's bar snippet (Angular `<kc-x [rows]="rows" … />` + `const rows = […]`;
React `<X rows={rows} … />`). "Copiar" copies it.

Tests:

- Angular (`app.spec.ts`): the existing playground test keeps passing on `#/playground/bar`;
  a new test creates `Playground` with `chart` input set to each of the nine ids and asserts the
  matching `kc-*` element exists in `.stage`; one test edits the first numeric cell of the ranking
  rows editor and asserts the first `.kc-ranking__value` text changes; the picker has nine `.chip`
  and the active one carries `aria-current="page"`.
- React demo has no unit tests: verify in the browser with a script that visits every
  `#/playground/<id>` and asserts the stage contains the expected `.kc-<x>` root plus zero console
  errors, and edits a ranking value.

---

## Ranking table — `kc-ranking-table` / `RankingTable`

Core: `buildTableModel(rows, columns, format, locale, { sortBy, sortDirection, limit, activeId })`
→ `{ headers, rows }` (`TableRowView`: `rank`, `id`, `label`, `sublabel`, `color`, `active`,
`cells[]` with `text`, `align`, `percent`).

| Input / prop                                    | Type                                                                                               | Default             | Notes                                                                             |
| ----------------------------------------------- | -------------------------------------------------------------------------------------------------- | ------------------- | --------------------------------------------------------------------------------- |
| `rows`                                          | `TableRow[]`                                                                                       | `[]`                | `{ id?, label, sublabel?, color?, values: Record<string, number\|string\|null> }` |
| `columns`                                       | `TableColumn[]`                                                                                    | `[]`                | `{ key, header, type?, format?, bar?, align? }`                                   |
| `entityHeader`                                  | `string`                                                                                           | `'Estado / Unidad'` | Header of the first (label) column                                                |
| `sortBy`, `sortDirection`, `limit`, `activeId`  | as core                                                                                            |                     | Controlled; header click emits `sortChange`                                       |
| `showRank`                                      | `boolean`                                                                                          | `true`              | Rank badge in the first column                                                    |
| `caption`                                       | `string`                                                                                           | `''`                | `<caption>` (visually shown)                                                      |
| `label`                                         | `string`                                                                                           | `''`                | `aria-label` of the table when no caption                                         |
| `locale`, `valueFormat`, `loading`, `emptyText` | as usual                                                                                           |                     |                                                                                   |
| events                                          | `rowClick` / `onRowClick(row: TableRow, index)`, `sortChange` / `onSortChange({ key, direction })` |                     |                                                                                   |

DOM:

```html
<div class="kc-chart kc-ranking-table">
  <table class="kc-ranking-table__table" aria-label="…">
    <caption>
      …
    </caption>
    <!-- caption -->
    <thead>
      <tr>
        <th scope="col" class="kc-align--left">Estado / Unidad</th>
        <th
          scope="col"
          class="kc-align--right [kc-ranking-table__sortable]"
          [aria-sort]="descending|ascending|none"
        >
          <button type="button" class="kc-ranking-table__sort-btn">
            Trámites<span class="kc-ranking-table__sort" aria-hidden="true">▾</span>
          </button>
          <!-- button only for numeric columns; ▾ desc, ▴ asc, nothing when unsorted -->
        </th>
      </tr>
    </thead>
    <tbody>
      <tr
        class="kc-ranking-table__row [kc-ranking-table__row--first] [kc-ranking-table__row--active] [kc-ranking-table__row--clickable]"
        style="--kc-row-color: <color>"
        tabindex="0"
        aria-label="1. Zulia: …"
        data-id="VE-V"
      >
        <td class="kc-align--left">
          <div class="kc-ranking-table__entity">
            <span class="kc-ranking-table__rank" aria-hidden="true">1</span>
            <!-- showRank -->
            <div>
              <div class="kc-ranking-table__label">Zulia</div>
              <div class="kc-ranking-table__sublabel">UM-ZUL-02</div>
            </div>
          </div>
        </td>
        <td class="kc-align--right">
          <span class="kc-ranking-table__value">
            <span class="kc-ranking-table__text">4.620</span>
            <i class="kc-ranking-table__bar" style="width: 100%"></i>
            <!-- only when cell.percent !== null -->
          </span>
        </td>
      </tr>
    </tbody>
  </table>
</div>
```

Header click (numeric columns only): emit `sortChange` with the same key toggling
`desc → asc → desc`, or `{ key, direction: 'desc' }` for a new key. Loading → skeleton height
`rows.length * 52 || 200`; empty → empty state 120.

Tests: (1) headers = entityHeader + columns, aligned; (2) rows in input order by default, ranks
1..N, badge on #1 filled class; (3) `sortBy="procedures"` sorts desc and sets `aria-sort`; header
click emits `sortChange` `{ key: 'procedures', direction: 'asc' }` when already desc, `{ key: 'avg', direction: 'desc' }` for another column; (4) cells formatted (`4.620`, `21 min` via column format,
`—` for null); (5) bar `width: 100%` on the max row, none on non-bar columns; (6) `limit=3`;
(7) `rowClick` on click/Enter with the original row and its index in `rows`; (8) `activeId` class;
(9) empty/loading states.

Showcase card (block **Listas y anillos**, full-width card above the two lists): "Ranking de
eficiencia por unidad móvil", hint "Producción y tiempo medio de atención por trámite · clic en
una cabecera numérica para ordenar", `RANKING_TABLE_COLUMNS` / `RANKING_TABLE_ROWS`, host state
`sortBy='procedures'` updated on `sortChange`.

```ts
export const RANKING_TABLE_COLUMNS: TableColumn[] = [
  { key: 'procedures', header: 'Trámites', bar: true },
  { key: 'avg', header: 'Tiempo medio', format: (v: number) => `${v} min` },
  { key: 'days', header: 'Jornadas' },
];

export const RANKING_TABLE_ROWS: TableRow[] = [
  {
    id: 'VE-V',
    label: 'Zulia',
    sublabel: 'UM-ZUL-02',
    values: { procedures: 4620, avg: 18, days: 14 },
  },
  {
    id: 'VE-K',
    label: 'Lara',
    sublabel: 'UM-LAR-04',
    values: { procedures: 4019, avg: 21, days: 11 },
  },
  {
    id: 'VE-G',
    label: 'Carabobo',
    sublabel: 'UM-CAR-04',
    values: { procedures: 4355, avg: 22, days: 11 },
  },
  {
    id: 'VE-M',
    label: 'Miranda',
    sublabel: 'UM-MIR-04',
    values: { procedures: 4290, avg: 23, days: 13 },
  },
  {
    id: 'VE-A',
    label: 'Dtto. Capital',
    sublabel: 'UM-DC-04',
    values: { procedures: 3980, avg: 27, days: 10 },
  },
];
```

---

---

## Region names and codes from official catalogs (v0.8, core only)

`resolveRegionId(geometry, input)` keeps its contract (id, name, short name, the geometry's own
code, aliases) and adds catalog formats, in this order — the first step that matches wins:

1. Parentheses removed, `fold` (no accents, lowercase, punctuation → space); **exact** lookup
   (articles kept: `la guaira` still matches).
2. Prefixes and regime words removed (`edo`, `estado`, `mp`, `mun`, `municipio`, `autonomo`,
   `bolivariano`, `blvno`, `indigena`), abbreviations expanded (`dtto` → distrito, `nva`, `sta`,
   `sto`, `fco`, `gral`, `cnel`, `mcl`, `pto`); exact lookup again, including the per-state alias
   table (renamed municipalities and municipalities known by their seat).
3. Word-prefix match: the input words (without `de/del/la/las/los/el/y` and the stray `d`/`l`)
   must be prefixes, in order, of the words of the region name or short name. One hit wins;
   several → the only one with the same number of words; otherwise `undefined` (never guesses).
   Inputs made only of digits never reach this step.

A municipality is only searched in the geometry passed (its state map). Parish names (`PQ.`)
are not municipality names and do not resolve.

`regionFromCode(code, scheme)` with `scheme: 'cne' | 'ine'` → `{ level: 'state' | 'municipality',
stateId, regionId }` or `undefined`. Accepts strings or numbers (odd lengths get the lost leading
zero back). The state of a municipality is the code prefix, never a parent record. Data in
`src/data/region-codes.ts`, generated by `scripts/build-cne-codes.mjs` (CNE: extracted from public
government PDFs by `scripts/extract-cne-codes.py`; INE: the `code` of the state-map regions). CNE
codes go only through `regionFromCode`; the geometry `code` stays INE.

`cleanRegionName(input, level?, geometry?)` → display name: states resolve to their official
name; otherwise prefixes / regime words / parentheses removed, abbreviations expanded, title case;
with `geometry`, the official name of the region it resolves to.

Tests (core): the 26 catalog state names (`DTTO. CAPITAL`, `DTTO. FEDERAL`, `EDO. DELTA AMAC`,
`EDO.NVA.ESPARTA`, `EDO. VARGAS`, …) resolve and have a state map; municipality catalog forms per
§2; every municipality of every state map has exactly one CNE and one INE code; no CNE code
resolves to another municipality through `resolveRegionId`; ambiguity (`EDO. M`, `MP. P`) →
`undefined`; all previous inputs unchanged. Renderers: no input changes (they resolve through
the core).

---

## Reporting pack (v0.9): data table, waterfall, period picker

Requirements: `docs/roadmap-reporting.md` §1–§3. Shared rules: `null` is never drawn as 0; numeric
text uses `Intl` with the configured locale (`es-VE`); every interactive element is reachable by
keyboard. Tokens: `--kc-positive` / `--kc-negative` (default `--kc-success` / `--kc-danger`).

### Data table — `kc-data-table` / `DataTable`

Core: `buildDataTableModel(columns, rows, { locale, sort, page, pageSize, totals, rowKey,
totalLabel, mixedCurrencyText })` → `{ headers, rows (current page), totals | null, page:
{ index, count, from, to, total }, sort }`; `nextDataTableSort(current, key)` (new column → asc →
desc → none); `dataTableCsv(columns, rows, sort, locale)`. `DataTableColumn`: `{ key, header, type?:
'text'|'number'|'money'|'percent'|'date'|'badge', currencyKey?, currency?, decimals?, total?, align?,
width?, badgeColors?, format? }`. `percent` values are percentage points (`12.5` → `12,50%`). `badgeColors` maps a value to a tone (`success`, `warning`,
`danger`, `info`, `neutral`: `--kc-*` token with a fallback) or to any CSS color; unknown values
are muted.

| Input / prop     | Type                                       | Default          | Notes                                                                                                                                                                          |
| ---------------- | ------------------------------------------ | ---------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `columns`        | `DataTableColumn[]`                        | `[]`             |                                                                                                                                                                                |
| `rows`           | `Record<string, unknown>[]`                | `[]`             |                                                                                                                                                                                |
| `totals`         | `'auto' \| Record<string, number> \| null` | `'auto'`         | `auto` sums `total: true` money/number columns over ALL rows                                                                                                                   |
| `sortable`       | `boolean`                                  | `true`           | Header click cycles asc → desc → unsorted (internal state)                                                                                                                     |
| `pageSize`       | `number \| null`                           | `25`             | `null` = no paging; page resets to 1 on sort                                                                                                                                   |
| `stickyHeader`   | `boolean`                                  | `true`           | Root class `kc-data-table--sticky` (header and totals stick)                                                                                                                   |
| `dense`          | `boolean`                                  | `false`          | Root class `kc-data-table--dense`                                                                                                                                              |
| `emptyText`      | `string`                                   | config           | Body row when there are no rows                                                                                                                                                |
| `exportFileName` | `string \| null`                           | `null`           | Shows the export button; `.csv` appended when missing                                                                                                                          |
| `exportLabel`    | `string`                                   | `'Exportar CSV'` |                                                                                                                                                                                |
| `totalLabel`     | `string`                                   | `'Total'`        | First cell of the totals row when that column is not totalled                                                                                                                  |
| `rowKey`         | `string`                                   | `'id'`           |                                                                                                                                                                                |
| `caption`        | `string`                                   | `''`             | Visible `<caption>`                                                                                                                                                            |
| `label`          | `string`                                   | `''`             | `aria-label` of the table when there is no caption                                                                                                                             |
| `locale`         | `string`                                   | config           |                                                                                                                                                                                |
| `loading`        | `boolean`                                  | `false`          | Skeleton, height `min(rows, pageSize) * 36 \|\| 240`                                                                                                                           |
| events           |                                            |                  | `rowClick` / `onRowClick(row, index)` (index in `rows`), `sortChange` / `onSortChange({ key, direction: 'asc'\|'desc'\|null })`, `pageChange` / `onPageChange(page)` (1-based) |

DOM (root `kc-chart kc-data-table [kc-data-table--sticky] [kc-data-table--dense]`):

```html
<div class="kc-data-table__toolbar">
  <!-- only with exportFileName -->
  <button type="button" class="kc-data-table__export">Exportar CSV</button>
  <!-- disabled when no rows -->
</div>
<div class="kc-data-table__scroll">
  <table class="kc-data-table__table" aria-label="…">
    <!-- aria-label only without caption -->
    <caption>
      …
    </caption>
    <!-- only with caption -->
    <thead>
      <tr>
        <th
          scope="col"
          class="kc-align--left|right|center"
          style="width: …"
          aria-sort="ascending|descending|none"
        >
          <button type="button" class="kc-data-table__sort">
            Total<span class="kc-data-table__sort-glyph" aria-hidden="true">▴</span>
            <!-- ▴ asc, ▾ desc, absent when unsorted -->
          </button>
          <!-- button + aria-sort only when sortable -->
        </th>
      </tr>
    </thead>
    <tbody>
      <tr class="kc-data-table__row [kc-data-table__row--clickable]" tabindex="0" data-key="T-001">
        <td
          class="kc-data-table__cell kc-align--right [kc-data-table__cell--negative] [kc-data-table__cell--empty]"
        >
          USD 1.234,50
        </td>
        <td class="kc-data-table__cell kc-align--left">
          <span class="kc-data-table__badge" style="--kc-badge-color: var(--kc-danger)"
            >Sobre umbral</span
          >
          <!-- badge, non-empty -->
        </td>
      </tr>
      <tr class="kc-data-table__empty">
        <td colspan="N">Sin datos</td>
      </tr>
      <!-- no rows -->
    </tbody>
    <tfoot>
      <!-- totals !== null and rows -->
      <tr class="kc-data-table__totals">
        <td class="kc-data-table__cell kc-align--left">Total</td>
        <td class="kc-data-table__cell kc-align--right" title="Monedas mixtas">—</td>
        <!-- title only when set -->
      </tr>
    </tfoot>
  </table>
</div>
<nav class="kc-data-table__pager" aria-label="Paginación">
  <!-- pageSize and more than one page -->
  <button type="button" class="kc-data-table__page-btn" aria-label="Página anterior">‹</button>
  <span class="kc-data-table__page-info">1–10 de 12</span>
  <button type="button" class="kc-data-table__page-btn" aria-label="Página siguiente">›</button>
</nav>
```

Rows: Angular always `tabindex="0"` + `--clickable` (outputs cannot be inspected); React only when
`onRowClick` is given. Click, Enter or Space → `rowClick` with the original row and its index in
`rows`. Export: `'\uFEFF' + dataTableCsv(...)` as `text/csv;charset=utf-8` Blob, downloaded through a
temporary `<a download>`; same columns and sort as on screen, every page. Angular outputs carry one
value: `rowClick` emits `ItemClickEvent<DataTableRow>` (`{ item, index }`), `sortChange` a
`DataTableSortChangeEvent` (`{ key, direction }`), `pageChange` the 1-based page.

Tests: (1) headers in column order with alignment, `aria-sort="none"` and a sort button per column;
(2) money/percent/date/number/badge text with `es-VE` (`USD 1.234,50`, `12,50%`, `05/10/2026`,
compare with `\s` normalised), `—` + `--empty` for null; (3) negative cells get `--negative`;
(4) header click: asc (glyph ▴, `aria-sort="ascending"`, rows reordered), desc, none; emits
`sortChange` each time with `direction` `asc`, `desc`, `null`; (5) paging: `pageSize=2` with 3 rows
shows 2 rows, `1–2 de 3`, next → 1 row and `pageChange(2)`; prev disabled on page 1; no pager when
it fits; (6) totals row sums `total: true` columns over all pages, `Total` label, `Monedas mixtas`
title on mixed currencies, absent with `totals=null`; (7) `rowClick` on click/Enter with the
original row and index; (8) empty body row with the empty text, no totals, no pager; loading
skeleton; (9) export button only with `exportFileName`, click creates a Blob whose text starts with
the BOM and the CSV header (mock `URL.createObjectURL`); (10) `stickyHeader`/`dense` root classes.

### Waterfall chart — `kc-waterfall-chart` / `WaterfallChart`

Core: `computeWaterfallLayout({ width, height, categories, data, totalIndexes?, format, showValues?,
colors?, missingText?, cumulativeText?, fontSize? })` → `{ plot, steps, connectors, gridLines,
valueTicks, categoryTicks, axisLine, valueLabels, missingLabels }`; `waterfallTooltipRows(step,
valueName, 'Acumulado')`; `WATERFALL_COLORS`. Steps: `kind: 'up'|'down'|'total'|'missing'`,
`value`, `cumulative`, `valueText` (signed for up/down), `cumulativeText`, box + `d`, `color`,
`ariaLabel`.

| Input / prop                                           | Type                     | Default      | Notes                                                                                                   |
| ------------------------------------------------------ | ------------------------ | ------------ | ------------------------------------------------------------------------------------------------------- |
| `categories`                                           | `string[]`               | `[]`         | Steps                                                                                                   |
| `data`                                                 | `(number \| null)[]`     | `[]`         | Positive goes up, negative goes down, `null` = sin dato                                                 |
| `totalIndexes`                                         | `number[] \| undefined`  | first + last | From zero, total color                                                                                  |
| `height`                                               | `number`                 | `280`        | Width follows the container                                                                             |
| `showValues`                                           | `boolean`                | `true`       |                                                                                                         |
| `currency`                                             | `string \| null`         | `null`       | Intl currency, whole units (`maximumFractionDigits: 0`)                                                 |
| `valueFormat`                                          | `ValueFormat`            | —            | Used when there is no `currency`                                                                        |
| `colors`                                               | `{ up?, down?, total? }` | tokens       |                                                                                                         |
| `valueName`                                            | `string`                 | `'Valor'`    | Tooltip row and table column                                                                            |
| `missingText`                                          | `string`                 | `'sin dato'` |                                                                                                         |
| `label`, `locale`, `loading`, `emptyText`, `showTable` | as usual                 |              | Mirror table: categories × [valueName, `Acumulado`]                                                     |
| events                                                 |                          |              | `stepClick` / `onStepClick(event: WaterfallStepEvent)` = `{ index, category, value, cumulative, kind }` |

DOM (root `kc-chart kc-waterfall-chart`, same frame as the bar chart):

```html
<div class="kc-plot">
  <svg class="kc-svg" viewBox="0 0 W H" height="H" width="100%" role="group" aria-label="…">
    <!-- bar-chart frame -->
    <line class="kc-grid" />
    …
    <text class="kc-tick" text-anchor="end">…</text>
    …
    <text class="kc-tick" text-anchor="middle">
      <title>Combustible</title>
      Combustible
    </text>
    …
    <line class="kc-axis" />
    <line class="kc-waterfall__connector [kc-waterfall__connector--gap]" />
    …
    <path
      class="kc-waterfall__bar kc-waterfall__bar--up|down|total"
      d="…"
      style="fill: …"
      role="img"
      tabindex="0"
      aria-label="Socio: -300 (acumulado -300)"
      data-index="1"
    />
    …
    <text
      class="kc-waterfall__missing"
      text-anchor="middle"
      role="img"
      tabindex="0"
      aria-label="Ingreso: sin dato"
    >
      sin dato
    </text>
    …
    <text class="kc-value" text-anchor="middle">-300</text>
    …
  </svg>
  <!-- tooltip: title = step, rows = waterfallTooltipRows(step, valueName) -->
</div>
<!-- showTable: mirror table -->
```

Hover/focus on a bar opens the tooltip `{ x: step.x + step.w / 2, y: step.y, placement: 'top' }`;
on a missing label (the `<text>` itself is the focusable element, no extra hit area) at the label's
`x`/`y`; blur and leaving the svg close it. Mirror table (`showTable`): the shared chart table with
`categories` and the series `[{ name: valueName, data }, { name: 'Acumulado', data: cumulative per
step, null for missing steps }]`, caption = `label`. Click, Enter or Space on a bar → `stepClick`. Empty state when there are no categories or
every value is `null`; loading skeleton `height`.

Tests: (1) one bar per non-null step with `--up/--down/--total` classes and fills; (2) floating:
the second bar's top equals the first bar's top in `[1000, -300, …]`; (3) value labels signed
(`+20`, `-5`) and totals plain; (4) `null` steps render the `sin dato` label (focusable, aria) and
no bar; `[null, -300, -60, -10, null]` → 3 bars, 2 labels; (5) connectors between consecutive bars,
`--gap` across a missing step; (6) tooltip on focus with `Valor` and `Acumulado` rows; (7) `stepClick`
on click/Enter; (8) `currency="USD"` formats ticks and labels (`USD`); (9) empty/loading states;
(10) `showTable` mirror table with the two columns.

### Period picker — `kc-period-picker` / `PeriodPicker`

Core: `periodRange(preset, anchor, options)`, `shiftPeriod(value, preset, ±1, options)`,
`periodLabel(value, preset, locale)` (`Sem 42`, `1–15 oct 2026`, `Oct 2026`, `T4 2026`, `2026`),
`detectPeriodPreset(value, options)`, `periodError(value, maxRangeDays)`, `currentPeriod()`,
`PERIOD_PRESETS`, `PERIOD_PRESET_LABELS`. Month calendar gains `range: { from, to }` (core
`buildMonthGrid` option + `inRange` / `rangeStart` / `rangeEnd` day flags; renderers add the
classes `kc-calendar__day--in-range`, `--range-start`, `--range-end` and a `range` input/prop).

| Input / prop         | Type               | Default         | Notes                                                                     |
| -------------------- | ------------------ | --------------- | ------------------------------------------------------------------------- |
| `value`              | `{ from, to }`     | current month   | ISO days; re-syncs the picker when changed                                |
| `presets`            | `PeriodPreset[]`   | all six         | Chips in this order                                                       |
| `fortnightStartDays` | `[number, number]` | `[1, 16]`       |                                                                           |
| `maxRangeDays`       | `number \| null`   | `366`           | Longer ranges are not emitted                                             |
| `weekStartsOn`       | `0..6`             | `1`             |                                                                           |
| `locale`             | `string`           | config          |                                                                           |
| `label`              | `string`           | `'Período'`     | `aria-label` of the chip group                                            |
| `today`              | `string`           | real local date | ISO day used by the preset chips (tests)                                  |
| events               |                    |                 | `valueChange` / `onValueChange({ from, to, preset })` — valid ranges only |

DOM (root `kc-period`):

```html
<div class="kc-period__bar">
  <div class="kc-period__presets" role="group" aria-label="Período">
    <button
      type="button"
      class="kc-period__chip [kc-period__chip--active]"
      aria-pressed="true|false"
    >
      Mes</button
    >…
  </div>
  <div class="kc-period__nav">
    <button type="button" class="kc-period__step" aria-label="Período anterior">‹</button>
    <span class="kc-period__label" aria-live="polite" title="2026-11-01 – 2026-11-30"
      >Nov 2026</span
    >
    <button type="button" class="kc-period__step" aria-label="Período siguiente">›</button>
  </div>
</div>
<div class="kc-period__custom">
  <!-- preset === 'custom' -->
  <div class="kc-period__calendar">
    <p class="kc-period__calendar-title">Desde</p>
    <kc-month-calendar [range]="draft" [showLegend]="false" />
    <!-- month of draft.from -->
  </div>
  <div class="kc-period__calendar">
    <p class="kc-period__calendar-title">Hasta</p>
    <kc-month-calendar [range]="draft" [showLegend]="false" />
    <!-- month of draft.to -->
  </div>
</div>
<p class="kc-period__error" role="alert">El rango no puede superar 366 días</p>
<!-- invalid draft -->
```

Behaviour: the picker keeps its own range and preset, initialised from `value` (preset =
`detectPeriodPreset(value)`) and reset whenever `value` changes; every applied change emits
`valueChange`, so it works whether or not the host writes `value` back. A preset chip applies that
preset's period around `today` when `today` is inside the current range, else around its `from`;
`custom` keeps the range, opens the calendars and emits nothing. ‹ › apply `shiftPeriod(±1)` of the
active preset (custom ranges move by their own length). A chip or arrow range longer than `maxRangeDays` is not applied:
the error shows (`kc-period__error`, outside the calendars) until the next valid change. Custom mode edits a draft (initialised from
the range): a day click in "Desde" sets `draft.from`, in "Hasta" sets `draft.to`; a valid draft is
applied and emitted with preset `custom`, an invalid one shows `periodError(draft, maxRangeDays)`
and is not emitted. Calendars: `range` = draft, `selected` = `draft.from` / `draft.to`,
`weekStartsOn`, `locale`, `showLegend=false`; each starts on the month of its end and navigates its
own month.

Tests: (1) six chips, the detected preset pressed; (2) label `Nov 2026` for November; (3) ‹ › emit
the previous / next period (`2026-10-01…2026-10-31`, preset `month`); (4) `Quincena` chip emits
`1–15` or `16–end`; (5) `Personalizado` shows two calendars with the range band classes; (6) picking
"Hasta" before "Desde" shows the error and emits nothing; (7) `maxRangeDays` blocks long ranges;
(8) `presets` limits the chips; (9) the `value` input re-syncs label and preset.

### Showcase — block **Reportes** (both demos, after **Listas y anillos**)

One full-width card "Reporte de operaciones", hint: "Período, resultado y detalle en un solo
reporte: el selector filtra los viajes; los ingresos pendientes salen «sin dato» y el total de una
moneda mezclada sale «—»". Content, top to bottom:

1. `PeriodPicker` / `kc-period-picker` with `value = reportPeriod` (initial `REPORT_PERIOD_START`,
   November 2026), updated on `valueChange`, and `today = DEMO_TODAY` (`2026-11-18`, inside the
   sample data, so every preset chip lands on days with trips whatever the real date is).
2. `WaterfallChart` "Resultado del período (USD)": `categories = WATERFALL_STEPS`,
   `data = reportFor(reportPeriod).waterfall`, `currency="USD"`, `height=260`,
   `label="Resultado del período"`.
3. `DataTable` "Viajes del período": `columns = REPORT_COLUMNS`, `rows = reportFor(...).rows`,
   `pageSize=10`, `exportFileName="viajes"`, `caption="Viajes del período"`, row click → the
   shared "último evento" status (`label: route`, `source: 'Viaje'`, `value: id`).

Global toggles: `empty` → `rows=[]` and `data=[]`; `loading` → both `loading`; `showTable` → the
waterfall mirror table. A second small card next to nothing else is not needed: `WATERFALL_PENDING`
is used only by the playground.

### Playground — three new sandboxes (13 chips)

Append to the chart table: `datatable` · **Tabla contable** · `DataTable`; `waterfall` · **Cascada**
· `WaterfallChart`; `period` · **Período** · `PeriodPicker`.

- `datatable`: data = `REPORT_ROWS` (slider "Filas" 0–36, default 36) + `REPORT_COLUMNS`; options:
  `pageSize` (select 5 / 10 / 25 / sin paginar, default 10), `sortable`, `stickyHeader`, `dense`,
  `totals` (select auto / ninguno), export (check → `exportFileName="viajes"`), `caption` (text),
  `loading`; events: `rowClick`, `sortChange`, `pageChange`.
- `waterfall`: rows editor (Paso text, Valor number, empty = null) initialised with
  `WATERFALL_PENDING`; options: `totalIndexes` (text `0,4`), `currency` (select ninguna / USD / VES,
  default USD), `showValues`, `showTable`, `height` (range 180–400), colors up/down/total, `loading`;
  event `stepClick`.
- `period`: options: preset checks (six, all on), `maxRangeDays` (number, default 366),
  `weekStartsOn` (select lunes / domingo), `fortnightStartDays` (two numbers, 1 and 16), `locale`;
  `today = DEMO_TODAY`. Below the picker a preview of what the period filters, so every chip
  visibly changes a chart: «Lo que filtra el período: N viajes · X km (km por día|semana|mes)» and a
  `BarChart` of `kmByPeriod(value)` (km of the demo trips per day up to 16 days, per ISO week up to
  62, per month otherwise; zeros where there were no trips; `height=220`, values shown up to 12
  bars), then the current value as JSON; event `valueChange`. The snippet ends with the filter line
  (`trips.filter((t) => t.date >= period.from && t.date <= period.to)`).

## Axes for small screens, `axisFormat`, `colorBySign`, KPI frame (v0.10)

Same input names in both renderers. Core computes every position and label; renderers only draw.

### Category labels (core: `fitBottomLabels`, `wrapLabel`)

- **Bottom axis** (vertical bars, lines, waterfall): when any label is wider than its band
  (`estimateTextWidth(label) > band − 4`), **all** labels rotate `LABEL_ANGLE` (−35°) around their
  anchor, with `text-anchor="end"`: each label ends at its tick and slants down to the left.
  Rotated labels are cut with `…` only past 120 px. The bottom margin grows to the rotated height
  (`longest · sin 35° + fontSize · cos 35°`); the left margin grows when the first label would
  leave the svg. Line charts drop their end inset when labels rotate.
- **Left axis** (horizontal bars): when the longest name is wider than the label column
  (`min(longest, width · 0.35)`) and the band is at least `2.4 · fontSize` tall, names wrap into
  **two lines** at word boundaries (`wrapLabel`, «Sala Resolutoria» → «Sala» / «Resolutoria»);
  what still does not fit is cut with `…`. The label column shrinks to its longest line.
- `AxisTick` gains `rotate?: number` and `lines?: string[]`. Renderers add
  `transform="rotate(r x y)"` when `rotate` is set, and one `<tspan x dy>` per line when `lines` is
  set (first `dy = −0.6 · (n − 1)em`, then `1.2em`). `<title>` keeps the full name in every case.
- `truncateLabel` keeps half a pixel of tolerance: margins are sums of rounded floats, and a
  label that measures exactly its room must stay whole.

### Value axis

- `axisFormat?: ValueFormat` on `kc-bar-chart` / `BarChart` and `kc-line-chart` / `LineChart`:
  formats only the value-axis ticks (default `valueFormat`), e.g. `{ notation: 'compact' }`. Bar
  labels, tooltips and the mirror table keep `valueFormat`.
- Tick labels that would overlap along the axis (spacing < label size + 8 px; label size = the
  widest tick label on a horizontal value axis, the font size on a vertical one) keep one of every
  N (`visibleTickIndexes`). Grid lines keep every tick.

### `colorBySign` (bar chart)

- `colorBySign?: boolean` (default `false`): each bar takes `SIGN_COLORS.positive`
  (`var(--kc-positive, var(--kc-success, #16a34a))`) when its value is ≥ 0 and
  `SIGN_COLORS.negative` when it is < 0, instead of the series color. The tooltip swatch of the
  active row follows the bar; the legend keeps the series color.

### Stacked bars with negative values (documented; the behaviour already existed)

- With `stacked`, positive values stack upwards from zero and negative values downwards from
  zero, each in series order; the value domain covers both sums. Tested in core
  (`axis-labels.spec.ts`).

### KPI card

- `variant?: 'plain' | 'card'` (default `'plain'`). `card` adds `kc-kpi--card`: padding 16 px /
  20 px, 1 px `--kc-border`, `--kc-card-radius` (12 px) corners, `--kc-surface` background.
- Any element projected into the icon circle (an `<svg>` or a component host such as
  `<app-icon kcIcon>`) is sized by `--kc-kpi-icon-size` (22 px); an `<svg>` inside it fills 100 %.

### Demos (both, same wording)

- Showcase: «Variación mensual de trámites» uses `colorBySign` (hint mentions it).
- Playground bar: checks «Eje compacto (axisFormat)» (`{ notation: 'compact' }`) and «Color por
  signo»; KPI: «Con marco de tarjeta (variant="card")». Generated snippets include them.
- Both demos fit a 390 px screen: grid tracks are `minmax(min(420px, 100%), 1fr)` and
  `minmax(0, 1fr)`, so no card or playground column is wider than the viewport.

## Funnel chart — `kc-funnel-chart` / `FunnelChart` (v0.11)

How many reach each step of a process. Core: `computeFunnelLayout`, `funnelTooltipRows`.

### Inputs

| Input                                                  | Type                                                               | Default                                          | Notes                                          |
| ------------------------------------------------------ | ------------------------------------------------------------------ | ------------------------------------------------ | ---------------------------------------------- |
| `steps`                                                | `FunnelStep[]` = `{ id?, label, value, sublabel?, tone?, color? }` | `[]`                                             | In order. `value: number \| null`              |
| `align`                                                | `'center' \| 'start'`                                              | `'center'`                                       | Funnel shape or bars aligned to the left       |
| `showConversion`                                       | `boolean`                                                          | `true`                                           | Share of the first step + change between steps |
| `barHeight`                                            | `number`                                                           | `30`                                             | Height follows the number of steps             |
| `valueFormat`                                          | `ValueFormat`                                                      | locale number                                    |                                                |
| `percentFormat`                                        | `ValueFormat`                                                      | `{ style: 'percent', maximumFractionDigits: 1 }` | Intl es-VE writes `46%`                        |
| `valueName`                                            | `string`                                                           | `'Valor'`                                        | Tooltip and table                              |
| `stepHeader`                                           | `string`                                                           | `'Paso'`                                         | First column of the table                      |
| `missingText`                                          | `string`                                                           | `'sin dato'`                                     |                                                |
| `showTable`, `loading`, `label`, `emptyText`, `locale` | as every chart                                                     |                                                  | `label` = `aria-label` + table caption         |

Event: Angular `stepClick: ItemClickEvent<FunnelStep>` (`{ item, index }`); React
`onStepClick(step, index)`. Click, Enter and Space over a bar (or a `sin dato` text).

### Behaviour

- Bar width = `value / max(values) · (width − 2)`, never relative to the first step: values may
  go up (records that skip steps). `0` draws a 3 px bar labelled `0`; `null` draws no bar and a
  focusable `Label · sin dato` text (`.kc-funnel__missing`). Negative values count as 0.
- Text `Label · value · share of the first` (`showConversion`), inside the bar
  (`.kc-funnel__text--inside`, light on the bar color) when it fits with 10 px padding on each
  side, otherwise below the bar (row grows by `fontSize + 6`), cut with `…` past the width.
- Between two steps with data (`showConversion`), the change from the previous one:
  `−4.500 · −4,5%` (`.kc-funnel__delta--down`, `--kc-negative`), `+12.000 · +26,1%`
  (`--up`, `--kc-positive`) or `0 · 0%` (`--flat`); the share is relative to the previous step,
  with a true minus sign (U+2212). No change is computed across a step without data.
- Tooltip: title = label; rows `Valor = 58.000` (swatch), `Del inicio = 58%`,
  `Del anterior = 126,1%`, `Detalle = sublabel` when given.
- Accessibility: `svg role="group"` + `aria-label`; each step `role="img"`, `tabindex="0"`,
  `aria-label` «Label: value, share del inicio, change respecto del anterior. sublabel».
- Mirror table: columns `Paso`, `Valor`, `Del inicio`, `Del anterior` (percent format), caption
  = `label`. `kc-chart-table` / `ChartTable` gain an optional per-column `formats` array.
- Loading and empty states: height ≈ `min(steps, 8) · (barHeight + 26)`, at least 160 px.

### Demos (both, same wording)

- Showcase block **Procesos** (before **Reportes**): «Actas por etapa» (funnel of
  `PROCESS_STEPS`, fictitious: 100.000 → … → 46.000 → 58.000) and «Ejes en pantallas pequeñas»
  (a 340 px `.phone-frame` with `RECORDS_BY_MONTH` — rotated months — and the horizontal
  `MINUTES_BY_STEP` — names in two lines).
- Playground chip **Embudo** (`#/playground/funnel`, 14th chip): rows editor `Paso` / `Valor`
  (empty value = `null`), «Alineación (align)», «Conversión (showConversion)», «Tabla accesible»,
  «Cargando», «Grosor de barra» (18–48 px), «Etiqueta accesible (label)»; snippet and event
  status (`stepClick` / `onStepClick`: «Finalizadas = 58000 (paso 7)»).

## Dense axes, goal lines, reference band, percentile marks, report options (v0.12)

Same input names in both renderers; core computes every position, renderers only draw.

### Dense category axes (core `fitBottomLabels` → `visible`)

- Straight labels when the widest fits its band (`band − 4`); rotated −35° (v0.10) when the band
  is at least `1.15 · fontSize / sin 35°` (≈ 24 px at 12 px); otherwise the axis is too dense even
  for rotated labels: labels stay straight and only one of every
  `N = ceil((widest + 8) / band)` is drawn (indexes `0, N, 2N…`), so no two labels overlap — 90
  days read «1 ago · 11 ago · 21 ago…» at 1366 px and «1 ago · 19 ago · 6 sep…» at 390 px.
- Bar (vertical), line and waterfall layouts return only the visible `categoryTicks`; tooltips,
  aria labels and the mirror table keep every category.

### Funnel: text below the bar in two lines

- When the text that goes below a bar is wider than the plot, it splits into
  `lines = [label, 'value · share']` (each cut with `…` only past the width) and the row grows by
  `1.2 · fontSize`; the share is never lost. Renderers draw one `<tspan x dy>` per line.

### Goal lines — `referenceLines` (bar and line charts)

- `referenceLines?: ReferenceLine[]`, `ReferenceLine = { value: number; label: string; color? }`.
- A dashed line `.kc-reference` across the whole plot, perpendicular to the value axis, and
  `.kc-reference__label` «Label: value» (formatted with `valueFormat`) at the far end, above the
  line (below it when there is no room); on a horizontal bar chart the line is vertical and its
  label sits at the top. Default color `REFERENCE_COLOR` = `var(--kc-reference, var(--kc-danger))`;
  the label has a `--kc-surface` halo so it reads over bars and lines in light and dark themes.
- The value domain includes every reference value even when the data stay below it.
- Mirror table: one column per reference line (header = label, the value on every row).

### Reference band — `reference`, `highlightOutside`, `consecutiveAlert` (line chart)

- `reference?: ReferenceBand | null`, `ReferenceBand = { series: number | string;
tolerancePercent?; toleranceAbs? }`: the series (index or name) that acts as «expected» and a
  translucent band `.kc-line__band` of ± `max(toleranceAbs, |value| · tolerancePercent / 100)`
  around it (10 % when no tolerance is given); a `null` reference value leaves a gap.
- `highlightOutside`: points of the other series outside the band get `.kc-point--outside`
  (filled and larger). `consecutiveAlert: N`: runs of ≥ N consecutive outside points are joined
  by `.kc-line__alert`.
- Event Angular `outsideChange: number[]` / React `onOutsideChange(indexes)`: category indexes
  where some other series is outside the band, emitted whenever the set changes.
- Tooltip adds `Banda = lo – hi` at the category.

### Percentile marks — `markers` (bar chart)

- `markers?: BarMarker[]`, `BarMarker = { name; data: (number | null)[]; color?; shape?:
'tick' | 'diamond' }`, aligned with `categories`: a mark `.kc-marker.kc-marker--tick|--diamond`
  on the same value scale as the bars, at the centre of the category (a tick spans the group).
- The domain includes the marks even when they exceed every bar; `null` draws nothing, `0` a mark
  at zero. Default color `MARKER_COLOR` = `var(--kc-marker, var(--kc-text, currentColor))`.
- The legend lists each marker with its shape (`toMarkerLegendItems`); the tooltip of a category
  adds a row per marker («p90 = 9,8 min»); the mirror table has one column per marker.

### Report options

- `kc-waterfall-chart` / `WaterfallChart` gain `axisFormat` (value-axis ticks only).
- `kc-data-table` / `DataTable` gain `currencyLabels?: Record<string, string>`: text printed
  instead of the `Intl` symbol of a money column's currency (`{ VES: 'Bs' }` → «Bs 332,00»).
- `PeriodPreset` gains `last30` / `last90` («Últimos 30 días» / «Últimos 90 días»), not in the
  default chips (`PERIOD_ROLLING_PRESETS`, opt in through `presets`): they always end on `today`
  and the arrows move them by their length (`isRollingPreset`).

### Demos (both, same wording)

- Showcase **Procesos** adds «Meta por jornada» (`RECORDS_PER_PERSON` + `GOAL_LINES`, bar and
  line), «Minutos por etapa: mediana y p90» (`MINUTES_BY_STEP` + `MINUTES_P90` diamonds) and
  «Actas por día (90 días)» (`RECORDS_90_DAYS`); the funnel step «3.ª transcripción (desempate)»
  wraps on a phone. **Reportes** adds «Distancia GPS frente a la tabulada» (`DISTANCE_CHECK`,
  `DISTANCE_BAND` ±10 %, `highlightOutside`, `consecutiveAlert` 3, the outside trips in the hint);
  the report card uses rolling presets, a compact waterfall axis and `currencyLabels`.
- Playground: bar «Meta (referenceLines)» and «Marca p90 (markers)»; line «Meta», «Banda ±10 %
  de la 1.ª serie (reference)», «Resaltar fuera (highlightOutside)», «Alerta tras N puntos
  (consecutiveAlert)» with the `outsideChange` status; waterfall «Eje compacto (axisFormat)»;
  data table «Etiqueta de VES (currencyLabels)»; period «Últimos 30/90 días» among the presets.

## Reliable reading: end labels, never «-0», wrapped table text, the map datum (v0.13)

Defects of 0.12 fixed in core and in both renderers, with the same names. Only optional inputs are
added; what changes by default is listed in the CHANGELOG (end labels, waterfall step names, the
map legend text).

### End labels that never overlap — `showEndValues`, `endLabel` (line chart)

- Core (`computeLineLayout`): the end labels are spread apart with `spreadPositions` — at least
  `fontSize + 2` px between centres, in the order of the values, inside `[plot.y, plot.y +
plot.h]`, moved as little as possible (overlapping labels form a cluster centred on their
  wished positions). If they do not all fit, the highest values are kept
  (`floor(plot.h / (fontSize + 2)) + 1` labels); the rest stay in the tooltip and the table.
- `endGuides: Line[]`: a guide from the point to its label when the label moved more than 4 px.
- `endLabel?: 'value' | 'name' | 'both'` (default `value`): `963`, `Registrados` or
  `Registrados · 963`; the right margin grows with the text.
- DOM: `<line class="kc-line__end-guide">` before the `<text class="kc-value">` end labels
  (series order, as before).
- Tests: (1) three close ends (963, 926, 811, 300 px) never cross and keep their order; (2) guides
  only for labels moved > 4 px; (3) one series stays on its point; (4) eight series in 200 px do
  not overlap and in 120 px the lowest are left out; (5) `endLabel` texts and margin.

### Never «-0»; zero step; step names in two lines (waterfall)

- `createValueFormatter` reads `-0` as `0` (also for a custom function) and drops the sign of a
  negative that prints as zero (`withoutNegativeZero`: `-0,00`, `-0%`); the data table does the
  same in cells, totals and CSV.
- A waterfall step of exactly `0` (or `-0`) is `kind: 'zero'`: a 2 px line at the running level
  in the total color, class `kc-waterfall__bar--zero`, label «0», tooltip «0».
- Step names that do not fit their band are split in up to two lines at word boundaries
  (`fitBottomLabels(…, { wrap: true })`, balanced lines measured with `measureLabel`) before
  rotating; rotated names also go in up to two lines; with no room for two rotated lines they are
  cut at a word boundary (`truncateAtWord`). `AxisTick.lines` carries the lines; `<title>` keeps
  the full name.
- Tests: (1) `-0`, `-0.001`, percent and custom formatter print `0`; (2) data-table cells, totals
  and CSV without «-0»; (3) the third step of `[4672, -156, -0, -18, 4498]` is `zero`, total color,
  «0», nowhere «-0»; (4) at 540 px the five names are complete in ≤ 2 lines, not rotated; (5) at
  390 px rotated and complete; (6) at 290 px cut only at word boundaries; (7) short names as before.

### Long text in `kc-data-table` / `DataTable` — `wrap`, `minWidth`, `maxWidth`

- `DataTableColumn.wrap?: boolean` (default `false`), `minWidth?` / `maxWidth?` (CSS lengths).
- `th` and `td` of a wrap column get `kc-data-table__cell--wrap` (`white-space: normal`); the root
  gets `kc-data-table--wrap` when some column wraps (rows aligned to the top). `min-width` /
  `max-width` go inline on the `th` (and `max-width` on the `td`). CSV unchanged.
- Tests: classes and styles with `wrap`; none without it.

### Map: the consumer datum on click and the grey-swatch legend

- `MapRegionView.datum` / `MapRegionClickEvent.datum?: MapDatum`: the object from `data` as it
  came (catalog id included, e.g. `EDO. ZULIA`); `undefined` for a region without data. Applies to
  `kc-venezuela-map` / `VenezuelaMap` and `kc-state-map` / `StateMap`.
- `MapModel.empty` (regions without data). The grey swatch reads `mapEmptyLegendText`:
  «Sin datos: 19 de 26» (it used to print the regions WITH data, «Sin datos · 7/26»);
  `emptyLegendFormat?: (empty, total) => string` replaces it. Decision: when every region has data
  the grey swatch is not drawn.
- Tests: datum of Zulia from catalog ids, `undefined` without data, «Sin datos: 19 de 26»,
  custom format, `empty = 0` when full.

### Demos (both, same wording)

- Showcase block **Lectura confiable**: «Valores finales que no se pisan» (`END_VALUES`,
  `endLabel="both"`, no legend), «Cuadre: de lo registrado a lo que cuenta» (`BALANCE_STEPS`,
  `BALANCE_DATA` with a real `-0`, also inside a `.phone-frame`), «Clic con tu propio dato»
  (`CATALOG_STATES` in catalog format; the hint prints the returned `datum`) and «Diccionario de
  indicadores» (`DICTIONARY_COLUMNS` / `DICTIONARY_ROWS`, 11 rows of 105–118 characters).
- Playground: line «Texto final (endLabel)»; waterfall «Ejemplo: cuadre con un paso en 0 y nombres
  largos»; data table «Columna «Nota» larga (wrap)»; map «Leyenda con los estados con datos
  (emptyLegendFormat)» and the `datum` in the click status.
- Demo theme: `--kc-surface: var(--card)` so sticky table headers are not white in the dark theme.

## At the cut-off and against the goal: partial period, goal per item (v0.14)

Only optional inputs are added. Without them every chart and list renders as in 0.13; the one
default change is the tooltip placement near the chart edges (below).

### Partial period — `partialFrom`, `partialLabel` (bar and line charts)

- `partialFrom?: number | null` (default `null`): index of the first partial category (e.g. today,
  still open); from it to the end every category is partial. `partialLabel?: string` (default
  `Parcial`): the text of the legend item, the tooltip row and the table suffix.
  `resolvePartialFrom` floors it, reads a negative as `0` and ignores `NaN` or an index past the
  end.
- Values, scales, ticks, `referenceLines` and `markers` do not change: it is presentation only.
- Core, bars (`computeBarLayout`): `BarRect.partial` on every bar and stacked segment of a partial
  category; `BarLayout.partialFrom`, `partialLabel` and `partialPattern` (`PARTIAL_PATTERN`,
  `{ size: 6, stripe: 3, angle: 45 }`, or `null` when no bar is partial); the aria label ends in
  `(Parcial)`.
- Core, lines (`computeLineLayout`): `LinePoint.partial`; each `LineSeriesView.d` stops at the
  last complete point and `partialD` (`string | null`) draws from it through the partial points
  with the same curve (`lineSegments` cuts the path without changing it). A partial point after a
  gap starts its own stretch.
- DOM, bars: one `<defs><pattern id="kc-partial-N">` per chart (unique id: a counter in Angular,
  `useId` in React) with a `<rect class="kc-partial-pattern__stripe">`; a partial bar is
  `<path class="kc-bar kc-bar--partial">` (series fill, 1 px stroke in the same color) followed by
  `<path class="kc-bar__hatch" fill="url(#kc-partial-N)">` (no pointer events).
- DOM, lines: `<path class="kc-line kc-line--partial">` (`stroke-dasharray: 6 4`) after the solid
  path; partial points are `<circle class="kc-point kc-point--partial">` (surface fill, series
  stroke).
- Legend: one more item, `info: true` (drawn, disabled, not a toggle), shape `hatch` (bars) or
  `dashed` (lines), only when some category is partial; with it a one-series chart shows its
  legend.
- Tooltip: a row `Estado = <partialLabel>` (`partialTooltipRow`). Mirror table: the category reads
  `14 dic (<partialLabel>)` (`partialCategories`).
- Tests: (1) only the 14 dic bar is partial, its aria label and tooltip say so; (2) stacked: every
  segment; (3) geometry, ticks and `partialFrom: null` identical to 0.13; (4) bounds of
  `resolvePartialFrom`; (5) line: `d` ends at 13 dic and `partialD` goes 13 → 14 dic, hollow point;
  (6) a smooth curve cut without changing it; (7) gaps; (8) legend, tooltip and table in both
  renderers.

### Tooltips near the edges (default change)

- `edgeTooltipPlacement(x, width)`: `right` in the left 20 % of the chart, `left` in the right 20 %,
  `top` elsewhere (the rule the maps already used). Vertical bars anchor the side bubble at the bar
  edge; `categoryTooltip(…, width?)` uses it when it gets the chart width (both line renderers pass
  it). The first and last categories — a partial «today» is usually the last — no longer push the
  bubble out of the card at 390 px. Horizontal bars keep their rule.

### Goal per item — `target`, `projected`, `targetLabel` (ranking and progress lists)

- `RankingItem.target?: number`, `ProgressItem.target?: number`: a thin mark over the bar at the
  goal. The scale includes the goals: a goal above every value measures the bars against it.
  `targetLabel` (input, default `Meta`) names it in the aria label (`3. Jornada C: 27,2; meta 38`)
  and in the mark's title (`Meta = 38`). The lists have no tooltip or mirror table: the title and
  the aria label carry the text.
- `ProgressItem.projected?: number` (progress only): the stretch from `value` to `projected` in the
  row color at 35 % opacity, «what is expected at the close»; ignored when `≤ value`.
  `projectedLabel` (default `Proyectado`) names it (`Jornada A: 954; meta 1.330; proyectado
1.326`). A row with `max` keeps it, widened when the goal or the projection is above it.
- Core: `RankingRowView.targetPercent` / `targetText`; `ProgressRowView.targetPercent`,
  `targetText`, `projectedPercent` (end), `projectedWidth` (from `percent`) and `projectedText`.
  The fields are absent without `target` / `projected`.
- DOM: the track gets `kc-ranking__track--target` / `kc-progress__track--target` (visible overflow);
  `<span class="kc-ranking__target">` / `<span class="kc-progress__target">` at `left: N%` (2 px,
  `--kc-target`, default the text color, with a 1 px ring in the surface color so it stands out
  against light and dark bars); `<div class="kc-progress__projected">` at `left: percent%`,
  `width: projectedWidth%`.
- Contrast (measured in both demos): the mark against the background 17.9:1 (light) / 14.1:1 (dark);
  against the bar ≥ 4.2:1 (the better of core and ring).
- Tests: (1) ranking marks at 98,96 % and aria labels with the goal; (2) a goal above every value
  scales the bars; (3) progress goal, projection, texts; (4) projection at or below the value
  ignored, goal above `max` widens the row; (5) without goals, identical to 0.13.

### Demos (both, same wording)

- Showcase block **Al corte y contra la meta**: «Hoy, al corte» (`TODAY_PARTIAL`, bars and line
  with `partialFrom: 7`, `partialLabel: 'Parcial · corte 14:00'`), «Rendimiento por jornada contra
  la meta» (`JOURNEY_PERFORMANCE`, `target: 38`) and «Avance de las jornadas en curso»
  (`JOURNEY_PROGRESS` with `target` and `projected`).
- Playground: bars and lines «Última categoría parcial (partialFrom)» + «Texto parcial
  (partialLabel)»; ranking column «Meta (target)» and «Ejemplo: rendimiento contra la meta de 38»;
  progress columns «Meta (target)», «Proyectado (projected)» and «Ejemplo: jornadas con meta y
  proyección».

## Theming, part 1: bars in px and gradients (v0.15)

First slice of the full customisation request (every visual property editable through public
inputs and tokens, never through internal classes). Only optional inputs are added: without them
every chart renders exactly as in 0.14. Names carry their unit: `…Ratio` is a share of the
category band, `…Px` is pixels. Every option also exists in the core layout options, so headless
drawings (PDF) get the same geometry.

### Bar thickness and gaps — `barThicknessPx`, `barMinThicknessPx`, `barMaxThicknessPx`, `barGapPx`, `categoryGapRatio`

| Input                                     | Type     | Default                | Meaning                                                                                                   |
| ----------------------------------------- | -------- | ---------------------- | --------------------------------------------------------------------------------------------------------- |
| `barThicknessPx`                          | `number` | —                      | Fixed thickness of each bar (of each stack when stacked), px. Overrides `barWidth` and `categoryGapRatio` |
| `barMinThicknessPx` / `barMaxThicknessPx` | `number` | —                      | Bounds of the thickness when it comes from the ratio, px                                                  |
| `barGapPx`                                | `number` | 20 % of a slot, ≤ 2 px | Space between the bars of one group (grouped bars), px                                                    |
| `categoryGapRatio`                        | `0–0.9`  | —                      | Empty share of each category band; the complement of `barWidth`, which it overrides                       |

- `barWidth` stays (a share of the band, 0.1–1) for compatibility.
- The group (n bars + n − 1 gaps) is centred in its band and never wider than the band: with
  too many categories for the fixed thickness, bars shrink to the band instead of overlapping.
- Core: `barGeometry` keeps the 0.14 expressions when none of the px options is set (identical
  output, tested with `JSON.stringify` of the layout).
- Tests: (1) 28 px with 7, 14 and 30 categories at 1100 px, centred; (2) capped at 390 px, no
  overlap; (3) grouped bars 4 px apart (fixed and ratio thickness), group centred; (4) min/max
  bounds; (5) `categoryGapRatio: 0.55` = `barWidth: 0.45`; (6) stacked; (7) horizontal; (8)
  identical 0.14 geometry without the options.

### Gradient fill — `fill`, `gradient`, `ChartSeries.fill`, `ChartSeries.gradient` (bar chart)

- `fill?: 'solid' | 'gradient'` (default `solid`) on the chart and on each series (the series
  wins); `gradient?: { direction?: 'along' | 'across'; from?: number; to?: number }` merged series
  over chart. Defaults `along`, `0.35` → `1` (`GRADIENT_FROM`, `GRADIENT_TO`).
- `along` runs from the base of the bar (light) to its end (full color): bottom → top for
  vertical bars, left → right for horizontal ones, mirrored for negative bars. `across` runs from
  side to side.
- Core: `BarShape.gradient` (key, absent for solid bars) and `BarLayout.gradients:
BarGradientDef[]` (`key`, `color`, `x1/y1/x2/y2` as fractions of the bar box, `from`, `to`), one
  per series × direction (× sign with `colorBySign`).
- DOM: in the chart `<defs>`, `<linearGradient class="kc-bar-gradient" id="kc-grad-N-<key>">`
  with two `<stop>` (`style="stop-color: <color>"`, `stop-opacity`); the bar gets
  `style="fill: url(#kc-grad-N-<key>)"`. Ids are unique per chart (the counter in Angular, `useId`
  in React), so two charts with gradients never share one.
- Tests: definitions per series and sign, directions, per-series merge, `colorBySign`, unique ids
  and the `url()` fill in both renderers, no `<defs>` without options.

### Gradient in lists — `barFill`, `gradient` (ranking and progress lists)

- `barFill?: 'solid' | 'gradient'` (default `solid`); `gradient?: { from?: number; to?: number }`.
- DOM: the root gets `kc-ranking--gradient` / `kc-progress--gradient`; given opacities go as
  `--kc-gradient-from-opacity` / `--kc-gradient-to-opacity` on the root. The bar background is a
  `linear-gradient(to right, …)` of the row color (`--kc-row-color`) from `from` to `to`.
- Tests: modifier class and only the opacities given, in both renderers.

### Demos (both, same wording)

- Showcase block **Tu estilo, sin CSS propio**: «Columnas de 28 px con degradado»
  (`barThicknessPx: 28`, `fill="gradient"`, radius 6, no grid or value axis) and «Barras de lista de
  claro a intenso» (`barFill="gradient"`, top 5).
- Playground: bars «Grosor fijo en px (barThicknessPx)», «Separación entre barras en px
  (barGapPx)», «Degradado (fill)»; ranking and progress «Degradado (barFill)».

Next slices (same request): font sizes per role measured from the real font, legend position and
marker, compact KPI, list ranks and tracks, ring, calendar, map color scale, a global theme
provider with a preset, and a «Tema» panel in the Playground.

## Theming, part 2: measured fonts, legend, fixed table columns, CSV for Excel and texts (v0.16)

Second slice of the customisation request plus the first reporting batch of the other team.
Only optional inputs are added; the one default that changes is listed under «Changed defaults».

### Font sizes per role, measured from the real font

| Token / input                                 | Default               | What it sizes                            |
| --------------------------------------------- | --------------------- | ---------------------------------------- |
| `--kc-font-size`                              | `12px`                | Base size of every chart (measured)      |
| `--kc-tick-font-size` / `tickFontSize` (px)   | `1em`                 | Axis labels of bars, lines and waterfall |
| `--kc-value-font-size` / `valueFontSize` (px) | `1em`                 | Value and end labels                     |
| `--kc-legend-font-size`                       | `var(--kc-font-size)` | Legend                                   |
| `--kc-tooltip-font-size`                      | `var(--kc-font-size)` | Tooltip                                  |

- The renderers read, after each render, the computed `font-size` of the chart root, its first
  `.kc-tick` and its first `.kc-value`, plus the box height of that value label (`getBBox`), and
  lay out with them (`fontSize`, `valueFontSize`, `valueLineHeight` in the core options). They do
  it only when the kai-charts stylesheet applies (it sets `--kc-measure-fonts: 1` on the roots),
  so tests and servers keep the 12 px layout. Core: `fonts.ts` (`resolveFontSizes`, `parsePx`,
  `sameFontSizes`, `DEFAULT_FONT_SIZES`); Angular `observeFontSizes`, React `useFontSizes`.
- `tickFontSize` / `valueFontSize` set the tokens on the root (`--kc-tick-font-size: 14px`).
- End labels are spread at least `max(valueFontSize + 2, valueLineHeight)` apart: their boxes never
  cross.
- Tests: with 13 px the end labels are ≥ 16 px apart (box height 15.6 px mocked); without the
  stylesheet the 0.15 layout stays; the tokens on the root; core sizes and `valueLineHeight`.

### End labels that fit — `endLabel: 'auto'`

- `auto` is `both` when the widest `Name · value` text takes at most `END_LABEL_AUTO_SHARE` (0.3)
  of the chart width, `value` otherwise (`resolveEndLabelMode`). At 1440 px it equals `both`
  exactly; at 390 px it writes only the values and the plot keeps ≥ 60 % of the width.

### Legend placement — `legendPosition`, `legendAlign`, `legendMarker` (bar and line charts)

| Input            | Type                             | Default    |
| ---------------- | -------------------------------- | ---------- |
| `legendPosition` | `'top' \| 'bottom' \| 'none'`    | `'bottom'` |
| `legendAlign`    | `'start' \| 'center' \| 'end'`   | `'center'` |
| `legendMarker`   | `'square' \| 'circle' \| 'line'` | `'square'` |

- DOM: `top` renders the `<ul class="kc-legend kc-legend--top">` before `.kc-plot`; modifiers
  `kc-legend--start` / `--end`, `kc-legend--marker-circle` / `--marker-line` (series swatches only;
  marker, partial and goal swatches keep their shape). `none` = no legend. Without the inputs the
  legend is exactly the 0.15 one.

### Fixed table columns — `stickyColumns` (data table)

- `stickyColumns` (`number`, default `0`): the first N columns in the order of `columns`
  (`resolveStickyColumns`) stay fixed when scrolling sideways, in the header, the rows and the
  totals. Their cells get `kc-data-table__cell--sticky` (the last one also `--sticky-last`, with
  `--kc-table-sticky-shadow`) and `data-kc-part="sticky-cell"`; the later ones get `left` from the
  measured widths (`stickyColumnOffsets`). With `stickyHeader` the corner is fixed both ways.
  The scroll box gets `scroll-padding-inline-start` = the fixed width, so focus never hides under
  them. A fixed `wrap` column with `maxWidth` takes it as its width.
- Without `stickyColumns` the DOM is the 0.15 one.

### CSV for Excel in Spanish and the app's own export (data table)

| Input / output                      | Type                                                       | Default         |
| ----------------------------------- | ---------------------------------------------------------- | --------------- |
| `exportPreset`                      | `'rfc4180' \| 'excel-es'`                                  | `'rfc4180'`     |
| `exportDelimiter`                   | `',' \| ';' \| '\\t'`                                      | from the preset |
| `exportDecimal`                     | `'.' \| ','`                                               | from the preset |
| `exportMode`                        | `'download' \| 'event'`                                    | `'download'`    |
| `exportRequest` / `onExportRequest` | `DataTableExportEvent` = `{ columns, rows, sort, search }` | —               |

- `excel-es`: `;` and `,`, no thousands separator, percents in points, `yyyy-mm-dd`, `\r\n`, the
  UTF-8 BOM; texts with the delimiter, quotes or line breaks quoted with doubled quotes. Without
  options the CSV is the 0.15 one byte for byte. Core: `dataTableCsv(…, options)`,
  `dataTableExportEvent`.
- `event`: the button shows without `exportFileName`, downloads nothing and hands every row of
  every page in the visible order to the app.

### Texts — `KcTexts`

- `KcTexts` in the core holds every text the library writes by itself, with es-VE defaults
  (`KC_TEXTS`); texts with numbers are functions (`pageRange`, `mapEmpty`, `rangeTooLong`,
  `weekLabel`, `quarterLabel`, `fromStartAria`, `fromPreviousAria`).
- `provideKaiCharts({ texts })` (Angular; in a component's `providers` it merges over the parent)
  and `<KaiChartsProvider config={{ texts }}>` (React; providers nest). A partial dictionary
  changes only its keys (`mergeTexts`, `mergeConfig`); the top-level `emptyText`, `loadingText`
  and `categoryHeader` keep working. Component inputs (`emptyText`, `exportLabel`, `totalLabel`,
  `partialLabel`, `targetLabel`…) still win. Accessible names come from the dictionary too.
- Tests (both renderers): every component drawn with every text replaced by `⟦key⟧` leaves no
  Spanish default in text, `aria-label` or `title`; a partial dictionary; inputs and nested
  providers win.

### Changed defaults

- End labels that collide are spread by the measured height of their box (16 px with the 12 px
  default font) instead of 14 px, so their boxes no longer cross; the guide to the point appears
  when a label moves more than 4 px, as before.

### Demos (both, same wording)

- Block **Tu estilo, sin CSS propio** gains «Letra de 13 px sin encimarse», «Valores finales según
  el ancho» (card + phone) and «Leyenda arriba, con círculos».
- Block **Tablas en el teléfono y en Excel**: «Nombre fijo al deslizar» (phone, `stickyColumns`,
  `excel-es`), «El botón de la tabla, tu propio archivo» (`exportMode="event"`) and «Los textos de
  tu app, en un solo lugar» (an English block with its own provider).
- Playground: bars and lines «Posición / Alineación / Marcador de la leyenda», «Letra de los ejes /
  de los valores en px»; lines «Automático según el ancho»; table «Columnas fijas», «Formato del
  CSV», «Quién arma el archivo».

## Theming, part 3: theme, public parts, compact KPI, lists, ring, gauge and table search (v0.17)

Third slice of the customisation request (theme provider, KPI, lists, ring) plus the second
reporting batch of the other team (table search, bar in a cell, stable parts, gauge). Only optional
inputs are added; the changes of default are listed under «Changed defaults» and «Breaking».

### Theme — `provideKaiCharts({ theme })`, `<KaiChartsProvider config={{ theme }}>`

- `theme` is a `KcTheme` object or the name of a preset (`'soft'`). Nested providers merge it by key
  (`mergeTheme`; `gradient` merges too). Without a theme nothing changes.
- **Style keys** become the public `--kc-*` tokens on the root of every component (`themeStyle`;
  `themeCss` gives the same as a CSS declaration list for HTML strings and PDFs). Numbers are px.

| Key                                                                                 | Token                                                                                                                             |
| ----------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------- |
| `fontFamily`, `fontSize`                                                            | `--kc-font-family`, `--kc-font-size`                                                                                              |
| `tickFontSize`, `valueFontSize`, `legendFontSize`, `tooltipFontSize`                | `--kc-tick-font-size`, `--kc-value-font-size`, `--kc-legend-font-size`, `--kc-tooltip-font-size`                                  |
| `fontWeightStrong`                                                                  | `--kc-font-weight-strong` (KPI value, ring center; 700)                                                                           |
| `palette` (up to 10)                                                                | `--kc-color-1` … `--kc-color-10`                                                                                                  |
| `success`, `warning`, `danger`, `info`, `positive`, `negative`                      | `--kc-success` … `--kc-negative`                                                                                                  |
| `text`, `muted`, `tickColor`, `axis`, `grid`, `border`, `surface`, `track`, `focus` | `--kc-text`, `--kc-muted`, `--kc-tick-color`, `--kc-axis`, `--kc-grid`, `--kc-border`, `--kc-surface`, `--kc-track`, `--kc-focus` |
| `radius`                                                                            | `--kc-radius`                                                                                                                     |
| `lineWidth`, `lineShadow`, `areaOpacity`                                            | `--kc-line-width`, `--kc-line-shadow` (CSS `filter`), `--kc-area-opacity`                                                         |
| `gridDash`, `axisWidth`                                                             | `--kc-grid-dash`, `--kc-axis-width`                                                                                               |
| `gradient: { from, to }`                                                            | `--kc-gradient-from-opacity`, `--kc-gradient-to-opacity`                                                                          |
| `legendMarkerSize`, `legendGap`                                                     | `--kc-legend-marker-size`, `--kc-legend-gap`                                                                                      |
| `tooltipBg`, `tooltipText`, `tooltipOpacity`, `tooltipRadius`, `tooltipPadding`     | `--kc-tooltip-bg`, `--kc-tooltip-text`, `--kc-tooltip-opacity`, `--kc-tooltip-radius`, `--kc-tooltip-padding`                     |

- `tokens` passes any other public token through the provider, as is (`{ '--kc-cell-bar-height':
'4px', '--kc-gauge-track': '#e5e7eb' }`), after the named keys: every token of every component
  can be set from the theme.
- **Input defaults** that cannot be tokens because they change the layout: `showGrid`,
  `showValueAxis`, `barRadius`, `fill` (bars), `barFill` (lists), `legendPosition`, `legendAlign`,
  `legendMarker`.
- **Precedence**: theme < component input < the element's own `style`. Angular: the host directive
  `KcThemed` (exported) writes the tokens once; tokens that a component also binds from an input
  fall back to the element's style and then to the theme (`KcThemed.token`), so a `null` input never
  clears them. React: `useThemedStyle` (the component `style` wins) and `withTokens`.
- **Preset `soft`** (`KC_THEME_SOFT`): no grid nor value axis, grey 12 px ticks (`#98a2b3`), bars
  with 6 px corners and a gradient, gradient lists, 4 px lines with `drop-shadow(0 13px 10px rgb(0 0
0 / 0.1))`, legend on top at the start with circles, a faint track (`rgb(152 162 179 / 0.15)`)
  and a solid dark tooltip with 8 px corners.
- Core: `KcTheme`, `KcThemeInput`, `KC_THEME_SOFT`, `KC_THEMES`, `resolveTheme`, `mergeTheme`,
  `themeStyle`, `themeCss`, `inputTokens`; `KaiChartsDefaults.theme` (`{}`).
- Table tokens: `--kc-table-header-bg` (header and fixed corner) and `--kc-table-row-hover`.

### Stable parts — `data-kc-part`, `KC_PARTS`

- Every component marks its pieces with `data-kc-part`: a public API since 0.17, like the tokens
  (renamed or removed only in a major version, announced one minor version before). The `.kc-*`
  classes stay internal.
- The attribute is a space-separated list, like `part`: select with `~=`
  (`[data-kc-part~="cell"]`). Table cells also carry `data-kc-column="<key>"`.
- `KC_PARTS` (core) lists the parts of each component; `kcParts(attr)` splits the attribute. A test
  per component in both renderers fails when a part appears undocumented or disappears.

### Table search and a bar under the number (data table)

| Input / output            | Type                                 | Default                      |
| ------------------------- | ------------------------------------ | ---------------------------- |
| `searchable`              | `boolean`                            | `false`                      |
| `searchKeys`              | `string[]`                           | the `text` / `badge` columns |
| `search` / `searchChange` | `string` (controlled)                | —                            |
| `highlightMatches`        | `boolean`                            | `true`                       |
| `DataTableColumn.bar`     | `boolean \| { max?, color?, tone? }` | —                            |
| `DataTableColumn.toneFor` | `(value, row) => Tone \| undefined`  | —                            |

- Search: case and accent insensitive, every word must start a word of the row in any order, numbers
  ignore leading zeros («oficina 1» finds 01 and 10–19); the index is cached per `rows` array (5 000
  rows: under 16 ms per key in the test, best of five runs; on the development laptop ≤ 4.5 ms per
  key, and 14–34 ms for the very first search, which also warms up the JavaScript engine). The
  status `N resultados` is announced (`aria-live`), Escape or «Limpiar» clears. Totals `auto` follow
  the search (`totalFiltered`); the export event carries the search and the filtered rows. Core:
  `normalizeSearchText`, `filterDataTableRows`, `highlightDataTableText`.
- `bar`: a thin decorative bar under the number (`aria-hidden`), 0–100 for `percent`, else 0 to
  `max` or the column maximum; `toneFor` decides its traffic light. CSV, mirror table and sorting
  keep the number.
- Texts: `searchPlaceholder`, `searchLabel`, `searchResults`, `noResults`, `clearSearch`,
  `totalFiltered`, `totalAll`, `pageRangeFiltered`.

### Compact KPI and its sizes (`kc-kpi-card` / `KpiCard`)

| Input                                       | Type                             | Token                                                                | Default                                           |
| ------------------------------------------- | -------------------------------- | -------------------------------------------------------------------- | ------------------------------------------------- |
| `variant`                                   | `'plain' \| 'card' \| 'compact'` | —                                                                    | `'plain'`                                         |
| `iconCircleSize` (px)                       | `number`                         | `--kc-kpi-icon-circle-size`                                          | 48 (compact 46)                                   |
| `iconSize` (px)                             | `number`                         | `--kc-kpi-icon-size`                                                 | 22                                                |
| `accentSurface`                             | `string`                         | `--kc-kpi-accent-surface`                                            | the accent at 12 %                                |
| `labelSize` / `valueSize` / `metaSize` (px) | `number`                         | `--kc-kpi-label-size` / `--kc-kpi-value-size` / `--kc-kpi-meta-size` | inherit / 1.7rem / inherit (compact 14 / 24 / 12) |
| `truncate`                                  | `boolean`                        | —                                                                    | `true` in compact                                 |

- `compact`: one row, the circle centered with the texts 16 px apart; `truncate` keeps the label
  and the note in one line with «…» and puts the full text in `title`.
- More tokens: `--kc-kpi-gap` (14, compact 16), `--kc-kpi-label-color`, `--kc-kpi-meta-color`
  (both `--kc-muted`) and `--kc-kpi-value-color` (the text color).

### Lists (`kc-ranking-list` / `RankingList`, `kc-progress-list` / `ProgressList`)

| Input                                                         | Lists   | Token                                                                       | Default                                                 |
| ------------------------------------------------------------- | ------- | --------------------------------------------------------------------------- | ------------------------------------------------------- |
| `trackHeight` / `trackRadius` (px)                            | both    | `--kc-list-track-height` / `--kc-list-track-radius`                         | 6 / round                                               |
| `labelSize` / `valueSize` / `sublabelSize` (px)               | both    | `--kc-list-label-size` / `--kc-list-value-size` / `--kc-list-sublabel-size` | inherit (sublabel 0.9em in rankings)                    |
| `rowGapPx`                                                    | both    | `--kc-list-row-gap`                                                         | 16                                                      |
| `dividers`                                                    | both    | —                                                                           | `true`                                                  |
| `valueColor`                                                  | both    | —                                                                           | ranking `'text'`, progress `'row'`                      |
| `rankStyle`                                                   | ranking | —                                                                           | `'circle'` (`'plain'`, `'none'`)                        |
| `rankSize` (px), `rankFirstColor`, `rankColor`, `rankSurface` | ranking | `--kc-rank-size`, `--kc-rank-first-bg`, `--kc-rank-color`, `--kc-rank-bg`   | 24, the row color, the row color, the row color at 10 % |

- More tokens: `--kc-list-label-weight` (600), `--kc-list-value-weight` (700), and for the rank
  circle `--kc-rank-font-size` (0.85em), `--kc-rank-border` (1 px of the rank color at 35 %) and
  `--kc-rank-first-text` (`--kc-surface`). The rank tokens also style the ranks of
  `kc-ranking-table` (its defaults: 28 px, no border, 0.9em, the row color at 12 %), so one rule on
  a container sets both.

### Ring (`kc-ring-chart` / `RingChart`)

| Input                                      | Type                            | Token                                           | Default                  |
| ------------------------------------------ | ------------------------------- | ----------------------------------------------- | ------------------------ |
| `startAngle` / `endAngle`                  | degrees from the top, clockwise | —                                               | `0` / `startAngle + 360` |
| `trackColor`                               | `string`                        | `--kc-ring-track`                               | the ring color at 14 %   |
| `trackOpacity`                             | `number` 0–1                    | —                                               | `0.14`                   |
| `lineCap`                                  | `'round' \| 'butt'`             | `--kc-ring-line-cap`                            | `'round'`                |
| `centerLabelSize` / `centerValueSize` (px) | `number`                        | `--kc-ring-label-size` / `--kc-ring-value-size` | inherit / 1.5rem         |
| `centerValueColor`                         | `string`                        | `--kc-ring-value-color`                         | the text color           |
| `legendPosition`                           | `'bottom' \| 'right' \| 'none'` | —                                               | `'bottom'`               |

- `startAngle` / `endAngle` draw part of a ring (`-90` → `90` is a half ring); the track gets the
  same length and start. Core: `RingLayoutOptions.startAngle/endAngle/trackColor/trackOpacity`,
  `RingLayoutOptions.lineCap`, `RingLayout.partial/transform`, `RingShape.trackLength/trackStroke`.
- Partial rings crop the drawing to their arcs (`viewBox`) and seat the center text on its base
  (`centerBottom`, % of the drawing height). Their rings share 35 % of the radius instead of 55 %,
  so the label, the value and the trend fit in half a circle (with three rings, the hole goes from
  44 to 64 px in a 200 px ring). One ring keeps its 18 px; an explicit `thickness` wins.
- The track follows `--kc-ring-track`, then the theme `--kc-track`, then the ring color at
  `trackOpacity`. `--kc-ring-label-color` colors `centerLabel` (default `--kc-muted`).

### Gauge — `kc-gauge-chart` / `GaugeChart`

| Input / output                            | Type                                    | Default                            |
| ----------------------------------------- | --------------------------------------- | ---------------------------------- |
| `value`                                   | `number \| null`                        | — (`null`: «Sin datos»)            |
| `min`, `max`                              | `number`                                | `0`, `100`                         |
| `sweep`                                   | `180 \| 240`                            | `180`                              |
| `bands`                                   | `{ from, to, label?, tone?, color? }[]` | none                               |
| `target`                                  | `{ value, label? }`                     | —                                  |
| `valueFormat` / `valueText`               | `ValueFormat` / `string`                | percent of 0–100 (`72,5%`)         |
| `caption`                                 | `string`                                | —                                  |
| `thickness`                               | `number` (px)                           | 10 % of the side                   |
| `maxSizePx`                               | `number`                                | `280`                              |
| `color`, `trackColor`                     | `string`                                | the band color, `--kc-gauge-track` |
| `label`, `showTable`, `loading`, `locale` | as the other charts                     | —                                  |
| `gaugeClick` / `onGaugeClick`             | `{ value, band }` / `(value, band)`     | —                                  |

- The arc fills from `min` to the value with the color of its band; out of range it stops at the
  edge while the number, `aria-valuetext` and the mirror table say the real value
  (`112%, Bueno, por encima del máximo`); `aria-valuenow` is clamped as ARIA requires.
- Bands are a thin outer track (the value's one stands out) and their `label` is written under the
  number, so it reads in grayscale. The goal is a mark across the arc and a `Meta 80%` line.
- Size: the container width up to `maxSizePx`; the number grows with it
  (`--kc-gauge-value-size` wins); `--kc-gauge-thickness` changes the stroke, `--kc-gauge-track` the
  track. Parts: `plot`, `track`, `band`, `value-arc`, `target`, `center-value`, `band-label`,
  `caption`, `target-label`, `mirror-table`, `loading`. Texts: `aboveMax`, `belowMin` (and
  `emptyText`, `targetLabel`, `valueHeader`, `bandLabel`).
- Core: `computeGaugeLayout`, `gaugeBandOf`, `gaugePercentFormatter` and the arc geometry shared
  with the ring (`arc.ts`: `polarPoint`, `arcPath`, `arcLength`, `arcSweep`, `valueAngle`).

### Changed defaults

- The ring track is drawn with `color-mix(in srgb, <ring color> 14%, transparent)` instead of the
  ring color at `stroke-opacity: 0.14`: it looks the same and now follows `--kc-ring-track` and the
  theme `--kc-track`.
- Angular: a token bound from an input (`tickFontSize`, `gradient`, `color` of the KPI) no longer
  clears the same token written in the element's `style` when the input is not set.

### Breaking

- `data-kc-part` is now a space-separated list, so cells that carried exactly
  `data-kc-part="sticky-cell"` in 0.16 now read `data-kc-part="cell sticky-cell"`: select
  `[data-kc-part~="sticky-cell"]`.

### Demos (both, same wording)

- Block **Tablas en el teléfono y en Excel** gains «Buscar una oficina y ver su avance».
- New block **Temas**: «Tema por defecto», «Preset «soft» en una línea», «Tu marca solo con tokens y
  partes», «Indicador compacto», «Listas a tu medida» and «Anillo: pista, extremos y medio anillo».
- New block **Medidor**: «Precisión de la carga» and «Dos en una fila del teléfono».
- Playground: table «Buscador», «Resaltar», barras en «Km» y «Margen»; KPI, lists and ring with the
  new options; new «Medidor» sandbox.

## Theming, part 4: calendar, tooltip, tables and map scale; forecast, annotations and KPI trend (v0.18)

Fourth slice of the customisation request (calendar, tooltip, tables, map) plus the three chart
requests that waited behind it (dashed series and forecast, annotations, KPI sparkline and goal).
Only optional inputs are added; without them every DOM and layout stays as in 0.17 (tested with
`className` and `getAttribute('style') === null`, and with `JSON.stringify` of the layouts).

### Calendar (`kc-month-calendar` / `MonthCalendar`)

| Input                       | Type                          | Token / class                                             | Default           |
| --------------------------- | ----------------------------- | --------------------------------------------------------- | ----------------- |
| `cellSize` (px)             | `number`                      | `--kc-calendar-cell-size` (min height of a day)           | 44                |
| `dayRadius` (px)            | `number`                      | `--kc-calendar-day-radius` (corners of a day)             | `--kc-radius` (6) |
| `todayStyle`                | `'ring' \| 'filled'`          | `.kc-calendar--today-filled`                              | `'ring'`          |
| `navStyle`                  | `'filled' \| 'ghost'`         | `.kc-calendar--nav-ghost`                                 | `'filled'`        |
| `navSize` (px)              | `number`                      | `--kc-calendar-nav-size`                                  | 32                |
| `dotSize` (px)              | `number`                      | `--kc-calendar-dot-size`                                  | 6                 |
| `titleSize` / `weekdaySize` | `number` (px)                 | `--kc-calendar-title-size` / `--kc-calendar-weekday-size` | 1.05em / 0.85em   |
| `legendPosition`            | `'bottom' \| 'top' \| 'none'` | `.kc-calendar--legend-top` (legend before the grid)       | `'bottom'`        |
| `showTotals`                | `boolean`                     | — (omits `.kc-calendar__legend-total`)                    | `true`            |

- `todayStyle="filled"` paints today's number like a selected day (`--kc-color-1` on
  `--kc-surface`) instead of the 1.5 px ring; a selected day keeps its own style.
- `navStyle="ghost"` draws the month buttons without background (`--kc-color-1` text, 8 % hover).
- `legendPosition="none"` equals `showLegend=false`; `'top'` renders the legend `<ul>` before the
  grid table (same DOM otherwise). Tokens also read `--kc-calendar-number-size` (26) for the
  number pill.
- Tests (both renderers): (1) without inputs the root has `class="kc-chart kc-calendar"` and no
  `style`; (2) `cellSize=36 dayRadius=8 navSize=28 dotSize=5 titleSize=15 weekdaySize=11` write
  the six tokens with `px`; (3) `todayStyle="filled"` adds `kc-calendar--today-filled`;
  (4) `navStyle="ghost"` adds `kc-calendar--nav-ghost`; (5) `legendPosition="top"` puts the
  legend before the table and adds `kc-calendar--legend-top`; `'none'` removes it;
  (6) `showTotals=false` renders no `.kc-calendar__legend-total`.
- Core: `CalendarTodayStyle`, `CalendarNavStyle`, `CalendarLegendPosition`.

### Tooltip theme (every chart with a tooltip)

| Input / key                                                               | Type                | Token / class                                   | Default              |
| ------------------------------------------------------------------------- | ------------------- | ----------------------------------------------- | -------------------- |
| `tooltipTheme` (bar, line, ring, waterfall, funnel, maps, gauge)          | `'dark' \| 'light'` | `.kc-tooltip--light`                            | `'dark'`             |
| `KcTheme.tooltipTheme`                                                    | `'dark' \| 'light'` | input default (like `legendPosition`)           | `'dark'`             |
| `--kc-tooltip-radius` / `--kc-tooltip-padding` / `--kc-tooltip-font-size` | tokens (0.17)       | documented as the shape and type of the tooltip | 6 / 8 12 / font-size |

- `light`: surface background (`--kc-surface`), text color, 1 px `--kc-border` and a soft
  shadow; the opacity token still applies. The DOM of the tooltip does not change.
- Tests: (1) default tooltip has no `kc-tooltip--light`; (2) `tooltipTheme="light"` adds it
  (bar and line in both renderers); (3) the theme key sets the default and the input wins.

### Tables (`kc-ranking-table` / `RankingTable`, `kc-data-table` / `DataTable`)

| Input             | Type                  | Token / class                                                | Default   |
| ----------------- | --------------------- | ------------------------------------------------------------ | --------- |
| `headerCase`      | `'upper' \| 'normal'` | `.kc-<table>--header-normal` (no uppercase, no spacing)      | `'upper'` |
| `headerSize` (px) | `number`              | `--kc-table-header-size`                                     | 0.85em    |
| `cellSize` (px)   | `number`              | `--kc-table-cell-size` (body cells)                          | inherit   |
| `zebra`           | `boolean`             | `.kc-<table>--zebra` → `--kc-table-zebra-bg` on even rows    | `false`   |
| `boldValues`      | `boolean`             | `.kc-<table>--bold-values` → `--kc-table-value-weight` (700) | `false`   |

- The zebra background is opaque (`--kc-surface` mixed with 4 % of the text color), so fixed
  columns keep covering what scrolls under them. `boldValues` applies to right-aligned cells
  (`.kc-align--right`: numbers, money, percent). Core: `TableHeaderCase`.
- Tests (both renderers, both tables): (1) without inputs the root has only its base classes and
  no `style`; (2) `headerCase="normal" zebra boldValues headerSize=11 cellSize=13` add the three
  classes and write the two tokens in px.

### Map scale and borders (`kc-venezuela-map` / `VenezuelaMap`, `kc-state-map` / `StateMap`)

| Input              | Type                                | Token / class                          | Default                   |
| ------------------ | ----------------------------------- | -------------------------------------- | ------------------------- |
| `colorScale`       | `{ from, to }` or `string[]`        | fill per region (`MapRegionView.fill`) | — (`color` + opacity)     |
| `scaleType`        | `'linear' \| 'steps' \| 'quantile'` | legend `gradient` / `classes`          | `linear` (array: `steps`) |
| `steps`            | `number`                            | —                                      | array length, else 5      |
| `legendFormat`     | `ValueFormat`                       | legend texts only                      | `valueFormat`             |
| `legendPosition`   | `'bottom' \| 'top' \| 'none'`       | `.kc-map--legend-top`                  | `'bottom'`                |
| `emptyColor`       | `string`                            | `--kc-map-empty`                       | text at 10 %              |
| `borderColor`      | `string`                            | `--kc-map-border`                      | `--kc-surface`            |
| `borderWidth` (px) | `number`                            | `--kc-map-border-width`                | 1                         |
| `hoverStyle`       | `'darken' \| 'outline'`             | `.kc-map--hover-outline`               | `'darken'`                |

- `{ from, to }` + `linear`: every region gets `color-mix(in srgb, to P%, from)` (`mixColors`),
  so any CSS color works, including `var(--…)`; the ends are the exact colors; the legend bar
  gets `linear-gradient(to right, from, to)`. `steps`: equal ranges; `quantile`: equal counts;
  an array of colors is one class per color. Stepped legends list a swatch and `min – max` per
  class (`.kc-map__legend-class`, `MapLegendClass`). With a scale `opacity` is 1 and the headless
  layouts read `fill`. Without `colorScale` nothing changes (`fill: null`).
- Core: `MapModelOptions.colorScale/scaleType/steps/legendFormat`, `MapLegend.gradient/classes`,
  `MapColorScale`, `MapScaleType`, `MapLegendPosition`, `MapHoverStyle`, `mixColors`.
- Tests (core): linear ends and middle, array = steps with class bounds, quantile vs steps on a
  skewed series, `legendFormat`. Renderers: (1) without inputs the regions keep `fill: <color>`
  - `fill-opacity` and the legend bar has no inline background; (2) `colorScale={from,to}` paints
    the max region with `to` and the legend bar with the gradient; (3) an array draws one
    `.kc-map__legend-class` per color; (4) `hoverStyle="outline"`, `legendPosition="top"`,
    `emptyColor`, `borderColor`, `borderWidth` add their class and tokens.

### KPI mini trend and goal — `spark`, `sparkPartialLast`, `target`, `targetLabel` (C6)

| Input              | Type                    | Default                               |
| ------------------ | ----------------------- | ------------------------------------- |
| `spark`            | `readonly ChartValue[]` | — (`null` = gap)                      |
| `sparkPartialLast` | `boolean`               | `false` (hollow last dot when `true`) |
| `target`           | `number`                | —                                     |
| `targetLabel`      | `string`                | `KcTexts.ofTarget` (`de la meta`)     |

- DOM under the value: `svg.kc-kpi__spark[data-kc-part=spark]` (100 × 28 viewBox, `path.kc-kpi__spark-line`
  with one `M` run per stretch of values, `circle.kc-kpi__spark-dot` on the last value,
  `--partial` when `sparkPartialLast`), then `div.kc-kpi__target[data-kc-part=target]`
  (`__track` > `__bar` with `width: ratio%`, `__text` = `90% de la meta`; `--over` and
  `+8% sobre la meta` past the goal, bar capped at 100 %). Percent from `Intl` (`90%`).
- `aria-label` on the root, only when `spark` or `target` is set: `Label: value; 90% de la meta;
tendencia en alza` (`KcTexts.trendUp/trendDown/trendFlat`). Without the inputs the DOM is
  identical to 0.17.
- Tokens: `--kc-kpi-spark-width` (100px), `--kc-kpi-spark-height` (28px), `--kc-kpi-spark-color`
  (the accent), `--kc-kpi-spark-width-px` (1.5), `--kc-kpi-target-width` (160px),
  `--kc-kpi-target-height` (4px). Texts: `ofTarget`, `overTarget`, `trendUp`, `trendDown`,
  `trendFlat`.
- Core: `computeSparkline(values, { width, height, padding, curve })` → `SparklineLayout`
  (`d`, `points`, `last`, `empty`); `describeTarget(value, target, locale, label, overLabel)` →
  `KpiTargetView` (`share`, `ratio`, `percentText`, `text`, `over`; `null` for a goal ≤ 0).
- Tests: core (gap breaks the path, flat/single/empty, under and over the goal, custom words);
  renderers (1) without inputs no spark/target/aria-label; (2) two `M` runs, hollow dot, bar
  width, text and aria-label; (3) over the goal: `--over`, 100 %, `+8% sobre la meta`.

### Dashed series and forecast — `ChartSeries.dash`, `ChartSeries.forecastFrom` (C2, line chart)

| Field          | Type                                | Default   |
| -------------- | ----------------------------------- | --------- |
| `dash`         | `'solid' \| 'dashed' \| 'dotted'`   | `'solid'` |
| `forecastFrom` | `number` (first projected category) | —         |

- `dash` adds `kc-line--dashed` (`6 4`, like `referenceLines`) or `kc-line--dotted` (`1.5 3`,
  round caps) to the series path and the same stroke to its legend swatch
  (`kc-legend__swatch--dashed` / `--dotted`, `LegendItem.shape`). Bars ignore both fields.
- `forecastFrom`: the stretch from the last real point on is a second path
  `kc-line kc-line--forecast` (dotted, `LineSeriesShape.forecastD`), its points are hollow
  (`kc-point--forecast`, `LinePoint.forecast`), their aria label ends in `(Proyectado)` and the
  tooltip names the active row `Proyectado` (one series) or `Nombre · Proyectado`
  (`forecastRowName`). With `area`, the projected part is a separate `kc-area kc-area--forecast`
  at half the opacity (`forecastAreaD`). Works with `partialFrom`: solid → dashed (partial) →
  dotted (forecast); the forecast begins after the real points. A `forecastFrom` past the end
  is ignored. Without the fields the layout is identical (`dash: 'solid'`, `forecastD: null`).
- Texts: `KcTexts.projectedLabel` (`Proyectado`); `LineLayoutOptions.forecastLabel`.
- Pending (noted for the team): the mirror table does not mark projected cells yet.
- Tests: core (solid/dotted segment counts, partial + forecast order, dash pass-through, legend
  shapes); renderers: one `--forecast` path, two `--partial`, one `--dashed`, one
  `--area--forecast`, hollow point from D5, tooltip row `Acumulado · Proyectado`, nothing of it
  without the fields.

### Annotations — `annotations`, `showAnnotationList`, `annotationClick` (C3, bar and line charts)

| Input / output                          | Type                                                        | Default |
| --------------------------------------- | ----------------------------------------------------------- | ------- |
| `annotations`                           | `{ category: string \| number; label; detail?; tone? }[]`   | `[]`    |
| `showAnnotationList`                    | `boolean`                                                   | `false` |
| `annotationClick` / `onAnnotationClick` | `{ item: ChartAnnotation; index }` (first note of the flag) | —       |

- DOM inside the svg, after the data: one `line.kc-annotation__line[data-kc-part=annotation-line]`
  per annotated category (dotted, across the plot) and one `g.kc-annotation[data-kc-part=annotation]`
  (`role=img tabindex=0 aria-label`, `--kc-annotation-color` = the tone) with a 12 px hit circle,
  `circle.kc-annotation__flag` (r 9) and `text.kc-annotation__number`: the running number, or the
  count when several notes share the category (their tooltip lists all). Hover/focus opens the
  tooltip (title = category, one row per note `label = detail`); Enter/Space/click emit.
- The layout reserves `ANNOTATION_ROOM` (26 px) above the plot (`annotationRoom`; horizontal
  bars: at the left) only when there are annotations, so flags never overlap value labels,
  reference lines or the legend; without annotations the layout is byte-identical.
- `showAnnotationList`: `ul.kc-annotation-list[data-kc-part=annotation-list]` under the plot with
  `① 9 dic · label — detail` items (`annotationListItems`). A category that matches no label and
  no index is ignored with a `console.warn` outside production (`unmatched`).
- Core: `layoutAnnotations(annotations, categories, { centers, plot, horizontal, warn })`,
  `resolveAnnotationIndex`, `annotationListItems`, `ANNOTATION_ROOM`, `ANNOTATION_RADIUS`;
  `BarLayout.categoryCenters` / `LineLayout.categoryCenters`. Renderers: Angular
  `g[kcAnnotations]` + `kc-annotation-list`, React `Annotations` + `AnnotationList`.
- Pending: the «Nota» column of the mirror table.
- Tests: core (shared flag and numbering, horizontal placement, list items, index resolution);
  renderers: 2 flags and 2 lines, numbers «1»/«2», aria/role/tabindex, warn, tooltip with 2
  rows, list of 3 with the detail, Enter emits `{ item, index: 2 }`, lines too, nothing without.

## Scatter, custom content and formats; the core as public API (v0.19)

### Scatter chart — `kc-scatter-chart` / `ScatterChart` (R11)

| Input / output                                                | Type                                                                                   | Default                            |
| ------------------------------------------------------------- | -------------------------------------------------------------------------------------- | ---------------------------------- |
| `series`                                                      | `ScatterSeries[]` = `{ name, color?, shape?, points: { x, y, size?, id?, label? }[] }` | —                                  |
| `xType`                                                       | `'number' \| 'date'` (ISO strings on x)                                                | `'number'`                         |
| `xScale`, `yScale`                                            | `'linear' \| 'log'`                                                                    | `'linear'`                         |
| `xTicks`, `yTicks`, `xDomain`, `yDomain`                      | `number[]`, `[number, number]`                                                         | automatic (log: powers of 10)      |
| `xFormat`, `yFormat`, `sizeFormat`                            | `ValueFormat`                                                                          | locale number; dates: `1 nov`      |
| `sizeRangePx`                                                 | `[number, number]` (radius, area-proportional via √size)                               | `[3, 12]`                          |
| `showMedian`, `referenceLines`                                | `boolean`, `ReferenceLine[]`                                                           | `false`, —                         |
| `showLegend`, `legendPosition`, `showSizeLegend`, `showTable` | as the other charts                                                                    | `true`, `bottom`, `false`, `false` |
| `xHeader`, `valueHeader`, `sizeHeader`                        | tooltip row names (`KcTexts.xHeader/valueHeader/sizeHeader`)                           | `X`, `Valor`, `Tamaño`             |
| `pointClick` / `onPointClick`                                 | `{ series, point, index }`                                                             | —                                  |

- DOM: `.kc-scatter > .kc-plot > svg.kc-scatter__svg[role=group]` with `line.kc-scatter__grid`,
  `line.kc-scatter__axis`, `g[data-kc-part=axis-x|axis-y] > text.kc-scatter__tick`,
  `line.kc-scatter__median` + `text.kc-scatter__median-label` per series, `line.kc-reference` +
  `text.kc-reference__label`, and `g.kc-scatter__points[role=group tabindex=0]` holding one
  `circle` (circles) or `path` (square, triangle, diamond: `markerPath`) `.kc-scatter__point[role=img]`
  with `id="kc-scatter-<series>-<point>"`. Then `p.kc-scatter__note` (excluded points),
  `div.kc-scatter__sizes` (`showSizeLegend`), the legend and the mirror table (series · x, value,
  size; excluded points included).
- Shapes are assigned in order (`SCATTER_SHAPES`: circle, square, triangle, diamond) when omitted.
  Log axes exclude values ≤ 0: they are listed in `layout.excluded` and in the note
  (`KcTexts.excludedLogNote(n)`), never drawn. Points are translucent (`--kc-scatter-opacity`
  0.75) with a surface-colored stroke (`--kc-scatter-stroke`).
- Pointer: the tooltip shows the nearest point within 12 px (`nearestScatterPoint`) and `y N más`
  when others lie under 4 px (`KcTexts.moreNearby`). Rows: x (`xHeader`), value (active,
  colored), size. Touch: first tap shows, second tap on the same point emits.
- Keyboard: ONE tab stop (the points group, `aria-activedescendant`); ←/→ walk the series in x
  order, ↑/↓ jump to the nearest x of the next/previous series, Enter/Space emit, Escape closes
  and blurs. The active point gets `kc-scatter__point--active`.
- Core: `computeScatterLayout` (points, ticks, grid, medians `KcTexts.medianLabel`, references,
  excluded, `sizeLegend`, domains), `nearestScatterPoint`, `scatterTooltip`, `scatterX`, `median`,
  `logTicks`, `markerPath`. 5 000 points: 14 ms on the development laptop (test asserts < 50 ms);
  moving the mouse only runs `nearestScatterPoint`.
- Tests: core (log separation and exclusion, sizes by area, dates/domains/hidden/paths, nearest +
  tooltip, helpers, 5 000 points); renderers: markers per shape, medians, note, size legend,
  21 table rows, 4 log ticks; keyboard path (focus → 0-0, → 0-1, ↓ 1-1, Enter emits, Esc closes);
  legend hides by name.

### Formats in the consumer's hands (R13.4)

- `tooltipRows` (bar, line, ring, funnel, waterfall, map, scatter): `TooltipRowsFn =
({ title, rows }) => TooltipRow[]`. The library builds its rows as always, calls the hook and
  draws what it returns in its own look (`Nombre = valor`, active row colored). Spread
  `context.rows` to add rows; return a non-array and the library rows are kept
  (`applyTooltipRows`). The hook runs in `KcTooltip`/`Tooltip` (input/prop `rows`).
- `legendFormat` (bar, line, scatter, ring): `LegendFormatFn = (item: LegendItem, index) =>
string`. Replaces the text of each legend item; the swatch and the toggle stay. On the ring
  chart the consumer owns the whole text, so the `kc-ring__legend-value` span is not rendered.
- `valueFormat` (month calendar): `ValueFormat` for the legend totals (`1.500` / `1500 Bs`).
- Tests: `formats.spec` in Angular and React (legend text per index, ring without value span,
  tooltip with an added `Total` row, calendar total formatted).

### Annotations: click index, flag numbers and group tone (C3.1)

- `annotationClick` / `onAnnotationClick` emit `index` = position of the flag's **first note in
  `annotations`** (`AnnotationFlag.firstIndex`; every position in `AnnotationFlag.indices`). Before
  0.19 it was the category index — a defect against `ItemClickEvent`.
- Flags are numbered **per flag** (1 to N in category order; `AnnotationFlag.number` = `text`). A
  grouped flag adds `text.kc-annotation__count` («×2») beside the number. The printed list repeats
  the flag number on every note of that flag (`annotationListItems(...).number`) and carries the
  note's input position (`.index`).
- A grouped flag takes the most serious tone: `danger` > `warning` > `info` > `neutral`
  (`mostSeriousTone`).

### Partial and projection in the legend and the end label (C2.1)

- Lines: the «Parcial» legend item uses `shape: 'dashed-hollow'` (dashed with a hollow dot, like
  the stroke); a `dash: 'dashed'` series keeps the plain `dashed` swatch, so the two differ.
- With `forecastFrom` inside the categories the legend adds an informative item «Proyección»
  (`KcTexts.projectionLabel`, `shape: 'dotted-hollow'`, `forecastLegendItem`). `hasForecast(series,
categoryCount)` tells when. `showLegend="auto"` counts it.
- `showEndValues`: a projected last point ends with «(proyectado)» (`forecastLabel` in lower case),
  in `value`, `both` and `auto` modes; the right margin reserves the room.
- New `LegendItem.shape` values: `'dashed-hollow' | 'dotted-hollow'` (`.kc-legend__swatch--dashed-hollow`,
  `--dotted-hollow`).

### Mirror table: «(proyectado)» and the «Nota» column; `tooltipShared` (C2, C3, C14.9)

- Lines: projected cells of the mirror table end with ` (proyectado)` (`forecastCellSuffix(series,
categoryCount, KcTexts.projectedLabel)`); `KcChartTable`/`ChartTable` take `cellSuffix`.
- Bars and lines with `annotations`: the mirror table adds a last column «Nota»
  (`KcTexts.noteHeader`) with the labels of each category joined by `; ` (`annotationNotes`);
  `td.kc-table__note`. Without annotations the table is unchanged.
- `tooltipShared` (bars and lines, default `false`): moving the pointer anywhere over the plot opens
  one tooltip for the nearest category (`nearestCategoryIndex`) with every visible series and no
  active row (`sharedCategoryTooltip`), anchored at the category center and its top shape (bars:
  tallest bar; horizontal bars: the longest end). Leaving the svg closes it. Entering a bar or a
  point still opens the usual tooltip with the active row.

### Small theme additions (C14, 15-12)

- `--kc-table-header-color`: color of the header cells of `kc-data-table` and `kc-ranking-table`
  (default: `--kc-muted`).
- `--kc-calendar-title-weight`: weight of the month title (default 600); the title is now `nowrap`
  with an ellipsis, so it never wraps into two lines.
- Theme tokens are written on the root of each chart. Markup of the consumer outside a chart (a
  card legend using `toneColor()`, a KPI label next to the chart) does not see them: apply
  `themeStyle(theme)` (or `provideKaiCharts({ theme })` plus `themeStyle` on the app frame) to the
  container that holds those elements.

### Templates and render props (R13.3)

| Angular (`ng-template`)                                     | React prop         | Components                                         | Context / arguments                                            |
| ----------------------------------------------------------- | ------------------ | -------------------------------------------------- | -------------------------------------------------------------- |
| `kcCell="key"` (`let-value let-row="row"`)                  | `renderCell`       | `kc-data-table`, `kc-ranking-table`                | `$implicit` raw value, `row` (input object), `column`, `index` |
| `kcHeader="key"` (`let-text`)                               | `renderHeader`     | `kc-data-table`, `kc-ranking-table`                | `$implicit` header text, `column`, `index`                     |
| `kcToolbar`                                                 | `toolbar`          | `kc-data-table`                                    | — (after the search and the export button)                     |
| `kcEmpty` (`let-text`)                                      | `renderEmpty`      | every chart and table with an empty state          | `$implicit` the text the component would show                  |
| `kcTooltip` (`let-state`)                                   | `renderTooltip`    | bars, lines, ring, funnel, waterfall, map, scatter | `$implicit: TooltipState` (title, rows)                        |
| `kcLegendItem` (`let-item let-index="index"`)               | `renderLegendItem` | bars, lines, scatter                               | `$implicit: LegendItem`, `index`                               |
| `kcCenter` (`let-text let-label="label" let-value="value"`) | `renderCenter`     | `kc-ring-chart`, `kc-gauge-chart`                  | `$implicit` value text, `label`, `value`                       |

- Contexts are typed (`KcCellContext`, `KcHeaderContext`, `KcEmptyContext`, `KcTooltipContext`,
  `KcLegendItemContext`, `KcCenterContext`) and guarded with `ngTemplateContextGuard`; React gets
  the same fields as arguments (`RenderCell`, `RenderHeader`, …).
- Accessibility does not depend on the template: the tooltip stays `aria-hidden` and positioned
  (edge flip included), the mirror table and the CSV come from the data, the row keeps `tabindex`
  and Enter/Space.
- A button, link or input inside a cell template keeps its own click (and Enter): `rowClick` /
  `onRowClick` is **not** emitted (`fromInteractiveTemplate`: interactive element strictly inside
  the row).
- Without a template the DOM is identical to 0.18 (tests compare the sort headers and the table
  rows).

## Heatmap (v0.20)

### `kc-heatmap` / `Heatmap` (C10, R14)

| Input / output                                                                                                   | Type                                                                                              | Default                                            |
| ---------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------- | -------------------------------------------------- |
| `rows`, `columns`                                                                                                | `string[]`                                                                                        | —                                                  |
| `data`                                                                                                           | `(number \| null)[][]` (`[row][col]`; `null` = no data)                                           | —                                                  |
| `scale`                                                                                                          | `'sequential' \| 'diverging' \| 'categorical'`                                                    | `categorical` with `categories`, else `sequential` |
| `categories`                                                                                                     | `{ value, label, color?, tone?, symbol? }[]`                                                      | symbols by order: `✓ ! – · ◐ ×`                    |
| `colorScale`, `domain`, `center`                                                                                 | `{ from, to }` / `{ from, center, to }`, `[min, max]`, `number`                                   | surface → color-1; data min/max; `0`               |
| `valueFormat`, `cellLabel`                                                                                       | `ValueFormat`, `boolean` (print the value in the cell)                                            | locale number, `false`                             |
| `rowTotals`, `columnTotals`                                                                                      | `boolean` — categorical: counts per category (`1 descuadre`); numeric: sums                       | `false`                                            |
| `rowGroups`                                                                                                      | `{ label, rows }[]` (consecutive rows under a header)                                             | —                                                  |
| `details`                                                                                                        | `(string \| null)[][]` — tooltip and aria text per cell                                           | —                                                  |
| `today`, `partialFrom`                                                                                           | column index highlighted / first hatched column                                                   | —                                                  |
| `counts`, `minCount`                                                                                             | sample per cell; under `minCount` the cell is hatched and the tooltip says `n = 2 (poca muestra)` | —                                                  |
| `rowSort`                                                                                                        | `'none' \| 'total-desc' \| 'label'` (inside each group)                                           | `none`                                             |
| `wrap`, `cellSize`                                                                                               | long row labels wrap; cell px (`--kc-heatmap-cell`)                                               | `false`, 28                                        |
| `showLegend`, `showTable`, `label`, `loading`, `emptyText`, `locale`, `tooltipTheme`, `tooltipRows`, `rowHeader` | as the other charts                                                                               | `true`, `false`, …                                 |
| `cellClick` / `onCellClick`                                                                                      | `{ row, col, value, rowLabel, colLabel, category }` (input indices)                               | —                                                  |
| Templates                                                                                                        | `kcEmpty`, `kcTooltip` / `renderEmpty`, `renderTooltip`                                           |                                                    |

- DOM: `.kc-heatmap > .kc-plot > .kc-heatmap__scroll > table.kc-heatmap__table[role=grid]`:
  `thead th.kc-heatmap__col-label` (`--today`), `tr.kc-heatmap__group > th[colspan]`,
  `th.kc-heatmap__row-label` (sticky left, opaque), `td > button.kc-heatmap__cell` with
  `data-r/data-c` (displayed position) and `data-row/data-col` (input indices) and the modifiers
  `--empty`, `--partial`, `--low`, `--today`, `--light`, `--active`; `td.kc-heatmap__total`,
  `tfoot td.kc-heatmap__col-total`; legend `ul.kc-heatmap__legend` (symbol inside the swatch, plus
  «Parcial» when hatched) or `div.kc-heatmap__gradient` (min, bar, max, «poca muestra (n < 30)»).
- Nothing only by color: every category prints its symbol in the cell; partial and low-count
  cells carry a hatch (`::after`), so the matrix reads in black and white.
- Keyboard: the matrix is one tab stop (roving `tabindex`); ←/→/↑/↓, Home, End move the active
  cell inside the displayed grid and never leave it (`moveHeatmapFocus`); Enter/Space emit; Escape
  closes the tooltip. Focus and hover open the tooltip `Estación 4 · 8 dic`, `Valor = Descuadre`,
  the detail, `n = 2 (poca muestra)`, «Parcial».
- Mirror table: one row per row label, one column per column, the category name in categorical
  cells; `rowHeader` names the first column.
- Core: `computeHeatmapLayout(options)` returns rows (displayed order), groups, columns, cells
  (`fill`, `symbol`, `text`, `valueText`, `ariaLabel`, `tooltipRows`), legend or gradient, domain.
  40 × 30 categorical with totals: < 1 ms on the development laptop. Texts: `KcTexts.lowCount`,
  `noData`, `todayLabel`, `countOf`.
- Tokens: `--kc-heatmap-cell`, `--kc-heatmap-gap`, `--kc-heatmap-radius`, `--kc-heatmap-empty`,
  `--kc-heatmap-cell-text`, `--kc-heatmap-label-width`.
- Tests: core (categories/symbols/details, totals, groups/today/partial, low counts, rowSort,
  diverging, 40×30 timing, focus moves); renderers (48 cells, groups, legend 5 items, totals,
  mirror table 6 × 9, roving tabindex path with Enter, sequential labels + low-count tooltip,
  empty state).

## Period shortcuts and bounds, horizontal waterfall, tooltip index (v0.21)

Requests C15, C16 and C17 of the dashboard spec. Only optional inputs are added: without them the
DOM and the layouts are the ones of 0.20 (proved by specs). Same input names in both renderers.

### Period picker: «Hoy», «Ayer», «Últimos 7 días», shortcuts and bounds (C15)

Core (`period.ts`, `calendar.ts`):

- `PeriodPreset` gains `today`, `yesterday` and `last7`; chip texts `KcTexts.presetToday` («Hoy»),
  `presetYesterday` («Ayer») and `presetLast7` («Últimos 7 días»). `PERIOD_PRESETS` (the default
  chips) does not change. `PERIOD_RELATIVE_PRESETS` = `today`, `yesterday`, `last7`, `last30`,
  `last90` (`isRelativePreset`): counted from today. `PERIOD_ROLLING_PRESETS` / `isRollingPreset`
  gain `last7`.
- `PeriodShortcut { id, label, range: (today: string) => PeriodValue }` (input `customPresets`).
  `PeriodBounds { min?, max? }` (ISO days) and `clampPeriod(value, bounds)` → the range cut to the
  bounds, `null` when none of its days is inside.
- `PeriodChange` gains `shortcut?: string`: id of the shortcut the range comes from (`preset` is
  then `custom`); it stays after ‹ ›, which move that range by its length.
- `PeriodPickerContext` = `PeriodOptions` + `PeriodBounds` + `{ today, presets, shortcuts? }`. The
  picker's decisions all live in the core, so both renderers only bind them:
  - `periodChips(current, context, texts)` → `PeriodChip { key, label, preset, shortcut, disabled }`
    in display order: the presets except `custom`, then the shortcuts, then `custom` when listed.
    `key` = the preset or `shortcut:<id>`. `disabled` = its range is entirely outside the bounds
    (never for `custom`).
  - `periodChipRange(chip, current, context)`: relative presets count from today; calendar
    presets take the period of today when today is inside `current`, else the one of
    `current.from` (as in 0.9); a shortcut calls `range(today)`. Always cut to the bounds.
  - `periodStep(range, preset, ±1, context)` = `shiftPeriod` cut to the bounds; `null` disables
    the arrow.
  - `periodSelection(value, context)` → `{ preset, shortcut }` for a range handed in by the host:
    (1) the `shortcut` it carries when it is a known shortcut; (2) the `preset` it carries when the
    range has that shape (`today`/`yesterday`: one day; `lastN`: at most N days; calendar presets:
    that period after the cut; `custom`: any); (3) the today-relative chips, (4) the shortcuts and
    (5) the calendar periods whose range is exactly the value; else `custom`.
  - `activePeriodChip(range, selection, context)` → key of the pressed chip or `null`: a relative
    preset or a shortcut stays pressed only while the range is still its own (after ‹ › it is not);
    calendar presets and `custom` keep their chip (as before).
  - `detectPeriodPreset(value, options)` gains `today`, `presets`, `min`, `max`: with `today`, the
    relative presets (only those in `presets` when given) are recognised first; calendar periods
    are compared after the cut. Without `today` it answers as in 0.20.
  - `periodLabel` labels a calendar period cut by the bounds by its days (`1–14 dic 2026`, not
    `Dic 2026`); whole periods keep `Sem 42`, `Dic 2026`, `T4 2026`, `2026`.
- Month calendar: `buildMonthGrid` options `min` / `max` → `CalendarDayView.disabled`;
  `monthNavigation(year, month, { min, max })` → `{ previous, next }` (`false` when that month has
  no day inside).

| Input / prop                       | Type               | Default | Notes                                                       |
| ---------------------------------- | ------------------ | ------- | ----------------------------------------------------------- |
| `kc-period-picker` `customPresets` | `PeriodShortcut[]` | `[]`    | Chips of the app, before «Personalizado»                    |
| `kc-period-picker` `min` / `max`   | `string` (ISO day) | none    | Chips, arrows and calendar days never go outside            |
| `kc-month-calendar` `min` / `max`  | `string` (ISO day) | none    | Days outside are disabled; ‹ › stop at the months with days |

DOM and behaviour (both renderers):

- Chips come from `periodChips(range, context, texts)`; each is the same `button.kc-period__chip`
  as before, with `disabled` when `chip.disabled`, `data-shortcut="<id>"` on shortcut chips only,
  and `kc-period__chip--active` + `aria-pressed="true"` only on `activePeriodChip(...)`.
- ‹ / ›: `disabled` when `periodStep(range, preset, -1 | 1, context)` is `null`. Without bounds
  they are never disabled.
- A chip click: a disabled chip does nothing; «Personalizado» opens the calendars exactly as
  before; any other chip applies `periodChipRange` and emits `{ from, to, preset }` plus
  `shortcut` for a shortcut chip (`preset: 'custom'`). The arrows apply `periodStep` and keep the
  selection (also its `shortcut`). Ranges longer than `maxRangeDays` keep showing the error.
- The calendars (and their `min` / `max`) are shown only when `preset === 'custom'` and there is
  no shortcut: «Personalizado», a day pick, or a range that matches nothing.
- State from `value`: `periodSelection(value, context)` (it reads the `preset` and `shortcut` of a
  `PeriodChange` handed back). **The picker re-syncs only when `value` differs from the last range
  it emitted**: a host that writes back `{ from, to }` keeps the chip it just pressed (in 0.20 a
  written-back «Últimos 30 días» became «Personalizado» and opened the calendars). Angular: a
  private `lastEmitted` key (`from|to`) and the `selection` `linkedSignal` keeps `previous.value`
  when the new key equals it; React: the state remembers `emitted` and only updates `source` then.
  Any other `value` re-syncs and forgets the last emission (0.21.1: Angular kept it, so the
  emitted range handed back after another value kept the other value's chip), test 3c.
- Default value (no `value`): the month of today cut to the bounds (`currentPeriod` +
  `clampPeriod`, falling back to the whole month when the cut is `null`).
- Month calendar: a disabled day is `<button disabled>` with `kc-calendar__day--disabled` (struck
  through, `cursor: not-allowed`) and emits nothing; its ‹ › are `disabled` when
  `monthNavigation` says so. CSS in core: `.kc-period__chip:disabled`, `.kc-calendar__nav:disabled`,
  `.kc-calendar__day--disabled`.

Tests — core (`period-shortcuts.spec.ts`): (1) the three ranges; (2) detection only with `today`,
only among `presets`, calendar periods still recognised; (3) `clampPeriod` inside / cut / null /
invalid bounds ignored; (4) cut periods labelled by their days; (5) disabled calendar days and
`monthNavigation`; (6) chip order and `disabled`; (7) `periodChipRange` anchors and cut; (8)
`periodStep` returns `null` past the bounds; (9) `periodSelection` order; (10)
`activePeriodChip` after ‹ ›.
Tests — renderers (`period-shortcuts.spec.ts(x)`), with `today="2026-12-14"`:

1. `presets=['today','last7','month','custom']` → 4 chips in that order; «Hoy» emits
   `{ from: '2026-12-14', to: '2026-12-14', preset: 'today' }`.
2. «Ayer» emits 13–13 and «Últimos 7 días» emits 8–14 (`preset: 'last7'`).
3. A host that writes back `{ from, to }` after «Últimos 7 días» keeps that chip pressed and no
   calendar opens; ‹ then un-presses it and emits 1–7 dic with `preset: 'last7'`.
4. `customPresets=[{ id: 'jornada', label: 'Toda la jornada', range: () => ({ from:
'2026-12-08', to: '2026-12-15' }) }]` → a chip with `data-shortcut="jornada"` before
   «Personalizado»; it emits `{ from: '2026-12-08', to: '2026-12-15', preset: 'custom', shortcut:
'jornada' }` and opens no calendar.
5. `max="2026-12-14"`: on «Hoy» the › is disabled; «Mes» emits 1–14 dic and the label reads
   «1–14 dic 2026».
6. `min="2026-12-14"`: «Ayer» is a disabled chip; the ‹ of «Hoy» is disabled.
7. «Personalizado» with `max`: the calendar days after the 14th are disabled buttons with
   `kc-calendar__day--disabled`; clicking one emits nothing.
8. Without the new inputs the DOM is the one of 0.20: six chips, no `disabled`, no
   `data-shortcut`, arrows enabled.

### Waterfall: `orientation="horizontal"` (C16)

- Input / prop `orientation: 'vertical' | 'horizontal'` (default `vertical`), core option of the
  same name; `WaterfallLayout.horizontal` exists (`true`) only in horizontal layouts.
- Horizontal: one row per step from top to bottom, values along x with the value axis at the
  bottom (labels thinned like the bars), the full step names at the left — on one line, or in two
  balanced lines when the row is at least 2.4 × the font size (`splitLines`); when two whole lines
  do not fit (a phone), two lines all the same: the words that fit, then the rest cut at a word
  with «…» (0.21.1; 0.21.0 cut them to one line, «Recepción y…»); one cut line only in rows lower
  than 2.4 × the font size. Never rotated; the name column takes at most 35 % of the width; the
  full name stays in the tick's `title`, the tooltip and the mirror table. Vertical connectors at the
  running total between consecutive rows (dashed across a step without data), the zero axis is a
  vertical line, every value label sits at the right end of its bar (`anchor: start`) and
  «sin dato» at the running level. Give it ~32 px per step (`height = steps × 32 + 40`).
- `waterfallTooltip(layout, step, valueName, cumulativeName)` (core) builds the tooltip of a step
  in both orientations — vertical: above the bar, `top` (as in 0.20); horizontal (0.21.1): at the
  bar end (a step without data: at its «sin dato»), `right` when the box fits on its right, else
  `left` when it fits on its left, else `top` above the row, centred on the bar end but kept inside
  the chart (centred in it when the box is wider). The box is estimated in the core from the title
  (bold) and the rows (`measureLabel`, 10 px padding, at least 120 px); 0.21.0 used `right` up to
  70 % of the width, and a long name left the card at 390 px. Both renderers use it instead of
  building the state themselves.
- DOM, mirror table, keyboard and `stepClick` do not change. No new class.
- Tests — core (`waterfall-horizontal.spec.ts`): 12 long step names + total at 520 px: no rotation,
  no «…», some in two lines; rows top to bottom and values right of their bars; vertical
  connectors, grid and zero axis; «sin dato» and tooltip anchors; at 300 px every cut name has two
  lines and every tooltip stays inside (right / left / top within bounds); the vertical layout is identical
  (`JSON.stringify`) with or without `orientation: 'vertical'`. Renderers
  (`waterfall-horizontal.spec.ts(x)`): 13 bars; no category tick has `transform`; a wrapped name
  renders two `tspan`; focusing the total (it ends near the right edge) opens the tooltip at the
  bar end with `kc-tooltip--left`; mirror table 13 rows; Enter on step 3 emits `index: 3`.

### `tooltipRows` receives the index (C17)

- `TooltipState.index?: number` and `TooltipRowsContext { title, rows, index? }`;
  `TooltipRowsFn = (context: TooltipRowsContext) => TooltipRow[]`; `applyTooltipRows` passes it.
- Meaning per chart — bars, lines, shared tooltip, annotation flags: the category index; waterfall
  and funnel: the step index; ring: the index in `items`; scatter: the point index in its series;
  heatmap: the column index; maps: the index of the region's datum in `data` (`undefined` without
  datum) and, for a marker, its index in `markers`.
- Core builders set it (`barTooltip`, `categoryTooltip`, `sharedCategoryTooltip`, `scatterTooltip`,
  `waterfallTooltip`); the renderers add `index` where they still build the state (ring, funnel,
  heatmap, both map tooltips, annotation flags).
- Tests — core (`tooltip-index.spec.ts`). Renderers (`tooltip-index.spec.ts(x)`): a line chart with
  categories `lun mar mié jue vie lun mar mié jue vie` and a `tooltipRows` that records `index`:
  focusing the sixth point gives `5` (the second «lun»); a bar gives its category; the ring and
  the funnel give their item / step.

### Showcase — the three v0.21 cards (both demos)

Three cards (data identical in both demos; `DEMO_TODAY = '2026-11-18'`). They were first written as
a last block «Fechas, pasos y detalle»; with the pages below they live in `fechas`, `procesos` and
`lineas`:

1. «Hoy, ayer y un atajo propio» (C15), wide card: `PeriodPicker` with `today = DEMO_TODAY`,
   `presets = ['today', 'yesterday', 'last7', 'month', 'custom']`, `customPresets = [{ id:
'jornada', label: 'Toda la jornada', range: () => ({ from: '2026-11-09', to: '2026-11-18' })
}]`, `min = '2026-10-01'`, `max = DEMO_TODAY`, initial value `{ from: DEMO_TODAY, to:
DEMO_TODAY }`, written back on change. Below it, what it filters, like the Playground period
   sandbox: «Lo que filtra el período: N viajes · X km» and the `BarChart` of `kmByPeriod(value)`.
   Hint: «“Hoy”, “Ayer” y “Últimos 7 días” se cuentan desde `today`; “Toda la jornada” es un atajo
   propio (`customPresets`); con `min` y `max` no se sale de los datos: en “Hoy” la flecha ›
   queda bloqueada y los días después de hoy no se pueden elegir».
2. «Cómo se suma el tiempo» (C16): `WaterfallChart` `orientation="horizontal"`, `categories =
TIME_STEPS` (the 13 names of the core spec: «Recepción y verificación de los recaudos» …
   «Tiempo total del trámite»), `data = TIME_MINUTES` (`[4, 6, 5, 7, 3, 4, 2, 3, 2, 3, 1, 2, 42]`),
   `totalIndexes = [12]`, `valueFormat` = a formatter that writes the es-VE number plus « min»,
   `height = 456`, `label = "Cómo se suma el tiempo"`. Hint: «`orientation="horizontal"`: 12 pasos
   de nombre largo en media tarjeta; los nombres van completos, en una o dos líneas, y el total en
   la última fila».
3. «Dos lunes en la misma línea» (C17): `LineChart` `categories = WEEKDAYS_2W` (`lun mar mié jue vie
lun mar mié jue vie`), one series «Trámites creados» `[112, 128, 121, 135, 98, 117, 131, 126,
140, 104]`, `height = 240`, `tooltipRows = ({ rows, index }) => [...rows, { name: 'Fecha', value:
WEEKDAY_DATES[index ?? 0] }]` with `WEEKDAY_DATES = ['30 nov', '1 dic', '2 dic', '3 dic', '4 dic',
'7 dic', '8 dic', '9 dic', '10 dic', '11 dic']`. Hint: «`tooltipRows` recibe `index`: la fila
   “Fecha” sale de la posición del punto, así los dos “lun” no se confunden».

Global toggles: `loading`, `empty` and `showTable` apply to the waterfall and the line chart.

### Showcase pages (Vitrina por páginas)

The Vitrina was one page of ~20 000 px (33 000 at 390 px) and the examples of one component were
spread over thematic blocks (three maps in three blocks). From 0.21 it is **one page per component
family**, every example of that family on its page, a menu with every page and «anterior /
siguiente» at the bottom. Demo-only: no library change. Same pages, order, titles and DOM in both
demos.

Routes (hash):

- `#/vitrina/<page>` shows that page; `#/`, `#/vitrina` and an unknown `<page>` show the first one
  (`indicadores`). Angular: `''` and `vitrina` redirect to `vitrina/indicadores`; route
  `vitrina/:page` → `Showcase` with the `page` input (`withComponentInputBinding`), the instance is
  reused between pages so the global toggles and every card state survive. React: `parseRoute`
  returns `{ name: 'showcase', page }` (`normalizePage`), `#/playground…` is unchanged.
- Changing page scrolls the window to the top (`window.scrollTo({ top: 0 })`).

Pages (`SHOWCASE_PAGES`, a shared constant in each demo: `{ id, title, components, cards }`) — in
this order, with the cards in this order (titles unchanged; «Indicadores» is the KPI grid):

| #   | id            | Title                        | Components (Angular · React)                                                                                  | Cards                                                                                                                                                                                                                                                                                         |
| --- | ------------- | ---------------------------- | ------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1   | `indicadores` | Indicadores                  | `kc-kpi-card` · `KpiCard`                                                                                     | Indicadores (grid) · Indicador con tendencia y meta · Indicador compacto                                                                                                                                                                                                                      |
| 2   | `mapas`       | Mapas                        | `kc-venezuela-map`, `kc-state-map` · `VenezuelaMap`, `StateMap`                                               | Ciudadanos atendidos por estado · Municipios por estado · Clic con tu propio dato · Mapa con escala por tramos                                                                                                                                                                                |
| 3   | `barras`      | Barras                       | `kc-bar-chart` · `BarChart`                                                                                   | Trámites por tipo · Trámites por día · Estado de sincronización · Rango de edad · Variación mensual · Jornada sin trámites aún · Ejes en pantallas pequeñas · Minutos por etapa: mediana y p90 · Qué pasó ese día · Columnas de 28 px con degradado · Leyenda arriba, con círculos            |
| 4   | `lineas`      | Líneas                       | `kc-line-chart` · `LineChart`                                                                                 | Ciudadanos atendidos por jornada · Meta por jornada · Hoy, al corte · Acumulado contra la meta · Actas por día (90 días) · Distancia GPS frente a la tabulada · Valores finales que no se pisan · Valores finales según el ancho · Letra de 13 px sin encimarse · Dos lunes en la misma línea |
| 5   | `listas`      | Listas y rankings            | `kc-ranking-list`, `kc-progress-list`, `kc-ranking-table` · `RankingList`, `ProgressList`, `RankingTable`     | Ranking de eficiencia por unidad móvil · Tabla con cebra y cifras en negrita · Densidad de atención por región · Ciudadanos atendidos por estado · Rendimiento por jornada contra la meta · Avance de las jornadas en curso · Barras de lista de claro a intenso · Listas a tu medida         |
| 6   | `anillos`     | Anillos y medidores          | `kc-ring-chart`, `kc-gauge-chart` · `RingChart`, `GaugeChart`                                                 | Atención nacional · Anillo: pista, extremos y medio anillo · Precisión de la carga · Dos en una fila del teléfono                                                                                                                                                                             |
| 7   | `procesos`    | Embudo, cascada y dispersión | `kc-funnel-chart`, `kc-waterfall-chart`, `kc-scatter-chart` · `FunnelChart`, `WaterfallChart`, `ScatterChart` | Actas por etapa · Cuadre: de lo registrado a lo que cuenta · Cómo se suma el tiempo · Tiempos de respuesta                                                                                                                                                                                    |
| 8   | `matriz`      | Matriz                       | `kc-heatmap` · `Heatmap`                                                                                      | Cuadre diario · Trámites por hora · Actas devueltas por oficina                                                                                                                                                                                                                               |
| 9   | `fechas`      | Calendario y período         | `kc-period-picker`, `kc-month-calendar` · `PeriodPicker`, `MonthCalendar`                                     | Hoy, ayer y un atajo propio · Calendario de jornadas · Calendario a tu medida                                                                                                                                                                                                                 |
| 10  | `tablas`      | Tablas                       | `kc-data-table` · `DataTable`                                                                                 | Diccionario de indicadores · Nombre fijo al deslizar · El botón de la tabla, tu propio archivo · Buscar una oficina y ver su avance                                                                                                                                                           |
| 11  | `reporte`     | Reporte completo             | `kc-period-picker`, `kc-waterfall-chart`, `kc-data-table` · `PeriodPicker`, `WaterfallChart`, `DataTable`     | Reporte de operaciones                                                                                                                                                                                                                                                                        |
| 12  | `estilo`      | Temas y textos               | `provideKaiCharts` · `KaiChartsProvider`                                                                      | Tema por defecto · Preset «soft» en una línea · Tu marca solo con tokens y partes · Personalizada · Los textos de tu app, en un solo lugar                                                                                                                                                    |

60 cards in total (the 59 titled cards of 0.21 + the KPI grid); none is dropped or duplicated.
The React demo had «Personalizada» as three cards («Tabla con tus propias celdas», «Tooltip y leyenda
con tu texto», «Anillo con centro de dos líneas»); they are one card «Personalizada» with three
`h3.card__subtitle` examples, as the single Angular card. «Ciudadanos atendidos por estado» is two
cards on purpose (the map on `mapas`, the list on `listas`). The
old block titles («Barras y líneas», «Lectura confiable», «Fechas, pasos y detalle», …) disappear;
each page shows its `<h2 class="block__title">` with its title and, below it,
`<p class="block__lead">` «Componentes: » + the `components` of its demo as `<code>` joined by « · ».
Cards keep their markup, data, hints and the global toggles; only the page they live on changes.
The two-column grid of a page keeps the cards' own `wide` classes.

DOM, right after the global toggles and before `<main>`:

```html
<nav class="pages" aria-label="Páginas de la vitrina">
  <a class="pages__link" href="#/vitrina/indicadores" aria-current="page">
    Indicadores <span class="pages__count">3</span>
  </a>
  …
</nav>
```

- One link per page, in order; `aria-current="page"` and class `pages__link--active` on the
  current one; `pages__count` = its number of cards. Angular uses `routerLink` (`/vitrina/<id>`),
  React plain `href="#/vitrina/<id>"`.
- CSS (`showcase.css`, same values in both demos): `.pages` flex, `flex-wrap: wrap`, `gap: 6px`,
  `margin: 12px 0 20px`; links as chips (`padding: 5px 12px`, `border-radius: 999px`,
  `border: 1px solid var(--demo-border)` or the demo's border token, `font-size: 13px`,
  `text-decoration: none`, `color: inherit`); the active one filled with `var(--kc-color-1)` and
  white text; `pages__count` at 0.7 opacity (0.85 on the active chip). Every link visible at every
  width (they wrap; no horizontal scroll).

After the cards of the page (and before the «último evento» footer):

```html
<nav class="pager" aria-label="Anterior y siguiente">
  <a class="pager__prev" href="#/vitrina/indicadores" rel="prev">‹ Indicadores</a>
  <span class="pager__position">2 de 12</span>
  <a class="pager__next" href="#/vitrina/barras" rel="next">Barras ›</a>
</nav>
```

- The first page has no `pager__prev` and the last no `pager__next` (an empty
  `<span class="pager__spacer"></span>` keeps the three-column layout).
- CSS: grid `1fr auto 1fr`, `pager__next` aligned right, links as the chips of `.pages`, border-top
  `1px solid` the demo border, `margin-top: 24px`, `padding-top: 16px`.

Header of both demos: `Vitrina · Playground · Demo Angular · Demo React · GitHub`. The current
demo's link points to its own Vitrina (`#/vitrina/indicadores`) and carries `aria-current="true"`
and class `current` (bold, underlined; not the filled `active` pill, which stays for Vitrina /
Playground); the other demo's link is `../react/` or `../angular/`. Vitrina is `active` on every
`#/vitrina/…` page.

Tests (demo specs):

1. The menu has 12 links in the table order with their counts, and exactly one
   `aria-current="page"`.
2. For every page: navigating to `#/vitrina/<id>` shows its title, its lead and exactly its card
   titles in order.
3. The union of all pages' card titles has 60 entries, no duplicates, and equals the table.
4. `#/` and `#/vitrina/nada` show `indicadores`; its pager reads «1 de 12» and has no prev;
   `estilo` reads «12 de 12» and has no next.
5. A global toggle (`Tabla espejo`) stays on after moving to another page.
6. The header shows «Demo Angular» and «Demo React», the current one with `aria-current="true"`.

### Playground

- `period`: three more preset checks «Hoy», «Ayer», «Últimos 7 días» (off by default), a check
  «Atajo “Toda la jornada”» (off; same shortcut as the Vitrina card), and two date fields `min` and
  `max` (empty = none). The snippet writes `customPresets`, `min` and `max` only when set.
- `waterfall`: select «Orientación» (vertical / horizontal); the snippet adds
  `orientation="horizontal"` when chosen.
- `line`: check «Fila con la posición (`tooltipRows`)» → `tooltipRows = ({ rows, index }) =>
[...rows, { name: 'Posición', value: String((index ?? 0) + 1) }]`; the snippet shows it.

## Data table: selected row and progress column (v0.22)

- `selectedKey: string | number | null` — compared with the row key (`rowKey` field, `id` by
  default) as a string; `isRowSelected(row, index)` is the functional alternative and wins. The
  selected `tr` carries `aria-selected="true"` and `kc-data-table__row--selected`; its cells take
  `--kc-table-selected-bg` and the first cell an inset left mark `--kc-table-selected-mark`.
  Selection is by key, so it survives sorting, paging and search; a selected row on another page
  is simply not visible. Single selection; the component never changes it (the app sets
  `selectedKey` from `rowClick` / `onRowClick`). Rows are focusable and Enter/Space emit as before.
- `type: 'progress'` with `progress: { max?, marker?, colorBy?, tone?, color? }`: cell =
  `span.kc-data-table__progress[role=img][aria-label="80 de 100"]` > `span.kc-data-table__progress-track`
  (`--kc-progress-color` set per cell) > `span.kc-data-table__progress-fill` (width = ratio) +
  `i.kc-data-table__progress-marker` (left = marker %) ; `span.kc-data-table__progress-text` = the
  formatted number (`decimals`, default 0). `max` as a row field (`'quota'`) falls back to 100 when
  missing or ≤ 0; values below 0 or `null` draw an empty bar and `—`. The column is numeric: sorts,
  totals (`total: true`) and CSV use the number.
- Tests: `data-table-selection.spec` in Angular and React (mark by key, aria, kept after sort and
  page change, `isRowSelected` precedence; progress ratio/marker/tone/text) and core `progress
columns`.

## KPI card: stacked layout (v0.23, C19)

| Input                        | Default                                | Meaning                                                                            |
| ---------------------------- | -------------------------------------- | ---------------------------------------------------------------------------------- |
| `layout`                     | `'side'`                               | `'stacked'`: header (icon + title), value, spark, bar, notes, one under the other. |
| `align`                      | `center` in stacked, `start` otherwise | Alignment of the block (`--kc-kpi-align`).                                         |
| `sparkArea`                  | `false`                                | Shaded area under the mini trend, one `path.kc-kpi__spark-area` per run.           |
| `sparkWidth` / `sparkHeight` | 200×32 stacked, 100×28 side            | Drawing size (viewBox); `preserveAspectRatio="xMidYMid meet"`.                     |
| `targetValue`                | —                                      | Number for the bar when `value` is a text.                                         |
| `metaSeparator`              | `·`                                    | Between the target text and `subtext` in stacked.                                  |
| `reserveSlots`               | `false`                                | Empty `div.kc-kpi__slot--spark` / `--target` when the card has no spark / bar.     |

- DOM in stacked: `div.kc-kpi__header[data-kc-part=header]` > `.kc-kpi__icon?` + `.kc-kpi__label`;
  then `.kc-kpi__body` > value, spark | slot, target (track only) | slot, meta (`kc-trend-chip?` +
  `span.kc-kpi__subtext` = «96% de la meta · Meta al corte: 963»). In `side` the header div is
  present with `kc-kpi__header--side` (`display: contents`) and no `data-kc-part`, so the DOM of
  the side layout keeps its parts in the same order as before.
- Host: `role="group"`, `aria-label` = title or the summary with target/trend.
- Verified with Chrome at 1280/1366/1920/390: header, value and notes centred at 0 px; rows of
  three cards with `reserveSlots` aligned at 0 px; no ellipsis; «36 de 38» bar 94.7 %, over the
  top 100 %; last dot round; no horizontal overflow. Script: `scratch/web-tools/check-c19.mjs`.

## Selection and cross filter (v0.24, C18)

- `kc-data-table` / `DataTable`: `selectedKey` + `toggleable` (true) + `selectionChange`
  (`{ key, row, keys, rows }`). The component owns no state: on click it emits the next selection
  (the same row again → `key: null`); Esc anywhere inside emits `null` when something is selected.
  The selected `tr` carries `aria-selected="true"` and `aria-description` = `texts.selectedRow`.
- `kc-bar-chart`, `kc-ranking-list`, `kc-ring-chart`: `selectedIndex: number | null` (category /
  input item index / ring index) and `selectedIndexChange` with the next value (toggle on the
  selected one, `null` on Esc). The other items get `.kc-dim { opacity: var(--kc-dim-opacity, 0.35) }`
  (bars, ranking rows, arcs and legend items). Click outputs (`barClick`, `itemClick`, `ringClick`)
  keep firing first.
- Maps: `dimOthers` + `highlight` → regions not highlighted get `kc-dim`.
- Texts: `selectedRow` («Fila elegida»), `clearSelection` («Quitar selección»).
- Tests: `selection.spec` in Angular and React.

## KPI spark area gradient (v0.25, C19.1)

- With `sparkArea`, the `<svg data-kc-part="spark">` holds `<defs><linearGradient id="kc-grad-N" y2="1">`
  with two stops: `.kc-kpi__spark-grad-start` (`stop-opacity: var(--kc-kpi-spark-area-opacity, 0.22)`)
  and `.kc-kpi__spark-grad-end` (`stop-opacity: var(--kc-kpi-spark-area-opacity-end, 0)`); both take
  `stop-color` from `--kc-kpi-spark-color` → `--kc-kpi-accent` → `--kc-color-1`. Each area path has
  `fill="url(#kc-grad-N)"`. The id is unique per card (counter in Angular, `useId` in React).
- `.kc-kpi--stacked { gap: var(--kc-kpi-stack-gap, 6px) }` (header → value) matches the body gap.

## Scrollable category axis (v0.26, C20)

- Inputs (`kc-bar-chart` vertical, `kc-line-chart`; same names in React): `scrollable` (false),
  `minBandPx` (40), `scrollStart` (`'end'`), `scrollButtons` (false); output `visibleRangeChange`
  (`{ from, to }`). Nothing changes while the categories fit, in horizontal bars, or while printing.
- DOM while scrolling: `[data-kc-part="plot"].kc-plot--scroll` (`--more-start` / `--more-end` while
  content is hidden on that side; `--kc-scroll-axis-width` set inline) › `[data-kc-part="scroll"].kc-scroll`
  (`.kc-scroll--dragging`) › `svg.kc-svg` with `width` = `scroll.contentWidth`; then
  `svg[data-kc-part="value-axis"].kc-value-axis` (fixed, value ticks only), `.kc-scroll-fade--start/--end`,
  and `button[data-kc-part="scroll-button"].kc-scroll-button--prev/--next` with `scrollButtons`.
- Core: `BarLayoutOptions.minBandPx` / `LineLayoutOptions.minBandPx` → `layout.scroll?: ScrollLayout`
  (`contentWidth`, `axisWidth` = `plot.x`, `viewportWidth`); `layout.width` = `contentWidth`.
- Tokens: `--kc-scroll-fade-width` (24px), `--kc-scroll-fade-color` (`--kc-surface`), `--kc-scroll-button-size` (28px).
- Texts: `scrollPrevious` («Ver anteriores»), `scrollNext` («Ver siguientes»).
- Tests: `scroll-layout.spec` (core), `bar-scroll.spec` / `line-scroll.spec` (Angular), `scroll-axis.spec` (React).

## Academic extensions (v0.27, SCA R1–R10 + cross-cutting rules)

Same names in Angular (`input()`) and React (props). Defaults keep the 0.26 DOM byte-for-byte.

### Cross-cutting

- Severity tokens in `tokens.css`: `--kc-critical` (= `--kc-danger`), `--kc-attention` (= `--kc-warning`),
  `--kc-notice` (= `--kc-info`); `tone.ts` maps `Severity = 'critical' | 'attention' | 'notice'` → token.
- `emptyText` (string) on `KpiCard`: keeps icon, label, `reserveSlots` layout and `aria-label`; prints the text
  in `.kc-kpi__empty` where the value goes; spark, target and trend are not drawn. `loading` wins over `emptyText`.
- `printable` (boolean) on `FunnelChart` and `GaugeChart` (R5): texts drawn as `<text>` inside the `<svg>`
  (`.kc-funnel__label--svg`, `.kc-gauge__value--svg`, `.kc-gauge__caption--svg`, `.kc-gauge__target--svg`)
  with `paint-order: stroke` halo; the HTML copies get `aria-hidden` + `.kc-print-hidden` (`visibility: hidden`:
  the box stays so the layout does not move; only the SVG text is seen, on screen and in print).
- Text nodes stay Latin-1 (`→` only in `aria-label`/`title`, never in `<text>`): `texts.ts` uses `>`/`-`.
- Core: `Severity`, `severityToken(s)` (`--kc-critical`…), `severityColor(s, custom?)`
  (`var(--kc-critical, var(--kc-danger, #dc2626))`), `SEVERITY_TONE`.

### R1 · horizontal bar labels

- `categoryLabelWidth?: number | 'auto'` (`'auto'` = current fixed width) and `categoryLabelLines?: 1 | 2`
  on `BarChart orientation="horizontal"`. With `2`, core `wrapLabel` splits at a word when the band is at least
  `2 × fontSize × 1.2` tall (the chart height is fixed, so the band itself cannot grow); a label that still does
  not fit gets `truncateAtWord` + `<title>`; `1` never wraps. Omitted = the 0.26 rule (two lines only when the
  widest label exceeds the automatic column and the band allows it).
- Core: `BarLayoutOptions.categoryLabelWidth`, `.categoryLabelLines`; `layout.categoryTicks[i].lines?: string[]`
  (set only when the label was split, as in 0.26 — a one-line label keeps `label` and no `lines`, so the
  default DOM does not change).

### R2 · `labelRotation`

- `labelRotation?: 'auto' | 0 | 35 | 45` (`'auto'`) on `BarChart` and `LineChart`. `0`: never rotate (wrap in
  two lines when possible, otherwise thin out with `visible` as today for narrow bands); a number: that angle
  when the labels do not fit. Core: `LabelRotation`, `BottomLabelOptions.rotation`, `fitBottomLabels` honours
  it (`rotate` is `-35`/`-45`); `BarLayoutOptions.labelRotation`, `LineLayoutOptions.labelRotation`; with `0`
  and two lines the ticks carry `lines` (straight, `anchor: 'middle'`) and the bottom margin grows one line.

### R3 · dark theme

- `theme: KcTheme | { light: KcTheme; dark: KcTheme; darkSelector?: string }` in `provideKaiCharts` /
  `KaiChartsProvider`. The pair is emitted once as a `<style data-kc-theme>` rule (`:root { … }` +
  `${darkSelector} { … }`, default `.dark`, plus `@media (prefers-color-scheme: dark)` when `darkSelector` is
  `'media'`) instead of inline tokens; the plain `KcTheme` keeps today's inline behaviour. Core:
  `KcThemePair`, `isThemePair()`, `themeCss(pair, selector = ':root')` returns the rule text (two lines:
  light rule, then the dark rule or the media block); `themeCss(theme)` with a single theme is unchanged.

### R4 · `KpiCard variant="plain"`

- `variant?: 'card' | 'plain'` (`'card'`). `plain` → root gets `.kc-kpi--plain`: no background, border, radius
  or shadow (`tokens` untouched); layout, icon, spark, target, trend and `aria-label` unchanged.

### R6 · `partialFrom` without category axis (`LineChart`)

- With `showCategoryAxis={false}` the partial band (`.kc-partial-band`, hatch) is still drawn behind the plot.
  Core: `LineLayout.partialBand: Rect | null` (from halfway between the last complete category and the first
  partial one to the right edge of the plot, full plot height; computed with or without the category axis) and
  `LineLayout.partialPattern: PartialPattern | null` (the same hatch as the bars, to define once in `<defs>`).
- `partialLegend?: boolean` (`true`): `false` hides the «En curso» legend entry (paired charts).

### R7 · reference label vs. end labels (`LineChart`)

- `referenceLabelAnchor?: 'start' | 'end'` (`'end'`) as chart default, `labelAnchor?: 'start' | 'end'` on
  `referenceLines[i]` (core `ReferenceLine.labelAnchor`, `LineLayoutOptions.referenceLabelAnchor`). With
  `showEndValues`, core adds the reference texts to the end-label collision pass: when a reference label at
  `end` (not set explicitly on the line) overlaps an end label, it moves to `start` automatically
  (`layout.referenceLines[i].anchor`, `textX` = `plot.x`). `layoutReferenceLines` takes `labelAnchor` too.

### R8 · `Heatmap columnGroups`

- `columnGroups?: readonly { label: string; columns: number }[]` mirrors `rowGroups`: a top header band
  (`[data-kc-part="column-group"]`, `.kc-heatmap__col-group`, sticky with the column labels), group
  boundaries drawn with `.kc-heatmap__col-divider` (on the cells of `columns[i].groupStart`). Core:
  `HeatmapColumnGroup`, `HeatmapLayoutOptions.columnGroups`, `.cellSize` / `.cellGap` (28 / 2, the CSS
  tokens, for the px geometry); `HeatmapLayout.columnGroups: HeatmapColumnGroupView[] | null`
  (`{ key, label, from, to, columns, x, width }`), `.columnDividers: number[]` (x of every group but the
  first), `.columnGroupHeight` (`cellSize` with groups, else 0); `columns[i].group: number | null`,
  `columns[i].groupStart: boolean`. Columns past the last group stay ungrouped.

### R9 · `ScatterChart includeZero`

- `includeZero?: boolean` as in `LineChart`. Core: `ScatterLayoutOptions.includeZero`. Omitted = the 0.26
  domain (the nice range of the data, which does **not** force zero: a 10–20 cloud already gets 10–20);
  `true` forces zero into both linear domains; `false` fits the data range with nice ticks (padding one tick
  step at each end: 10–20 → 8–22). `yDomain`/`xDomain` still win; log axes ignore it. The renderers keep
  their input `undefined` by default so the 0.26 DOM does not change.

### R10 · see `emptyText` above.

### Tests

- Core: `academic-r1-r10.spec` (one `describe` per R). Angular: `academic.spec`; React: `academic.spec`.
- Parts added to `KC_PARTS`: `heatmap.column-group`, `kpi-card.empty`. Both `parts.spec` updated.

### R11 · `KpiCard` footer slot

- Angular: `<ng-content select="[kcFooter]">` rendered in `.kc-kpi__footer` under the spark/target row;
  React: `footer?: ReactNode`. `reserveSlots` also reserves the footer line (`--kc-kpi-footer-height`,
  default `1.4em`) so tiles with and without a footer align. The slot is plain content: the consumer puts its
  own `<a>`/`<Link>`; the card never navigates by itself. Part `kpi-card.footer`.

## `kc-alert-list` / `AlertList` (v0.28, SCA roadmap §1)

Prioritised alert feed. Angular selector `kc-alert-list`, React `AlertList`; same inputs.

- Types (core `alerts.ts`): `AlertItem { id: string; severity: Severity; title: string; why?: string;
who?: string; count?: number | null; href?: string; meta?: unknown }`;
  `AlertSeverities = Record<Severity, { label: string; token: string }>` (defaults: critical «Crítica»
  `--kc-critical`, attention «Atención» `--kc-attention`, notice «Aviso» `--kc-notice`);
  `AlertListView = { items: AlertItemView[]; hidden: number; total: number }` from
  `computeAlertList(items, { sort, limit, severities })`; `AlertItemView` adds `index` (position in the
  original `items`), `label`, `token`, `countText` (formatted with `formatNumber`), `countLabel` (count +
  aria text). `sort: 'severity'` is stable: critical → attention → notice, original order inside each.
- Inputs: `items` (`[]`), `sort` (`'none' | 'severity'`, `'none'`), `severities` (partial override),
  `limit` (`number | null`, `null`), `emptyText` (`texts.alertsEmpty`, «Sin alertas»), `label`
  (`aria-label` of the list), `loading`, `showAll` (boolean, `false`: when `limit` hides items, a
  «Ver todas (M)» button toggles it; output `showAllChange` / `onShowAllChange`), `csv` (boolean,
  `false`: a «Descargar CSV» button like the data table; columns `title, severity, count, who`).
- Outputs: `select` (Angular) / `onSelect` (React) with `{ datum: AlertItem, index }`, fired on click or
  Enter/Space on a row **without** `href`. Rows with `href`: Angular renders `<a [href]>`; React renders
  `<a href>` or, when `renderLink?: (item, children) => ReactNode` is given, whatever it returns (router
  links). Angular: `linkTemplate` input (`TemplateRef<{ $implicit: AlertItem }>`) for the same purpose.
- DOM (`KC_PARTS['alert-list']`): root `[data-kc-part="list"]` `ul.kc-alerts` (`aria-busy` while
  loading) › `li.kc-alerts__item[data-kc-part="item"][data-severity]` (4 px left border
  `var(--kc-alert-border-width, 4px)` in the severity token; `tabindex="0"` + `role="button"` when
  clickable without href) › `[data-kc-part="icon"]` `.kc-alerts__icon` (slot: Angular `<ng-content
select="[kcAlertIcon]">`, React `renderIcon?: (item) => ReactNode`; default: a filled dot in the
  token), `[data-kc-part="title"]`, `[data-kc-part="why"]` (muted), `[data-kc-part="who"]`
  (small caps), `[data-kc-part="count"]` `.kc-alerts__count` badge (hidden when `count` is null).
  After the list: `[data-kc-part="more"]` button «Ver todas (M)» / «Ver menos», `[data-kc-part="csv"]`
  button, `[data-kc-part="empty"]`, `[data-kc-part="loading"]` (3 skeleton rows).
- Tokens: `--kc-alert-border-width` (4px), `--kc-alert-gap` (8px), `--kc-alert-radius` (`--kc-radius`),
  `--kc-alert-count-bg` (`--kc-surface-2`); severity colours from `--kc-critical/attention/notice`.
- Texts: `alertsEmpty` «Sin alertas», `alertsShowAll` «Ver todas ({count})», `alertsShowLess` «Ver menos»,
  `alertsCsv` «Descargar CSV», `alertsCount` «{count} casos» (aria).
- Styles: `kai-charts-core/styles/alert-list.css` (in `all.css` and the React bundle). Print: buttons hidden.
- Demo: page «Listas» card «Alertas de hoy (SCA)» (Angular and React): 5 items, two with `href`, one with
  `count: null`, `limit=3` + «Ver todas», `sort="severity"` switch, CSV. Playground sandbox optional.
- Tests: core `alerts.spec` (sort stability, limit/hidden, countText, severities override); Angular
  `alert-list.spec` and React `alert-list.spec` (select vs href, Enter, limit toggle, empty, loading, CSV
  content, icon slot, severity border token).

## `kc-timetable` / `Timetable` (v0.29, SCA roadmap §2) + §5 extensions

### Timetable

Weekly schedule grid: columns = days, rows = time; each event is a block spanning its real
start–end. Angular selector `kc-timetable`, React `Timetable`.

- Types (core `timetable.ts`): `TimetableEvent { id: string | number; day: number; start: string;
end: string; title: string; subtitle?: string; group?: string; conflict?: boolean; color?: string;
meta?: unknown }` (`HH:mm`, 24 h); `TimetableRange { start: string; end: string; stepMinutes: number }`
  (default `07:00`–`21:00` / 30); `computeTimetable(options) → TimetableLayout` with `width`, `height`,
  `header: { height }`, `gutter: { width }` (time axis), `days: { index, label, x, width }[]`,
  `rows: { minutes, label, y, major }[]` (one per step; `major` on the hour), `events:
TimetableEventView[]` (`x, y, width, height, lane, lanes, color, conflict, conflictsWith: id[],
startText, endText, durationText («1 h 30 min»), label (title), fits (height ≥ 2 lines))`,
  `nowY: number | null` (from `now` `HH:mm` when inside the range), `empty: boolean`.
  Overlap: events of the same day whose intervals intersect form a cluster; lanes are assigned
  greedily; `width = dayWidth / lanes`; every member of a cluster with ≥ 2 lanes gets
  `conflict = true` unless the input says `conflict: false` explicitly; an input `conflict: true`
  is kept even without overlap.
- Inputs: `days` (`string[]`, default Lun…Sáb), `range`, `events` (`[]`), `colorBy`
  (`'group' | 'conflict' | 'none'`, `'group'`: categorical palette by group through `seriesColor`
  in first-seen order; `'conflict'`: muted fill, conflicts in `--kc-critical`; `'none'`: a single
  `--kc-color-1` fill; an event `color` always wins), `density` (`'comfortable' | 'compact' | 'auto'`,
  `'auto'`: compact under 640 px of host width), `day` (selected day index in compact mode, two-way:
  `dayChange` / `onDayChange`; default today's weekday if it is in `days`, else 0), `nowLine`
  (`false`; `now?: string` override for tests, default local time), `hourHeight` (`48` px per hour),
  `emptyText` (`texts.timetableEmpty` «Sin clases»), `label`, `loading`, `showTable` (mirror table:
  día, inicio, fin, título, subtítulo, grupo), `csv` («Descargar CSV»: `day, start, end, title,
subtitle, group, conflict`), `printable` (default `false`: texts drawn as SVG `<text>`; when
  `false` the labels are HTML `<foreignObject>`-free overlays — pick ONE implementation: the texts
  are ALWAYS SVG `<text>` with `<title>`; `printable` only adds the halo class, so the SVG is
  self-describing by default. Keep the prop for parity).
- Outputs: `eventClick` / `onEventClick` `{ datum: TimetableEvent, index }`; `dayChange`.
- DOM (`KC_PARTS.timetable`): root `.kc-timetable` (`--compact` modifier) › compact day switcher
  `[data-kc-part="day-switch"]` (`button[data-kc-part="day-button"]` per day, `aria-pressed`) ›
  `svg.kc-svg[data-kc-part="plot"]` with `[data-kc-part="day-header"]` texts, `[data-kc-part="time-label"]`
  texts (hour labels in the gutter), `[data-kc-part="grid-line"]` (major and `--minor`),
  `g[data-kc-part="event"].kc-timetable__event[data-id][data-day][data-conflict]` (`tabindex="0"`,
  `role="button"` when clickable; `rect.kc-timetable__block` + `text.kc-timetable__title` +
  `text.kc-timetable__subtitle` (omitted when `!fits`) + `<title>` «título · 08:30–10:00 · 1 h 30
  min» plus «Choque con …» for conflicts), `line[data-kc-part="now-line"]`,
  `[data-kc-part="empty"]`, `[data-kc-part="loading"]`, `[data-kc-part="mirror-table"]`,
  `[data-kc-part="csv"]`. Keyboard: Tab between events, Enter/Space activates, ← → change day in
  compact mode when the switcher has focus.
- Tooltip: the shared tooltip (`[data-kc-part="tooltip"]`) with title, subtitle, «08:30 – 10:00 ·
  1 h 30 min», group and «Choque con <title>» lines for conflicts; stays inside the card.
- Tokens: `--kc-timetable-block-radius` (4px), `--kc-timetable-block-opacity` (0.9),
  `--kc-timetable-grid` (`--kc-grid`), `--kc-timetable-now` (`--kc-critical`),
  `--kc-timetable-conflict` (`--kc-critical`); conflict outline 2 px.
- Texts: `timetableEmpty` «Sin clases», `timetableConflict` «Choque con {title}», `timetableNow`
  «Ahora», `timetableCsv` «Descargar CSV», `timetableDuration` uses «{h} h {m} min» / «{m} min».
- Styles `kai-charts-core/styles/timetable.css` (in `all.css` and the React bundle). Print: whole
  week even in compact mode (`beforeprint` / `@media print`), switcher and buttons hidden.
- Demo: page «Fechas» card «Horario semanal con choques (SCA)»: 6 days, 9 events incl. one pair of
  overlapping classes and one triple, `colorBy="group"`, `nowLine`, `csv`, `showTable`; a second
  compact view at 390 px in the «Teléfono» frame if that frame exists on the page (Angular and React).
- Tests: core `timetable.spec` (lanes/cluster, conflict flags, geometry, nowY, duration text,
  CSV); Angular `timetable.spec`, React `timetable.spec` (blocks count, conflict outline class,
  click/Enter payload, compact switcher, empty, mirror table rows).

### `ScatterChart shapeBy` (§5)

- `shapeBy?: Record<string, ScatterShape>` + `ScatterPoint.shapeKey?: string`: a point with
  `shapeKey` draws the mapped shape instead of the series shape (colour still from the series), so
  colour = cohort and shape = status. Legend gets a second row `[data-kc-part="shape-legend"]` with
  the shape keys when `shapeBy` is set. Core: `ScatterPointView.shape` already exists — resolve it
  from `shapeBy[point.shapeKey] ?? series.shape`.

### `ProgressList expectedAtCut` (§5)

- `ProgressRow.targetLabel?: string` overrides the list-level `targetLabel` for that row (`Meta`
  → «Esperado al corte»); `ProgressRowView.targetText` uses it. No DOM change without it.

## `kc-pensum-grid` / `PensumGrid` (v0.30, SCA roadmap §3)

Curriculum status map: semesters as columns, subjects as tiles with a status; the prerequisite chain
of a tile lights up on hover / click. Angular `kc-pensum-grid`, React `PensumGrid`. HTML grid (not SVG):
tiles are buttons/divs in a CSS grid, so text wraps and prints natively.

- Types (core `pensum.ts`): `PensumStatus = 'approved' | 'in-progress' | 'failed' | 'pending' |
'blocked' | 'exempt'`; `PensumSubject { code: string; name: string; semester: number; credits?:
number | null; status: PensumStatus; grade?: number | null; attempts?: number | null;
prerequisites?: readonly string[]; meta?: unknown }`; `PensumStatusStyle { label: string; token:
string; hatched?: boolean }`; `PensumStatusStyles = Record<PensumStatus, PensumStatusStyle>`
  (defaults: approved «Aprobada» `--kc-success`, in-progress «En curso» `--kc-color-1`, failed
  «Reprobada» `--kc-danger`, pending «Pendiente» `--kc-muted`, blocked «Bloqueada» `--kc-muted` +
  `hatched: true`, exempt «Exonerada» `--kc-success` + `hatched: true`); `computePensum(options) →
PensumLayout { columns: PensumColumnView[]; tiles: PensumTileView[]; legend: { status, label, token,
hatched, count }[]; totals: { credits: number; approved: number } ; empty: boolean; unknownCodes:
string[] }`. `PensumColumnView { index, label, credits, approvedCredits, footerText («12 / 16 UC»),
tiles: PensumTileView[] }`; `PensumTileView { code, name, status, label, token, hatched, creditsText
(«4 UC» | ''), gradeText («15» | ''), attemptsText («2 intentos» | ''), prerequisites: string[],
dependents: string[] (codes that require this one), title (tooltip text: name · status · grade ·
attempts · «Requiere: …»), index }`. `pensumChain(layout, code) → Set<string>` = the code, all its
  prerequisites transitively (upstream) and all its dependents transitively (downstream);
  `pensumCsv(subjects)` columns `code, name, semester, credits, status, grade, attempts, prerequisites`.
  Colour helpers resolve without `tokens.css` (`var(--kc-success, #16a34a)` etc. — reuse `toneColor` /
  fallbacks from `tone.ts`).
- Inputs: `semesters` (`string[]`), `subjects` (`[]`), `statusStyles` (partial override), `showCredits`
  (`true`: «4 UC» on the tile and the column footer «aprobadas / del semestre»), `highlightPath`
  (`string | null`, controlled; the component also highlights on hover and sets it on click when the
  consumer binds `highlightPathChange` / `onHighlightPathChange`), `showLegend` (`true`), `emptyText`
  (`texts.pensumEmpty` «Sin materias»), `label`, `loading`, `csv`, `currentSemester` (`number | null`:
  column scrolled into view on first render and marked `--current`).
- Outputs: `subjectClick` / `onSubjectClick` `{ datum: PensumSubject, index }` (click / Enter / Space on a
  tile); `highlightPathChange` / `onHighlightPathChange` (code | null) on click (toggle) — hover does
  not emit.
- DOM (`KC_PARTS['pensum-grid']`): root `.kc-pensum` › `[data-kc-part="scroll"].kc-pensum__scroll`
  (horizontal scroll, snap per column on small screens) › `[data-kc-part="column"].kc-pensum__column`
  (`--current`) › `[data-kc-part="column-header"]`, tiles `button[data-kc-part="tile"].kc-pensum__tile
[data-code][data-status]` (`--hatched` modifier applies a repeating-linear-gradient; `--dim` when a
  chain is highlighted and the tile is not in it; `--active` for the highlighted code; `--upstream` /
  `--downstream` for chain members; `aria-pressed` on the active tile; `<span data-kc-part="code">`,
  `<span data-kc-part="name">`, `<span data-kc-part="credits">`, `<span data-kc-part="grade">`;
  `title` attribute = tile `title`), `[data-kc-part="column-footer"]`; after the grid
  `[data-kc-part="legend"]` (`.kc-pensum__legend-item[data-status]` with swatch + label + count),
  `[data-kc-part="empty"]`, `[data-kc-part="loading"]` (skeleton tiles), `[data-kc-part="csv"]`. Tile
  size: `--kc-pensum-tile-width` (140px), `--kc-pensum-tile-height` (72px), `--kc-pensum-gap` (8px).
- Chain highlight: tiles not in `pensumChain(highlightPath)` get `--dim` (`opacity: var(--kc-dim-opacity,
.35)`); the active one gets a 2 px outline in its token; upstream get a dashed outline, downstream a
  solid one (`--kc-pensum-chain` token, default `--kc-text`).
- Texts: `pensumEmpty` «Sin materias», `pensumCredits` «{count} UC», `pensumAttempts` «{count}
  intentos» (1 → «1 intento»), `pensumRequires` «Requiere: {codes}», `pensumUnlocks` «Habilita: {codes}»,
  `pensumFooter` «{approved} / {total} UC», `pensumCsv` «Descargar CSV».
- Styles `kai-charts-core/styles/pensum-grid.css` (in `all.css` and the React bundle). Print: no scroll
  (columns wrap), buttons hidden, hatch kept.
- Demo: page «Listas» (or a new page «Académico» with id `academico` if Listas is crowded — then move
  «Alertas de hoy (SCA)» and the Timetable card there too; keep the Timetable also in Fechas is NOT
  needed: move it) card «Pensum con prelaciones (SCA)»: 6 semesters, ~20 subjects, every status used,
  `currentSemester=3`, `csv`; clicking «MAT-21225» highlights Matemática I upstream and Física II
  downstream. Angular and React.
- Tests: core `pensum.spec` (columns/footers, legend counts, chain upstream+downstream, unknown codes,
  csv, hatched defaults); Angular `pensum-grid.spec`, React `pensum-grid.spec` (tiles count, status
  attribute, click payload, highlight toggle + dim classes, hover highlight without emit, empty,
  loading, legend, csv).

## `Heatmap preset="cohort"` / `kc-cohort-matrix` (v0.31, SCA roadmap §4)

Retention triangle as a **Heatmap preset** (no new component): rows = entry cohorts, columns =
periods since entry, cell = % of the cohort still enrolled.

- Core (`cohort.ts`): `CohortRow { label: string; size: number; values: readonly ChartValue[] }`;
  `cohortToHeatmap(rows, options) → { rows: string[]; columns: string[]; data: ChartValue[][]; counts;
rowSubtitles: string[]; structural: boolean[][] }`: `values[i]` are percentages 0–100 (or counts when
  `options.mode === 'count'`, converted to % of `size`); `columns` are «P0», «P1»… or
  `options.columnLabels`; cells past the cohort's last known period are **structural** (`null` + flagged),
  distinct from a missing value inside the triangle. `cohortCsv(rows)`.
- `Heatmap` / `kc-heatmap` new inputs: `preset?: 'cohort'` (applies: `scale='sequential'` anchored at
  `domain=[0, 100]`, `format` = percent with 0 decimals, `cellLabel=true`, `rowTotals=false`,
  `columnTotals=false`, `colorScale` from `--kc-surface-2` to `--kc-color-1`), `rowSubtitles?: string[]`
  (small text under the row label, e.g. «n = 128» — rendered as `[data-kc-part="row-subtitle"]`),
  `structural?: boolean[][]` (cells drawn with no fill and no tooltip: `.kc-heatmap__cell--structural`;
  the mirror table shows «—»). `cohorts?: CohortRow[]` convenience input: when set, `rows/columns/data/
rowSubtitles/structural` are derived through `cohortToHeatmap` and `preset='cohort'` is implied.
- Angular alias component `kc-cohort-matrix` and React `CohortMatrix` = thin wrappers over the heatmap
  with `cohorts`, `columnLabels`, `mode`, plus every heatmap input passed through (`label`, `loading`,
  `showTable`, `cellClick`…).
- Texts: `cohortSize` «n = {count}», `cohortPeriod» «P{index}».
- Demo: page «Académico» card «Retención por cohorte (SCA)»: 8 cohorts (2019‑1 … 2022‑2), 8 periods,
  triangle, click a cell → status line «Cohorte 2020‑1 · P3 · 71 %».
- Tests: core `cohort.spec` (percent/count modes, structural flags, csv, labels); Angular and React
  `cohort-matrix.spec` (cells count, structural cells have no fill/tooltip, subtitles, click payload).
