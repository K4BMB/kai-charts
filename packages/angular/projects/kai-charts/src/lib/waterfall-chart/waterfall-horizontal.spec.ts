import { ComponentFixture, TestBed } from '@angular/core/testing';
import { KcWaterfallChart, WaterfallStepEvent } from './waterfall-chart';

const TIME_STEPS = [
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
const TIME_MINUTES = [4, 6, 5, 7, 3, 4, 2, 3, 2, 3, 1, 2, 42];

/** Bounding box of a bar path (`M x,y H x V y H x Z` with radius 0). */
const box = (el: Element) => {
  const xs: number[] = [];
  const ys: number[] = [];
  for (const m of (el.getAttribute('d') ?? '').matchAll(/([MHV])([^MHVZ]*)/g)) {
    const n = m[2].split(/[ ,]+/).filter(Boolean).map(Number);
    if (m[1] === 'H') xs.push(n[0]);
    else if (m[1] === 'V') ys.push(n[0]);
    else (xs.push(n[0]), ys.push(n[1]));
  }
  return {
    top: Math.min(...ys),
    bottom: Math.max(...ys),
    left: Math.min(...xs),
    right: Math.max(...xs),
  };
};

describe('KcWaterfallChart — orientation="horizontal" (C16)', () => {
  let fixture: ComponentFixture<KcWaterfallChart>;
  let element: HTMLElement;

  beforeEach(async () => {
    await TestBed.configureTestingModule({ imports: [KcWaterfallChart] }).compileComponents();
    fixture = TestBed.createComponent(KcWaterfallChart);
    element = fixture.nativeElement as HTMLElement;
    fixture.componentRef.setInput('categories', TIME_STEPS);
    fixture.componentRef.setInput('data', TIME_MINUTES);
    fixture.componentRef.setInput('totalIndexes', [12]);
    fixture.componentRef.setInput('height', 456);
    fixture.componentRef.setInput('orientation', 'horizontal');
    fixture.componentRef.setInput('label', 'Cómo se suma el tiempo');
  });

  const bars = () => Array.from(element.querySelectorAll<SVGPathElement>('.kc-waterfall__bar'));

  it('draws one row per step from top to bottom with the names never rotated', () => {
    fixture.detectChanges();
    expect(bars()).toHaveLength(13);
    const boxes = bars().map(box);
    for (let i = 1; i < boxes.length; i++) expect(boxes[i].top).toBeGreaterThan(boxes[i - 1].top);
    // Each intermediate step starts where the previous one ended (running total along x).
    expect(boxes[1].left).toBeCloseTo(boxes[0].right, 1);
    expect(bars()[12].getAttribute('class')).toContain('kc-waterfall__bar--total');
    const ticks = Array.from(element.querySelectorAll('text.kc-tick'));
    expect(ticks.length).toBeGreaterThan(0);
    expect(ticks.some((t) => t.hasAttribute('transform'))).toBe(false);
    const names = ticks.filter((t) => t.getAttribute('text-anchor') === 'end');
    expect(names.length).toBeGreaterThan(0);
    expect(names.map((t) => t.querySelector('title')?.textContent)).toEqual(
      TIME_STEPS.slice(0, names.length),
    );
    expect(element.textContent).not.toContain('…');
  });

  it('renders a wrapped step name as two tspan', () => {
    fixture.detectChanges();
    const wrapped = Array.from(element.querySelectorAll('text.kc-tick')).filter(
      (t) => t.querySelectorAll('tspan').length === 2,
    );
    expect(wrapped.length).toBeGreaterThan(0);
  });

  it('opens the tooltip at the end of the focused bar, on the side where it fits', () => {
    fixture.detectChanges();
    const bar = bars()[12];
    bar.dispatchEvent(new FocusEvent('focus'));
    fixture.detectChanges();
    const tooltip = element.querySelector<HTMLElement>('.kc-tooltip')!;
    expect(tooltip).not.toBeNull();
    // The total ends near the right edge: its box only fits on the left of the bar end.
    expect(tooltip.classList).toContain('kc-tooltip--left');
    const { right, top, bottom } = box(bar);
    expect(parseFloat(tooltip.style.left)).toBeCloseTo(right, 1);
    expect(parseFloat(tooltip.style.top)).toBeCloseTo((top + bottom) / 2, 1);
    expect(tooltip.querySelector('.kc-tooltip__title')?.textContent?.trim()).toBe(TIME_STEPS[12]);
  });

  it('keeps the mirror table and the keyboard', () => {
    fixture.componentRef.setInput('showTable', true);
    fixture.detectChanges();
    expect(element.querySelectorAll('table.kc-table tbody tr')).toHaveLength(13);
    const events: WaterfallStepEvent[] = [];
    fixture.componentInstance.stepClick.subscribe((e) => events.push(e));
    bars()[3].dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter' }));
    fixture.detectChanges();
    expect(events).toHaveLength(1);
    expect(events[0].index).toBe(3);
    expect(events[0].category).toBe(TIME_STEPS[3]);
  });

  it('keeps the vertical chart as before without orientation', () => {
    fixture.componentRef.setInput('orientation', 'vertical');
    fixture.detectChanges();
    const vertical = element.innerHTML;
    const tops = bars().map(box);
    expect(tops[1].left).toBeGreaterThan(tops[0].left);
    const other = TestBed.createComponent(KcWaterfallChart);
    other.componentRef.setInput('categories', TIME_STEPS);
    other.componentRef.setInput('data', TIME_MINUTES);
    other.componentRef.setInput('totalIndexes', [12]);
    other.componentRef.setInput('height', 456);
    other.componentRef.setInput('label', 'Cómo se suma el tiempo');
    other.detectChanges();
    expect((other.nativeElement as HTMLElement).innerHTML).toBe(vertical);
  });
});
