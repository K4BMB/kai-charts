import { TestBed } from '@angular/core/testing';
import {
  Router,
  provideRouter,
  withComponentInputBinding,
  withHashLocation,
} from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { App } from './app';
import { routes } from './app.routes';
import { Playground } from './playground/playground';
import { SHOWCASE_PAGES } from './showcase/pages';

/** The real routes, configured as in app.config.ts. */
const ROUTER = provideRouter(routes, withHashLocation(), withComponentInputBinding());

/** Opens the Vitrina at `url` through the real routes; `go` navigates the same instance. */
async function openShowcase(url = '/vitrina/indicadores') {
  TestBed.configureTestingModule({ providers: [ROUTER] });
  const harness = await RouterTestingHarness.create(url);
  await harness.fixture.whenStable();
  const compiled = harness.fixture.nativeElement as HTMLElement;
  const router = TestBed.inject(Router);
  const go = async (path: string) => {
    if (router.url !== path) await harness.navigateByUrl(path);
    await harness.fixture.whenStable();
  };
  /** Visits every page in order and stacks a copy of its cards in one element. */
  const everyPage = async () => {
    const all = document.createElement('div');
    for (const { id } of SHOWCASE_PAGES) {
      await go(`/vitrina/${id}`);
      all.append(compiled.querySelector('.block__cards')!.cloneNode(true));
    }
    return all;
  };
  return { harness, compiled, router, go, everyPage };
}

/** Card titles in order; the KPI grid (no title of its own) counts as «Indicadores». */
function cardTitles(root: ParentNode): string[] {
  return Array.from(root.querySelectorAll('.kpis, section.card > h2')).map((el) =>
    el.classList.contains('kpis') ? 'Indicadores' : (el.textContent?.trim() ?? ''),
  );
}

/** The first card with this title. */
function card(root: ParentNode, title: string): HTMLElement {
  const heading = Array.from(root.querySelectorAll('section.card > h2')).find(
    (h) => h.textContent?.trim() === title,
  );
  if (!heading) throw new Error(`No card «${title}»`);
  return heading.parentElement!;
}

const text = (el: Element | null | undefined) => el?.textContent?.replace(/\s+/g, ' ').trim();

describe('App', () => {
  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [App],
      providers: [ROUTER],
    }).compileComponents();
  });

  afterEach(() => vi.restoreAllMocks());

  it('renders the header with both sections and both demos', async () => {
    const fixture = TestBed.createComponent(App);
    await fixture.whenStable();
    const compiled = fixture.nativeElement as HTMLElement;
    expect(compiled.querySelector('h1')?.textContent).toContain('kai-charts');
    expect(compiled.querySelectorAll('nav a')).toHaveLength(5);
  });

  it('shows «Demo Angular» as the current demo and «Demo React» as a link', async () => {
    vi.spyOn(window, 'scrollTo').mockImplementation(() => undefined);
    const fixture = TestBed.createComponent(App);
    await TestBed.inject(Router).navigateByUrl('/vitrina/mapas');
    await fixture.whenStable();
    const compiled = fixture.nativeElement as HTMLElement;
    const links = Array.from(compiled.querySelectorAll<HTMLAnchorElement>('.nav a'));
    expect(links.map((a) => text(a))).toEqual([
      'Vitrina',
      'Playground',
      'Demo Angular',
      'Demo React',
      'GitHub',
    ]);
    const [vitrina, playground, angular, react] = links;
    expect(angular.getAttribute('aria-current')).toBe('true');
    expect(angular.classList).toContain('current');
    expect(angular.classList).not.toContain('active');
    expect(angular.getAttribute('href')).toBe('#/vitrina/indicadores');
    expect(react.getAttribute('href')).toBe('../react/');
    expect(react.hasAttribute('aria-current')).toBe(false);
    expect(compiled.querySelectorAll('.nav [aria-current]')).toHaveLength(1);
    // Vitrina is active on every page of the Vitrina, Playground is not.
    expect(vitrina.classList).toContain('active');
    expect(playground.classList).not.toContain('active');
  });
});

