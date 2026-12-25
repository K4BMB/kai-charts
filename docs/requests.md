# Requests from consumer apps

One entry per request, with the app, the version where it was seen and the smallest API that would solve it.
Resolved entries move to `CHANGELOG.md`.

## SCA (UNEFA academic dashboard)

R1–R11 (seen on 0.26.0, 2026-12-22) are resolved in **0.27.0** — see `CHANGELOG.md` and
`docs/contract.md` («Academic extensions»). Next: the components of `docs/roadmap-academic.md`
(AlertList 0.28, Timetable 0.29, PensumGrid 0.30 and CohortMatrix 0.31 shipped — the roadmap is complete).

### R12 · `ScatterChart includeZero={false}` baja el eje por debajo de 0 (visto en 0.31.0, 2026-12-23)
- Caso: «Riesgo académico» del SCA (`x` = UC aprobadas 0–400, `y` = índice 0–20, un alumno en `y = 0`). Con
  `includeZero={false}` el dominio queda en `y: −5…25` y `x: −50…400`: rellena un paso de tick entero por
  extremo y no se detiene en 0 aunque todos los datos sean ≥ 0, así que la nube (10–18) ocupa menos eje que con
  el `yDomain` manual (`[9, 20]`) que se quería quitar.
- API mínima: con `includeZero={false}`, no pasar de 0 en un extremo cuando ningún dato lo cruza (acotar el
  relleno al signo de los datos), y rellenar medio paso en lugar de uno; o `domainPadding` por eje
  (`{ x?: number; y?: number }`, fracción del rango) y `includeZero` por eje (`{ x: true, y: false }`).

### R13 · `labelRotation={0}` en `LineChart` dibuja los rótulos pegados (visto en 0.31.0, 2026-12-23)
- Caso: «Inscritos por período» (línea, 8 categorías «1-2023»…«2-2026», ancho de dibujo ≈ 430 px): con
  `labelRotation={0}` los rótulos se pintan rectos y tocándose («1-20232-20231-2024…»), sin partir ni ralear.
  `BarChart` con los mismos datos sí ralea (pinta 4 de 8), como dice el contrato.
- API mínima: en `LineChart` aplicar la misma regla que en `BarChart` (dos líneas si se puede, si no uno de
  cada N con el hueco mínimo de `visibleTickIndexes`), y en ambos contar un hueco mínimo (~8 px) entre rótulos
  rectos antes de darlos por «caben».

### R14 · `FunnelChart printable` oscurece el rótulo del primer paso (visto en 0.31.0, 2026-12-23)
- Caso: `.kc-funnel__label--svg` fija `fill: var(--kc-text)` después de `.kc-funnel__text--inside`
  (`fill: var(--kc-on-color)`), con la misma especificidad: el rótulo que va DENTRO de la barra pasa de blanco a
  texto oscuro con halo blanco sobre el azul, en pantalla y en el SVG serializado.
- API mínima: que `--svg` no pise el `fill` de `--inside` (halo en el color de la barra o sin halo dentro de
  la barra), de modo que `printable` solo cambie los rótulos de fuera.

### R15 · `Timetable` con `event.color`: la leyenda de grupos ignora el color explícito (visto en 0.31.0, 2026-12-25)
- Caso: Inicio del docente del SCA, cada bloque lleva `color` según el estado de su asistencia (verde cerrada,
  azul abierta, gris sin asistencia) y `group` con el mismo texto. `colorOf` honra `event.color`, pero `groups`
  (la leyenda) se construye con la paleta automática por orden de aparición: el bloque sale gris y la leyenda
  «Sin asistencia» sale azul. Rodeo actual en el SCA: `colorBy="none"` y la explicación de colores en la línea gris.
- API mínima: cuando todos los eventos de un grupo comparten `color`, usar ese color en el swatch de la leyenda
  (o aceptar `groupColors: Record<string, string>` como ya hace `ScatterChart shapeBy`).

### R16 · `LineChart scrollable` sin `showEndValues`: el último rótulo del eje y la etiqueta de la línea de referencia salen cortados (visto en 0.31.0, 2026-12-25)
- Caso: «Promedio por período» de Mi avance del SCA (`scrollable`, `minBandPx={56}`, `showValues`/`showEndValues` false,
  `referenceLines` con rótulo «Mínimo aprobatorio: 10»), a 390 px. El último punto cae en el borde derecho de `contentWidth`
  (los puntos de la línea van de borde a borde, no al centro de cada banda) y `.kc-scroll` recorta: «1-26» se ve a medias y
  el rótulo de la referencia, anclado al final, queda bajo el fade. Con `showEndValues` (Inscritos por período) sí hay margen
  derecho y no pasa; en barras verticales tampoco (las bandas centran el rótulo). Sin scroll el `<svg>` desborda visible y
  el rótulo se ve. Sin rodeo en el SCA: se deja como está.
- API mínima: en modo scroll reservar a la derecha media banda (o el ancho del último rótulo / del rótulo de la referencia)
  igual que hace `showEndValues`, para que el último rótulo y `referenceLines` queden dentro del viewport al llegar al final.
- Relacionado: en el par «Aprobación por período» (línea del % con `showEndValues` y `referenceLines` «Meta»), la regla R7 mueve
  el rótulo de la referencia a `start` porque choca con el valor final; con `scrollable` y `scrollStart` 'end' ese `start`
  queda fuera del viewport y la meta no se ve hasta desplazar. En modo scroll convendría anclarla al borde visible.
