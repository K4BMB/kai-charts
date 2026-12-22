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
