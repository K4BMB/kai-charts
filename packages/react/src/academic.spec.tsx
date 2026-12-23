import { render } from '@testing-library/react';
import { BarChart } from './bar-chart';
import { KaiChartsProvider } from './config';
import { FunnelChart } from './funnel-chart';
import { GaugeChart } from './gauge-chart';
import { Heatmap } from './heatmap';
import { KpiCard } from './kpi-card';
import { LineChart } from './line-chart';
import { ScatterChart } from './scatter-chart';

// SCA (UNEFA academic dashboard) requests R1–R11, 0.27: one `describe` per request. Every
// default keeps the 0.26 DOM; each case compares the prop against the DOM without it.

const CAREERS = [
  'Ingeniería de Sistemas (Diurno)',
  'Ingeniería de Sistemas (Nocturno)',
  'Ingeniería Civil',
  'Contaduría Pública',
];
const INSCRITOS = [{ name: 'Inscritos', data: [320, 210, 150, 98] }];

const ticks = (container: Element) =>
  Array.from(container.querySelectorAll<SVGTextElement>('[data-kc-part="axis-label"].kc-tick'));
const categoryTicks = (container: Element) =>
  ticks(container).filter((t) => t.querySelector('title') !== null);
const noArrow = (container: Element) =>
  Array.from(container.querySelectorAll('text')).every((t) => !t.textContent?.includes('→'));

describe('R1 · horizontal bar labels: categoryLabelWidth / categoryLabelLines', () => {
  it('categoryLabelLines: 2 renders the split label as <tspan>s with the full name as <title>', () => {
    const { container } = render(
      <BarChart
        categories={CAREERS}
        series={INSCRITOS}
        orientation="horizontal"
        height={240}
        categoryLabelLines={2}
      />,
    );
    const [first] = categoryTicks(container);
    const spans = Array.from(first.querySelectorAll('tspan')).map((s) => s.textContent);
    expect(spans).toEqual(['Ingeniería de Sistemas', '(Diurno)']);
    expect(first.querySelector('title')!.textContent).toBe(CAREERS[0]);
    expect(noArrow(container)).toBe(true);
  });

  it('categoryLabelLines: 1 never wraps and a cut label keeps its <title>', () => {
    const { container } = render(
      <BarChart
        categories={CAREERS}
        series={INSCRITOS}
        orientation="horizontal"
        height={240}
        categoryLabelWidth={110}
        categoryLabelLines={1}
      />,
    );
    const first = categoryTicks(container)[0];
    expect(first.querySelector('tspan')).toBeNull();
    expect(first.textContent!.replace(CAREERS[0], '')).toMatch(/…$/);
    expect(first.querySelector('title')!.textContent).toBe(CAREERS[0]);
  });

  it('categoryLabelWidth in px moves the plot so both long names read whole', () => {
    const wide = render(
      <BarChart
        categories={CAREERS}
        series={INSCRITOS}
        orientation="horizontal"
        height={120}
        categoryLabelWidth={240}
      />,
    );
    const labels = categoryTicks(wide.container).map((t) =>
      t.textContent!.replace(t.querySelector('title')!.textContent!, ''),
    );
    expect(labels[0]).toBe(CAREERS[0]);
    expect(labels[1]).toBe(CAREERS[1]);
    // `'auto'` is the 0.26 column: the same DOM.
    const auto = render(
      <BarChart
        categories={CAREERS}
        series={INSCRITOS}
        orientation="horizontal"
        height={120}
        categoryLabelWidth="auto"
      />,
    );
    const plain = render(
      <BarChart categories={CAREERS} series={INSCRITOS} orientation="horizontal" height={120} />,
    );
    expect(auto.container.querySelector('svg')!.innerHTML).toBe(
      plain.container.querySelector('svg')!.innerHTML,
    );
  });
});

