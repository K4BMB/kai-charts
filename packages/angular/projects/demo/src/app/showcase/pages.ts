/**
 * Pages of the Vitrina (docs/contract.md, «Showcase pages»): one page per component family, in
 * this order, with the titles of their cards in the order they are drawn. «Indicadores» (first
 * card of the first page) is the KPI grid, which has no card title of its own.
 */
export const SHOWCASE_PAGES = [
  {
    id: 'indicadores',
    title: 'Indicadores',
    components: ['kc-kpi-card'],
    cards: [
      'Indicadores',
      'Indicador con tendencia y meta',
      'Indicadores apilados y centrados (C19)',
      'Indicador compacto',
      'KPI plano, vacío y con enlace (R4·R10·R11)',
    ],
  },
  {
    id: 'mapas',
    title: 'Mapas',
    components: ['kc-venezuela-map', 'kc-state-map'],
    cards: [
      'Ciudadanos atendidos por estado',
      'Municipios por estado',
      'Clic con tu propio dato',
      'Mapa con escala por tramos',
    ],
  },
  {
    id: 'barras',
    title: 'Barras',
    components: ['kc-bar-chart'],
    cards: [
      'Trámites por tipo',
      'Trámites por día',
      'Estado de sincronización',
      'Rango de edad',
      'Variación mensual',
      'Jornada sin trámites aún',
      'Ejes en pantallas pequeñas',
      'Minutos por etapa: mediana y p90',
      'Qué pasó ese día',
      'Columnas de 28 px con degradado',
      'Leyenda arriba, con círculos',
      'Muchos días: desplazable (C20)',
      'Etiquetas largas en barras horizontales (R1)',
      'Etiquetas cortas sin girar (R2)',
    ],
  },
  {
    id: 'lineas',
    title: 'Líneas',
    components: ['kc-line-chart'],
    cards: [
      'Ciudadanos atendidos por jornada',
      'Meta por jornada',
      'Hoy, al corte',
      'Acumulado contra la meta',
      'Actas por día (90 días)',
      'Distancia GPS frente a la tabulada',
      'Valores finales que no se pisan',
      'Valores finales según el ancho',
      'Letra de 13 px sin encimarse',
      'Dos lunes en la misma línea',
      'Muchos días en línea: desplazable (C20)',
      'Corte sin eje y meta a la izquierda (R6·R7)',
    ],
  },
  {
    id: 'listas',
    title: 'Listas y rankings',
    components: ['kc-ranking-list', 'kc-progress-list', 'kc-ranking-table'],
    cards: [
      'Ranking de eficiencia por unidad móvil',
      'Tabla con cebra y cifras en negrita',
      'Densidad de atención por región',
      'Ciudadanos atendidos por estado',
      'Rendimiento por jornada contra la meta',
      'Avance de las jornadas en curso',
      'Barras de lista de claro a intenso',
      'Listas a tu medida',
    ],
  },
  {
    id: 'anillos',
    title: 'Anillos y medidores',
    components: ['kc-ring-chart', 'kc-gauge-chart'],
    cards: [
      'Atención nacional',
      'Anillo: pista, extremos y medio anillo',
      'Precisión de la carga',
      'Dos en una fila del teléfono',
      'Embudo y medidor imprimibles (R5)',
    ],
  },
  {
    id: 'procesos',
    title: 'Embudo, cascada y dispersión',
    components: ['kc-funnel-chart', 'kc-waterfall-chart', 'kc-scatter-chart'],
    cards: [
      'Actas por etapa',
      'Cuadre: de lo registrado a lo que cuenta',
      'Cómo se suma el tiempo',
      'Tiempos de respuesta',
      'Dispersión ajustada al rango (R9)',
      'Dispersión: color por cohorte, forma por estado (§5)',
    ],
  },
  {
    id: 'matriz',
    title: 'Matriz',
    components: ['kc-heatmap'],
    cards: [
      'Cuadre diario',
      'Trámites por hora',
      'Actas devueltas por oficina',
      'Horario por bloques con grupos de hora (R8)',
    ],
  },
  {
    id: 'fechas',
    title: 'Calendario y período',
    components: ['kc-period-picker', 'kc-month-calendar'],
    cards: ['Hoy, ayer y un atajo propio', 'Calendario de jornadas', 'Calendario a tu medida'],
  },
  {
    id: 'academico',
    title: 'Académico',
    components: ['kc-alert-list', 'kc-timetable', 'kc-pensum-grid', 'kc-cohort-matrix'],
    cards: [
      'Alertas de hoy (SCA)',
      'Horario semanal con choques (SCA)',
      'Pensum con prelaciones (SCA)',
      'Retención por cohorte (SCA)',
    ],
  },
  {
    id: 'tablas',
    title: 'Tablas',
    components: ['kc-data-table'],
    cards: [
      'Diccionario de indicadores',
      'Nombre fijo al deslizar',
      'El botón de la tabla, tu propio archivo',
      'Buscar una oficina y ver su avance',
      'Elegir una oficina y quitarla (C18)',
    ],
  },
  {
    id: 'reporte',
    title: 'Reporte completo',
    components: ['kc-period-picker', 'kc-waterfall-chart', 'kc-data-table'],
    cards: ['Reporte de operaciones'],
  },
  {
    id: 'estilo',
    title: 'Temas y textos',
    components: ['provideKaiCharts'],
    cards: [
      'Tema por defecto',
      'Preset «soft» en una línea',
      'Tu marca solo con tokens y partes',
      'Personalizada',
      'Los textos de tu app, en un solo lugar',
    ],
  },
] as const satisfies readonly ShowcasePage[];

/** One page of the Vitrina. */
export interface ShowcasePage {
  readonly id: string;
  readonly title: string;
  readonly components: readonly string[];
  readonly cards: readonly string[];
}

export type ShowcasePageId = (typeof SHOWCASE_PAGES)[number]['id'];

/** The page shown when the URL names none or an unknown one. */
export const FIRST_PAGE: ShowcasePageId = 'indicadores';

/** Route param → page id: an unknown or missing id falls back to the first page. */
export function normalizePage(id: string | undefined): ShowcasePageId {
  return SHOWCASE_PAGES.find((page) => page.id === id)?.id ?? FIRST_PAGE;
}
