import { vi } from 'vitest';
import { fireEvent, render } from '@testing-library/react';
import { BarChart } from './bar-chart';
import { KaiChartsProvider } from './config';
import { DataTable } from './data-table';
import { KpiCard } from './kpi-card';
import { LineChart } from './line-chart';
import { MonthCalendar } from './month-calendar';
import { RankingTable } from './ranking-table';
import { VenezuelaMap } from './venezuela-map';

const EVENTS = [
  { date: '2026-10-05', kind: 'journey' },
  { date: '2026-10-09', kind: 'journey' },
  { date: '2026-10-09', kind: 'closed' },
];
const KINDS = [
  { kind: 'journey', name: 'Jornadas', tone: 'info' as const },
  { kind: 'closed', name: 'Cierres', tone: 'success' as const },
];
const CATEGORIES = ['Lun', 'Mar'];
const SERIES = [{ name: 'Registrados', data: [10, 20] }];

function openTooltip(chart: Element): Element | null {
  fireEvent.focus(chart.querySelector('[role="img"]')!);
  return chart.querySelector('.kc-tooltip');
}

describe('calendar customisation (C14.8)', () => {
  it('without props: same classes, no style, legend under the grid with totals', () => {
    const { container } = render(
      <MonthCalendar year={2026} month={10} events={EVENTS} kinds={KINDS} />,
    );
    const root = container.querySelector('.kc-calendar')!;
    expect(root.className).toBe('kc-chart kc-calendar');
    expect(root.getAttribute('style')).toBeNull();
    const children = Array.from(root.children).map((el) => el.tagName);
    expect(children.indexOf('TABLE')).toBeLessThan(children.indexOf('UL'));
    expect(root.querySelectorAll('.kc-calendar__legend-total')).toHaveLength(2);
  });

  it('sizes become tokens; today filled, ghost nav, legend on top without totals', () => {
    const { container } = render(
      <MonthCalendar
        year={2026}
        month={10}
        events={EVENTS}
        kinds={KINDS}
        today="2026-10-09"
        todayStyle="filled"
        navStyle="ghost"
        legendPosition="top"
        showTotals={false}
        cellSize={36}
        dayRadius={8}
        navSize={28}
        dotSize={5}
        titleSize={15}
        weekdaySize={11}
      />,
    );
    const root = container.querySelector<HTMLElement>('.kc-calendar')!;
    expect(root.classList).toContain('kc-calendar--today-filled');
    expect(root.classList).toContain('kc-calendar--nav-ghost');
    expect(root.classList).toContain('kc-calendar--legend-top');
    expect(root.style.getPropertyValue('--kc-calendar-cell-size')).toBe('36px');
    expect(root.style.getPropertyValue('--kc-calendar-day-radius')).toBe('8px');
    expect(root.style.getPropertyValue('--kc-calendar-nav-size')).toBe('28px');
    expect(root.style.getPropertyValue('--kc-calendar-dot-size')).toBe('5px');
    expect(root.style.getPropertyValue('--kc-calendar-title-size')).toBe('15px');
    expect(root.style.getPropertyValue('--kc-calendar-weekday-size')).toBe('11px');
    const children = Array.from(root.children).map((el) => el.tagName);
    expect(children.indexOf('UL')).toBeLessThan(children.indexOf('TABLE'));
    expect(root.querySelectorAll('.kc-calendar__legend')).toHaveLength(1);
    expect(root.querySelector('.kc-calendar__legend-total')).toBeNull();
    expect(root.querySelector('.kc-calendar__day--today')).not.toBeNull();
  });

  it("legendPosition='none' removes the legend", () => {
    const { container } = render(
      <MonthCalendar year={2026} month={10} events={EVENTS} kinds={KINDS} legendPosition="none" />,
    );
    const root = container.querySelector('.kc-calendar')!;
    expect(root.querySelector('.kc-calendar__legend')).toBeNull();
    expect(root.classList).not.toContain('kc-calendar--legend-top');
  });
});