describe('R2 · labelRotation', () => {
  const cohorts = Array.from({ length: 17 }, (_, i) => `${2010 + i}-1`);
  const SERIES = [{ name: 'Promedio', data: cohorts.map((_, i) => 12 + i) }];

  it("bars: 'auto' rotates (as 0.26), 0 keeps them straight and thins them out", () => {
    const auto = render(<BarChart categories={cohorts} series={SERIES} height={220} />);
    const rotated = categoryTicks(auto.container).filter((t) => t.getAttribute('transform'));
    expect(rotated.length).toBe(cohorts.length);
    const explicit = render(
      <BarChart categories={cohorts} series={SERIES} height={220} labelRotation="auto" />,
    );
    expect(explicit.container.querySelector('svg')!.innerHTML).toBe(
      auto.container.querySelector('svg')!.innerHTML,
    );
    const straight = render(
      <BarChart categories={cohorts} series={SERIES} height={220} labelRotation={0} />,
    );
    const visible = categoryTicks(straight.container);
    expect(visible.every((t) => t.getAttribute('transform') === null)).toBe(true);
    expect(visible.length).toBeGreaterThan(0);
    expect(visible.length).toBeLessThan(cohorts.length);
  });

  it('bars: 0 with two-word labels draws two straight <tspan> lines, anchored middle', () => {
    const periods = ['Primer período', 'Segundo período', 'Tercer período'];
    const { container } = render(
      <BarChart
        categories={periods}
        series={[{ name: 'x', data: [1, 2, 3] }]}
        height={200}
        labelRotation={0}
        style={{ width: 260 }}
      />,
    );
    const first = categoryTicks(container)[0];
    expect(first.getAttribute('transform')).toBeNull();
    expect(first.getAttribute('text-anchor')).toBe('middle');
  });

  it('lines: 45 / 35 rotate by that angle when the labels do not fit', () => {
    for (const [angle, expected] of [
      [45, 'rotate(-45'],
      [35, 'rotate(-35'],
    ] as const) {
      const { container } = render(
        <LineChart categories={cohorts} series={SERIES} height={220} labelRotation={angle} />,
      );
      const first = categoryTicks(container)[0];
      expect(first.getAttribute('transform')).toContain(expected);
    }
  });
});

describe('R3 · dark theme: KaiChartsProvider theme pair', () => {
  const pair = {
    light: { tooltipBg: '#1f2937', surface: '#fff', fontSize: 13 },
    dark: { tooltipBg: '#f9fafb', surface: '#111' },
  };
  const DAYS = ['lun', 'mar', 'mié'];
  const SERIES = [{ name: 'Actas', data: [3, 5, 4] }];

  afterEach(() => {
    document.head.querySelectorAll('style[data-kc-theme]').forEach((s) => s.remove());
  });

  it('emits one <style data-kc-theme> with :root + .dark rules and no inline tokens on roots', () => {
    const { container } = render(
      <KaiChartsProvider config={{ theme: pair }}>
        <BarChart categories={DAYS} series={SERIES} />
        <LineChart categories={DAYS} series={SERIES} />
        <KpiCard label="Actas" value={12} />
      </KaiChartsProvider>,
    );
    const styles = document.querySelectorAll('style[data-kc-theme]');
    expect(styles.length).toBe(1);
    const css = styles[0].textContent!;
    expect(css).toContain(':root {');
    expect(css).toContain('.dark {');
    expect(css).toContain('--kc-tooltip-bg: #1f2937');
    expect(css).toContain('--kc-tooltip-bg: #f9fafb');
    expect(css).toContain('--kc-font-size: 13px');
    for (const selector of ['.kc-bar-chart', '.kc-line-chart', '.kc-kpi']) {
      const root = container.querySelector<HTMLElement>(selector)!;
      expect(root.getAttribute('style')).toBeNull();
    }
  });

  it("darkSelector: 'media' writes a prefers-color-scheme block; a custom selector is used as is", () => {
    const media = render(
      <KaiChartsProvider config={{ theme: { ...pair, darkSelector: 'media' } }}>
        <KpiCard label="Actas" value={12} />
      </KaiChartsProvider>,
    );
    expect(document.querySelector('style[data-kc-theme]')!.textContent).toContain(
      '@media (prefers-color-scheme: dark)',
    );
    media.unmount();
    render(
      <KaiChartsProvider config={{ theme: { ...pair, darkSelector: '[data-theme="dark"]' } }}>
        <KpiCard label="Actas" value={12} />
      </KaiChartsProvider>,
    );
    expect(document.querySelector('style[data-kc-theme]')!.textContent).toContain(
      '[data-theme="dark"] {',
    );
  });

  it('a plain theme keeps the inline tokens of 0.26 and writes no <style>', () => {
    const { container } = render(
      <KaiChartsProvider config={{ theme: { fontSize: 13 } }}>
        <BarChart categories={DAYS} series={SERIES} />
      </KaiChartsProvider>,
    );
    expect(document.querySelector('style[data-kc-theme]')).toBeNull();
    const root = container.querySelector<HTMLElement>('.kc-bar-chart')!;
    expect(root.style.getPropertyValue('--kc-font-size')).toBe('13px');
  });

  it('the light theme of the pair still gives the input defaults (legend position)', () => {
    const { container } = render(
      <KaiChartsProvider config={{ theme: { light: { legendPosition: 'top' }, dark: {} } }}>
        <BarChart
          categories={DAYS}
          series={[...SERIES, { name: 'Citas', data: [1, 2, 3] }]}
          showLegend
        />
      </KaiChartsProvider>,
    );
    const root = container.querySelector('.kc-bar-chart')!;
    expect(root.firstElementChild!.getAttribute('data-kc-part')).toBe('legend');
  });
});

