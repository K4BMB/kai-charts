# Changelog

All notable changes to this project are documented here. The format follows
[Keep a Changelog](https://keepachangelog.com/en/1.1.0/) and the project adheres to
[Semantic Versioning](https://semver.org/). The three packages (`kai-charts-core`, `kai-charts`,
`kai-charts-react`) are versioned together.

## Migration 0.12 → 0.31 (for apps that skip several minors)

Checked against the real diff between `0.12.0` and `0.21.1` for the parts a consumer app uses
(`DataTable`, `PeriodPicker`, `BarChart`, `LineChart`, `WaterfallChart`, `KpiCard`, tokens and
`kc-*` classes). Angular and React are the same library over the same core, so this applies to both.

**Props renamed or removed:** none. Every prop of 0.12 keeps its name and type. Additions only:
`DataTable` (`searchable`, `highlightMatches`, `stickyColumns`, `exportPreset`, `exportMode`,
`renderCell`/`kcCell`, `renderHeader`, `toolbar`, `renderEmpty`, `headerCase`, `headerSize`,
`cellSize`, `zebra`, `boldValues`, `selectedKey`, `isRowSelected`, column `type: 'progress'`),
`PeriodPicker` (`customPresets`, `min`, `max`, `value` also accepts the emitted `PeriodChange`),
`BarChart`/`LineChart` (`annotations`, `tooltipShared`, `tooltipRows`, `legendFormat`, `dash`,
`forecastFrom`, theme inputs), `WaterfallChart` (`horizontal`), `KpiCard` (`variant="compact"`,
`spark`, `target`, `accentSurface`).

**Breaking (one, 0.17.0):** `data-kc-part` is a space-separated list, like the `part` attribute.
Only CSS or tests that select `[data-kc-part="sticky-cell"]` must change to
`[data-kc-part~="sticky-cell"]`. Apps that do not read `data-kc-part` are not affected.

**CSS, tokens and classes:** nothing removed. `.kc-data-table__table`, `.kc-align--right`,
`.kc-data-table__row`, `--kc-color-1…10`, `--kc-positive`/`--kc-negative`, `--kc-surface` keep
their names and meaning. New tokens are additive (`--kc-table-*`, `--kc-tooltip-*`,
`--kc-table-selected-bg`…). Two visual details changed by default: the table header font size is
now `var(--kc-table-header-size, 0.85em)` (same value) and the ring track uses `color-mix` instead
of `stroke-opacity` (same look). A theme can now be given once with `provideKaiCharts({ theme })`
/ `<KaiChartsProvider config={{ theme }}>` (0.17); it is optional.

**Default behaviour that changed:**

- Never «-0»: formatters, table cells, totals and CSV print `0` (0.13).
- Vertical bar and line tooltips of the first/last categories open sideways so they stay inside
  the card on a phone (0.14).
- End labels that collide are spread apart instead of overlapping (0.13, 0.16).
- Dense category axes draw one label of every N instead of overlapping; tooltips and tables keep
  every category (0.12→0.13).
- Waterfall: a step of 0 is a neutral line labelled «0» instead of a 1 px bar; long step names go
  in two lines (0.13); horizontal waterfall tooltips stay inside the chart (0.21.1).
- Period picker: after ‹ ›, a chip counted from today («Últimos 30 días») is no longer shown
  pressed because the range is not that one any more (0.21.1); `presets` default list unchanged.
- Sorting, paging, locale (`es-VE`), money/percent/date formats and the CSV: unchanged.

**Styles import:** unchanged. React: `import 'kai-charts-react/styles.css'` (one file, every
component). Angular: the components ship their styles; `kai-charts-core/styles/all.css` is still
the single global sheet if you import it.

**Minimum versions:** unchanged — React ≥ 18 (`react`, `react-dom` peers), Angular ≥ 20
(`@angular/core`, `@angular/common` peers). `kai-charts-core` is pulled by both packages.

**How to update (0.x needs the version, `update` does not jump minors):**

```bash
pnpm add kai-charts-react@^0.31.0          # React
pnpm add kai-charts@^0.31.0 kai-charts-core@^0.31.0   # Angular
```

Then delete `node_modules/.vite` (React) or `.angular/cache` (Angular) and restart the dev server.

## [Unreleased]

## [0.31.0] - 2026-12-23

Academic pack, part 5 — closes `docs/roadmap-academic.md` (§4).

### Added

- **`Heatmap preset="cohort"`** and the thin wrappers **`kc-cohort-matrix` / `CohortMatrix`** —
  retention triangle: rows = entry cohorts, columns = periods since entry, cell = % of the cohort
  still enrolled. `cohorts: CohortRow[]` (`label, size, values`) is converted through core
  `cohortToHeatmap` (`mode: 'percent' | 'count'`, `columnLabels`, default «P0»…); cells past the
  cohort's last period are **structural** (`.kc-heatmap__cell--structural`: no fill, no tooltip, «—»
  in the mirror table), distinct from missing values. The preset applies a sequential scale anchored
  at 0–100 %, percent labels and no totals. New generic heatmap inputs: `preset`, `rowSubtitles`
  (`[data-kc-part="row-subtitle"]`, e.g. «n = 128»), `structural`. Texts `cohortSize`, `cohortPeriod`.
  Core: `cohortToHeatmap`, `cohortCsv`.
- Demo card «Retención por cohorte (SCA)» (page Académico, Angular and React).

### Breaking

- None.

## [0.30.0] - 2026-12-23

Academic pack, part 4 (`docs/roadmap-academic.md` §3).

### Added

- **`kc-pensum-grid` / `PensumGrid`** — curriculum status map: `semesters` as columns, `subjects` as
  tiles (`code, name, semester, credits, status, grade, attempts, prerequisites`), status =
  `approved | in-progress | failed | pending | blocked | exempt` with labels and tokens from
  `statusStyles` (blocked and exempt hatched). Hover or click a tile and everything outside its
  prerequisite chain dims (`--dim`); the chain shows upstream (dashed outline) and downstream (solid)
  members; click toggles `highlightPath` (`highlightPathChange` / `onHighlightPathChange`).
  `showCredits` («4 UC» + column footer «aprobadas / del semestre»), `currentSemester` (scrolled into
  view, `--current`), `showLegend` (counts per status), `emptyText`, `loading`, `csv`; `subjectClick` /
  `onSubjectClick` `{ datum, index }`. HTML grid (texts wrap and print natively; print wraps columns).
  Parts `scroll, column, column-header, tile, code, name, credits, grade, column-footer, legend, empty,
loading, csv`; tokens `--kc-pensum-tile-width` (140px), `--kc-pensum-tile-height` (72px),
  `--kc-pensum-gap` (8px), `--kc-pensum-chain`; texts `pensumEmpty`, `pensumCredits`, `pensumAttempts`,
  `pensumRequires`, `pensumUnlocks`, `pensumFooter`, `pensumCsv`. Core: `computePensum`, `pensumChain`,
  `pensumCsv`, `pensumStatusColor`, `DEFAULT_PENSUM_STATUS_STYLES`.
- Styles `kai-charts-core/styles/pensum-grid.css` (in `all.css` and the React bundle).
- Demo: new page **«Académico»** (`#/vitrina/academico`) with «Alertas de hoy (SCA)», «Horario semanal
  con choques (SCA)» (moved there) and «Pensum con prelaciones (SCA)» (Angular and React).

### Breaking

- None.

## [0.29.0] - 2026-12-23

Academic pack, part 3 (`docs/roadmap-academic.md` §2 and §5).

### Added