describe('tooltip theme (C14.9)', () => {
  it('dark by default; tooltipTheme="light" adds kc-tooltip--light in bars and lines', () => {
    const { container } = render(
      <>
        <BarChart categories={CATEGORIES} series={SERIES} className="dark" />
        <BarChart categories={CATEGORIES} series={SERIES} tooltipTheme="light" className="light" />
        <LineChart categories={CATEGORIES} series={SERIES} tooltipTheme="light" className="line" />
      </>,
    );
    expect(openTooltip(container.querySelector('.dark')!)!.classList).not.toContain(
      'kc-tooltip--light',
    );
    expect(openTooltip(container.querySelector('.light')!)!.classList).toContain(
      'kc-tooltip--light',
    );
    expect(openTooltip(container.querySelector('.line')!)!.classList).toContain(
      'kc-tooltip--light',
    );
  });

  it('the theme sets the default and the prop wins', () => {
    const { container } = render(
      <KaiChartsProvider config={{ theme: { tooltipTheme: 'light' } }}>
        <BarChart categories={CATEGORIES} series={SERIES} className="themed" />
        <BarChart categories={CATEGORIES} series={SERIES} tooltipTheme="dark" className="forced" />
      </KaiChartsProvider>,
    );
    expect(openTooltip(container.querySelector('.themed')!)!.classList).toContain(
      'kc-tooltip--light',
    );
    expect(openTooltip(container.querySelector('.forced')!)!.classList).not.toContain(
      'kc-tooltip--light',
    );
  });
});

describe('table customisation (C14.6)', () => {
  const columns = [
    { key: 'docs', header: 'Trámites' },
    { key: 'share', header: 'Parte', format: { style: 'percent' as const } },
  ];
  const rows = [
    { label: 'Zulia', values: { docs: 5260, share: 0.31 } },
    { label: 'Miranda', values: { docs: 4940, share: 0.29 } },
  ];
  const dataColumns = [
    { key: 'office', header: 'Oficina', type: 'text' as const },
    { key: 'docs', header: 'Trámites', type: 'number' as const },
  ];
  const dataRows = [
    { office: 'Centro', docs: 120 },
    { office: 'Norte', docs: 80 },
  ];
  const custom = {
    headerCase: 'normal' as const,
    zebra: true,
    boldValues: true,
    headerSize: 11,
    cellSize: 13,
  };

  it('header case, zebra, bold values and sizes; defaults keep the DOM', () => {
    const { container } = render(
      <>
        <RankingTable columns={columns} rows={rows} className="rank-plain" />
        <RankingTable columns={columns} rows={rows} className="rank-custom" {...custom} />
        <DataTable columns={dataColumns} rows={dataRows} className="data-plain" />
        <DataTable columns={dataColumns} rows={dataRows} className="data-custom" {...custom} />
      </>,
    );
    for (const name of ['rank', 'data']) {
      const base = name === 'rank' ? 'kc-ranking-table' : 'kc-data-table';
      const plain = container.querySelector<HTMLElement>(`.${name}-plain`)!;
      expect(plain.classList).not.toContain(`${base}--zebra`);
      expect(plain.classList).not.toContain(`${base}--header-normal`);
      expect(plain.classList).not.toContain(`${base}--bold-values`);
      expect(plain.getAttribute('style')).toBeNull();
      const el = container.querySelector<HTMLElement>(`.${name}-custom`)!;
      expect(el.classList).toContain(`${base}--header-normal`);
      expect(el.classList).toContain(`${base}--zebra`);
      expect(el.classList).toContain(`${base}--bold-values`);
      expect(el.style.getPropertyValue('--kc-table-header-size')).toBe('11px');
      expect(el.style.getPropertyValue('--kc-table-cell-size')).toBe('13px');
    }
  });
});