describe('Showcase', () => {
  beforeEach(() => {
    // jsdom does not scroll: a page change calls `window.scrollTo({ top: 0 })`.
    vi.spyOn(window, 'scrollTo').mockImplementation(() => undefined);
  });

  afterEach(() => vi.restoreAllMocks());

  it('renders every showcase chart across the thirteen pages', async () => {
    const { everyPage } = await openShowcase();
    const compiled = await everyPage();
    expect(cardTitles(compiled)).toEqual(SHOWCASE_PAGES.flatMap((p) => p.cards));
    expect(compiled.querySelectorAll('kc-kpi-card')).toHaveLength(26);
    expect(compiled.querySelectorAll('kc-kpi-card .kc-kpi__icon svg')).toHaveLength(24);
    expect(compiled.querySelectorAll('kc-kpi-card .kc-trend')).toHaveLength(14);
    expect(compiled.querySelectorAll('kc-kpi-card.kc-kpi--compact.kc-kpi--truncate')).toHaveLength(
      3,
    );
    // «Mapas»: the arrival map, the catalog map and the map with bins.
    expect(compiled.querySelectorAll('kc-venezuela-map')).toHaveLength(3);
    const arrivalMap = compiled.querySelectorAll('kc-venezuela-map')[0];
    expect(compiled.querySelectorAll('kc-state-map')).toHaveLength(1);
    expect(arrivalMap.querySelectorAll('.kc-map__region')).toHaveLength(26);
    // Showcase map: capitals in every state, no mobile-unit markers and no highlighted outline.
    expect(arrivalMap.querySelectorAll('.kc-map__capital')).toHaveLength(24);
    expect(arrivalMap.querySelectorAll('.kc-map__marker')).toHaveLength(0);
    expect(compiled.querySelector('.kc-map__region--highlighted')).toBeNull();
    expect(compiled.querySelectorAll('kc-bar-chart')).toHaveLength(24);
    // «Tu estilo»: one gradient for the 28 px columns, one gradient list.
    expect(compiled.querySelectorAll('linearGradient.kc-bar-gradient')).toHaveLength(3);
    expect(compiled.querySelectorAll('kc-ranking-list.kc-ranking--gradient')).toHaveLength(2);
    // «Hoy, al corte»: only the bar of 14 dic is hatched, its line stretch dashed and hollow.
    // + the stacked pair of «Corte sin eje» (R6): two hatched bars, one dashed stretch and point.
    expect(compiled.querySelectorAll('path.kc-bar--partial')).toHaveLength(4);
    expect(compiled.querySelectorAll('path.kc-bar__hatch')).toHaveLength(4);
    expect(compiled.querySelectorAll('path.kc-line--partial')).toHaveLength(2);
    expect(compiled.querySelectorAll('circle.kc-point--partial')).toHaveLength(2);
    // «Hoy, al corte» and the rate line both carry the hatched band behind the partial category.
    expect(compiled.querySelectorAll('kc-line-chart rect.kc-partial-band')).toHaveLength(2);
    // Goals: 3 ranking marks, 3 progress marks and 2 projected stretches (C has none).
    expect(compiled.querySelectorAll('.kc-ranking__target')).toHaveLength(3);
    expect(compiled.querySelectorAll('.kc-progress__target')).toHaveLength(3);
    expect(compiled.querySelectorAll('.kc-progress__projected')).toHaveLength(2);
    expect(compiled.querySelectorAll('kc-funnel-chart rect.kc-funnel__bar')).toHaveLength(11);
    expect(compiled.querySelectorAll('.phone-frame kc-bar-chart')).toHaveLength(2);
    expect(compiled.querySelectorAll('.kc-legend--top.kc-legend--marker-circle')).toHaveLength(3);
    expect(compiled.querySelectorAll('.phone-frame kc-line-chart')).toHaveLength(1);
    expect(compiled.querySelectorAll('path.kc-bar').length).toBeGreaterThan(50);
    expect(compiled.querySelectorAll('kc-line-chart')).toHaveLength(16);
    // 2 lines in «Ciudadanos atendidos», 1 in the goal card, 1 in the 90 days, 2 in the GPS card,
    // 3 in the end-labels card, 1 + its dashed stretch in «Hoy, al corte», + 0.27: the rate line
    // with its dashed stretch and the eight cohorts of «Corte sin eje y meta a la izquierda».
    expect(compiled.querySelectorAll('kc-line-chart path.kc-line')).toHaveLength(39);
    expect(compiled.querySelectorAll('.kc-reference')).toHaveLength(5);
    expect(compiled.querySelectorAll('kc-line-chart .kc-line__band')).toHaveLength(1);
    expect(
      compiled.querySelectorAll('kc-line-chart .kc-point--outside').length,
    ).toBeGreaterThanOrEqual(4);
    expect(compiled.querySelectorAll('kc-line-chart path.kc-area')).toHaveLength(5);
    expect(compiled.querySelectorAll('kc-progress-list')).toHaveLength(3);
    expect(compiled.querySelectorAll('li.kc-progress__item')).toHaveLength(11);
    expect(compiled.querySelectorAll('kc-ranking-list')).toHaveLength(7);
    expect(compiled.querySelectorAll('li.kc-ranking__item')).toHaveLength(30);
    expect(compiled.querySelectorAll('kc-ranking-list.kc-ranking--rank-plain')).toHaveLength(1);
    expect(compiled.querySelectorAll('kc-ring-chart')).toHaveLength(7);
    expect(compiled.querySelectorAll('kc-ring-chart.kc-ring--partial')).toHaveLength(1);
    expect(compiled.querySelectorAll('kc-ring-chart.kc-ring--legend-right')).toHaveLength(1);
    expect(compiled.querySelectorAll('kc-ring-chart circle.kc-ring__arc')).toHaveLength(21);
    // «Medidor» block (0.17): three gauges, the first one in the «Aceptable» band.
    expect(compiled.querySelectorAll('kc-gauge-chart [role="meter"]')).toHaveLength(4);
    expect(
      compiled.querySelector('kc-gauge-chart [data-kc-part="band-label"]')?.textContent?.trim(),
    ).toBe('Aceptable');
    expect(compiled.querySelectorAll('kc-gauge-chart.kc-gauge--no-data')).toHaveLength(1);
    expect(
      card(compiled, 'Atención nacional')
        .querySelector('kc-ring-chart .kc-trend')
        ?.textContent?.trim(),
    ).toBe('+3,8%');
    expect(compiled.querySelectorAll('kc-month-calendar')).toHaveLength(2);
    expect(compiled.querySelectorAll('kc-month-calendar .kc-calendar__day')).toHaveLength(84);
    expect(
      compiled.querySelector('kc-month-calendar .kc-calendar__title')?.textContent?.trim(),
    ).toBe('octubre de 2026');
    expect(compiled.querySelectorAll('kc-ranking-table')).toHaveLength(2);
    expect(compiled.querySelectorAll('kc-ranking-table .kc-ranking-table__row')).toHaveLength(10);
    expect(
      compiled.querySelector('kc-ranking-table th[aria-sort="descending"]')?.textContent?.trim(),
    ).toBe('Trámites▾');
    // Report card: November 2026 (12 trips, complete revenue).
    expect(
      compiled.querySelector('.report kc-period-picker .kc-period__label')?.textContent?.trim(),
    ).toBe('Nov 2026');
    expect(compiled.querySelectorAll('.report kc-waterfall-chart .kc-waterfall__bar')).toHaveLength(
      5,
    );
    expect(compiled.querySelectorAll('.report kc-data-table .kc-data-table__row')).toHaveLength(10);
    expect(
      compiled
        .querySelector('.report kc-data-table .kc-data-table__page-info')
        ?.textContent?.trim(),
    ).toBe('1–10 de 12');
    // Reliable reading: end labels with name and value, a zero step (twice: card and phone),
    // the dictionary with a wrapped column and the catalog map counting its grey states.
    const endLabels = (root: ParentNode) =>
      Array.from(root.querySelectorAll('kc-line-chart text.kc-value'))
        .map((t) => t.textContent?.trim())
        .filter((t) => t?.includes(' · '));
    expect(endLabels(card(compiled, 'Valores finales que no se pisan')).slice(0, 3)).toEqual([
      'Registrados · 963',
      'Llegados · 926',
      'Incorporados · 811',
    ]);
    // 0.16: the 13 px card and both `endLabel="auto"` charts (600 px wide in jsdom, so the names
    // fit) write them too.
    expect(endLabels(compiled)).toHaveLength(12);
    expect(compiled.querySelectorAll('.kc-waterfall__bar--zero')).toHaveLength(2);
    expect(compiled.querySelectorAll('kc-waterfall-chart')).toHaveLength(4);
    expect(compiled.querySelectorAll('kc-data-table.kc-data-table--wrap')).toHaveLength(7);
    // + the search card (5 rows and its totals cell) and the brand card of «Temas» (4 + 1).
    expect(compiled.querySelectorAll('td.kc-data-table__cell--wrap')).toHaveLength(60);
    // Search card (0.17): one box; bars under «Avance» in its 5 rows and the 4 of «Temas».
    expect(compiled.querySelectorAll('input.kc-data-table__search')).toHaveLength(1);
    expect(compiled.querySelectorAll('[data-kc-part="cell-bar"]')).toHaveLength(13);
    // 0.16: both office tables fix their first column (header, rows and totals).
    expect(compiled.querySelectorAll('.kc-data-table--sticky-columns')).toHaveLength(3);
    expect(compiled.querySelectorAll('[data-kc-part~="sticky-cell"]')).toHaveLength(36);
    // The English block (KcTexts) writes its pager and button from its own provider.
    const english = compiled.querySelector('app-english-texts')!;
    expect(english.querySelector('.kc-data-table__page-info')?.textContent?.trim()).toBe(
      '1–5 of 20',
    );
    expect(english.querySelector('.kc-data-table__export')?.textContent?.trim()).toBe('Export CSV');
    // 0.19 «Tiempos de respuesta»: 42 points on a log axis, a median per cloud, size legend.
    const scatter = compiled.querySelector('kc-scatter-chart')!;
    expect(scatter.querySelectorAll('[data-kc-part="point"]')).toHaveLength(42);
    expect(scatter.querySelectorAll('[data-kc-part="median"]')).toHaveLength(2);
    expect(scatter.querySelector('[data-kc-part="size-legend"]')).not.toBeNull();
    // 0.19 «Personalizada»: the consumer's templates inside the table, the bars and the ring.
    const custom = compiled.querySelector('.custom-parts')!;
    expect(custom.querySelectorAll('kc-data-table td button.custom-button')).toHaveLength(4);
    expect(
      custom
        .querySelector('kc-data-table [data-kc-part="toolbar"] button.custom-button')
        ?.textContent?.trim(),
    ).toBe('Descargar Excel');
    expect(custom.querySelector('kc-data-table th abbr.custom-help')).not.toBeNull();
    expect(
      Array.from(custom.querySelectorAll('kc-bar-chart .custom-legend')).map((l) =>
        l.textContent?.trim(),
      ),
    ).toEqual(['Masivo · 99%', 'Ciudadano · 1%']);
    expect(custom.querySelector('kc-ring-chart .custom-center__label')?.textContent?.trim()).toBe(
      'Saldo del mes',
    );
    // 0.20 «Matriz»: three heatmaps; the balance card has 48 cells, one of them «!» with its
    // detail, two groups, today and partial on the last day; the hours card scrolls inside the
    // phone frame; the returns card hatches its two low-count cells.
    const heatmaps = compiled.querySelectorAll('kc-heatmap');
    expect(heatmaps).toHaveLength(5);
    const balance = heatmaps[0];
    expect(balance.querySelectorAll('.kc-heatmap__cell')).toHaveLength(48);
    const alerts = Array.from(balance.querySelectorAll('.kc-heatmap__cell')).filter(
      (cell) => cell.textContent?.trim() === '!',
    );
    expect(alerts).toHaveLength(1);
    expect(alerts[0].getAttribute('aria-label')).toBe(
      'Estación 4 · 8 dic = Descuadre. Faltan 7 trámites',
    );
    expect(balance.querySelectorAll('.kc-heatmap__group th')).toHaveLength(2);
    expect(balance.querySelectorAll('.kc-heatmap__cell--today')).toHaveLength(6);
    expect(balance.querySelectorAll('.kc-heatmap__cell--partial')).toHaveLength(6);
    expect(balance.querySelectorAll('[data-kc-part="row-total"]')).toHaveLength(6);
    expect(balance.querySelectorAll('[data-kc-part="column-total"]')).toHaveLength(8);
    const hours = compiled.querySelector('.phone-frame kc-heatmap')!;
    expect(hours.querySelectorAll('.kc-heatmap__cell')).toHaveLength(7 * 24);
    expect(hours.querySelectorAll('[data-kc-part="column-total"]')).toHaveLength(24);
    expect(hours.querySelector('.kc-plot')?.getAttribute('style')).toContain(
      '--kc-heatmap-cell: 22px',
    );
    const returns = heatmaps[2];
    expect(returns.classList).toContain('kc-heatmap--wrap');
    expect(returns.querySelectorAll('.kc-heatmap__cell--low')).toHaveLength(2);
    expect(returns.querySelectorAll('[data-kc-part="row-header"]')).toHaveLength(12);
    expect(returns.querySelector('.kc-heatmap__gradient')?.textContent).toContain('%');
    const catalogMap = compiled.querySelectorAll('kc-venezuela-map')[1];
    expect(catalogMap.querySelector('.kc-map__legend-empty')?.textContent?.trim()).toBe(
      'Sin datos: 19 de 26',
    );
    // 0.21: shortcuts and bounds («fechas»), horizontal waterfall («procesos»), tooltip index
    // («lineas»).
    const recentCard = card(compiled, 'Hoy, ayer y un atajo propio');
    const recent = recentCard.querySelector('kc-period-picker')!;
    expect(
      Array.from(recent.querySelectorAll('.kc-period__chip')).map((c) => c.textContent?.trim()),
    ).toEqual(['Hoy', 'Ayer', 'Últimos 7 días', 'Mes', 'Toda la jornada', 'Personalizado']);
    expect(recent.querySelector('[aria-pressed="true"]')?.textContent?.trim()).toBe('Hoy');
    expect(recent.querySelector('[data-shortcut="jornada"]')).not.toBeNull();
    const [previous, next] = Array.from(
      recent.querySelectorAll<HTMLButtonElement>('.kc-period__step'),
    );
    expect([previous.disabled, next.disabled]).toEqual([false, true]);
    expect(recentCard.querySelector('.period-preview kc-bar-chart')).not.toBeNull();
    const time = card(compiled, 'Cómo se suma el tiempo').querySelector('kc-waterfall-chart')!;
    expect(time.querySelectorAll('.kc-waterfall__bar')).toHaveLength(13);
    expect(time.querySelector('text.kc-tick[transform]')).toBeNull();
    expect(
      card(compiled, 'Dos lunes en la misma línea').querySelectorAll(
        'kc-line-chart circle.kc-point',
      ),
    ).toHaveLength(10);
  });

  it('filters the report card by the selected period', async () => {
    const { harness, compiled } = await openShowcase('/vitrina/reporte');
    const fixture = harness.fixture;
    const label = () =>
      compiled.querySelector('kc-period-picker .kc-period__label')?.textContent?.trim();
    const [prev, next] = Array.from(
      compiled.querySelectorAll<HTMLButtonElement>('kc-period-picker .kc-period__step'),
    );

    next.click();
    await fixture.whenStable();
    expect(label()).toBe('Dic 2026');
    // Pending December revenue: no revenue and no profit bar, never drawn as 0.
    expect(compiled.querySelectorAll('.report kc-waterfall-chart .kc-waterfall__bar')).toHaveLength(
      3,
    );
    const missing = compiled.querySelectorAll('.report kc-waterfall-chart .kc-waterfall__missing');
    expect(Array.from(missing).map((m) => m.textContent?.trim())).toEqual(['sin dato', 'sin dato']);

    prev.click();
    await fixture.whenStable();
    prev.click();
    await fixture.whenStable();
    expect(label()).toBe('Oct 2026');
    // Two October trips are billed in bolívares: the revenue total cannot be added up.
    const revenueTotal = compiled.querySelectorAll('.report kc-data-table tfoot td')[4];
    expect(revenueTotal.textContent?.trim()).toBe('—');
    expect(revenueTotal.getAttribute('title')).toBe('Monedas mixtas');
  });

  it('controls the table sort and the calendar month from the host', async () => {
    const { harness, compiled, go } = await openShowcase('/vitrina/listas');
    const fixture = harness.fixture;
    const labels = () =>
      Array.from(compiled.querySelectorAll('kc-ranking-table .kc-ranking-table__label')).map((l) =>
        l.textContent?.trim(),
      );
    expect(labels()[0]).toBe('Zulia');
    compiled.querySelector<HTMLButtonElement>('kc-ranking-table th button')!.click();
    await fixture.whenStable();
    expect(labels()[0]).toBe('Dtto. Capital');
    expect(compiled.querySelector('kc-ranking-table th[aria-sort="ascending"]')).not.toBeNull();

    await go('/vitrina/fechas');
    const title = () =>
      compiled.querySelector('kc-month-calendar .kc-calendar__title')?.textContent?.trim();
    const [prev, next] = Array.from(
      compiled.querySelectorAll<HTMLButtonElement>('kc-month-calendar .kc-calendar__nav'),
    );
    next.click();
    await fixture.whenStable();
    expect(title()).toBe('noviembre de 2026');
    prev.click();
    await fixture.whenStable();
    prev.click();
    await fixture.whenStable();
    expect(title()).toBe('septiembre de 2026');

    // The host keeps both states: back on «Listas y rankings» the table is still ascending.
    await go('/vitrina/listas');
    expect(labels()[0]).toBe('Dtto. Capital');
    await go('/vitrina/fechas');
    expect(title()).toBe('septiembre de 2026');
  });

  it('shows the «Alertas de hoy» feed with limit, «Ver todas», links, CSV and the severity switch', async () => {
    const { harness, compiled } = await openShowcase('/vitrina/academico');
    const fixture = harness.fixture;
    const list = compiled.querySelector('kc-alert-list')!;
    const titles = () =>
      Array.from(list.querySelectorAll('[data-kc-part="title"]')).map((t) => t.textContent?.trim());
    expect(titles()).toEqual([
      'Notas fuera de plazo',
      'Inasistencia sostenida',
      'Secciones sin docente asignado',
    ]);
    expect(list.querySelectorAll('a.kc-alerts__link')).toHaveLength(2);
    expect(list.querySelector('[data-kc-part="csv"]')).not.toBeNull();
    const more = list.querySelector<HTMLButtonElement>('[data-kc-part="more"]')!;
    expect(more.textContent?.trim()).toBe('Ver todas (2)');
    more.click();
    await fixture.whenStable();
    expect(titles()).toHaveLength(5);
    // The notice without count has no badge.
    expect(list.querySelectorAll('[data-kc-part="count"]')).toHaveLength(4);
    more.click();
    await fixture.whenStable();

    const bySeverity = list.parentElement!.querySelector<HTMLInputElement>('.toggle input')!;
    bySeverity.click();
    await fixture.whenStable();
    expect(titles()).toEqual([
      'Notas fuera de plazo',
      'Inasistencia sostenida',
      'Secciones sin docente asignado',
    ]);
    expect(
      Array.from(list.querySelectorAll('[data-kc-part="item"]')).map((li) =>
        li.getAttribute('data-severity'),
      ),
    ).toEqual(['critical', 'attention', 'attention']);
  });

  it('applies the loading and empty switches to every chart', async () => {
    const { harness, compiled: page, everyPage } = await openShowcase();
    const [loading, empty] = Array.from(page.querySelectorAll<HTMLInputElement>('.controls input'));

    empty.click();
    await harness.fixture.whenStable();
    let compiled = await everyPage();
    expect(compiled.querySelectorAll('kc-progress-list .kc-state--empty')).toHaveLength(3);
    expect(compiled.querySelectorAll('kc-alert-list [data-kc-part="empty"]')).toHaveLength(1);
    expect(compiled.querySelectorAll('kc-ranking-list .kc-state--empty')).toHaveLength(7);
    expect(compiled.querySelectorAll('kc-line-chart .kc-state--empty')).toHaveLength(16);
    expect(compiled.querySelectorAll('kc-ring-chart .kc-state--empty')).toHaveLength(7);
    expect(compiled.querySelectorAll('kc-gauge-chart.kc-gauge--no-data')).toHaveLength(4);
    expect(compiled.querySelectorAll('kc-ranking-table .kc-state--empty')).toHaveLength(2);
    expect(compiled.querySelectorAll('kc-waterfall-chart .kc-state--empty')).toHaveLength(4);
    expect(compiled.querySelectorAll('kc-data-table .kc-data-table__empty')).toHaveLength(9);
    expect(compiled.querySelectorAll('kc-heatmap .kc-state--empty')).toHaveLength(5);
    expect(compiled.querySelectorAll('kc-cohort-matrix .kc-state--empty')).toHaveLength(1);
    expect(compiled.querySelectorAll('kc-timetable [data-kc-part="empty"]')).toHaveLength(1);
    expect(compiled.querySelectorAll('kc-pensum-grid [data-kc-part="empty"]')).toHaveLength(1);
    // The calendar has no empty state: without events it still draws the 42 days, without dots.
    expect(compiled.querySelectorAll('kc-month-calendar .kc-calendar__day')).toHaveLength(84);
    expect(compiled.querySelectorAll('kc-month-calendar .kc-calendar__dot')).toHaveLength(0);
    // The map has no empty state: it keeps drawing the grey regions without a legend.
    expect(compiled.querySelectorAll('kc-venezuela-map .kc-map__region--empty')).toHaveLength(78);
    expect(compiled.querySelector('kc-venezuela-map .kc-map__legend')).toBeNull();

    loading.click();
    await harness.fixture.whenStable();
    compiled = await everyPage();
    expect(compiled.querySelectorAll('kc-kpi-card[aria-busy="true"]')).toHaveLength(26);
    expect(compiled.querySelectorAll('kc-progress-list [aria-busy="true"]')).toHaveLength(3);
    expect(compiled.querySelectorAll('kc-alert-list [aria-busy="true"]')).toHaveLength(1);
    expect(compiled.querySelectorAll('kc-ranking-list [aria-busy="true"]')).toHaveLength(7);
    expect(compiled.querySelectorAll('kc-venezuela-map [aria-busy="true"]')).toHaveLength(3);
    expect(compiled.querySelectorAll('kc-line-chart [aria-busy="true"]')).toHaveLength(16);
    expect(compiled.querySelectorAll('kc-ring-chart [aria-busy="true"]')).toHaveLength(7);
    expect(compiled.querySelectorAll('kc-gauge-chart [aria-busy="true"]')).toHaveLength(4);
    expect(compiled.querySelectorAll('kc-ranking-table [aria-busy="true"]')).toHaveLength(2);
    expect(compiled.querySelectorAll('kc-month-calendar [aria-busy="true"]')).toHaveLength(2);
    expect(compiled.querySelectorAll('kc-month-calendar .kc-calendar__day')).toHaveLength(0);
    expect(compiled.querySelectorAll('kc-waterfall-chart [aria-busy="true"]')).toHaveLength(4);
    expect(compiled.querySelectorAll('kc-data-table [aria-busy="true"]')).toHaveLength(9);
    expect(compiled.querySelectorAll('kc-heatmap [aria-busy="true"]')).toHaveLength(5);
    expect(compiled.querySelectorAll('kc-cohort-matrix [aria-busy="true"]')).toHaveLength(1);
    expect(compiled.querySelectorAll('kc-timetable [aria-busy="true"]')).toHaveLength(1);
    expect(compiled.querySelectorAll('kc-pensum-grid [aria-busy="true"]')).toHaveLength(1);
  });

  it('shows the «Horario semanal con choques» card: compact in jsdom, day switcher, conflicts, now line, CSV, table and eventClick', async () => {
    const { harness, compiled } = await openShowcase('/vitrina/academico');
    const timetable = compiled.querySelector('kc-timetable')!;
    const blocks = () => Array.from(timetable.querySelectorAll('g[data-kc-part="event"]'));
    // jsdom measures 0 px: `density="auto"` turns compact (one day + the switcher).
    expect(timetable.classList).toContain('kc-timetable--compact');
    const buttons = Array.from(
      timetable.querySelectorAll<HTMLButtonElement>('[data-kc-part="day-button"]'),
    );
    expect(buttons.map((b) => b.textContent?.trim())).toEqual([
      'Lun',
      'Mar',
      'Mié',
      'Jue',
      'Vie',
      'Sáb',
    ]);
    buttons[0].click();
    await harness.fixture.whenStable();
    expect(blocks().map((b) => b.getAttribute('data-conflict'))).toEqual(['true', 'true']);
    buttons[2].click();
    await harness.fixture.whenStable();
    expect(blocks().map((b) => b.getAttribute('data-conflict'))).toEqual(['true', 'true', 'true']);
    expect(timetable.querySelectorAll('[data-kc-part="day-header"]')).toHaveLength(1);
    expect(timetable.querySelector('[data-kc-part="now-line"]')).not.toBeNull();
    expect(timetable.querySelector('[data-kc-part="csv"]')).not.toBeNull();
    expect(timetable.querySelectorAll('[data-kc-part="legend-item"]')).toHaveLength(3);
    expect(timetable.querySelector('[data-kc-part="mirror-table"]')).toBeNull();
    const showTable = Array.from(compiled.querySelectorAll<HTMLInputElement>('.controls input'))[2];
    showTable.click();
    await harness.fixture.whenStable();
    expect(timetable.querySelectorAll('[data-kc-part="mirror-table"] tbody tr')).toHaveLength(9);
    blocks()[0].dispatchEvent(new MouseEvent('click', { bubbles: true }));
    await harness.fixture.whenStable();
    expect(compiled.querySelector('footer.status')?.textContent?.replace(/\s+/g, ' ')).toContain(
      'Inglés técnico',
    );
  });

  it('shows the «color por cohorte, forma por estado» scatter with its shape legend', async () => {
    const { compiled } = await openShowcase('/vitrina/procesos');
    const scatter = Array.from(compiled.querySelectorAll('kc-scatter-chart')).at(-1)!;
    expect(scatter.querySelectorAll('[data-kc-part="point"]')).toHaveLength(42);
    expect(scatter.querySelectorAll('path[data-kc-part="point"]').length).toBeGreaterThan(0);
    expect(
      Array.from(scatter.querySelectorAll('[data-kc-part="shape-legend"] .kc-scatter__shape')).map(
        (s) => s.textContent?.trim(),
      ),
    ).toEqual(['Activo', 'Egresado', 'Retirado']);
  });

  it('shows the «Pensum con prelaciones» card: 6 columns, every status, current semester, chain on click, CSV', async () => {
    const { harness, compiled } = await openShowcase('/vitrina/academico');
    const grid = compiled.querySelector('kc-pensum-grid')!;
    const columns = Array.from(grid.querySelectorAll('[data-kc-part="column"]'));
    expect(columns).toHaveLength(6);
    expect(
      columns.map((c) => c.querySelector('[data-kc-part="column-header"]')?.textContent?.trim()),
    ).toEqual(['1.er', '2.º', '3.er', '4.º', '5.º', '6.º']);
    expect(columns.map((c) => c.querySelectorAll('[data-kc-part="tile"]').length)).toEqual([
      5, 4, 4, 3, 3, 2,
    ]);
    expect(columns[2].classList).toContain('kc-pensum__column--current');
    const statuses = new Set(
      Array.from(grid.querySelectorAll('[data-kc-part="tile"]')).map((t) =>
        t.getAttribute('data-status'),
      ),
    );
    expect([...statuses].sort()).toEqual([
      'approved',
      'blocked',
      'exempt',
      'failed',
      'in-progress',
      'pending',
    ]);
    expect(grid.querySelectorAll('[data-kc-part="legend-item"]')).toHaveLength(6);
    expect(grid.querySelector('[data-kc-part="csv"]')).not.toBeNull();
    // Clicking Matemática II lights Matemática I upstream and Física II downstream.
    const tile = (code: string) =>
      grid.querySelector<HTMLButtonElement>(`[data-kc-part="tile"][data-code="${code}"]`)!;
    tile('MAT-21225').click();
    await harness.fixture.whenStable();
    expect(tile('MAT-21225').classList).toContain('kc-pensum__tile--active');
    expect(tile('MAT-21225').getAttribute('aria-pressed')).toBe('true');
    expect(tile('MAT-21215').classList).toContain('kc-pensum__tile--upstream');
    expect(tile('FIS-21124').classList).toContain('kc-pensum__tile--downstream');
    expect(tile('ING-30213').classList).toContain('kc-pensum__tile--dim');
    expect(compiled.querySelector('footer.status')?.textContent?.replace(/\s+/g, ' ')).toContain(
      'MAT-21225 · Matemática II',
    );
    expect(
      text(compiled.querySelector('kc-pensum-grid')?.parentElement?.querySelector('.hint')),
    ).toContain('Última ficha pulsada: MAT-21225');
  });

  it('shows the «Retención por cohorte» card: 8×8 triangle, subtitles, structural cells, status line on click, mirror table', async () => {
    const { harness, compiled } = await openShowcase('/vitrina/academico');
    const matrix = compiled.querySelector('kc-cohort-matrix')!;
    expect(matrix.querySelectorAll('.kc-heatmap__cell')).toHaveLength(64);
    expect(matrix.querySelectorAll('.kc-heatmap__cell--structural')).toHaveLength(28);
    expect(
      Array.from(matrix.querySelectorAll('[data-kc-part="column-header"]')).map((h) =>
        h.textContent?.trim(),
      ),
    ).toEqual(['P0', 'P1', 'P2', 'P3', 'P4', 'P5', 'P6', 'P7']);
    const subtitles = Array.from(matrix.querySelectorAll('[data-kc-part="row-subtitle"]')).map(
      (s) => s.textContent?.trim(),
    );
    expect(subtitles).toHaveLength(8);
    expect(subtitles[0]).toBe('n = 128');
    expect(matrix.querySelectorAll('[data-kc-part="row-total"]')).toHaveLength(0);
    const status = () =>
      matrix.parentElement?.querySelector('.status')?.textContent?.replace(/\s+/g, ' ').trim();
    expect(status()).toBe('Celda pulsada: ninguna');
    matrix
      .querySelector<HTMLButtonElement>('.kc-heatmap__cell[data-row="2"][data-col="3"]')!
      .click();
    await harness.fixture.whenStable();
    expect(status()).toBe('Celda pulsada: Cohorte 2020-1 · P3 · 71 %');
    matrix
      .querySelector<HTMLButtonElement>('.kc-heatmap__cell[data-row="7"][data-col="7"]')!
      .click();
    await harness.fixture.whenStable();
    expect(status()).toBe('Celda pulsada: Cohorte 2020-1 · P3 · 71 %');
    // Mirror table: «—» in the structural cells.
    Array.from(compiled.querySelectorAll<HTMLInputElement>('.controls input'))[2].click();
    await harness.fixture.whenStable();
    const table = matrix.querySelector('.kc-table')!;
    const last = Array.from(table.querySelectorAll('tbody tr')[7].querySelectorAll('td')).map(
      (td) => td.textContent?.trim(),
    );
    expect(last).toEqual(['100 %', '—', '—', '—', '—', '—', '—', '—']);
  });

  it('reports cellClick of the balance matrix in the footer', async () => {
    const { harness, compiled } = await openShowcase('/vitrina/matriz');
    compiled
      .querySelector<HTMLButtonElement>('kc-heatmap .kc-heatmap__cell[data-row="3"][data-col="1"]')!
      .click();
    await harness.fixture.whenStable();
    expect(compiled.querySelector('footer.status')?.textContent?.replace(/\s+/g, ' ')).toContain(
      'Último clic: Estación 4 · 8 dic · Cuadre = Descuadre',
    );
  });
});