- **`kc-timetable` / `Timetable`** — weekly schedule grid: columns = `days`, rows = `range`
  (`07:00`–`21:00` / 30 min by default, `hourHeight` 48 px), each event a block spanning its real
  `start`–`end`. Overlapping events in a day share the column in lanes (2 → 50 %, 3 → 33 %) and are
  flagged `conflict` (2 px outline in `--kc-timetable-conflict` → `--kc-critical`); the `<title>` and
  the tooltip say «Choque con …», start–end and duration («1 h 30 min»). `colorBy` (`'group'` palette
  by group, `'conflict'`, `'none'`), `nowLine` (+ `now` override), `density` (`'auto'`: under 640 px one
  day per screen with a day switcher, `day` / `dayChange` / `onDayChange`, ← →), `emptyText`,
  `loading`, `showTable` (día, inicio, fin, título, subtítulo, grupo), `csv`, `printable` (halo); print
  shows the whole week. Click / Enter / Space emit `eventClick` / `onEventClick` `{ datum, index }`.
  Texts always drawn as SVG `<text>` (PDF safe). Parts `plot, day-switch, day-button, day-header,
time-label, grid-line, event, now-line, empty, loading, mirror-table, csv`; tokens
  `--kc-timetable-block-radius`, `--kc-timetable-block-opacity`, `--kc-timetable-grid`,
  `--kc-timetable-now`, `--kc-timetable-conflict`; texts `timetableEmpty`, `timetableConflict`,
  `timetableNow`, `timetableCsv`. Core: `computeTimetable`, `timetableCsv`, `parseHHmm`,
  `formatDuration`, `defaultTimetableDay`.
- **`ScatterChart shapeBy`** (`Record<string, ScatterShape>` + `ScatterPoint.shapeKey`): colour by
  series (cohort) and shape by status; second legend row `[data-kc-part="shape-legend"]`.
- **`ProgressList` per-row `targetLabel`** («Esperado al corte» on one row, «Meta» on the rest).
- Styles `kai-charts-core/styles/timetable.css` (in `all.css` and the React bundle).
- Demo cards «Horario semanal con choques (SCA)» (page Fechas, with the compact phone view) and
  «Dispersión: color por cohorte, forma por estado (§5)» (Angular and React).

### Breaking

- None.

## [0.28.0] - 2026-12-22

Academic pack, part 2 (`docs/roadmap-academic.md` §1).

### Added

- **`kc-alert-list` / `AlertList`** — prioritised alert feed built until now by hand in JEMA Central and
  SCA. `items: AlertItem[]` (`id, severity, title, why?, who?, count?, href?, meta?`), `sort`
  (`'none' | 'severity'`, stable), `limit` + «Ver todas (M)» / «Ver menos» (`showAll`,
  `showAllChange` / `onShowAllChange`), `severities` (labels and tokens override), `emptyText`,
  `loading` (3 skeleton rows), `csv` («Descargar CSV»: `title, severity, count, who`), `label`.
  Rows: 4 px left border and dot in the severity colour (`--kc-critical` / `--kc-attention` /
  `--kc-notice`, with the tone fallbacks so no `tokens.css` import is needed), title, _why_ (muted),
  _who acts_ (small caps), count badge (hidden when `count` is `null`). A row with `href` is a link
  (Angular `linkTemplate`, React `renderLink` for router links); without it, click / Enter / Space emit
  `select` / `onSelect` `{ datum, index }`. Icon slot: Angular `iconTemplate` (`kcAlertIcon` directive),
  React `renderIcon`. Parts `list, item, icon, title, why, who, count, more, csv, empty, loading`;
  tokens `--kc-alert-border-width`, `--kc-alert-gap`, `--kc-alert-radius`, `--kc-alert-count-bg`;
  texts `alertsEmpty`, `alertsShowAll`, `alertsShowLess`, `alertsCsv`, `alertsCount`. Print hides the
  buttons. Core: `computeAlertList`, `alertListCsv`, `DEFAULT_ALERT_SEVERITIES`, `resolveAlertSeverities`.
- Styles `kai-charts-core/styles/alert-list.css` (in `all.css` and the React bundle).
- Demo card «Alertas de hoy (SCA)» (page Listas, Angular and React).

### Breaking

- None.

## [0.27.0] - 2026-12-22

Academic pack, part 1: the SCA (UNEFA) requests R1–R11 from `docs/requests.md`. Same names in Angular and
React; every option is opt-in and the 0.26 DOM is unchanged without it.

### Added

- **R1** `categoryLabelWidth` (`number | 'auto'`) and `categoryLabelLines` (`1 | 2`) on horizontal bars: long
  category names split in two `<tspan>` lines at a word instead of «Ingeniería de Sist…»; `<title>` when
  still truncated.
- **R2** `labelRotation` (`'auto' | 0 | 35 | 45`) on bar and line charts: `0` never rotates (two lines or one
  of every N labels); a number forces that angle when the labels do not fit.
- **R3** `theme: { light, dark, darkSelector? }` in `provideKaiCharts` / `KaiChartsProvider`: one
  `<style data-kc-theme>` rule (`:root` + `.dark`, or `prefers-color-scheme` with `darkSelector: 'media'`)
  instead of inline tokens, so the app's dark class switches the charts. Core `themeCss(pair, selector)`,
  `isThemePair`, `KcThemePair`.
- **R4** `KpiCard variant="plain"` (`.kc-kpi--plain`): no surface, border or shadow inside an app card.
- **R5** `printable` on `FunnelChart` and `GaugeChart`: value, caption, target and step labels drawn as
  `<text>` inside the SVG (`--svg` classes with a halo) so a serialized SVG is self-describing.
- **R6** `LineChart`: the partial band is drawn even with `showCategoryAxis={false}`; `partialLegend={false}`
  hides the duplicated «En curso» legend entry in paired charts.
- **R7** `referenceLabelAnchor` (`'start' | 'end'`) on the chart and `labelAnchor` per reference line; with
  `showEndValues` a reference label that would collide with an end label moves to the left edge by itself.
- **R8** `Heatmap columnGroups` (`{ label, columns }[]`): a sticky top header band grouping columns
  (`[data-kc-part="column-group"]`, `.kc-heatmap__col-group`, `.kc-heatmap__col-divider`), mirroring `rowGroups`.
- **R9** `ScatterChart includeZero` (`true`): `false` fits the data range with nice ticks.
- **R10** `KpiCard emptyText`: icon, label and reserved slots stay; the text replaces the value
  (`[data-kc-part="empty"]`, `.kc-kpi__empty`). `loading` wins.
- **R11** `KpiCard` footer slot (Angular `<a kcFooter>`, React `footer`): `.kc-kpi__footer` under the
  spark/target row, reserved by `reserveSlots` (`--kc-kpi-footer-height`, 1.4em). The card never navigates.
- Severity tokens `--kc-critical`, `--kc-attention`, `--kc-notice` (= danger/warning/info) and core
  `Severity` / `severityToken` for the academic components to come (alerts, timetable).
- Demo cards (Angular and React): «Etiquetas largas en barras horizontales (R1)», «Etiquetas cortas sin girar
  (R2)», «KPI plano, vacío y con enlace (R4·R10·R11)», «Embudo y medidor imprimibles (R5)», «Corte sin eje y
  meta a la izquierda (R6·R7)», «Horario por bloques con grupos de hora (R8)», «Dispersión ajustada al rango
  (R9)»; Playground switches for `labelRotation`, `categoryLabelLines` and `includeZero`.

### Changed

- Default texts no longer use the `→` glyph inside SVG `<text>` (Latin-1 safe PDFs).

### Breaking

- None.

## [0.26.0] - 2026-12-21

### Added

- **Scrollable category axis** (C20) on `kc-bar-chart` (vertical) and `kc-line-chart` / `BarChart`,
  `LineChart`: `scrollable` + `minBandPx` (40). When the categories do not fit, the drawing grows to
  `count × minBandPx` and scrolls sideways inside `[data-kc-part="scroll"]`; the value axis is a
  second, fixed SVG (`[data-kc-part="value-axis"]`) over the left edge. Grid, bars, points, goals,
  annotations and the partial hatch scroll with the categories; labels stay upright and complete.
  No visible scrollbar: fades (`--kc-scroll-fade-width`, `--kc-scroll-fade-color`) mark the side
  with hidden content; `scrollButtons` adds ‹ › (`texts.scrollPrevious` / `scrollNext`,
  `--kc-scroll-button-size`). `scrollStart` (`end`) is applied when the data changes.
