import { fireEvent, render } from '@testing-library/react';
import {
  WaterfallChart,
  type WaterfallChartProps,
  type WaterfallStepEvent,
} from './waterfall-chart';

const CATEGORIES = ['Ingreso', 'Socio', 'Combustible', 'Peajes', 'Utilidad'];
const DATA = [1000, -300, -60, -10, 630];
/** One step of each kind: total, down, up, down, total. */
const MIXED = [1000, -300, 120, -60, 760];
const PENDING = [null, -300, -60, -10, null];

/** Intl output may contain no-break spaces: compare with plain spaces. */
const norm = (text: string | null | undefined) => (text ?? '').replace(/\s/g, ' ').trim();

describe('WaterfallChart', () => {
  let element: HTMLElement;

  function mount(props: Partial<WaterfallChartProps> = {}) {
    const result = render(<WaterfallChart categories={CATEGORIES} data={DATA} {...props} />);
    element = result.container;
    return result;
  }

  const root = () => element.firstElementChild as HTMLElement;
  const svg = () => element.querySelector('svg.kc-svg')!;
  const bars = () => Array.from(element.querySelectorAll<SVGPathElement>('path.kc-waterfall__bar'));
  const missing = () =>
    Array.from(element.querySelectorAll<SVGTextElement>('text.kc-waterfall__missing'));
  const connectors = () =>
    Array.from(element.querySelectorAll<SVGLineElement>('line.kc-waterfall__connector'));
  const values = () =>
    Array.from(element.querySelectorAll('text.kc-value')).map((t) => norm(t.textContent));
  const tooltip = () => element.querySelector<HTMLElement>('.kc-tooltip');
  /** Bounding box of a bar path (the M/H/V/A commands `barPath` emits): x, y, width, height. */
  const box = (el: Element) => {
    const xs: number[] = [];
    const ys: number[] = [];
    for (const m of (el.getAttribute('d') ?? '').matchAll(/([MHVA])([^MHVAZ]*)/g)) {
      const n = m[2].split(/[ ,]+/).filter(Boolean).map(Number);
      if (m[1] === 'H') xs.push(n[0]);
      else if (m[1] === 'V') ys.push(n[0]);
      else (xs.push(n[n.length - 2]), ys.push(n[n.length - 1]));
    }
    const x = Math.min(...xs);
    const y = Math.min(...ys);
    return { x, y, width: Math.max(...xs) - x, height: Math.max(...ys) - y };
  };

  it('draws the bar-chart frame', () => {
    mount({ label: 'Resultado del viaje' });
    expect(root().className).toBe('kc-chart kc-waterfall-chart');
    expect(element.querySelector('.kc-plot > svg.kc-svg')).not.toBeNull();
    expect(svg().getAttribute('viewBox')).toBe('0 0 600 280');
    expect(svg().getAttribute('height')).toBe('280');
    expect(svg().getAttribute('width')).toBe('100%');
    expect(svg().getAttribute('role')).toBe('group');
    expect(svg().getAttribute('aria-label')).toBe('Resultado del viaje');
    expect(element.querySelectorAll('line.kc-grid').length).toBeGreaterThan(1);
    expect(element.querySelectorAll('line.kc-axis')).toHaveLength(1);
    const categoryTitles = Array.from(element.querySelectorAll('text.kc-tick title')).map(
      (t) => t.textContent,
    );
    expect(categoryTitles).toEqual(CATEGORIES);
  });

  it('(1) draws one bar per non-null step with its kind class and fill', () => {
    mount({ data: MIXED });
    expect(bars()).toHaveLength(5);
    expect(bars().map((b) => b.getAttribute('class'))).toEqual([
      'kc-waterfall__bar kc-waterfall__bar--total',
      'kc-waterfall__bar kc-waterfall__bar--down',
      'kc-waterfall__bar kc-waterfall__bar--up',
      'kc-waterfall__bar kc-waterfall__bar--down',
      'kc-waterfall__bar kc-waterfall__bar--total',
    ]);
    const fills = bars().map((b) => b.getAttribute('style'));
    expect(fills[0]).toContain('var(--kc-color-1');
    expect(fills[1]).toContain('var(--kc-negative');
    expect(fills[2]).toContain('var(--kc-positive');
    expect(bars().map((b) => b.dataset.index)).toEqual(['0', '1', '2', '3', '4']);
    expect(bars().every((b) => b.getAttribute('role') === 'img')).toBe(true);
    expect(bars().every((b) => b.getAttribute('tabindex') === '0')).toBe(true);
    expect(bars()[1].getAttribute('aria-label')).toBe('Socio: -300 (acumulado 700)');
    expect(bars()[0].getAttribute('aria-label')).toBe('Ingreso: 1.000');

    const { rerender } = mount({ data: MIXED, colors: { up: '#00aa00', total: '#123456' } });
    expect(bars()[2].getAttribute('style')).toMatch(/#00aa00|rgb\(0, 170, 0\)/);
    expect(bars()[0].getAttribute('style')).toMatch(/#123456|rgb\(18, 52, 86\)/);
    expect(bars()[1].getAttribute('style')).toContain('var(--kc-negative');

    // totalIndexes: only the first step stands on the axis.
    rerender(<WaterfallChart categories={CATEGORIES} data={DATA} totalIndexes={[0]} />);
    expect(bars()[4].getAttribute('class')).toBe('kc-waterfall__bar kc-waterfall__bar--up');
  });

  it('(2) floats each intermediate step from the running total', () => {
    mount();
    const [first, second, third] = bars().map(box);
    // 1000 then -300: the falling step starts at the top of the first bar.
    expect(second.y).toBeCloseTo(first.y, 2);
    expect(second.height / first.height).toBeCloseTo(0.3, 1);
    // -60 starts where -300 ended.
    expect(third.y).toBeCloseTo(second.y + second.height, 1);
    // Totals stand on the axis line.
    const axis = Number(element.querySelector('line.kc-axis')?.getAttribute('y1'));
    expect(first.y + first.height).toBeCloseTo(axis, 1);
  });

  it('(3) signs the value labels of intermediate steps and prints totals plain', () => {
    const { rerender } = mount({
      categories: ['Inicio', 'Sube', 'Baja', 'Fin'],
      data: [100, 20, -5, 115],
    });
    expect(values()).toEqual(['100', '+20', '-5', '115']);

    rerender(
      <WaterfallChart
        categories={['Inicio', 'Sube', 'Baja', 'Fin']}
        data={[100, 20, -5, 115]}
        showValues={false}
      />,
    );
    expect(values()).toEqual([]);
  });

  it('(4) draws a focusable "sin dato" label and no bar for null steps', () => {
    const { rerender } = mount({ data: PENDING });
    expect(bars()).toHaveLength(3);
    expect(bars().map((b) => b.dataset.index)).toEqual(['1', '2', '3']);
    expect(missing()).toHaveLength(2);
    expect(missing().map((t) => t.textContent)).toEqual(['sin dato', 'sin dato']);
    expect(missing().map((t) => t.getAttribute('aria-label'))).toEqual([
      'Ingreso: sin dato',
      'Utilidad: sin dato',
    ]);
    for (const label of missing()) {
      expect(label.getAttribute('role')).toBe('img');
      expect(label.getAttribute('tabindex')).toBe('0');
      expect(label.getAttribute('text-anchor')).toBe('middle');
    }
    // The missing step is never drawn as zero: no value label for it.
    expect(values()).toEqual(['-300', '-60', '-10']);

    rerender(<WaterfallChart categories={CATEGORIES} data={PENDING} missingText="pendiente" />);
    expect(missing().map((t) => t.textContent)).toEqual(['pendiente', 'pendiente']);
    expect(missing()[0].getAttribute('aria-label')).toBe('Ingreso: pendiente');
  });

  it('(5) joins consecutive bars with connectors, dashed across a missing step', () => {
    const { rerender } = mount();
    expect(connectors()).toHaveLength(4);
    expect(connectors().some((c) => c.classList.contains('kc-waterfall__connector--gap'))).toBe(
      false,
    );
    // The first connector leaves the first bar at its running level (its top).
    const first = box(bars()[0]);
    expect(Number(connectors()[0].getAttribute('y1'))).toBeCloseTo(first.y, 1);
    expect(connectors()[0].getAttribute('y1')).toBe(connectors()[0].getAttribute('y2'));

    rerender(<WaterfallChart categories={CATEGORIES} data={[1000, null, -60, -10, 630]} />);
    expect(connectors()).toHaveLength(3);
    expect(connectors().map((c) => c.getAttribute('class'))).toEqual([
      'kc-waterfall__connector kc-waterfall__connector--gap',
      'kc-waterfall__connector',
      'kc-waterfall__connector',
    ]);
  });

  it('(6) opens the tooltip on focus with the Valor and Acumulado rows', () => {
    mount();
    const socio = bars()[1];
    const step = box(socio);
    fireEvent.focus(socio);
    expect(tooltip()?.getAttribute('aria-hidden')).toBe('true');
    expect(tooltip()?.className).toBe('kc-tooltip');
    expect(tooltip()?.querySelector('.kc-tooltip__title')?.textContent).toBe('Socio');
    const rows = Array.from(tooltip()!.querySelectorAll('.kc-tooltip__row'));
    expect(rows.map((r) => r.querySelector('.kc-tooltip__name')?.textContent)).toEqual([
      'Valor',
      'Acumulado',
    ]);
    expect(rows.map((r) => r.querySelector('.kc-tooltip__value')?.textContent)).toEqual([
      '-300',
      '700',
    ]);
    expect(rows[0].querySelector('.kc-tooltip__swatch')).not.toBeNull();
    expect(parseFloat(tooltip()!.style.left)).toBeCloseTo(step.x + step.width / 2, 1);
    expect(parseFloat(tooltip()!.style.top)).toBeCloseTo(step.y, 1);
    fireEvent.blur(socio);
    expect(tooltip()).toBeNull();

    // Totals: only the value row. Leaving the svg closes it too.
    fireEvent.mouseEnter(bars()[0]);
    expect(tooltip()?.querySelectorAll('.kc-tooltip__row')).toHaveLength(1);
    fireEvent.mouseLeave(svg());
    expect(tooltip()).toBeNull();
  });

  it('opens the tooltip of a missing step at its label, with the value name', () => {
    mount({ data: PENDING, valueName: 'Resultado' });
    const label = missing()[0];
    fireEvent.focus(label);
    expect(tooltip()?.querySelector('.kc-tooltip__title')?.textContent).toBe('Ingreso');
    const rows = Array.from(tooltip()!.querySelectorAll('.kc-tooltip__row'));
    expect(rows).toHaveLength(1);
    expect(rows[0].textContent).toBe('Resultadosin dato');
    expect(rows[0].querySelector('.kc-tooltip__swatch')).toBeNull();
    expect(tooltip()!.style.left).toBe(`${label.getAttribute('x')}px`);
    expect(tooltip()!.style.top).toBe(`${label.getAttribute('y')}px`);
    fireEvent.blur(label);
    expect(tooltip()).toBeNull();
  });

  it('(7) emits stepClick on click, Enter and Space over a bar', () => {
    const events: WaterfallStepEvent[] = [];
    mount({ data: PENDING, onStepClick: (e) => events.push(e) });
    const socio = bars()[0];
    fireEvent.click(socio);
    fireEvent.keyDown(socio, { key: 'Enter' });
    fireEvent.keyDown(socio, { key: ' ' });
    fireEvent.keyDown(socio, { key: 'Tab' });
    expect(events).toHaveLength(3);
    expect(events[0]).toEqual({
      index: 1,
      category: 'Socio',
      value: -300,
      cumulative: -300,
      kind: 'down',
    });
    // A missing label shows its tooltip but is not a step to activate.
    fireEvent.click(missing()[0]);
    expect(events).toHaveLength(3);
  });

  it('(8) formats ticks, labels and the tooltip as whole units of the currency', () => {
    mount({ currency: 'USD' });
    const ticks = Array.from(element.querySelectorAll('text.kc-tick'))
      .filter((t) => t.querySelector('title') === null)
      .map((t) => norm(t.textContent));
    expect(ticks).toContain('USD 1.000');
    expect(ticks.every((t) => t.includes('USD'))).toBe(true);
    expect(values()[0]).toBe('USD 1.000');
    expect(values().every((v) => v.includes('USD') && !v.includes(','))).toBe(true);
    expect(norm(bars()[1].getAttribute('aria-label'))).toContain('USD 700');

    const { rerender } = mount({ currency: 'USD', data: [1000.4, -300.2, -60, -10, 630.2] });
    expect(values()[0]).toBe('USD 1.000');
    rerender(
      <WaterfallChart
        categories={CATEGORIES}
        data={DATA}
        valueFormat={(v: number) => `${v / 1000}k`}
      />,
    );
    expect(values()[0]).toBe('1k');
  });

  it('(9) shows the empty and loading states', () => {
    const { rerender } = mount({ categories: [] });
    expect(root().className).toBe('kc-chart kc-waterfall-chart');
    expect(element.querySelector('.kc-state--empty')?.textContent?.trim()).toBe('Sin datos');
    expect(element.querySelector('.kc-state--empty')?.getAttribute('style')).toContain('280px');
    expect(element.querySelector('svg')).toBeNull();

    rerender(<WaterfallChart categories={CATEGORIES} data={[null, null, null, null, null]} />);
    expect(element.querySelector('.kc-state--empty')).not.toBeNull();
    rerender(<WaterfallChart categories={CATEGORIES} data={[]} emptyText="Sin resultado" />);
    expect(element.querySelector('.kc-state--empty')?.textContent?.trim()).toBe('Sin resultado');

    // Zeros are data.
    rerender(<WaterfallChart categories={CATEGORIES} data={[0, 0, 0, 0, 0]} />);
    expect(element.querySelector('.kc-state--empty')).toBeNull();
    expect(bars()).toHaveLength(5);

    rerender(<WaterfallChart categories={CATEGORIES} data={DATA} height={260} loading />);
    expect(element.querySelector('[aria-busy="true"]')).not.toBeNull();
    expect(element.querySelector('.kc-state--loading')?.getAttribute('style')).toContain('260px');
    expect(element.querySelector('svg')).toBeNull();

    rerender(<WaterfallChart categories={CATEGORIES} data={DATA} className="extra" />);
    expect(root().className).toBe('kc-chart kc-waterfall-chart extra');
  });

  it('(10) renders the mirror table with the value and the running total', () => {
    const { rerender } = mount({ showTable: true, label: 'Resultado del viaje' });
    const table = element.querySelector('.kc-table-wrap > table.kc-table')!;
    expect(table.querySelector('caption')?.textContent).toBe('Resultado del viaje');
    expect(Array.from(table.querySelectorAll('thead th')).map((th) => th.textContent)).toEqual([
      'Categoría',
      'Valor',
      'Acumulado',
    ]);
    const rows = () =>
      Array.from(element.querySelectorAll('tbody tr')).map((tr) =>
        Array.from(tr.children).map((cell) => cell.textContent),
      );
    expect(rows()).toEqual([
      ['Ingreso', '1.000', '1.000'],
      ['Socio', '-300', '700'],
      ['Combustible', '-60', '640'],
      ['Peajes', '-10', '630'],
      ['Utilidad', '630', '630'],
    ]);

    rerender(
      <WaterfallChart categories={CATEGORIES} data={PENDING} showTable valueName="Resultado" />,
    );
    expect(Array.from(element.querySelectorAll('thead th')).map((th) => th.textContent)).toEqual([
      'Categoría',
      'Resultado',
      'Acumulado',
    ]);
    expect(rows()).toEqual([
      ['Ingreso', '—', '—'],
      ['Socio', '-300', '-300'],
      ['Combustible', '-60', '-360'],
      ['Peajes', '-10', '-370'],
      ['Utilidad', '—', '—'],
    ]);

    rerender(<WaterfallChart categories={CATEGORIES} data={DATA} />);
    expect(element.querySelector('table')).toBeNull();
  });
});
