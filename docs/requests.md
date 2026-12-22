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