- Interaction: drag with mouse or pen (a click after a drag does not emit `barClick`/`pointClick`),
  touch and Shift + wheel natively; keyboard on a focused bar/point: ← → category, PageUp/PageDown
  one viewport, Home/End. Tooltips stay inside the card.
- `visibleRangeChange` / `onVisibleRangeChange` `{ from, to }` (indexes of the first and last
  category in view).
- Print: `beforeprint` (and the `print` media query) drops `minBandPx`, so the whole axis prints as
  before; `showTable` lists every category.
- Core: `minBandPx` on `computeBarLayout` / `computeLineLayout`; `layout.scroll`
  `{ contentWidth, axisWidth, viewportWidth }` only when scrolling (`ScrollLayout`). Without it the
  layout is byte-for-byte the one of 0.25. 365 × 3 series lay out in < 20 ms.
- Styles: `kai-charts-core/styles/scroll.css` (in `all.css` and `kai-charts-react/styles.css`).

### Breaking

- None.

## [0.25.0] - 2026-12-21

### Added

- `kc-kpi-card` / `KpiCard` (C19.1): the spark area is a **vertical gradient** of the accent, from
  `--kc-kpi-spark-area-opacity` (0.22, top) to the new `--kc-kpi-spark-area-opacity-end` (0, bottom),
  with a unique `<linearGradient id="kc-grad-N">` per card. Equal tokens give the flat area of 0.23/0.24.

### Changed

- `layout="stacked"`: `--kc-kpi-stack-gap` (6px) now also separates the header (icon and title) from
  the value, so every row of the card has the same gap. `layout="side"` is untouched.

### Breaking

- None.

## [0.24.0] - 2026-12-17

### Added

- **Selection that can be dropped** (`kc-data-table` / `DataTable`, C18): a click on the selected
  row drops it (`toggleable`, default true), Esc drops it, Enter/Space on a focused row select it.
  New `selectionChange` / `onSelectionChange` with the next selection `{ key, row, keys, rows }`
  (0 or 1 entries): the app writes `key` back into `selectedKey`. The selected row carries
  `aria-description="Fila elegida"` (`KcTexts.selectedRow`; `clearSelection` is also available).
- **Charts as filters**: `selectedIndex: number | null` on `kc-bar-chart` (category),
  `kc-ranking-list` (item, input order) and `kc-ring-chart` (ring, arcs and legend). The selected
  one stays normal and the others take `kc-dim` (`--kc-dim-opacity`, 0.35). The component never
  changes the value: `selectedIndexChange` / `onSelectedIndexChange` sends the next one (a second
  click on the selected → `null`; Esc → `null`).
- **Maps**: `dimOthers` fades the regions that are not in `highlight` with the same token.

### Breaking

- None.

## [0.23.0] - 2026-12-17

### Added

- **KPI card `layout="stacked"`** (`kc-kpi-card` / `KpiCard`, C19): icon and title together
  (`data-kc-part="header"`), then value, mini trend, bar and notes, aligned with
  `align: 'start' | 'center'` (center by default); nothing truncates (title and notes wrap,
  `text-wrap: balance`). `layout="side"` (default) is unchanged.
- **`sparkArea`**: a shaded area under the mini trend, one shape per run of values (`null`
  cuts line and area), opacity `--kc-kpi-spark-area-opacity` (0.22). Core: `SparklineLayout.areas`.
- **`targetValue`**: the number behind a text `value` («36 de 38» → 36) for the bar against
  `target`; the bar stops at 100 % and the text turns into «+8% sobre la meta».
- **`reserveSlots`**: keeps the place of the mini trend and of the bar on cards without them
  (`data-kc-part="slot"`, no empty track), so numbers, lines, bars and notes line up in a row.
- **`metaSeparator`** (default « · »): in `stacked` the target text and `subtext` go on one line.
- `sparkWidth` / `sparkHeight` inputs; the svg uses `preserveAspectRatio="xMidYMid meet"`, so
  the dot stays round at any width. New tokens: `--kc-kpi-label-weight`, `--kc-kpi-value-weight`,
  `--kc-kpi-meta-line-height`, `--kc-kpi-stack-gap`, `--kc-kpi-header-gap`, `--kc-kpi-spark-stroke`,
  `--kc-kpi-spark-dot-radius`, `--kc-kpi-target-over-color`, `--kc-kpi-target-width`; in `stacked`
  the defaults are icon 36/18, label 15/600, value 30/700, meta 12/1.375, spark 200×32, bar 200.
- The host carries `role="group"` and `aria-label` = the title (the summary «Trámites: 928; 96%
  de la meta; tendencia en alza» stays when `spark`/`target` are given).
- Showcase: «Indicadores apilados y centrados (C19)» — the six Monitoreo cards in light and dark.

### Breaking

- None. (`aria-label` is now set on every KPI card — before, only with `spark`/`target`.)

## [0.22.0] - 2026-12-16

### Added

- **Selected row** (`kc-data-table` / `DataTable`): `selectedKey` (compared with the `rowKey`
  field, so it survives sorting, paging and search) or `isRowSelected(row, index)`. The row gets
  `aria-selected="true"`, `kc-data-table__row--selected`, the background `--kc-table-selected-bg`
  (default: 12 % of `--kc-color-1`) and a left mark `--kc-table-selected-mark` visible in dark
  mode. Single selection; the app owns the state (`rowClick` / `onRowClick` → `selectedKey`).
- **Progress column** (`type: 'progress'`): a bar from 0 to `progress.max` (a number or a row
  field), an optional warning tick (`progress.marker`: row field with the percent) and a tone per
  row (`progress.colorBy`: row field with `success`/`warning`/`danger`/`info`/`neutral`, or
  `tone`/`color`), with the number at the right. Sorting, totals and CSV use the number. Core:
  `DataTableProgress`, `DataTableCellProgress`; part `progress`; tokens `--kc-progress-height`,
  `--kc-progress-radius`, `--kc-progress-color`, `--kc-progress-marker`, `--kc-progress-min-width`.
- **Migration note 0.12 → 0.22** at the top of this file for apps that skip several minors.

### Breaking

- None.

## [0.21.1] - 2026-12-15

### Fixed

- Horizontal waterfall on a phone: a tooltip with a long step name no longer leaves the card. It
  opens to the right of the bar end when it fits, else to its left, else above the row inside the
  chart (`waterfallTooltip` estimates the box in the core).
- Horizontal waterfall on a phone: a name that does not fit two whole lines keeps two lines (the
  words that fit, then the rest cut at a word) instead of one cut line («Recepción y…»).
- Angular period picker: after another `value`, the range it had emitted, handed back again, kept
  the other value's chip; it now re-syncs like React.

### Demo

- The Vitrina has one page per component family (Indicadores, Mapas, Barras, Líneas, Listas y
  rankings, Anillos y medidores, Embudo/cascada/dispersión, Matriz, Calendario y período, Tablas,
  Reporte completo, Temas y textos) with every example of that family, a menu of all pages and
  «anterior / siguiente»; both headers link to the Angular and the React demo.

### Breaking

- None.

## [0.21.0] - 2026-12-15

### Added

