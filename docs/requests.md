# Requests from consumer apps

One entry per request, with the app, the version where it was seen and the smallest API that would solve it.
Resolved entries move to `CHANGELOG.md`.

## SCA (UNEFA academic dashboard) — seen on 0.26.0, 2026-12-22

### R1. Horizontal bar chart: category label width / two lines

`BarChart orientation="horizontal"` truncates long category labels at a fixed width. In a 1366 px card both
«Ingeniería de Sistemas (Diurno)» and «Ingeniería de Sistemas (Nocturno)» render as «Ingeniería de Sist…», so two
different bars read the same. The waterfall already splits long step names in two lines (0.13).
Proposed: `categoryLabelWidth?: number | 'auto'` (share of the card reserved for labels) and/or `categoryLabelLines?: 1 | 2`
reusing core `splitLines`/`truncateAtWord`; default unchanged.

### R2. Category axis: do not rotate short labels that fit

Since 0.10/0.16 the bottom labels rotate −35°/45° when they would overlap. On 0.26 the rotation also applies to short
labels that fit horizontally at 1366 px («'10»…«'26» in the cohorts chart, «2-2022» in the approval chart), which is
harder to read than the 0.6 layout. Proposed: `labelRotation?: 'auto' | 0 | 35 | 45` with `'auto'` = rotate only when
the measured width (core `measureLabel`) exceeds the band; default `'auto'`.

### R3. Theme: dark-mode tokens cannot follow the `.dark` class

`KaiChartsProvider config={{ theme }}` writes the tokens as inline `style` on every chart root, so a theme given once
cannot change with the app's `.dark` class: the SCA still keeps `--kc-tooltip-bg`, `--kc-tooltip-text`, `--kc-map-empty`
and `--kc-map-border` in `index.css` under `.dark`. Proposed: `theme: { light: KcTheme, dark: KcTheme }` with
`darkSelector?: string` (default `.dark`, also `prefers-color-scheme`) emitted as a `<style>` rule instead of inline tokens;
or `themeCss(theme, selector)` documented as the way to print both.

### R4. `KpiCard` inside an app card: no `variant="plain"` / `unstyled`

The SCA keeps its own card frame (`.card`: radius, border, dark surface) around every KPI. Nesting `KpiCard` adds a second
border/surface (`kc-kpi` background and shadow) that must be cleared with CSS on the consumer side. Proposed:
`variant="plain"` (no surface, border or shadow; keeps layout, icon, spark, target and the `aria-label`).

### R5. `GaugeChart`: value label inside the SVG for print

The gauge's value, caption and target text are HTML (`.kc-gauge__value`…), like the ring center, so the serialized `<svg>`
of a PDF shows the arc without its number and the app adds a table under it. Proposed: `valueInSvg?: boolean` (default
false) or a `renderValue` hook that draws `<text>` nodes, so a single `<svg>` export is self-describing.

### R6. `partialFrom` on `LineChart` with one hidden category axis

In the SCA «Aprobación por período» the stacked bars carry the category axis and the % line below hides it
(`showCategoryAxis={false}`); with the same `partialFrom` the line shows the hollow point and «En curso» in its legend but the
hatch of the partial band is only visible on the bars. Proposed: when `showCategoryAxis={false}` still draw the partial band
background (`kc-partial-band`) so both charts read the same cut; and a `partialLegend?: boolean` to hide the duplicated
legend entry in a paired chart.

### R7. `LineChart`: end labels (`endLabel="name"`) collide with a `referenceLines` label at the right edge

In the SCA «Tendencia del promedio por cohorte» (8 series, `showEndValues endLabel="name"`, `referenceLines=[{ value: 10, label: 'Mínimo aprobatorio' }]`)
the reference text «Mínimo aprobatorio: 10,00» is anchored at the right end of the plot, exactly where the stacked end labels of the
lowest series land («2-2026» overlaps the number). End labels avoid each other (0.2x) but not the reference label. Proposed: include
the reference-line texts in the end-label collision pass, or a `referenceLabelAnchor?: 'start' | 'end'` (default `end`) so the consumer can
move the text to the left edge when `showEndValues` is on.

### R8. `Heatmap`: group columns by start hour (`columnGroups`) for 61 time blocks

The SCA schedules heatmap has 6 days × 61 distinct «HH:mm–HH:mm» blocks (several blocks share the start hour: 07:00–07:45, 07:00–08:30,
07:00–09:15…). The matrix scrolls sideways fine, but there is no way to show a second header row that groups the columns («07:00», «07:45»…)
the way `rowGroups` does for rows. Proposed: `columnGroups?: readonly { label: string; columns: number }[]` rendered as a top header band
(sticky with the column labels), mirroring `rowGroups`.

### R9. `ScatterChart`: `yDomain` is the only way to drop an empty 0–10 band; a `includeZero` like `LineChart` would be simpler

With 796 points whose `y` (index 10–20) never goes under 10, the default axis starts at 0 and the cloud squashes into the top half. The SCA
computes `yDomain={[floor(min)-1, 20]}` by hand. Proposed: `includeZero?: boolean` (default `true`) as in `LineChart`, so `false` zooms into
the data range without the consumer reimplementing the domain.

### R10. `KpiCard` «empty» state: show the label/icon with a text instead of a value

The SCA KPI «Asistencia registrada» must read «Sin clases cerradas en este período» instead of «0 %» when `held = 0`. `KpiCard` has
`loading` but no empty state, so the app draws its own header (icon circle + label) next to an `EmptyState`. Proposed: `emptyText?: string`
(or `empty?: boolean` + `renderEmpty`) that keeps the icon, label and `reserveSlots` layout and prints the text where the value goes.

### R11. `KpiCard`: link/action slot at the bottom («Ver detalle →»)

The SCA home tiles are shortcuts: every KPI ends with a link to the module that explains the figure (`/dashboard/students-admin?hasPhoto=false`).
`KpiCard` has no footer/link slot, so the app wraps it in its own `.card` and appends a `<Link>` under it (`KpiTile.tsx`), which breaks the
`reserveSlots` alignment when only some tiles have a link. Proposed: `href?: string` + `linkLabel?: string` (or a `footer?: ReactNode` slot)
rendered inside the card, below the spark/target row, with `reserveSlots` also reserving that line.