describe('R4 · KpiCard variant="plain"', () => {
  it('adds kc-kpi--plain when asked; the default root keeps the 0.26 class list', () => {
    const plain = render(<KpiCard label="Estudiantes" value={1200} variant="plain" />);
    expect(plain.container.firstElementChild!.className).toBe('kc-chart kc-kpi kc-kpi--plain');
    const byDefault = render(<KpiCard label="Estudiantes" value={1200} />);
    expect(byDefault.container.firstElementChild!.className).toBe('kc-chart kc-kpi');
    const card = render(<KpiCard label="Estudiantes" value={1200} variant="card" />);
    expect(card.container.firstElementChild!.className).toBe('kc-chart kc-kpi kc-kpi--card');
  });

  it('keeps icon, spark, target and the aria-label', () => {
    const { container } = render(
      <KpiCard
        label="Estudiantes"
        value={36}
        variant="plain"
        icon={<svg />}
        spark={[1, 2, 3]}
        target={40}
      />,
    );
    expect(container.querySelector('[data-kc-part="icon"]')).not.toBeNull();
    expect(container.querySelector('[data-kc-part="spark"]')).not.toBeNull();
    expect(container.querySelector('[data-kc-part="target"]')).not.toBeNull();
    expect(container.firstElementChild!.getAttribute('aria-label')).toContain('Estudiantes: 36');
  });
});