describe('Vitrina pages', () => {
  beforeEach(() => {
    vi.spyOn(window, 'scrollTo').mockImplementation(() => undefined);
  });

  afterEach(() => vi.restoreAllMocks());

  it('lists the thirteen pages in order with their counts and marks the current one', async () => {
    const { compiled } = await openShowcase();
    const menu = compiled.querySelector('nav.pages')!;
    expect(menu.getAttribute('aria-label')).toBe('Páginas de la vitrina');
    // Right after the global toggles, before <main>.
    expect(menu.previousElementSibling?.classList).toContain('controls');
    expect(menu.nextElementSibling?.tagName).toBe('MAIN');
    const links = Array.from(menu.querySelectorAll<HTMLAnchorElement>('a.pages__link'));
    expect(links.map((a) => text(a))).toEqual(
      SHOWCASE_PAGES.map((p) => `${p.title} ${p.cards.length}`),
    );
    expect(links.map((a) => a.querySelector('.pages__count')?.textContent?.trim())).toEqual(
      SHOWCASE_PAGES.map((p) => String(p.cards.length)),
    );
    expect(links.map((a) => a.getAttribute('href'))).toEqual(
      SHOWCASE_PAGES.map((p) => `#/vitrina/${p.id}`),
    );
    const current = menu.querySelectorAll('[aria-current="page"]');
    expect(current).toHaveLength(1);
    expect(current[0]).toBe(links[0]);
    expect(menu.querySelectorAll('.pages__link--active')).toHaveLength(1);
    expect(links[0].classList).toContain('pages__link--active');
  });

  it('shows the title, the lead and exactly the cards of every page, in order', async () => {
    const { compiled, go } = await openShowcase();
    for (const page of SHOWCASE_PAGES) {
      await go(`/vitrina/${page.id}`);
      const main = compiled.querySelector('main')!;
      expect(text(main.querySelector('h2.block__title'))).toBe(page.title);
      expect(text(main.querySelector('p.block__lead'))).toBe(
        `Componentes: ${page.components.join(' · ')}`,
      );
      expect(
        Array.from(main.querySelectorAll('.block__lead code')).map((c) => c.textContent?.trim()),
      ).toEqual([...page.components]);
      expect(cardTitles(main)).toEqual([...page.cards]);
      const active = compiled.querySelectorAll('nav.pages [aria-current="page"]');
      expect(active).toHaveLength(1);
      expect(active[0].getAttribute('href')).toBe(`#/vitrina/${page.id}`);
    }
  });

  it('spreads the seventy-six cards over the pages without dropping or repeating one', async () => {
    const { compiled, go } = await openShowcase();
    const seen: string[] = [];
    const titles: string[] = [];
    for (const page of SHOWCASE_PAGES) {
      await go(`/vitrina/${page.id}`);
      const cards = cardTitles(compiled.querySelector('main')!);
      seen.push(...cards.map((title) => `${page.id} · ${title}`));
      titles.push(...cards);
    }
    expect(seen).toHaveLength(76);
    expect(new Set(seen).size).toBe(76);
    expect(titles).toEqual(SHOWCASE_PAGES.flatMap((p) => p.cards));
    // Only «Ciudadanos atendidos por estado» names two cards (the map and the progress list).
    const repeated = titles.filter((t, i) => titles.indexOf(t) !== i);
    expect(repeated).toEqual(['Ciudadanos atendidos por estado']);
  });

  it('opens «indicadores» for #/, #/vitrina and an unknown page; pages the ends', async () => {
    const { compiled, router, go } = await openShowcase('/');
    const pager = () => compiled.querySelector('nav.pager')!;
    expect(router.url).toBe('/vitrina/indicadores');
    expect(text(compiled.querySelector('h2.block__title'))).toBe('Indicadores');
    expect(pager().getAttribute('aria-label')).toBe('Anterior y siguiente');
    expect(text(pager().querySelector('.pager__position'))).toBe('1 de 13');
    expect(pager().querySelector('.pager__prev')).toBeNull();
    expect(pager().querySelectorAll('.pager__spacer')).toHaveLength(1);
    const next = pager().querySelector('.pager__next')!;
    expect(text(next)).toBe('Mapas ›');
    expect(next.getAttribute('href')).toBe('#/vitrina/mapas');
    expect(next.getAttribute('rel')).toBe('next');

    await go('/vitrina/nada');
    expect(text(compiled.querySelector('h2.block__title'))).toBe('Indicadores');
    expect(text(pager().querySelector('.pager__position'))).toBe('1 de 13');
    expect(pager().querySelector('.pager__prev')).toBeNull();
    expect(text(compiled.querySelector('nav.pages [aria-current="page"]'))).toBe('Indicadores 5');

    await go('/vitrina/mapas');
    expect(text(pager().querySelector('.pager__position'))).toBe('2 de 13');
    const prev = pager().querySelector('.pager__prev')!;
    expect(text(prev)).toBe('‹ Indicadores');
    expect(prev.getAttribute('href')).toBe('#/vitrina/indicadores');
    expect(prev.getAttribute('rel')).toBe('prev');
    expect(text(pager().querySelector('.pager__next'))).toBe('Barras ›');

    await go('/vitrina');
    expect(router.url).toBe('/vitrina/indicadores');
    expect(text(compiled.querySelector('h2.block__title'))).toBe('Indicadores');

    // Any other route (not the playground) lands there too.
    await go('/vitrina/barras');
    await go('/otra/ruta');
    expect(router.url).toBe('/vitrina/indicadores');
    expect(text(compiled.querySelector('h2.block__title'))).toBe('Indicadores');

    await go('/vitrina/estilo');
    expect(text(compiled.querySelector('h2.block__title'))).toBe('Temas y textos');
    expect(text(pager().querySelector('.pager__position'))).toBe('13 de 13');
    expect(pager().querySelector('.pager__next')).toBeNull();
    expect(pager().querySelectorAll('.pager__spacer')).toHaveLength(1);
    expect(text(pager().querySelector('.pager__prev'))).toBe('‹ Reporte completo');
    // The pager comes after the cards, inside <main>, before the «último evento» footer.
    expect(pager().parentElement?.tagName).toBe('MAIN');
    expect(pager().previousElementSibling?.classList).toContain('block');
    expect(compiled.querySelector('main')?.nextElementSibling?.matches('footer.status')).toBe(true);
  });

  it('keeps the global toggles and reuses the instance when the page changes', async () => {
    const { harness, compiled, go } = await openShowcase();
    const instance = harness.routeDebugElement?.componentInstance;
    const mirror = () =>
      Array.from(compiled.querySelectorAll<HTMLInputElement>('.controls input')).find((i) =>
        i.parentElement?.textContent?.includes('Tabla espejo'),
      )!;
    mirror().click();
    await harness.fixture.whenStable();
    expect(mirror().checked).toBe(true);

    await go('/vitrina/barras');
    expect(harness.routeDebugElement?.componentInstance).toBe(instance);
    expect(mirror().checked).toBe(true);
    expect(compiled.querySelectorAll('kc-bar-chart kc-chart-table').length).toBeGreaterThan(0);
    // A new page starts at the top of the window.
    expect(window.scrollTo).toHaveBeenLastCalledWith({ top: 0 });
  });
});