- **Period picker: «Hoy», «Ayer», «Últimos 7 días», shortcuts and bounds** (C15). New presets
  `today`, `yesterday` and `last7` (texts `presetToday`, `presetYesterday`, `presetLast7`); the
  default chips do not change. `customPresets` adds chips of the app
  (`{ id, label, range: (today) => ({ from, to }) }`, e.g. «Toda la jornada»): they emit
  `preset: 'custom'` and their `shortcut` id. `min` / `max` keep chips, arrows and calendar days
  inside the data: a chip whose range is outside is disabled, ‹ › stop at the bounds and a calendar
  period cut by them is labelled by its days (`1–14 dic 2026`). Core: `periodChips`,
  `periodChipRange`, `periodStep`, `periodSelection`, `activePeriodChip`, `clampPeriod`,
  `PERIOD_RELATIVE_PRESETS`, `isRelativePreset`; `detectPeriodPreset` recognises the presets
  counted from today when it receives `today` (and the chips).
- **Month calendar `min` / `max`**: days outside are disabled (struck through, never emitted) and
  the month arrows stop at the months with a day inside. Core: `CalendarDayView.disabled`,
  `monthNavigation`.
- **Horizontal waterfall** (`orientation="horizontal"`, C16): one row per step with the full names
  at the left (one or two lines, never rotated), values at the end of each bar and the total in the
  last row. Core: `WaterfallLayout.horizontal`, `waterfallTooltip` (both renderers now build the
  waterfall tooltip from the core).
- **`tooltipRows` receives `index`** (C17): `({ title, rows, index }) => rows`, the category, step,
  item or point the tooltip describes, so two categories with the same title are told apart.
  Core: `TooltipState.index`, `TooltipRowsContext`.

### Changed

- Period picker: after ‹ ›, a chip counted from today («Últimos 30 días», «Hoy»…) is no longer
  shown pressed, because the range is not that one any more; the arrows keep moving by its length.
  Calendar chips (week, month…) stay pressed as before.

### Fixed

- Tooltip `tooltipTheme="light"`: without a `--kc-text` token its text took the white of the dark
  tooltip (white on white, e.g. on the maps); it now takes `--kc-text` or else the color of the
  chart. A spec rejects CSS-wide keywords as `var()` fallbacks of custom properties, the cause.
- Period picker: a host that writes back the emitted `{ from, to }` no longer resets the picker, so
  «Últimos 30 días» and «Últimos 90 días» stay pressed instead of turning into «Personalizado» with
  the calendars open. A `PeriodChange` handed back keeps its `preset` and `shortcut`.

### Breaking

- None.

## [0.20.0] - 2026-12-15

### Added

- **Heatmap** (`kc-heatmap` / `Heatmap`): a matrix of rows × columns, categorical (traffic lights
  with a symbol per category: `✓ ! – ·`), sequential or diverging (gradient with its legend);
  `rowGroups`, `details`, `today`, `partialFrom` (hatched), `counts` + `minCount` (hatched,
  `n = 2 (poca muestra)`), `rowSort`, `rowTotals` (`1 descuadre`) and `columnTotals`, `cellLabel`,
  `wrap`, `cellSize`, mirror table and `cellClick`. The label column sticks while the matrix
  scrolls; one tab stop with arrow keys that never leave the matrix. Core: `computeHeatmapLayout`,
  `moveHeatmapFocus`, `HEATMAP_SYMBOLS`; texts `lowCount`, `noData`, `todayLabel`, `countOf`;
  tokens `--kc-heatmap-*`.

### Breaking

- None.

## [0.19.0] - 2026-12-15

### Added

- **Scatter chart** (`kc-scatter-chart` / `ScatterChart`): one cloud per series with a shape per
  series (circle, square, triangle, diamond), numeric or ISO-date x, linear or logarithmic axes
  (values ≤ 0 excluded with a note), area-proportional sizes with a size legend, medians
  (`Mediana Ciudadano = 30 min`), reference lines, nearest-point tooltip with `y N más`, one tab
  stop with arrow keys, touch, legend toggles and a mirror table. Core: `computeScatterLayout`,
  `nearestScatterPoint`, `scatterTooltip`, `scatterX`, `median`, `logTicks`, `markerPath`
  (5 000 points in ~14 ms). Texts `xHeader`, `sizeHeader`, `moreNearby`, `medianLabel`,
  `excludedLogNote`; tokens `--kc-scatter-opacity`, `--kc-scatter-stroke`, `--kc-scatter-median`.
- **Templates / render props** (R13.3): Angular `ng-template` directives `kcCell="key"`,
  `kcHeader="key"`, `kcToolbar`, `kcEmpty`, `kcTooltip`, `kcLegendItem`, `kcCenter` with typed
  contexts (`KcCellContext`…, `ngTemplateContextGuard`); React `renderCell`, `renderHeader`,
  `toolbar`, `renderEmpty`, `renderTooltip`, `renderLegendItem`, `renderCenter`. The component
  keeps position, size, focus, keyboard, roles and the mirror table; a button or link inside a
  cell template keeps its click and `rowClick` is not emitted. Without a template the DOM is
  unchanged.
- **Formats in the consumer's hands** (R13.4): `tooltipRows` (`({ title, rows }) => rows`, same
  look as the library) on bars, lines, ring, funnel, waterfall, map and scatter; `legendFormat`
  (`(item, index) => string`) on bars, lines, scatter and ring; `valueFormat` on the month
  calendar totals. Core: `applyTooltipRows`, `TooltipRowsFn`, `LegendFormatFn`.
- **Core as public API** (R13.5): README section «Using the core without components» with one
  example per layout; the examples live in `packages/core/examples/` and run in CI with Node.
- **Shared tooltip** (`tooltipShared`, bars and lines): moving over the plot opens one tooltip for
  the nearest category with every series. Core: `nearestCategoryIndex`, `sharedCategoryTooltip`.
- **Mirror table**: projected cells end with «(proyectado)» (`forecastCellSuffix`); with
  `annotations` the table adds a «Nota» column (`annotationNotes`, `KcTexts.noteHeader`).
  `KcChartTable` / `ChartTable` take `cellSuffix`, `notes`, `notesHeader`.
- **Legend**: «Parcial» on lines is dashed with a hollow dot (`dashed-hollow`), a projection adds
  the informative item «Proyección» (`KcTexts.projectionLabel`, `dotted-hollow`,
  `forecastLegendItem`, `hasForecast`); a projected end label says «(proyectado)» (C2.1).
- **Theme**: `--kc-table-header-color`, `--kc-calendar-title-weight` (title `nowrap`).

### Fixed

- `annotationClick` / `onAnnotationClick` emitted the category index instead of the position of
  the note in `annotations` (C3.1). Now `index` is the first note of the flag
  (`AnnotationFlag.firstIndex`, `indices`).
- Flags are numbered per flag (1 to N) and the printed list repeats that number on every note; a
  grouped flag shows «×N» beside its number and takes the most serious tone (`mostSeriousTone`).

### Breaking

- None. `AnnotationFlag.text` now holds the flag number (it held the count for grouped flags) and
  `annotationListItems(...).number` repeats the flag number: both are display details, kept out of
  semver.

## [0.18.0] - 2026-12-15

### Added

- **Forecast and dashed series** (line chart): `ChartSeries.dash` (`solid` / `dashed` /
  `dotted`, also in the legend swatch) and `ChartSeries.forecastFrom`: the projected stretch is
  dotted with hollow points and a fainter area, the tooltip names the row `Proyectado`; works
  after a partial period. Core: `LineSeriesShape.dash/forecastD/forecastAreaD/forecastFrom`,
  `LinePoint.forecast`, `forecastRowName`.
- **Annotations** (bar and line charts): `annotations` (`{ category, label, detail?, tone? }`,
  by label or index) draw a thin line on the category and a numbered flag above the plot (one
  flag per category, the count when several notes coincide), with tooltip, keyboard access and
  `annotationClick` / `onAnnotationClick`; `showAnnotationList` prints the notes under the chart.
  Core: `layoutAnnotations`, `annotationListItems`, `BarLayout.categoryCenters`,
  `LineLayout.categoryCenters`, `annotationRoom`. Angular `g[kcAnnotations]` and
  `kc-annotation-list`; React `Annotations` and `AnnotationList`.