describe('R5 · printable: FunnelChart and GaugeChart', () => {
  const STEPS = [
    { label: 'Inscritos', value: 1200 },
    { label: 'Cursando', value: 980 },
    { label: 'Aprobados', value: 640 },
  ];

  it('funnel: the step labels carry kc-funnel__label--svg only with printable', () => {
    const plain = render(<FunnelChart steps={STEPS} />);
    expect(plain.container.querySelector('.kc-funnel__label--svg')).toBeNull();
    const { container } = render(<FunnelChart steps={STEPS} printable />);
    const labels = container.querySelectorAll('svg text[data-kc-part="step-label"]');
    expect(labels.length).toBe(3);
    labels.forEach((t) => expect(t.classList.contains('kc-funnel__label--svg')).toBe(true));
    expect(container.querySelector('.kc-funnel__text')).not.toBeNull();
    expect(noArrow(container)).toBe(true);
  });

  it('gauge: value, caption and target as <text> inside the svg; HTML copies hidden', () => {
    const plain = render(
      <GaugeChart value={72.5} target={{ value: 80 }} caption="del mes" label="Avance" />,
    );
    expect(plain.container.querySelector('svg text')).toBeNull();
    expect(plain.container.querySelector('.kc-print-hidden')).toBeNull();
    const { container } = render(
      <GaugeChart
        value={72.5}
        bands={[
          { from: 0, to: 60, label: 'Bajo' },
          { from: 60, to: 100, label: 'Aceptable' },
        ]}
        target={{ value: 80 }}
        caption="del mes"
        label="Avance"
        printable
      />,
    );
    const svg = container.querySelector('svg.kc-gauge__svg')!;
    const value = svg.querySelector('text.kc-gauge__value--svg')!;
    expect(value.textContent).toMatch(/^72,5\s?%$/);
    const captions = Array.from(svg.querySelectorAll('text.kc-gauge__caption--svg')).map(
      (t) => t.textContent,
    );
    expect(captions).toEqual(['Aceptable', 'del mes']);
    expect(svg.querySelector('text.kc-gauge__target--svg')!.textContent).toMatch(/^Meta 80\s?%$/);
    // The HTML copies stay (layout) but hidden from print and screen readers.
    for (const selector of ['.kc-gauge__center', '.kc-gauge__caption', '.kc-gauge__target-label']) {
      const copy = container.querySelector(selector)!;
      expect(copy.classList.contains('kc-print-hidden')).toBe(true);
      expect(copy.getAttribute('aria-hidden')).toBe('true');
    }
    // The meter keeps its accessible value.
    expect(container.querySelector('[role="meter"]')!.getAttribute('aria-valuetext')).toMatch(
      /72,5\s?%/,
    );
    expect(noArrow(container)).toBe(true);
  });
});