describe('Playground', () => {
  const SANDBOXES: Record<string, string> = {
    bar: 'kc-bar-chart',
    line: 'kc-line-chart',
    ring: 'kc-ring-chart',
    kpi: 'kc-kpi-card',
    progress: 'kc-progress-list',
    ranking: 'kc-ranking-list',
    table: 'kc-ranking-table',
    calendar: 'kc-month-calendar',
    map: 'kc-venezuela-map',
    state: 'kc-state-map',
    datatable: 'kc-data-table',
    waterfall: 'kc-waterfall-chart',
    period: 'kc-period-picker',
    funnel: 'kc-funnel-chart',
    gauge: 'kc-gauge-chart',
    scatter: 'kc-scatter-chart',
    heatmap: 'kc-heatmap',
    custom: 'kc-data-table',
  };

  async function create(chart: string) {
    await TestBed.configureTestingModule({ imports: [Playground] }).compileComponents();
    const fixture = TestBed.createComponent(Playground);
    fixture.componentRef.setInput('chart', chart);
    await fixture.whenStable();
    return { fixture, compiled: fixture.nativeElement as HTMLElement };
  }

  it('re-renders the chart when a value is edited', async () => {
    const { fixture, compiled } = await create('bar');
    const firstBar = () => compiled.querySelector<SVGPathElement>('path.kc-bar')!;
    const before = firstBar().getAttribute('d');

    const cell = compiled.querySelector<HTMLInputElement>('input[type="number"]')!;
    cell.value = '0';
    cell.dispatchEvent(new Event('input', { bubbles: true }));
    await fixture.whenStable();

    expect(firstBar().getAttribute('d')).not.toBe(before);
    expect(compiled.querySelector('code')?.textContent).toContain('<kc-bar-chart');
  });

  it('shows the nineteen chips and marks the active one', async () => {
    const { compiled } = await create('ring');
    const chips = Array.from(compiled.querySelectorAll<HTMLAnchorElement>('.chart-picker .chip'));
    expect(chips).toHaveLength(19);
    expect(chips.map((c) => c.textContent?.trim())).toEqual([
      'Barras',
      'Líneas',
      'Anillos',
      'KPI',
      'Progreso',
      'Ranking',
      'Tabla',
      'Calendario',
      'Mapa',
      'Estado',
      'Tabla contable',
      'Cascada',
      'Período',
      'Embudo',
      'Medidor',
      'Dispersión',
      'Matriz',
      'Personalizada',
      'Tema',
    ]);
    expect(chips.map((c) => c.getAttribute('href'))).toContain('#/playground/scatter');
    expect(chips.map((c) => c.getAttribute('href'))).toContain('#/playground/heatmap');
    expect(chips.map((c) => c.getAttribute('href'))).toContain('#/playground/custom');
    expect(chips.map((c) => c.getAttribute('href'))).toContain('#/playground/theme');
    expect(chips.map((c) => c.getAttribute('href'))).toContain('#/playground/map');
    expect(chips.map((c) => c.getAttribute('href'))).toContain('#/playground/state');
    expect(chips.map((c) => c.getAttribute('href'))).toContain('#/playground/gauge');
    const active = compiled.querySelectorAll('.chip--active');
    expect(active).toHaveLength(1);
    expect(active[0].textContent?.trim()).toBe('Anillos');
    expect(active[0].getAttribute('aria-current')).toBe('page');
    expect(compiled.querySelectorAll('.chip[aria-current="page"]')).toHaveLength(1);
  });

  it.each(Object.entries(SANDBOXES))('renders the %s sandbox', async (chart, selector) => {
    const { compiled } = await create(chart);
    expect(compiled.querySelector(`.stage ${selector}`)).not.toBeNull();
    expect(compiled.querySelectorAll('.stage .status')).toHaveLength(1);
    expect(compiled.querySelector('.panel pre code')?.textContent).toContain(`<${selector}`);
  });

  it('connects the period sandbox to a preview chart that follows every preset', async () => {
    const { fixture, compiled } = await create('period');
    const ticks = () =>
      compiled.querySelectorAll('.stage kc-bar-chart .kc-tick[text-anchor="middle"]').length;
    const title = () => compiled.querySelector('.stage .period-preview__title')?.textContent;
    const chip = (text: string) =>
      Array.from(compiled.querySelectorAll<HTMLButtonElement>('.stage .kc-period__chip')).find(
        (c) => c.textContent?.trim() === text,
      )!;
    // November 2026, one bar per ISO week (Sem 44 … Sem 49).
    expect(ticks()).toBe(6);
    expect(title()).toContain('12 viajes');

    chip('Semana').click();
    await fixture.whenStable();
    // Demo "today" is 2026-11-18: the week of 16–22 Nov, one bar per day.
    expect(ticks()).toBe(7);
    expect(title()).toContain('4 viajes');

    chip('Año').click();
    await fixture.whenStable();
    expect(ticks()).toBe(12);
    expect(title()).toContain('36 viajes');
  });

  it('falls back to the bar sandbox for unknown ids', async () => {
    const { compiled } = await create('nope');
    expect(compiled.querySelector('.stage kc-bar-chart')).not.toBeNull();
    expect(compiled.querySelector('.chip--active')?.textContent?.trim()).toBe('Barras');
  });

  it('re-renders the ranking when a row value is edited', async () => {
    const { fixture, compiled } = await create('ranking');
    const firstValue = () =>
      compiled.querySelector('.kc-ranking__value')?.textContent?.trim() ?? '';
    const before = firstValue();
    expect(before).toBe('5.260');

    const cell = compiled.querySelector<HTMLInputElement>('app-rows-editor input[type="number"]')!;
    cell.value = '0';
    cell.dispatchEvent(new Event('input', { bubbles: true }));
    await fixture.whenStable();

    expect(firstValue()).not.toBe(before);
    expect(firstValue()).toBe('4.940');
    expect(compiled.querySelector('.panel pre code')?.textContent).toContain('value: 0');
  });

  it('keeps the table sort controlled from the sandbox and reports the event', async () => {
    const { fixture, compiled } = await create('table');
    const status = () => compiled.querySelector('.status')?.textContent?.replace(/\s+/g, ' ');
    expect(status()).toContain('rowClick');
    compiled.querySelector<HTMLButtonElement>('kc-ranking-table th button')!.click();
    await fixture.whenStable();
    expect(compiled.querySelector('kc-ranking-table th[aria-sort="ascending"]')).not.toBeNull();
    expect(status()).toContain('Último evento: sortChange · procedures · asc');
  });

  it('draws the two scatter clouds on a log axis with medians and a size legend', async () => {
    const { fixture, compiled } = await create('scatter');
    const chart = compiled.querySelector('.stage kc-scatter-chart')!;
    expect(chart.querySelectorAll('[data-kc-part="point"]').length).toBe(42);
    expect(chart.querySelectorAll('[data-kc-part="median"]')).toHaveLength(2);
    expect(chart.querySelector('[data-kc-part="size-legend"]')).not.toBeNull();
    const code = () => compiled.querySelector('.panel pre code')?.textContent ?? '';
    expect(code()).toContain('yScale="log"');
    expect(code()).toContain('showMedian');
    expect(code()).toContain('const series: ScatterSeries[]');

    const median = Array.from(compiled.querySelectorAll('.panel label.check'))
      .find((label) => label.textContent?.includes('showMedian'))!
      .querySelector('input')!;
    median.click();
    await fixture.whenStable();
    expect(chart.querySelectorAll('[data-kc-part="median"]')).toHaveLength(0);
    expect(code()).not.toContain('showMedian');
  });

  it('draws the balance matrix in the heatmap sandbox, switches scale and reports cellClick', async () => {
    const { fixture, compiled } = await create('heatmap');
    const chart = () => compiled.querySelector('.stage kc-heatmap')!;
    expect(chart().querySelectorAll('.kc-heatmap__cell')).toHaveLength(48);
    expect(chart().querySelectorAll('.kc-heatmap__group th')).toHaveLength(2);
    expect(chart().querySelectorAll('.kc-heatmap__legend-item')).toHaveLength(5);
    const code = () => compiled.querySelector('.panel pre code')?.textContent ?? '';
    expect(code()).toContain('[categories]="categories"');
    expect(code()).toContain('[today]="7"');
    expect(code()).toContain('const categories: HeatmapCategory[]');

    chart()
      .querySelector<HTMLButtonElement>('.kc-heatmap__cell[data-row="3"][data-col="1"]')!
      .click();
    await fixture.whenStable();
    const status = () => compiled.querySelector('.status')?.textContent?.replace(/\s+/g, ' ');
    expect(status()).toContain('Último evento: cellClick · Estación 4 · 8 dic · Descuadre');

    const scale = Array.from(compiled.querySelectorAll<HTMLSelectElement>('.panel select')).find(
      (s) => s.value === 'categorical',
    )!;
    scale.value = 'sequential';
    scale.dispatchEvent(new Event('change', { bubbles: true }));
    await fixture.whenStable();
    expect(chart().querySelectorAll('.kc-heatmap__cell')).toHaveLength(12 * 8);
    expect(chart().querySelectorAll('.kc-heatmap__cell--low')).toHaveLength(2);
    expect(chart().querySelector('.kc-heatmap__gradient')).not.toBeNull();
    expect(code()).toContain('scale="sequential"');
    expect(code()).toContain('[minCount]="30"');
    expect(code()).toContain('rowSort="total-desc"');
  });

  it('toggles each template of the custom sandbox and writes its ng-template', async () => {
    const { fixture, compiled } = await create('custom');
    const stage = compiled.querySelector('.stage')!;
    const buttons = Array.from(stage.querySelectorAll('kc-data-table button.custom-button')).map(
      (b) => b.textContent?.trim(),
    );
    expect(buttons).toEqual([
      'Descargar Excel',
      'Ver detalle',
      'Ver detalle',
      'Ver detalle',
      'Ver detalle',
    ]);
    expect(stage.querySelector('kc-data-table th abbr.custom-help')).not.toBeNull();
    const legend = Array.from(stage.querySelectorAll('kc-bar-chart .custom-legend')).map((i) =>
      i.textContent?.trim(),
    );
    expect(legend).toEqual(['Masivo · 99%', 'Ciudadano · 1%']);
    expect(stage.querySelector('kc-ring-chart .custom-center__value')?.textContent?.trim()).toBe(
      '91,7%',
    );
    expect(stage.querySelector('kc-ring-chart .custom-center__label')?.textContent?.trim()).toBe(
      'Saldo del mes',
    );
    const code = () => compiled.querySelector('.panel pre code')?.textContent ?? '';
    expect(code()).toContain('<ng-template kcCell="office" let-value let-row="row">');
    expect(code()).toContain('<ng-template kcCenter let-text let-label="label">');

    // The cell button is the consumer's: it does not emit rowClick.
    stage.querySelector<HTMLButtonElement>('kc-data-table td button.custom-button')!.click();
    await fixture.whenStable();
    const status = () => compiled.querySelector('.status')?.textContent?.replace(/\s+/g, ' ');
    expect(status()).toContain('Ver detalle · Chacao');

    const toggle = (text: string) =>
      Array.from(compiled.querySelectorAll('.panel label.check'))
        .find((label) => label.textContent?.includes(text))!
        .querySelector('input')!
        .click();
    toggle('kcCenter');
    toggle('kcEmpty');
    await fixture.whenStable();
    expect(stage.querySelector('kc-ring-chart .custom-center__value')).toBeNull();
    expect(stage.querySelector('kc-ring-chart [data-kc-part="center-value"]')).not.toBeNull();
    expect(
      stage.querySelector('kc-data-table [data-kc-part="empty"] .custom-empty'),
    ).not.toBeNull();
    expect(code()).not.toContain('kcCenter');
    expect(code()).toContain('<ng-template kcEmpty let-text>');
  });

  it('previews the theme tokens and writes the CSS and the provider configuration', async () => {
    const { fixture, compiled } = await create('theme');
    const preview = compiled.querySelector<HTMLElement>('.stage .theme-preview')!;
    expect(preview.querySelector('kc-bar-chart')).not.toBeNull();
    expect(preview.querySelector('kc-line-chart')).not.toBeNull();
    expect(preview.querySelector('kc-ring-chart')).not.toBeNull();
    expect(preview.querySelector('kc-kpi-card')).not.toBeNull();
    expect(preview.getAttribute('style')).toBeNull();
    const buttons = Array.from(compiled.querySelectorAll('.stage .theme-actions button')).map((b) =>
      b.textContent?.trim(),
    );
    expect(buttons).toEqual(['Copiar CSS', 'Copiar configuración']);
    const codes = () =>
      Array.from(compiled.querySelectorAll('.panel pre code')).map((c) => c.textContent ?? '');
    expect(codes()[1]).toContain('provideKaiCharts({\n  theme: {},\n})');

    const fontSize = Array.from(
      compiled.querySelectorAll<HTMLInputElement>('.panel input[type="range"]'),
    )[0];
    fontSize.value = '14';
    fontSize.dispatchEvent(new Event('input', { bubbles: true }));
    const color = Array.from(
      compiled.querySelectorAll<HTMLInputElement>('.panel input[type="color"]'),
    )[0];
    color.value = '#ff0000';
    color.dispatchEvent(new Event('input', { bubbles: true }));
    await fixture.whenStable();
    expect(preview.style.getPropertyValue('--kc-font-size')).toBe('14px');
    expect(preview.style.getPropertyValue('--kc-color-1')).toBe('#ff0000');
    expect(codes()[0]).toContain('--kc-font-size: 14px;');
    expect(codes()[0]).toContain('--kc-color-1: #ff0000;');
    expect(codes()[1]).toContain('fontSize: 14,');
    expect(codes()[1]).toContain("palette: ['#ff0000',");
  });

  it('reports gaugeClick with the value and its band, and draws a null value', async () => {
    const { fixture, compiled } = await create('gauge');
    const status = () => compiled.querySelector('.status')?.textContent?.replace(/\s+/g, ' ');
    compiled.querySelector<HTMLElement>('.stage .kc-gauge__figure')!.click();
    await fixture.whenStable();
    expect(status()).toContain('Último evento: gaugeClick · 72,5 · Aceptable');

    const noData = Array.from(compiled.querySelectorAll('.panel label.check'))
      .find((label) => label.textContent?.includes('Sin dato'))!
      .querySelector('input')!;
    noData.click();
    await fixture.whenStable();
    expect(compiled.querySelector('.stage kc-gauge-chart')?.classList).toContain(
      'kc-gauge--no-data',
    );
    expect(compiled.querySelector('.panel pre code')?.textContent).toContain('[value]="null"');
  });
});

