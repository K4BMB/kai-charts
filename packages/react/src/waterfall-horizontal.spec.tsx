import { fireEvent, render } from '@testing-library/react';
import { WaterfallChart, type WaterfallStepEvent } from './waterfall-chart';

/** C16 of the contract (v0.21): twelve long step names and the total, as rows. */
const STEPS = [
  'Recepción y verificación de los recaudos',
  'Captura de los datos del recién nacido',
  'Datos de la madre y del padre',
  'Comparecencia y declaración de los testigos',
  'Toma de huellas y fotografía',
  'Revisión de la transcripción',
  'Firma del registrador y de los comparecientes',
  'Impresión del acta en el libro',
  'Digitalización del documento',
  'Validación de calidad',
  'Envío a la oficina central',
  'Entrega de la copia certificada',
  'Tiempo total del trámite',
];
const MINUTES = [4, 6, 5, 7, 3, 4, 2, 3, 2, 3, 1, 2, 42];
const HEIGHT = STEPS.length * 32 + 40;

describe('WaterfallChart orientation="horizontal" (C16)', () => {
  let element: HTMLElement;
  let events: WaterfallStepEvent[];

  function mount(orientation?: 'vertical' | 'horizontal') {
    events = [];
    element = render(
      <WaterfallChart
        categories={STEPS}
        data={MINUTES}
        totalIndexes={[12]}
        height={HEIGHT}
        orientation={orientation}
        showTable
        label="Cómo se suma el tiempo"
        onStepClick={(event) => events.push(event)}
      />,
    ).container;
  }

  const bars = () => Array.from(element.querySelectorAll<SVGPathElement>('path.kc-waterfall__bar'));
  const ticks = () =>
    Array.from(element.querySelectorAll<SVGTextElement>('text.kc-tick')).filter(
      (t) => t.querySelector('title') !== null,
    );
  const tooltip = () => element.querySelector<HTMLElement>('.kc-tooltip');
  /** Bounding box of a bar path (the M/H/V/A commands `barPath` emits). */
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

  it('draws one bar per step, top to bottom, with the names never rotated', () => {
    mount('horizontal');
    expect(bars()).toHaveLength(13);
    const tops = bars().map((bar) => box(bar).y);
    expect(tops).toEqual([...tops].sort((a, b) => a - b));
    expect(ticks()).toHaveLength(13);
    expect(ticks().every((t) => !t.hasAttribute('transform'))).toBe(true);
    expect(ticks().map((t) => t.querySelector('title')?.textContent)).toEqual(STEPS);
    // Nothing is cut: every name is shown whole, on one line or two.
    for (const [i, t] of ticks().entries()) {
      const spans = Array.from(t.querySelectorAll('tspan'));
      const shown = spans.length
        ? spans.map((s) => s.textContent).join(' ')
        : t.lastChild?.textContent;
      expect(shown).toBe(STEPS[i]);
    }
    const wrapped = ticks().filter((t) => t.querySelectorAll('tspan').length === 2);
    expect(wrapped.length).toBeGreaterThan(0);
  });

  it('opens the tooltip at the end of a focused bar, on the side where it fits', () => {
    mount('horizontal');
    const bar = bars()[12];
    fireEvent.focus(bar);
    const tip = tooltip()!;
    expect(tip).not.toBeNull();
    // The total ends near the right edge: its box only fits on the left of the bar end.
    expect(tip.classList.contains('kc-tooltip--left')).toBe(true);
    expect(tip.querySelector('.kc-tooltip__title')?.textContent).toBe(STEPS[12]);
    const { x, y, width, height } = box(bar);
    expect(parseFloat(tip.style.left)).toBeCloseTo(x + width, 0);
    expect(parseFloat(tip.style.top)).toBeCloseTo(y + height / 2, 0);
    fireEvent.blur(bar);
    expect(tooltip()).toBeNull();
  });

  it('keeps the mirror table and the keyboard: 13 rows, Enter on step 3 emits index 3', () => {
    mount('horizontal');
    expect(element.querySelectorAll('table.kc-table tbody tr')).toHaveLength(13);
    fireEvent.keyDown(bars()[3], { key: 'Enter' });
    expect(events).toHaveLength(1);
    expect(events[0].index).toBe(3);
    expect(events[0].category).toBe(STEPS[3]);
  });

  it('vertical stays the default: same DOM with or without orientation="vertical"', () => {
    mount();
    const byDefault = element.innerHTML;
    mount('vertical');
    expect(element.innerHTML).toBe(byDefault);
    fireEvent.focus(bars()[3]);
    expect(tooltip()!.classList.contains('kc-tooltip--right')).toBe(false);
  });
});