describe('R6 · partialFrom without category axis (LineChart)', () => {
  const periods = ['1-2024', '2-2024', '1-2025', '2-2025', '1-2026'];
  const SERIES = [{ name: '% aprobación', data: [70, 72, 68, 75, 60] }];

  it('draws the hatched band with and without the category axis', () => {
    const withAxis = render(<LineChart categories={periods} series={SERIES} partialFrom={4} />);
    const band = withAxis.container.querySelector<SVGRectElement>('rect.kc-partial-band')!;
    expect(band).not.toBeNull();
    expect(band.getAttribute('fill')).toMatch(/^url\(#kc-partial-/);
    expect(withAxis.container.querySelector('pattern .kc-partial-band__stripe')).not.toBeNull();
    const noAxis = render(
      <LineChart categories={periods} series={SERIES} partialFrom={4} showCategoryAxis={false} />,
    );
    const band2 = noAxis.container.querySelector<SVGRectElement>('rect.kc-partial-band')!;
    expect(band2).not.toBeNull();
    expect(Number(band2.getAttribute('width'))).toBeGreaterThan(0);
    expect(categoryTicks(noAxis.container).length).toBe(0);
    expect(categoryTicks(withAxis.container).length).toBe(periods.length);
    // Without partial categories nothing is added (0.26 DOM).
    const none = render(<LineChart categories={periods} series={SERIES} />);
    expect(none.container.querySelector('rect.kc-partial-band')).toBeNull();
    expect(none.container.querySelector('defs')).toBeNull();
  });

  it('partialLegend={false} hides the «En curso» legend entry', () => {
    const texts = (c: Element) =>
      Array.from(c.querySelectorAll('[data-kc-part="legend-item"]')).map((e) => e.textContent);
    const shown = render(
      <LineChart categories={periods} series={SERIES} partialFrom={4} showLegend />,
    );
    expect(texts(shown.container).length).toBe(2);
    const hidden = render(
      <LineChart
        categories={periods}
        series={SERIES}
        partialFrom={4}
        showLegend
        partialLegend={false}
      />,
    );
    expect(texts(hidden.container)).toEqual(['% aprobación']);
  });
});

describe('R7 · reference label vs. end labels (LineChart)', () => {
  const periods = ['1-2024', '2-2024', '1-2025', '2-2025', '1-2026', '2-2026'];
  const cohort = (i: number, last: number) => ({
    name: `Cohorte ${2018 + i}`,
    data: [14, 13.5, 13, 12.5, 12, last],
  });
  const SERIES = [cohort(0, 15), cohort(1, 10.4), cohort(2, 9.8), cohort(3, 10.1)];
  const refLabel = (c: Element) => c.querySelector('[data-kc-part="reference-label"]')!;
  const plotX = (c: Element) =>
    Number(c.querySelector('[data-kc-part="axis-line"]')!.getAttribute('x1'));

  it('stays at the end by default and moves to the start when an end label covers it', () => {
    const base = render(
      <LineChart
        categories={periods}
        series={SERIES}
        height={260}
        referenceLines={[{ value: 10, label: 'Mínimo aprobatorio' }]}
      />,
    );
    expect(refLabel(base.container).getAttribute('text-anchor')).toBe('end');
    const auto = render(
      <LineChart
        categories={periods}
        series={SERIES}
        height={260}
        showEndValues
        endLabel="name"
        referenceLines={[{ value: 10, label: 'Mínimo aprobatorio' }]}
      />,
    );
    const label = refLabel(auto.container);
    expect(label.getAttribute('text-anchor')).toBe('start');
    expect(Number(label.getAttribute('x'))).toBe(plotX(auto.container));
  });

  it('referenceLabelAnchor as chart default and labelAnchor per line', () => {
    const start = render(
      <LineChart
        categories={periods}
        series={SERIES}
        height={260}
        referenceLabelAnchor="start"
        referenceLines={[{ value: 10, label: 'Mínimo aprobatorio' }]}
      />,
    );
    expect(refLabel(start.container).getAttribute('text-anchor')).toBe('start');
    const perLine = render(
      <LineChart
        categories={periods}
        series={SERIES}
        height={260}
        showEndValues
        endLabel="name"
        referenceLines={[{ value: 10, label: 'Mínimo aprobatorio', labelAnchor: 'end' }]}
      />,
    );
    expect(refLabel(perLine.container).getAttribute('text-anchor')).toBe('end');
  });
});

describe('R8 · Heatmap columnGroups', () => {
  const blocks = ['07:00', '07:45', '08:30', '09:15', '10:00'];
  const days = ['Lun', 'Mar'];
  const data = [
    [3, 1, 2, 4, 0],
    [1, 2, 0, 3, 5],
  ];
  const groups = [
    { label: '07 h', columns: 2 },
    { label: '08 h', columns: 2 },
  ];

  it('draws the header band over the column labels and dividers at the group starts', () => {
    const { container } = render(
      <Heatmap rows={days} columns={blocks} data={data} columnGroups={groups} />,
    );
    const headerRows = container.querySelectorAll('thead tr');
    expect(headerRows.length).toBe(2);
    const cells = Array.from(headerRows[0].querySelectorAll('[data-kc-part="column-group"]'));
    expect(cells.map((c) => c.textContent)).toEqual(['07 h', '08 h']);
    expect(cells.map((c) => c.getAttribute('colspan'))).toEqual(['2', '2']);
    cells.forEach((c) => expect(c.classList.contains('kc-heatmap__col-group')).toBe(true));
    // The fifth column is past the last group: a blank header keeps the grid aligned.
    const blank = headerRows[0].lastElementChild!;
    expect(blank.getAttribute('colspan')).toBe('1');
    expect(blank.textContent).toBe('');
    // Column labels stay in their own row.
    expect(headerRows[1].querySelectorAll('[data-kc-part="column-header"]').length).toBe(5);
    // Divider on the first cell of the second group (column index 2), every row.
    const dividers = container.querySelectorAll('.kc-heatmap__cell.kc-heatmap__col-divider');
    expect(dividers.length).toBe(2);
    dividers.forEach((d) => expect(d.getAttribute('data-c')).toBe('2'));
  });

  it('without columnGroups the 0.26 DOM is unchanged', () => {
    const { container } = render(<Heatmap rows={days} columns={blocks} data={data} />);
    expect(container.querySelectorAll('thead tr').length).toBe(1);
    expect(container.querySelector('[data-kc-part="column-group"]')).toBeNull();
    expect(container.querySelector('.kc-heatmap__col-divider')).toBeNull();
  });
});

describe('R9 · ScatterChart includeZero', () => {
  const points = Array.from({ length: 50 }, (_, i) => ({ x: i + 1, y: 10 + (i % 11) }));
  const SERIES = [{ name: 'Índice', points }];
  const yLabels = (c: Element) =>
    Array.from(c.querySelectorAll('[data-kc-part="axis-y"] text')).map((t) =>
      t.textContent!.trim(),
    );

  it('omitted keeps the nice range of the data; true forces zero; false pads one step', () => {
    const base = render(<ScatterChart series={SERIES} height={300} />);
    expect(yLabels(base.container)).toContain('10');
    expect(yLabels(base.container)).toContain('20');
    const zero = render(<ScatterChart series={SERIES} height={300} includeZero />);
    expect(yLabels(zero.container)).toContain('0');
    const fit = render(<ScatterChart series={SERIES} height={300} includeZero={false} />);
    expect(yLabels(fit.container)).toContain('8');
    expect(yLabels(fit.container)).toContain('22');
    expect(yLabels(fit.container)).not.toContain('0');
  });
});

describe('R10 · KpiCard emptyText', () => {
  it('prints the text where the value goes; keeps icon, label, slots and aria-label', () => {
    const { container } = render(
      <KpiCard
        label="Asistencia registrada"
        value={0}
        icon={<svg />}
        spark={[1, 2, 3]}
        target={10}
        trend={0.2}
        reserveSlots
        emptyText="Sin clases cerradas en este período"
      />,
    );
    const empty = container.querySelector('[data-kc-part="empty"]')!;
    expect(empty.classList.contains('kc-kpi__empty')).toBe(true);
    expect(empty.textContent).toBe('Sin clases cerradas en este período');
    expect(container.querySelector('[data-kc-part="value"]')).toBeNull();
    expect(container.querySelector('[data-kc-part="icon"]')).not.toBeNull();
    expect(container.querySelector('[data-kc-part="label"]')!.textContent).toBe(
      'Asistencia registrada',
    );
    expect(container.querySelector('[data-kc-part="spark"]')).toBeNull();
    expect(container.querySelector('[data-kc-part="target"]')).toBeNull();
    expect(container.querySelector('[data-kc-part="trend"]')).toBeNull();
    expect(container.querySelectorAll('[data-kc-part="slot"]').length).toBe(2);
    expect(container.firstElementChild!.getAttribute('aria-label')).toContain(
      'Asistencia registrada',
    );
  });

  it('loading wins over emptyText', () => {
    const { container } = render(
      <KpiCard label="Asistencia" value={0} emptyText="Sin clases" loading />,
    );
    expect(container.querySelector('[data-kc-part="empty"]')).toBeNull();
    expect(container.firstElementChild!.getAttribute('aria-busy')).toBe('true');
  });
});

describe('R11 · KpiCard footer slot', () => {
  it('renders the footer under the spark/target row and never navigates by itself', () => {
    const { container } = render(
      <KpiCard
        label="Sin foto"
        value={12}
        spark={[1, 2]}
        footer={<a href="/students?hasPhoto=false">Ver detalle</a>}
      />,
    );
    const footer = container.querySelector('[data-kc-part="footer"]')!;
    expect(footer.classList.contains('kc-kpi__footer')).toBe(true);
    expect(footer.querySelector('a')!.getAttribute('href')).toBe('/students?hasPhoto=false');
    const body = container.querySelector('.kc-kpi__body')!;
    expect(body.lastElementChild).toBe(footer);
    expect(
      Array.from(body.children).indexOf(container.querySelector('[data-kc-part="spark"]')!),
    ).toBeLessThan(Array.from(body.children).indexOf(footer));
  });

  it('reserveSlots keeps the footer line without a footer; the default DOM has none', () => {
    const reserved = render(<KpiCard label="Sin foto" value={12} reserveSlots />);
    const box = reserved.container.querySelector('[data-kc-part="footer"]')!;
    expect(box).not.toBeNull();
    expect(box.textContent).toBe('');
    expect(box.getAttribute('aria-hidden')).toBe('true');
    const plain = render(<KpiCard label="Sin foto" value={12} />);
    expect(plain.container.querySelector('[data-kc-part="footer"]')).toBeNull();
  });
});