describe('stacked KPI cards (C19)', () => {
  it('six cards twice (light and dark), header before value, slots on the cards without spark or bar', async () => {
    const { compiled } = await openShowcase();
    const cards = compiled.querySelectorAll<HTMLElement>('.stacked-kpis kc-kpi-card');
    expect(cards).toHaveLength(12);
    expect(compiled.querySelectorAll('.stacked-kpis--dark kc-kpi-card')).toHaveLength(6);
    for (const card of Array.from(cards)) {
      expect(card.classList.contains('kc-kpi--stacked')).toBe(true);
      expect(card.getAttribute('role')).toBe('group');
      const parts = Array.from(card.querySelectorAll('[data-kc-part]')).map((e) =>
        e.getAttribute('data-kc-part'),
      );
      expect(parts.slice(0, 4)).toEqual(['header', 'icon', 'label', 'value']);
      expect(card.querySelector('.kc-kpi__spark, .kc-kpi__slot--spark')).not.toBeNull();
      expect(card.querySelector('.kc-kpi__target, .kc-kpi__slot--target')).not.toBeNull();
    }
    const stations = cards[1];
    expect(stations.querySelector('.kc-kpi__value')!.textContent).toBe('36 de 38');
    expect(stations.querySelector<HTMLElement>('.kc-kpi__target-bar')!.style.width).toBe(
      '94.73684210526315%',
    );
    expect(compiled.querySelectorAll('.stacked-kpis .kc-kpi__spark-area').length).toBeGreaterThan(
      0,
    );
  });
});