describe('map scale and borders (C14.7)', () => {
  const data = [
    { id: 'VE-V', value: 100 },
    { id: 'VE-M', value: 300 },
    { id: 'VE-A', value: 500 },
  ];
  const region = (root: Element, id: string) =>
    Array.from(root.querySelectorAll<SVGPathElement>('.kc-map__region')).find((p) =>
      p.getAttribute('aria-label')!.startsWith(id),
    )!;

  it('without props: color + opacity and a plain legend bar', () => {
    const { container } = render(<VenezuelaMap data={data} color="#2563eb" />);
    const map = container.querySelector<HTMLElement>('.kc-map')!;
    const caracas = region(map, 'Distrito Capital');
    expect(caracas.style.fill).toBe('rgb(37, 99, 235)');
    expect(caracas.getAttribute('fill-opacity')).toBe('1');
    expect(map.querySelector<HTMLElement>('.kc-map__legend-bar')!.getAttribute('style')).toBeNull();
    expect(map.classList).not.toContain('kc-map--hover-outline');
    expect(map.style.getPropertyValue('--kc-map-border-width')).toBe('');
  });

  it('linear scale paints real colors, gradient legend on top, outline hover and border tokens', () => {
    const { container } = render(
      <VenezuelaMap
        data={data}
        colorScale={{ from: '#dbeafe', to: '#1d4ed8' }}
        hoverStyle="outline"
        legendPosition="top"
        emptyColor="#eee"
        borderColor="#333"
        borderWidth={2}
      />,
    );
    const map = container.querySelector<HTMLElement>('.kc-map')!;
    expect(region(map, 'Distrito Capital').style.fill).toBe('rgb(29, 78, 216)');
    expect(region(map, 'Zulia').style.fill).toBe('rgb(219, 234, 254)');
    expect(region(map, 'Miranda').getAttribute('style')).toContain('color-mix');
    expect(map.querySelector<HTMLElement>('.kc-map__legend-bar')!.style.background).toContain(
      'linear-gradient',
    );
    const children = Array.from(map.children).map((el) => el.className);
    expect(children.findIndex((c) => c.includes('kc-map__legend'))).toBeLessThan(
      children.findIndex((c) => c.includes('kc-plot')),
    );
    expect(map.classList).toContain('kc-map--hover-outline');
    expect(map.classList).toContain('kc-map--legend-top');
    expect(map.style.getPropertyValue('--kc-map-empty')).toBe('#eee');
    expect(map.style.getPropertyValue('--kc-map-border')).toBe('#333');
    expect(map.style.getPropertyValue('--kc-map-border-width')).toBe('2');
  });

  it('an array of colors draws one legend class per color', () => {
    const { container } = render(
      <VenezuelaMap data={data} colorScale={['#aaa', '#bbb', '#ccc']} />,
    );
    const map = container.querySelector<HTMLElement>('.kc-map')!;
    expect(map.querySelectorAll('.kc-map__legend-class')).toHaveLength(3);
    expect(map.querySelector('.kc-map__legend-bar')).toBeNull();
    expect(region(map, 'Distrito Capital').style.fill).toBe('rgb(204, 204, 204)');
  });
});

