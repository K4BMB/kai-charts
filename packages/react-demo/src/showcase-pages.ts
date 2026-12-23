/**
 * Showcase pages («Vitrina por páginas» in docs/contract.md): one page per component family, in
 * menu order, with the React components it shows and the titles of its cards in render order.
 * «Indicadores» is the KPI grid, the only card without a title of its own.
 */
const PAGES = [
  {
    id: 'indicadores',
    title: 'Indicadores',
    components: ['KpiCard'],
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
    components: ['VenezuelaMap', 'StateMap'],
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
    components: ['BarChart'],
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
    components: ['LineChart'],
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
    components: ['RankingList', 'ProgressList', 'RankingTable'],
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
    components: ['RingChart', 'GaugeChart'],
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
    components: ['FunnelChart', 'WaterfallChart', 'ScatterChart'],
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
    components: ['Heatmap'],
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
    components: ['PeriodPicker', 'MonthCalendar'],
    cards: ['Hoy, ayer y un atajo propio', 'Calendario de jornadas', 'Calendario a tu medida'],
  },
  {
    id: 'academico',
    title: 'Académico',
    components: ['AlertList', 'Timetable', 'PensumGrid', 'CohortMatrix'],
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
    components: ['DataTable'],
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
    components: ['PeriodPicker', 'WaterfallChart', 'DataTable'],
    cards: ['Reporte de operaciones'],
  },
  {
    id: 'estilo',
    title: 'Temas y textos',
    components: ['KaiChartsProvider'],
    cards: [
      'Tema por defecto',
      'Preset «soft» en una línea',
      'Tu marca solo con tokens y partes',
      'Personalizada',
      'Los textos de tu app, en un solo lugar',
    ],
  },
] as const satisfies readonly {
  id: string;
  title: string;
  components: readonly string[];
  cards: readonly string[];
}[];

/** Id of a showcase page: the `<page>` of `#/vitrina/<page>`. */
export type ShowcasePageId = (typeof PAGES)[number]['id'];

export interface ShowcasePage {
  readonly id: ShowcasePageId;
  /** Menu, pager and page title. */
  readonly title: string;
  /** React components the page shows, for its «Componentes:» lead. */
  readonly components: readonly string[];
  /** Card titles in render order; their count is the badge of the menu link. */
  readonly cards: readonly string[];
}

export const SHOWCASE_PAGES: readonly ShowcasePage[] = PAGES;

/** First page: what `#/`, `#/vitrina` and an unknown page show. */
export const DEFAULT_PAGE: ShowcasePageId = 'indicadores';

const PAGE_IDS: ReadonlySet<string> = new Set(SHOWCASE_PAGES.map((page) => page.id));

export function isShowcasePage(value: string | undefined): value is ShowcasePageId {
  return value !== undefined && PAGE_IDS.has(value);
}

/** Page for the `<page>` segment of `#/vitrina/<page>`: missing or unknown → `indicadores`. */
export function normalizePage(id?: string): ShowcasePageId {
  return isShowcasePage(id) ? id : DEFAULT_PAGE;
}
