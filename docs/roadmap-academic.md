# Academic pack — requirements from SCA (0.27 →)

> **Status (2026-12-23):** shipped. §5 extensions in 0.27, AlertList 0.28, Timetable 0.29, PensumGrid 0.30,
> CohortMatrix 0.31. See `CHANGELOG.md` and `docs/contract.md`.

What an academic control system (SCA: students, sections, grades, attendance, schedules, sanctions)
needs beyond the components shipped in 0.26. Same rules as `roadmap-reporting.md`: every component
exists in both renderers with the same inputs, DOM, `.kc-*` classes and tokens; layouts, scales and
formatting live once in `kai-charts-core`; `null` means "no data"; the DOM contract goes in
`docs/contract.md` before the renderers are written. Small API fixes already filed as R1–R10 live in
`requests.md`; this file is the **new components** and the **structural extensions**.

Data source assumed everywhere: the SCA backend already returns one DTO per screen
(`GET /api/dashboard/statistics`: `summary.alerts`, `schedules.heatmap`, `schedules.conflicts`,
`performance.riskScatter`, `summary.cohortFunnel`…). What follows is what is **missing**.

Status: proposed 2026-12-22 · consumers: SCA (React), JEMA Central (Angular, reuses §1 and §2).

---

## 0. Cross-cutting rules (apply to everything new)

| Rule                                                                                       | Why                                                                                                  |
| ------------------------------------------------------------------------------------------ | ---------------------------------------------------------------------------------------------------- |
| Everything clickable emits `{ datum, index }`                                              | SCA uses charts as filters (bar → student list filtered); the consumer must not re-derive the key.   |
| Empty state inside the component (`emptyText`)                                             | "0 of 8,881 classes closed" must read as _no data yet_, not as 0 %. Today SCA wraps a custom box.    |
| Severity tokens `--kc-critical`, `--kc-attention`, `--kc-notice`                           | Alerts, conflicts and risk use the same three levels in SCA and JEMA. Defaults: danger/warning/info. |
| Print-safe: value, caption and target drawn **inside** the `<svg>` when `printable` is set | PDF exports rasterise the SVG only (R5 for the gauge; same for KPI sparks and funnels).              |
| `locale` `es-VE`, Latin‑1 safe labels for PDF                                              | jsPDF core fonts have no `→`; components should not emit glyphs outside Latin‑1 in text nodes.       |

---

## 1. `kc-alert-list` / `AlertList` — prioritised alert feed (PRIORITY 1)

Built ad hoc in **both** consumers today (JEMA Central "Alertas de hoy", SCA "Alertas de hoy").
The backend already sends it ordered:

```json
"alerts": [
  { "id": "art118", "severity": "critical", "title": "Alumnos en causal Art. 118 sin propuesta",
    "why": "Reprobaron la misma materia 3 veces y nadie ha propuesto la sanción",
    "who": "Coordinación · Candidatos a sanción", "count": 28,
    "route": "/dashboard/students-admin?regulatoryStatus=Suspension&sanction118=none" }
]
```

### Inputs

| Input        | Type                                                                    | Default                   | Description                                                                        |
| ------------ | ----------------------------------------------------------------------- | ------------------------- | ---------------------------------------------------------------------------------- |
| `items`      | `AlertItem[]` (`id, severity, title, why?, who?, count?, href?, meta?`) | `[]`                      | Already sorted by the backend; the component does not re-sort unless `sort` is set |
| `sort`       | `'none' \| 'severity'`                                                  | `'none'`                  |                                                                                    |
| `severities` | `Record<Severity, { label, token }>`                                    | critical/attention/notice | Labels and colour tokens                                                           |
| `limit`      | `number \| null`                                                        | `null`                    | Show N and "ver todas (M)"                                                         |
| `emptyText`  | `string`                                                                | `'Sin alertas'`           |                                                                                    |
| `onSelect`   | `(item) => void`                                                        | —                         | Fired on click/Enter when there is no `href`                                       |

### Behaviour