describe('KPI spark and target (C6)', () => {
  const percent = (v: number) =>
    new Intl.NumberFormat('es-VE', { style: 'percent', maximumFractionDigits: 0 }).format(v);
  const spark = [3100, 3350, null, 3900, 4100, 4400, 4672];

  it('without the props: no spark, no target; the aria-label is the title (C19)', () => {
    const { container } = render(
      <KpiCard label="Trámites registrados" value={4672} trend={0.04} />,
    );
    const root = container.querySelector('.kc-kpi')!;
    expect(root.querySelector('.kc-kpi__spark')).toBeNull();
    expect(root.querySelector('.kc-kpi__target')).toBeNull();
    expect(root.getAttribute('aria-label')).toBe('Trámites registrados');
  });

  it('spark with a gap and a hollow last dot, target bar and text, aria-label', () => {
    const { container } = render(
      <KpiCard
        label="Trámites registrados"
        value={4672}
        target={5181}
        spark={spark}
        sparkPartialLast
        trend={0.04}
      />,
    );
    const root = container.querySelector('.kc-kpi')!;
    const svg = root.querySelector('.kc-kpi__spark')!;
    expect(svg.querySelector('path')!.getAttribute('d')!.match(/M/g)).toHaveLength(2);
    expect(svg.querySelector('circle')!.classList).toContain('kc-kpi__spark-dot--partial');
    const target = root.querySelector<HTMLElement>('.kc-kpi__target')!;
    expect(target.classList).not.toContain('kc-kpi__target--over');
    expect(target.querySelector<HTMLElement>('.kc-kpi__target-bar')!.style.width).toBe(
      `${(4672 / 5181) * 100}%`,
    );
    const text = `${percent(4672 / 5181)} de la meta`;
    expect(target.querySelector('.kc-kpi__target-text')!.textContent).toBe(text);
    expect(root.getAttribute('aria-label')).toBe(
      `Trámites registrados: 4.672; ${text}; tendencia en alza`,
    );
  });

  it('over the goal: full bar, «+8% sobre la meta»', () => {
    const { container } = render(<KpiCard label="A" value={108} target={100} />);
    const over = container.querySelector<HTMLElement>('.kc-kpi__target')!;
    expect(over.classList).toContain('kc-kpi__target--over');
    expect(over.querySelector<HTMLElement>('.kc-kpi__target-bar')!.style.width).toBe('100%');
    expect(over.querySelector('.kc-kpi__target-text')!.textContent).toBe(
      `+${percent(0.08)} sobre la meta`,
    );
  });
});

describe('dashed series and forecast (C2)', () => {
  const days = ['D1', 'D2', 'D3', 'D4', 'D5', 'D6', 'D7', 'D8'];
  const series = [
    {
      name: 'Acumulado',
      data: [260, 590, 940, 1290, 1640, 1990, 2340, 2690],
      forecastFrom: 4,
    },
    {
      name: 'Meta del día',
      data: [152, 152, 190, 190, 228, 228, 228, 190],
      dash: 'dashed' as const,
    },
  ];

  it('dotted forecast stretch, hollow points, «Proyectado» row, dashed series and swatch', () => {
    const { container } = render(
      <>
        <LineChart categories={days} series={series} area partialFrom={3} className="forecast" />
        <LineChart
          categories={days}
          series={[{ name: 'A', data: [1, 2, 3, 4, 5, 6, 7, 8] }]}
          className="plain"
        />
      </>,
    );
    const chart = container.querySelector('.forecast')!;
    expect(chart.querySelectorAll('.kc-line--forecast')).toHaveLength(1);
    expect(chart.querySelectorAll('.kc-line--partial')).toHaveLength(2);
    expect(chart.querySelectorAll('.kc-line--dashed')).toHaveLength(1);
    expect(chart.querySelectorAll('.kc-area--forecast')).toHaveLength(1);
    const points = chart.querySelectorAll('.kc-point[data-series="0"]');
    expect(points[4].classList).toContain('kc-point--forecast');
    expect(points[3].classList).not.toContain('kc-point--forecast');
    expect(points[4].getAttribute('aria-label')).toContain('(Proyectado)');
    fireEvent.focus(points[4]);
    const names = Array.from(chart.querySelectorAll('.kc-tooltip__name')).map((n) => n.textContent);
    expect(names[0]).toBe('Acumulado · Proyectado');
    expect(chart.querySelectorAll('.kc-legend__swatch--dashed').length).toBeGreaterThanOrEqual(1);
    // C2.1: the partial swatch is dashed with a hollow dot, the projection has its own item.
    expect(chart.querySelectorAll('.kc-legend__swatch--dashed-hollow')).toHaveLength(1);
    expect(chart.querySelectorAll('.kc-legend__swatch--dotted-hollow')).toHaveLength(1);
    const legendNames = Array.from(chart.querySelectorAll('.kc-legend__item')).map(
      (i) => i.textContent,
    );
    expect(legendNames).toContain('Proyección');
    expect(legendNames).toContain('Parcial');

    const plain = container.querySelector('.plain')!;
    expect(plain.querySelector('.kc-line--forecast')).toBeNull();
    expect(plain.querySelector('.kc-line--dashed')).toBeNull();
    expect(plain.querySelector('.kc-point--forecast')).toBeNull();
  });
});