- **KPI mini trend and goal**: `spark` (`null` = gap, `sparkPartialLast` hollow last dot) and
  `target` (a thin bar capped at 100 % and `90% de la meta` / `+8% sobre la meta`, `targetLabel`),
  with an accessible name `Label: value; 90% de la meta; tendencia en alza`. Core:
  `computeSparkline`, `describeTarget`; texts `ofTarget`, `overTarget`, `trendUp`, `trendDown`,
  `trendFlat`.
- **Map color scales**: `colorScale` (`{ from, to }` mixed with `color-mix`, or an array of
  class colors), `scaleType` (`linear` / `steps` / `quantile`), `steps`, `legendFormat` and a
  stepped legend with one swatch per class; `legendPosition`, `emptyColor`, `borderColor`,
  `borderWidth` and `hoverStyle` (`darken` / `outline`). Core: `MapRegionView.fill`,
  `MapLegend.gradient/classes`, `mixColors`.
- **Calendar**: `cellSize`, `dayRadius`, `todayStyle` (`ring` / `filled`), `navStyle` (`filled`
  / `ghost`), `navSize`, `dotSize`, `titleSize`, `weekdaySize`, `legendPosition`, `showTotals`
  and their `--kc-calendar-*` tokens.
- **Tables** (`kc-ranking-table`, `kc-data-table`): `headerCase`, `headerSize`, `cellSize`,
  `zebra`, `boldValues` and the tokens `--kc-table-header-size`, `--kc-table-cell-size`,
  `--kc-table-zebra-bg`, `--kc-table-value-weight`.
- **Tooltip theme**: `tooltipTheme` (`dark` / `light`) on every chart with a tooltip and the
  theme key `KcTheme.tooltipTheme`.
- Demos: block «Explicar el número» (forecast against the goal, annotated days, KPI with trend
  and goal) and three more cards in «Temas» (calendar, stepped map scale, zebra table).

### Pending

- The mirror table does not mark projected cells nor carries the «Nota» column yet; the
  Playground panel «Tema» comes in the next version.

## [0.17.0] - 2026-12-15

### Breaking

- `data-kc-part` is a space-separated list now (like `part`): fixed table cells read
  `data-kc-part="cell sticky-cell"` instead of `sticky-cell`. Select with
  `[data-kc-part~="sticky-cell"]`.

### Added

- **Theme**: `provideKaiCharts({ theme })` / `<KaiChartsProvider config={{ theme }}>` with a
  `KcTheme` object or the preset `'soft'`: style keys (and `tokens`, any other `--kc-*` token)
  become the public tokens on every root, plus defaults for `showGrid`, `showValueAxis`,
  `barRadius`, `fill`, `barFill` and the legend inputs. New tokens `--kc-tick-color`, `--kc-grid-dash`, `--kc-axis-width`,
  `--kc-line-shadow`, `--kc-area-opacity`, `--kc-legend-marker-size`, `--kc-legend-gap`,
  `--kc-tooltip-radius`, `--kc-tooltip-padding`, `--kc-font-weight-strong`,
  `--kc-table-header-bg`, `--kc-table-row-hover`. Core: `KcTheme`, `KC_THEME_SOFT`, `KC_THEMES`,
  `resolveTheme`, `mergeTheme`, `themeStyle`, `themeCss`, `inputTokens`; Angular `KcThemed`.
- **Stable parts**: `data-kc-part` on every piece of every component and `data-kc-column` on table
  cells; `KC_PARTS` / `kcParts` in the core, checked by a test per component in both renderers.
- **Gauge**: `kc-gauge-chart` / `GaugeChart` (`value`, `min`, `max`, `sweep` 180 / 240, `bands`
  with labels, `target`, `caption`, `valueText`, `thickness`, `maxSizePx`, `showTable`,
  `gaugeClick`), `role="meter"`; tokens `--kc-gauge-track`, `--kc-gauge-thickness`,
  `--kc-gauge-value-size`. Core: `computeGaugeLayout`, `gaugeBandOf`, `gaugePercentFormatter` and
  the shared arc geometry (`polarPoint`, `arcPath`, `arcLength`, `arcSweep`, `valueAngle`).
- **Data table**: `searchable`, `searchKeys`, `search` / `searchChange`, `highlightMatches`;
  `DataTableColumn.bar` and `toneFor`. Core: `normalizeSearchText`, `filterDataTableRows`,
  `highlightDataTableText`.
- **KPI**: `variant="compact"`, `iconCircleSize`, `iconSize`, `accentSurface`, `labelSize`,
  `valueSize`, `metaSize`, `truncate`; tokens `--kc-kpi-gap`, `--kc-kpi-label-color`,
  `--kc-kpi-value-color`, `--kc-kpi-meta-color`.
- **Lists**: `trackHeight`, `trackRadius`, `labelSize`, `valueSize`, `sublabelSize`, `rowGapPx`,
  `dividers`, `valueColor`; rankings also `rankStyle` (`circle` / `plain` / `none`), `rankSize`,
  `rankFirstColor`, `rankColor`, `rankSurface`. Tokens `--kc-list-label-weight`,
  `--kc-list-value-weight`, `--kc-rank-font-size`, `--kc-rank-border`, `--kc-rank-first-text`; the
  rank tokens also style the ranks of `kc-ranking-table`.
- **Ring**: `startAngle` / `endAngle` (partial rings crop their drawing and keep a larger hole for
  the center text), `trackColor`,
  `trackOpacity`, `lineCap`, `centerLabelSize`, `centerValueSize`, `centerValueColor`,
  `legendPosition` (`bottom` / `right` / `none`); token `--kc-ring-label-color`.
- **Texts**: `searchPlaceholder`, `searchLabel`, `searchResults`, `noResults`, `clearSearch`,
  `totalFiltered`, `totalAll`, `pageRangeFiltered`, `aboveMax`, `belowMin`.
- Showcase blocks «Temas» and «Medidor», the search card and playground options for every new
  input, plus a «Medidor» sandbox.

### Changed

- The ring track is drawn with `color-mix(… 14%, transparent)` instead of `stroke-opacity: 0.14`
  (same look) and follows `--kc-ring-track` and the theme `--kc-track`.

### Fixed

- Angular: a token bound from an input (`tickFontSize`, `valueFontSize`, `gradient`, the KPI
  `color`) no longer clears the same token written in the element's `style` when the input is not
  set.

## [0.16.0] - 2026-12-14

From this version on every release lists **Breaking** changes, even when there are none:
inputs, `KcTexts` keys, tokens, `data-kc-part` names and core layouts follow semver; in 0.x a
removal or rename goes under «Breaking» with its replacement, announced one minor version before
with a development-mode warning.

### Breaking

- None.

### Added

- **Measured fonts**: the bar, line and funnel charts lay out with the font size they are drawn
  with (`--kc-font-size`, `--kc-tick-font-size`, `--kc-value-font-size`) and the real box height of
  their value labels; `tickFontSize` / `valueFontSize` inputs; `--kc-legend-font-size` and
  `--kc-tooltip-font-size`. Core: `fonts.ts`, `valueFontSize` and `valueLineHeight` options.
- `endLabel: 'auto'` on the line chart (`both` when it fits in 30 % of the width, else `value`).
- **Legend**: `legendPosition` (`top` / `bottom` / `none`), `legendAlign` and `legendMarker`
  (`square` / `circle` / `line`) on the bar and line charts.
- **Data table**: `stickyColumns` (fixed first columns in the header, rows and totals, with
  `--kc-table-sticky-shadow` and `data-kc-part="sticky-cell"`); `exportPreset` (`excel-es`),
  `exportDelimiter`, `exportDecimal`, `exportMode="event"` and `exportRequest` /
  `onExportRequest`. Core: `dataTableCsv(…, options)`, `dataTableExportEvent`,
  `resolveStickyColumns`, `stickyColumnOffsets`.