- `<ul>` of `<li>` with a 4 px left border in the severity token, a severity icon slot, title, _why_
  (muted), _who acts_ (small caps) and the count as a badge; the whole row is a link when `href` is
  set (router-agnostic: the consumer passes `renderLink`).
- Keyboard: rows are focusable; Enter activates.
- CSV export like the other lists (`title, severity, count, who`).

---

## 2. `kc-timetable` / `Timetable` — weekly schedule grid (PRIORITY 2)

A heatmap is an approximation for schedules (SCA today: days × 61 blocks). The real view is a
week grid where each class is a block spanning its real start–end time, with overlaps highlighted.

```json
"timetable": {
  "days": ["Lun", "Mar", "Mié", "Jue", "Vie", "Sáb"],
  "range": { "start": "07:00", "end": "21:00", "stepMinutes": 30 },
  "events": [
    { "id": 2758, "day": 0, "start": "08:30", "end": "10:00", "title": "MAT-21225 · 02S-2410-D1",
      "subtitle": "Prof. Suárez · CSCH-142 (T)", "group": "Nocturno", "conflict": true }
  ]
}
```

### Inputs

| Input          | Type                              | Default          | Description                                                                              |
| -------------- | --------------------------------- | ---------------- | ---------------------------------------------------------------------------------------- |
| `days`         | `string[]`                        | Mon–Sat          |                                                                                          |
| `range`        | `{ start, end, stepMinutes }`     | 07:00–21:00 / 30 | Vertical scale                                                                           |
| `events`       | `TimetableEvent[]`                | `[]`             | `day` index, `start`/`end` `HH:mm`, `title`, `subtitle?`, `group?`, `conflict?`, `meta?` |
| `colorBy`      | `'group' \| 'conflict' \| 'none'` | `'group'`        | Categorical palette by `group`; conflicts get `--kc-critical` outline                    |
| `density`      | `'comfortable' \| 'compact'`      | responsive       | Compact on < 640 px: one day per screen with a day switcher                              |
| `onEventClick` | `(event) => void`                 | —                |                                                                                          |
| `nowLine`      | `boolean`                         | `false`          | Current time marker (professor "today" view)                                             |

### Behaviour

- Overlapping events in the same day split the column width (2 → 50 % each, 3 → 33 %); the
  overlapping pair is outlined in the critical token and the tooltip says "Choque con …".
- Tooltip: title, subtitle, start–end, duration.
- Empty day column keeps its header; `emptyText` when there are no events at all.
- Export: CSV of events and `printable` (labels inside the SVG).

Replaces in SCA: the heatmap in "Horarios y espacios" (kept for occupancy density), the conflicts
table detail, and the professor's "Clases de hoy" list.

---

## 3. `kc-pensum-grid` / `PensumGrid` — curriculum status map (PRIORITY 3)

The student's progress through the study plan: semesters as columns, subjects as tiles, each tile
with a status. The most-asked "chart" in an academic system and not expressible with bars or rings.

```json
"pensum": {
  "semesters": ["1.er", "2.º", "3.er", "…", "10.º"],
  "subjects": [
    { "code": "MAT-21215", "name": "Matemática I", "semester": 0, "credits": 4,
      "status": "approved", "grade": 15, "prerequisites": [] },
    { "code": "MAT-21225", "name": "Matemática II", "semester": 1, "credits": 4,
      "status": "failed", "attempts": 2, "prerequisites": ["MAT-21215"] }
  ]
}
```

### Inputs

| Input            | Type                               | Default  | Description                                                                          |
| ---------------- | ---------------------------------- | -------- | ------------------------------------------------------------------------------------ |
| `semesters`      | `string[]`                         | `[]`     | Column headers                                                                       |
| `subjects`       | `PensumSubject[]`                  | `[]`     | `status`: `approved \| in-progress \| failed \| pending \| blocked \| exempt`        |
| `statusStyles`   | `Record<Status, { label, token }>` | defaults | approved=success, in-progress=primary, failed=danger, pending=muted, blocked=hatched |
| `showCredits`    | `boolean`                          | `true`   | "4 UC" on the tile and a per-column total                                            |
| `highlightPath`  | `string \| null`                   | `null`   | Code whose prerequisite chain is highlighted on hover/click                          |
| `onSubjectClick` | `(subject) => void`                | —        |                                                                                      |