describe('annotations (C3)', () => {
  const days = ['7 dic', '8 dic', '9 dic', '10 dic', '11 dic'];
  const series = [{ name: 'Trámites', data: [10, 12, 6, 7, 20] }];
  const notes = [
    {
      category: '9 dic',
      label: 'Falla del lector de huellas (estación 6)',
      tone: 'warning' as const,
    },
    { category: '11 dic', label: 'Inician 2 jornadas', tone: 'info' as const },
    { category: '11 dic', label: 'Llega el kit 0.1.69', detail: 'Estación 2' },
    { category: 'nunca', label: 'Ignorada' },
  ];

  it('two flags (one shared), lines, tooltip, list, click; nothing without annotations', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const onAnnotationClick = vi.fn();
    const { container } = render(
      <>
        <BarChart
          categories={days}
          series={series}
          annotations={notes}
          showAnnotationList
          onAnnotationClick={onAnnotationClick}
          className="bar-notes"
        />
        <LineChart categories={days} series={series} annotations={notes} className="line-notes" />
        <BarChart categories={days} series={series} className="bar-none" />
      </>,
    );
    const bar = container.querySelector('.bar-notes')!;
    const flags = bar.querySelectorAll('.kc-annotation');
    expect(flags).toHaveLength(2);
    expect(bar.querySelectorAll('.kc-annotation__line')).toHaveLength(2);
    expect(flags[0].querySelector('.kc-annotation__number')!.textContent?.trim()).toBe('1');
    expect(flags[1].querySelector('.kc-annotation__number')!.textContent?.trim()).toBe('2');
    expect(flags[0].getAttribute('aria-label')).toBe(
      '9 dic: Falla del lector de huellas (estación 6)',
    );
    expect(flags[0].getAttribute('role')).toBe('img');
    expect(flags[0].getAttribute('tabindex')).toBe('0');
    expect(warn).toHaveBeenCalled();
    fireEvent.focus(flags[1]);
    const tooltip = bar.querySelector('.kc-tooltip')!;
    expect(tooltip.querySelector('.kc-tooltip__title')!.textContent).toBe('11 dic');
    expect(tooltip.querySelectorAll('.kc-tooltip__row')).toHaveLength(2);
    const list = bar.querySelectorAll('.kc-annotation-list__item');
    expect(list).toHaveLength(3);
    // C3.1: the list repeats the flag number; a grouped flag shows «×2» beside its number.
    expect(
      Array.from(list).map((i) =>
        i.querySelector('.kc-annotation-list__number')?.textContent?.trim(),
      ),
    ).toEqual(['1', '2', '2']);
    expect(flags[1].querySelector('.kc-annotation__count')?.textContent?.trim()).toBe('×2');
    expect(flags[0].querySelector('.kc-annotation__count')).toBeNull();
    expect(list[2].textContent).toContain('Estación 2');
    fireEvent.keyDown(flags[0], { key: 'Enter' });
    expect(onAnnotationClick).toHaveBeenCalledWith({ item: notes[0], index: 0 });

    expect(container.querySelector('.line-notes')!.querySelectorAll('.kc-annotation')).toHaveLength(
      2,
    );
    const none = container.querySelector('.bar-none')!;
    expect(none.querySelector('.kc-annotation')).toBeNull();
    expect(none.querySelector('.kc-annotation-list')).toBeNull();
    warn.mockRestore();
  });
});