- **Texts**: `KcTexts` / `KC_TEXTS` with every text of the library; `provideKaiCharts({ texts })`
  and `<KaiChartsProvider config={{ texts }}>` change them app-wide (partial dictionaries, nested
  providers). Core: `mergeTexts`, `mergeConfig`, `periodPresetLabel`; text parameters in
  `periodError`, `periodLabel`, `funnelTooltipRows`, `partialTooltipRow`, `bandTooltipRow`,
  `barTooltip`.
- Showcase cards and playground options for every new input; the npm release runs from GitHub
  Actions with trusted publishing (OIDC).

### Changed

- End labels that collide are spread by the measured height of their box (16 px with the default
  font) instead of 14 px: their boxes no longer cross.

## [0.15.0] - 2026-12-14

### Added

- **Bars in px**: `barThicknessPx` (fixed thickness of each bar or stack, capped to its band),
  `barMinThicknessPx` / `barMaxThicknessPx` (bounds of the ratio), `barGapPx` (space between
  grouped bars) and `categoryGapRatio` (the complement of `barWidth`) on `kc-bar-chart` /
  `BarChart` and in `computeBarLayout`.
- **Gradient bars**: `fill="gradient"` and `gradient` (`along` / `across`, opacities) on the bar
  chart and per series (`ChartSeries.fill` / `gradient`), one `linearGradient` per chart and series
  with unique ids (`BarLayout.gradients`, `BarShape.gradient`).
- **Gradient lists**: `barFill="gradient"` and `gradient` on `kc-ranking-list` /
  `RankingList` and `kc-progress-list` / `ProgressList`.
- Showcase block «Tu estilo, sin CSS propio» and playground options for every new input.

## [0.14.0] - 2026-12-14

### Added

- **Partial period** — `partialFrom` / `partialLabel` on `kc-bar-chart` / `BarChart` and
  `kc-line-chart` / `LineChart`: from that category on (e.g. today at 14:00) bars are hatched with
  a thin border and the line stretch is dashed with hollow points; the legend adds «Parcial», the
  tooltip adds `Estado = Parcial · corte 14:00` and the mirror table marks the category. Values,
  axes, goal lines and markers do not change.
- **Goal per item** — `target` on `RankingItem` and `ProgressItem` (a thin mark; the scale includes
  it) and `projected` on `ProgressItem` (a lighter stretch up to the expected close);
  `targetLabel` / `projectedLabel` inputs; the row aria label reads the goal.
- Core: `partial.ts` (`PARTIAL_LABEL`, `PARTIAL_PATTERN`, `resolvePartialFrom`,
  `partialLegendItem`, `partialTooltipRow`, `partialCategories`), `BarRect.partial`,
  `BarLayout.partialPattern`, `LinePoint.partial`, `LineSeriesView.partialD`, `lineSegments`,
  `edgeTooltipPlacement`, `LegendItem.info` and the `hatch` / `dashed` swatches, goal fields in
  `RankingRowView` and `ProgressRowView`, `ProgressOptions`.
- Showcase block «Al corte y contra la meta» and playground options for every new input.

### Changed

- **Tooltips near the edges**: on vertical bars and lines the bubble of the first and last
  categories (the outer 20 % of the chart) opens to the side, like the maps', so it stays inside
  the card on a phone. The rest open on top as before.

## [0.13.0] - 2026-12-14

### Added

- `endLabel` (`'value' | 'name' | 'both'`) on `kc-line-chart` / `LineChart`: the end labels can
  say the series name, so a small card does without a legend.
- `wrap`, `minWidth` and `maxWidth` on `DataTableColumn`: long text in several lines without
  pushing the table out of its card (rows aligned to the top).
- `datum` in `MapRegionClickEvent` (national and state maps): the consumer's own object, with its
  catalog id; `emptyLegendFormat` for the grey legend swatch.
- Core: `spreadPositions`, `withoutNegativeZero`, `measureLabel`, `splitLines`, `truncateAtWord`,
  `mapEmptyLegendText`, `MapModel.empty`, `LineLayout.endGuides`, waterfall step kind `zero`.
- Showcase block «Lectura confiable» and playground options for every new input.

### Changed

- **End labels never overlap**: close values are spread apart (in their order, inside the plot),
  with a guide when a label moves more than 4 px; the lowest are left out when not all fit.
- **Never «-0»**: every formatter (and the data table, its totals and CSV) prints `0`.
- **Waterfall**: a step of 0 is a neutral line in the total color (`kc-waterfall__bar--zero`)
  labelled «0» instead of a 1 px «up» bar; step names that do not fit go in two lines before
  rotating and are never cut inside a word.
- **Map legend**: the grey swatch now counts the regions WITHOUT data («Sin datos: 19 de 26»); it
  used to print the regions with data («Sin datos · 7/26»). It is hidden when every region has
  data.

## [0.12.0] - 2026-12-14

### Added

- **Goal lines** — `referenceLines` on `kc-bar-chart` / `BarChart` and `kc-line-chart` /
  `LineChart`: a dashed, labelled line across the plot («Meta: 120»); the value axis includes it
  and the mirror table lists it.
- **Reference band** on `kc-line-chart` / `LineChart`: `reference` (a series ± tolerance as a
  translucent band), `highlightOutside`, `consecutiveAlert` and the `outsideChange` /
  `onOutsideChange` event with the categories outside.
- **Percentile marks** — `markers` on `kc-bar-chart` / `BarChart` (e.g. p90 over a median bar),
  `tick` or `diamond`, on the bar scale, in the legend, the tooltip and the mirror table.
- `axisFormat` on `kc-waterfall-chart` / `WaterfallChart`.
- `currencyLabels` on `kc-data-table` / `DataTable` (`{ VES: 'Bs' }`).
- Period presets `last30` / `last90` («Últimos 30/90 días»), opt-in through `presets`.
- Showcase cards «Meta por jornada», «Minutos por etapa: mediana y p90», «Actas por día (90
  días)» and «Distancia GPS frente a la tabulada»; playground options for every new input.

### Changed

- Dense category axes draw one label of every N (no overlap) when even rotated labels would not
  fit, e.g. 90 days; tooltips and tables keep every category.
- The funnel splits a text that does not fit below its bar into two lines (`label` /
  `value · share`) instead of cutting the share.

## [0.11.0] - 2026-12-11

### Added

- **Funnel chart** — `kc-funnel-chart` / `FunnelChart`: one bar per step, width proportional to
  the largest value (steps may go up), `Step · value · % of the first` inside the bar or below
  it on narrow screens, the change between steps (`−4.500 · −4,5%`, `+12.000 · +26,1%`),
  tooltip with `Del inicio` / `Del anterior`, keyboard, mirror table, loading and empty states.
- `formats` on the mirror table (`kc-chart-table` / `ChartTable`): one formatter per column.
- Showcase block «Procesos»: the funnel and the axes of two charts at phone width.
- Playground sandbox «Embudo» in both demos.

## [0.10.0] - 2026-12-11

### Added

- **Axes that fit small screens** — bottom category labels that do not fit their band rotate −35°
  in bar, line and waterfall charts (no more «ago 2…» on a phone), and long names of horizontal
  bar charts wrap into two lines («Sala / Resolutoria»). The full name stays in `<title>`.
- `axisFormat` on `kc-bar-chart` / `BarChart` and `kc-line-chart` / `LineChart`: a format for the
  value-axis ticks only (e.g. compact amounts); bars, tooltips and the table keep `valueFormat`.
- `colorBySign` on `kc-bar-chart` / `BarChart`: gains in `--kc-positive`, losses in
  `--kc-negative`.
- `variant="card"` on `kc-kpi-card` / `KpiCard`: the card frame (border, surface, padding) comes
  with the component.