### Behaviour

- Fixed tile size per column; columns scroll horizontally on small screens with the current
  semester centred.
- Hovering a tile dims everything that is not on its prerequisite chain (`highlightPath`).
- Column footer: credits approved / credits of the semester.
- Legend of statuses; tooltip with grade, attempts and prerequisites.

Used in SCA: student "Mi avance" (replaces `progress-by-semester` bars), coordinator record page.

---

## 4. `kc-cohort-matrix` / `CohortMatrix` — retention triangle (PRIORITY 4)

Rows = entry cohort, columns = periods since entry, cell = % of the cohort still enrolled (or
regular, or graduated). It is a `Heatmap` preset with: triangular layout (upper-right empty by
construction, not "no data"), row header with cohort size, `%` cell format, and a sequential scale
anchored at 100 %. Ship as `preset="cohort"` on `Heatmap` plus R8 `columnGroups`, or as its own
component if the triangular layout does not fit the heatmap core.

---

## 5. Extensions to existing components

| Component           | Extension                                                                                          | Filed as |
| ------------------- | -------------------------------------------------------------------------------------------------- | -------- |
| `KpiCard`           | `emptyText` keeping icon/label/`reserveSlots`; `variant="plain"` to nest in a host card            | R10, R4  |
| `GaugeChart`        | `valueInSvg` / `renderValue` for PDF export                                                        | R5       |
| `LineChart`         | end labels vs. reference-line label collision; `partialFrom` band when the category axis is hidden | R7, R6   |
| `ScatterChart`      | `includeZero` like `LineChart`; `shapeBy` (status) in addition to `colorBy` (cohort)               | R9, new  |
| `Heatmap`           | `columnGroups` (61 half-hour blocks grouped by hour)                                               | R8       |
| `BarChart`          | category label width / two lines (horizontal); `labelRotation: 'auto' \| 0`                        | R1, R2   |
| `KaiChartsProvider` | `theme: { light, dark }` following `.dark`                                                         | R3       |
| `FunnelChart`       | `printable` (step labels inside the SVG with paint-order) — SCA's PDF rasteriser lost them         | new      |
| `ProgressList`      | `expectedAtCut` marker label per item (today one `targetLabel` for the list)                       | new      |

---

## 6. Already covered by the current components (SCA 1.7.0)

| SCA view                   | Components used today                                                                                |
| -------------------------- | ---------------------------------------------------------------------------------------------------- |
| Inicio (today panel)       | `KpiCard` stacked (spark, target), `AlertList` (ad hoc → §1)                                         |
| Estadísticas · Resumen     | `KpiCard`, `ProgressList` (target at cut), `FunnelChart` ×2, `LineChart` multi-series (reference 10) |
| Estadísticas · Población   | `BarChart` (click → filter), `RingChart` (click → filter), `BarChart` + `LineChart` (`partialFrom`)  |
| Estadísticas · Rendimiento | `BarChart` horizontal (reference line), `GaugeChart`, `ScatterChart` (click → sheet), `RankingList`  |
| Estadísticas · Horarios    | `Heatmap` (→ §2 `Timetable` for the real grid), `RankingList` ×2                                     |
| Estadísticas · Sedes       | `VenezuelaMap` (`colorScale`, `dimOthers`), `StateMap`                                               |

---

## 7. Build order

1. `AlertList` → used by two consumers on day one; removes two ad hoc implementations.
2. `Timetable` → the schedules tab becomes a real timetable; conflicts stop being a table.
3. §5 extensions (R1–R10 + `printable`) → unblock PDF parity and dark mode.
4. `PensumGrid` → student and record views.
5. `CohortMatrix` preset.

Each one: core (layout / scale / format) + Angular + React + tests + section in `docs/contract.md`

- README row + demo card. The SCA bumps `kai-charts-react` and replaces its ad hoc pieces in the
  same release (one commit per component, verified with the screenshots in `C:/sca-build/shots_*`).