- Core: `fitBottomLabels`, `wrapLabel`, `visibleTickIndexes`, `LABEL_ANGLE`, `SIGN_COLORS`;
  `AxisTick.rotate` and `AxisTick.lines`.

### Changed

- Value-axis tick labels that would overlap keep one of every N (grid lines stay).
- Any icon projected into the KPI circle (an `<svg>` or an icon component) is sized by
  `--kc-kpi-icon-size` (22 px), not only a direct `<svg>` child.
- Stacked bars with negative values are documented and tested (negatives stack downwards).

### Fixed

- A category name that measured exactly its room lost its last character («1.ª transcripció…»),
  also on wide screens, because of floating-point noise in the margins.
- Both demos fit a 390 px phone: showcase cards and the playground no longer overflow the screen.

## [0.9.0] - 2026-12-11

### Added

- **Data table** — `kc-data-table` / `DataTable`, an accounting grid built by
  `buildDataTableModel` of the core. Column types `text`, `number`, `money` (currency per row via
  `currencyKey` or per column via `currency`, `Intl` with the configured locale), `percent`
  (values in percentage points: `12.5` → `12,50%`), `date` (ISO `YYYY-MM-DD`, no UTC shift) and
  `badge` (`badgeColors`: tone names or any CSS color). Totals row over every row (not only the
  page; `totals: 'auto' | Record | null`), with `—` and the title «Monedas mixtas» when a money
  column mixes currencies. Sort asc → desc → input order with missing values last, paging
  (`pageSize`, `pageChange`), sticky header and totals, dense mode, row click (click / Enter /
  Space) and CSV export (`exportFileName`; UTF-8 with BOM, RFC 4180, the sort on screen and every
  page). Core helpers `nextDataTableSort`, `sortDataTableRows`, `formatDataTableCell`,
  `dataTableCsv`.
- **Waterfall chart** — `kc-waterfall-chart` / `WaterfallChart`, built by
  `computeWaterfallLayout`. Totals (by default the first and the last step, `totalIndexes`) stand
  on the axis; the other steps float from the running total with connectors between them (dashed
  across a missing step). `null` steps are a focusable «sin dato» label, never a bar of 0.
  Signed value labels, `currency` (whole units), `colors` per kind, tooltip with the value and the
  running total (`waterfallTooltipRows`), mirror table and `stepClick`.
- **Period picker** — `kc-period-picker` / `PeriodPicker`: presets `week`, `fortnight`
  (`fortnightStartDays`, default 1–15 / 16–end), `month`, `quarter`, `year` and `custom`, ‹ ›
  navigation, human label (`Sem 42`, `1–15 oct 2026`, `Oct 2026`, `T4 2026`, `2026`) and a custom
  range on two month calendars. Emits `valueChange({ from, to, preset })` only for valid ranges
  (`to >= from`, at most `maxRangeDays`, default 366). Core helpers `periodRange`, `shiftPeriod`,
  `periodLabel`, `detectPeriodPreset`, `periodError`, `periodDays`, `currentPeriod`, `isoWeek`.
- Month calendar: `range` input / prop (`{ from, to }`) draws a band with
  `kc-calendar__day--in-range`, `--range-start` and `--range-end`; core `buildMonthGrid` gains the
  `range` option and the `inRange` / `rangeStart` / `rangeEnd` day flags.
- Tokens `--kc-positive` and `--kc-negative` (default `--kc-success` / `--kc-danger`) for signed
  amounts.
- Demos: «Reportes» block with the «Reporte de operaciones» card (period → waterfall → table) and
  three playground sandboxes (`datatable`, `waterfall`, `period`).

## [0.8.0] - 2026-11-23

### Added

- **Official catalog names.** `resolveRegionId` (and therefore `normalizeRegionId`,
  `hasStateMap`, `loadStateMap` and the `state` / `highlight` / data `id` inputs of both map
  components) now understands region names as electoral-registry style catalogs write them:
  prefixes (`EDO. MIRANDA`, `EDO.NVA.ESPARTA`, `DTTO. FEDERAL`, `MP. BARUTA`), regime words
  (`MP. BLVNO LIBERTADOR`), abbreviations and initials (`MP. A JOSE DE SUCRE`, `MP. FCO DE
MIRANDA`), surnames and truncations (`MP. INFANTE`, `MP. ARISTIDES BASTID`), parentheses and
  renamed municipalities (`MP. ANGOSTURA DEL ORINOCO` → Heres). Deterministic: exact match →
  exact match without prefixes → unique word-prefix match; ambiguity returns `undefined`.
- `regionFromCode(code, 'cne' | 'ine')` → `{ level, stateId, regionId }` for 2-digit state and
  4-digit municipality codes, with the tables `CNE_STATE_CODES`, `CNE_MUNICIPALITY_CODES`,
  `INE_STATE_CODES`, `INE_MUNICIPALITY_CODES` (335 municipalities each). The schemes never mix:
  `13` is Miranda for the CNE and Lara for the INE.
- `cleanRegionName(input, level?, geometry?)`: display name without prefixes or abbreviations
  (`EDO.NVA.ESPARTA` → `Nueva Esparta`; with the state map, the official municipality name).

## [0.7.0] - 2026-11-09

### Changed

- **Bar corners.** Each bar is now a `<path class="kc-bar">` built by the core (`barPath`) and
  `barRadius` rounds **only the far end** of the bar — the end away from the baseline. The base
  on the baseline and, in stacked charts, every seam between segments are straight lines, so a
  stack reads as one bar instead of a pile of rounded blocks (the previous "grow the segment
  behind the rounded one" trick left visible notches at the seams). Only the outermost segment
  on each side of a stack is rounded; the radius is clamped to half the thickness and to the
  segment length. Both renderers, same path.
- `BarShape.rx` → `BarShape.radius` (effective radius) + `BarShape.d` (the path).

### Removed

- `roundStackTop` input/prop/option: a stack's far end is always rounded when `barRadius > 0`.

## [0.6.0] - 2026-11-04

### Added

- **State map** (`kc-state-map` / `StateMap`): the Venezuela map one level down — one state
  filled in **municipality by municipality**. 26 maps (24 states incl. Guayana Esequiba, Distrito
  Capital, Dependencias Federales), 335 municipalities with official names, INE codes and seats;
  Guayana Esequiba and Dependencias Federales are single-region maps (no municipal division).
  Each state is a lazy chunk (2–46 KB) loaded with `loadStateMap(state)` the first time it is
  shown (skeleton meanwhile; `geometry` prop for a preloaded, synchronous render); unknown states
  render an empty state (`unknownStateText`). Props on top of the Venezuela map's: `state`,
  `geometry`, `showSeats`, `regionHeader`, `unknownStateText`; `regionClick` carries the INE
  `code`. Core: `loadStateMap`, `hasStateMap`, `STATE_MAPS`, `VENEZUELA_MAP`, `RegionMapGeometry`,
  `resolveRegionId(geometry, input)`, `projectPoint`, `municipalityCount`, `mapTooltipRows`;
  `buildMapModel` takes `options.geometry` and returns `model.capital`.
- **Tooltip rows read `Name = value`** in every chart: a 3-column grid (swatch · name · `= value`)
  with names and values aligned across rows — pure CSS, same DOM.
- Venezuela map tooltip rows: `Ciudadanos = 5.260` · `Capital = Maracaibo` · `Municipios = 21`
  (`municipalitiesHeader`, `''` hides it); the `Capital` row no longer depends on `showCapitals`
  (which now only governs the dots).
- Showcase: card "Municipios por estado" with a state picker, drill-down from the national map
  and the same self-filling arrival; Playground sandbox `state` (`#/playground/state`).

### Changed

- Geometry generators share `scripts/geo-lib.mjs`; the national map's geometry is byte-identical.
- Municipality polygons: OCHA Common Operational Dataset for Venezuela (INE boundaries, via
  geoBoundaries gbHumanitarian, CC BY 3.0 IGO); names, INE codes and seats: GeoNames (CC BY 4.0).

## [0.5.0] - 2026-10-30

### Changed

- **Venezuela map: Guayana Esequiba is a regular state.** The map now has 26 regions: the former
  "Zona en Reclamación" (hatched, dashed, non-interactive) is gone and Guayana Esequiba is drawn,
  filled, focused, listed in the mirror table and counted in the legend exactly like every other
  state, as Venezuelan law establishes. Its id is `VE-GE` (it has no ISO 3166-2 code);
  `normalizeRegionId` also accepts `Guayana Esequiba`, `Esequibo` and the old `VE-ZR`.
- **Uniform state borders.** Every region shares one border style (same color and width, never
  dashed); hovering a state darkens its fill (`filter: brightness(0.9)`) instead of thickening its
  outline. Only the explicit `highlight` input and the keyboard focus ring change the stroke.
- **Translucent tooltip.** `.kc-tooltip` is drawn at 82 % opacity with a 3 px backdrop blur so
  the chart underneath stays visible; `--kc-tooltip-opacity: 1` restores a solid tooltip.
- Showcase maps start empty (all grey) and fill in by themselves state by state with a
  deterministic arrival sequence; "Simular" replays it from empty.

### Removed

- `showClaimZone` / `claimZoneLabel` inputs (Angular and React), `VENEZUELA_CLAIM_ZONE` export,
  the `.kc-map__claim`, `.kc-map__hatch-*` and `.kc-map__claim-label` classes and the
  `--kc-map-claim` / `--kc-map-hover` tokens. The map region id `VE-ZR` is replaced by `VE-GE`
  (still accepted by `normalizeRegionId`).

## [0.4.0] - 2026-10-30

### Added

- **Playground v2** in both demos: `#/playground/<chart>` with a picker and one sandbox per
  component (bar, line, ring, KPI, progress, ranking, table, calendar, map) — editable data
  (matrix or rows editor), every option, live events and a generated code snippet to copy.
- **Month calendar** — `kc-month-calendar` / `MonthCalendar`: 6-week grid with event dots per
  kind (tone colors), today/selected states, controlled month navigation (`monthChange`),
  `dayClick`, legend with per-kind totals of the visible month, footer text, locale-aware weekday
  labels (`weekStartsOn`).
- **Ranking table** — `kc-ranking-table` / `RankingTable`: rank badge, label + sublabel,
  numeric columns with per-column formats and an optional bar, controlled sorting from the
  headers (`sortChange`), `limit`, `activeId`, `rowClick`, caption, loading/empty states.
- Venezuela map: state capitals drawn as small dots in every state (`showCapitals`, default on)
  with the capital name as a second tooltip row (`capitalHeader`); edge-aware tooltip placement
  (`mapTooltipPlacement`) so bubbles over Zulia or Delta Amacuro stay inside the chart.
- Core: `buildMonthGrid`/`shiftMonth`/`monthTitle`/`weekdayLabels`, `buildTableModel`,
  `capital` on `MapRegionGeometry` and `capitalPoint` on `MapRegionView`; `TooltipRow.color` is
  optional (rows without swatch); `month-calendar.css`, `ranking-table.css`.
- Demos: "Calendario de jornadas" and "Ranking de eficiencia por unidad móvil" cards; the
  showcase map now shows capitals instead of sample markers and no highlighted outline.

### Changed

- Highlighted map regions use a 1.5 px outline (was 2 px).

## [0.3.0] - 2026-10-30

### Added

- **Venezuela map** — `kc-venezuela-map` / `VenezuelaMap`: choropleth of the 25 regions that fills
  in as data arrives (grey without data, fill opacity proportional to the value), ids by ISO code
  or name, markers by lat/lng, legend min → max with filled/total counter, highlight outline,
  tooltip, region/marker click events, labels, mirror table, Zona en Reclamación hatched by
  default. Geometry generated from Natural Earth (public domain) with shared borders
  (`packages/core/scripts/build-venezuela-map.mjs`) and shipped inside `kai-charts-core`.
- **Line chart** — `kc-line-chart` / `LineChart`: one or many series, monotone cubic curve
  (`curve="smooth"`, default) or straight segments, optional area, gaps on `null`, value axis with
  or without zero (`includeZero`), end-value labels, legend toggling, tooltip per category,
  `pointClick`, mirror table, loading/empty states.
- **Ring chart** — `kc-ring-chart` / `RingChart`: concentric progress rings with center label,
  value and trend chip, legend with figures, tooltip, `ringClick`.
- Bar chart: `barWidth`, `showValueAxis`, `showCategoryAxis` and `roundStackTop` inputs (thin
  bars with rounded stack ends, axis-less look).
- Core: `computeLineLayout`, `linePath`, `computeRingLayout`, `categoryTooltip`,
  `niceDomain(..., includeZero)`; `--kc-surface` token; `line-chart.css`, `ring-chart.css`,
  `venezuela-map.css`.
- Demos: "Mapa" block with a data-arrival simulation, line and ring cards, new bar options on the
  sync card.

### Fixed

- KPI loading skeleton was invisible (transparent `currentColor` background) and laid out inline.
- Angular `kc-chart-table` accepts `emptyText` for empty cells (parity with React).

## [0.2.0] - 2026-10-30

### Added

- **KPI card** — `kc-kpi-card` / `KpiCard`: label, formatted value (number or string), subtext,
  trend chip (`describeTrend`, `invertTrend` for "down is good" metrics), projected icon
  (`kcIcon` directive / `icon` prop), accent color, loading skeleton.
- **Progress list** — `kc-progress-list` / `ProgressList`: rows with a bar, traffic-light tone
  decided by the presenter (`success`/`warning`/`danger`/`info`), caption, `role="progressbar"`,
  `itemClick`.
- **Ranking list** — `kc-ranking-list` / `RankingList`: sorted Top-N with rank badge, sublabel,
  proportional bar, `itemClick` with the original item.
- Core: `toneColor`, `describeTrend`, `buildProgressRows`, `buildRankingRows`; semantic tokens
  `--kc-success/--kc-warning/--kc-danger/--kc-info`; `trend.css`, `kpi-card.css`,
  `progress-list.css`, `ranking-list.css`.
- `docs/contract.md`: the DOM/props/tests contract shared by both renderers.
- Demos reorganised in blocks (Indicadores / Barras / Listas) with the dashboard sample data.

## [0.1.0] - 2026-10-29

### Added

- `kai-charts-core`: framework-agnostic layouts (`computeBarLayout`), nice tick scales,
  `Intl`-based value formatting, `--kc-*` palette tokens with `currentColor` fallbacks, bar chart
  helpers (empty detection, legend state, tooltip model) and the shared `.kc-` stylesheets.
- `kai-charts` (Angular): `kc-bar-chart` — vertical/horizontal orientation, grouped/stacked
  series, value labels, grid, zero baseline with negative values, legend with series toggling,
  accessible tooltip (focusable bars with `aria-label`), `barClick` output, mirror table
  (`showTable`), loading and empty states; `provideKaiCharts()` global config (locale `es-VE`).
- `kai-charts-react`: `BarChart`, `Legend`, `Tooltip`, `ChartTable`, `ChartState`,
  `KaiChartsProvider`/`useKaiChartsConfig`, `useContainerWidth`; same DOM, CSS and props as the
  Angular package; styles via `kai-charts-react/styles.css`.
- Demos: Angular (`packages/angular/projects/demo`) and React (`packages/react-demo`), each with
  a showcase of civil-registry style datasets, theme switcher, state toggles and a playground with an editable
  data panel that generates the component code.
- Landing page (`site/`) and GitHub Actions: CI, GitHub Pages deploy of landing + both demos,
  manual npm publish.
- Workspace: pnpm monorepo, Angular 22 CLI + ng-packagr, Vite 8, Vitest, Prettier (100 columns),
  MIT license.
