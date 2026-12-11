import { ComponentFixture, TestBed } from '@angular/core/testing';
import { KcWaterfallChart, WaterfallStepEvent } from './waterfall-chart';

const STEPS = ['Ingreso', 'Socio', 'Combustible', 'Peajes', 'Utilidad'];

/** Intl separates currency and number with a no-break space: compare with plain spaces. */
const plain = (text: string | null | undefined) => (text ?? '').replace(/\s+/g, ' ').trim();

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
  return { top: Math.min(...ys), bottom: Math.max(...ys), left: Math.min(...xs) };
};

describe('KcWaterfallChart', () => {
  let fixture: ComponentFixture<KcWaterfallChart>;
  let element: HTMLElement;

  beforeEach(async () => {
    await TestBed.configureTestingModule({ imports: [KcWaterfallChart] }).compileComponents();
    fixture = TestBed.createComponent(KcWaterfallChart);
    element = fixture.nativeElement as HTMLElement;
    fixture.componentRef.setInput('categories', STEPS);
    fixture.componentRef.setInput('data', [1000, -300, -60, -10, 630]);
    fixture.componentRef.setInput('label', 'Resultado del viaje');
  });

  const bars = () => Array.from(element.querySelectorAll<SVGPathElement>('.kc-waterfall__bar'));
  const texts = (selector: string) =>
    Array.from(element.querySelectorAll(selector)).map((el) => plain(el.textContent));

  it('draws one bar per step with the up / down / total class and fill', () => {
    fixture.componentRef.setInput('data', [100, 20, -5, 10, 125]);
    fixture.detectChanges();
    expect(element.classList).toContain('kc-chart');
    expect(element.classList).toContain('kc-waterfall-chart');
    const svg = element.querySelector('svg.kc-svg')!;
    expect(svg.getAttribute('role')).toBe('group');
    expect(svg.getAttribute('aria-label')).toBe('Resultado del viaje');
    expect(svg.getAttribute('width')).toBe('100%');
    expect(bars().map((b) => b.getAttribute('class'))).toEqual([
      'kc-waterfall__bar kc-waterfall__bar--total',
      'kc-waterfall__bar kc-waterfall__bar--up',
      'kc-waterfall__bar kc-waterfall__bar--down',
      'kc-waterfall__bar kc-waterfall__bar--up',
      'kc-waterfall__bar kc-waterfall__bar--total',
    ]);
    expect(bars()[1].style.fill).toContain('--kc-positive');
    expect(bars()[2].style.fill).toContain('--kc-negative');
    expect(bars()[0].style.fill).toContain('--kc-color-1');
    expect(bars().map((b) => b.getAttribute('data-index'))).toEqual(['0', '1', '2', '3', '4']);
  });

  it('floats an intermediate step from the running total', () => {
    fixture.detectChanges();
    const [income, partner, fuel] = bars().map(box);
    expect(partner.top).toBeCloseTo(income.top, 1);
    expect(partner.bottom).toBeLessThan(income.bottom);
    expect(fuel.top).toBeCloseTo(partner.bottom, 1);
  });

  it('signs the value labels of intermediate steps and keeps totals plain', () => {
    fixture.componentRef.setInput('data', [100, 20, -5, 10, 125]);
    fixture.detectChanges();
    expect(texts('.kc-value')).toEqual(['100', '+20', '-5', '+10', '125']);
    fixture.componentRef.setInput('showValues', false);
    fixture.detectChanges();
    expect(element.querySelectorAll('.kc-value')).toHaveLength(0);
  });

  it('renders a focusable "sin dato" label instead of a bar for null steps', () => {
    fixture.componentRef.setInput('data', [null, -300, -60, -10, null]);
    fixture.detectChanges();
    expect(bars()).toHaveLength(3);
    const missing = Array.from(element.querySelectorAll<SVGTextElement>('.kc-waterfall__missing'));
    expect(missing.map((m) => m.textContent?.trim())).toEqual(['sin dato', 'sin dato']);
    expect(missing[0].getAttribute('role')).toBe('img');
    expect(missing[0].getAttribute('tabindex')).toBe('0');
    expect(missing[0].getAttribute('aria-label')).toBe('Ingreso: sin dato');
    expect(bars()[0].getAttribute('aria-label')).toBe('Socio: -300 (acumulado -300)');
  });

  it('joins consecutive bars with connectors, dashed across a missing step', () => {
    fixture.componentRef.setInput('data', [100, 20, null, -5, 115]);
    fixture.detectChanges();
    const connectors = Array.from(element.querySelectorAll('.kc-waterfall__connector'));
    expect(connectors).toHaveLength(3);
    expect(connectors.map((c) => c.classList.contains('kc-waterfall__connector--gap'))).toEqual([
      false,
      true,
      false,
    ]);
    expect(connectors[0].getAttribute('y1')).toBe(connectors[0].getAttribute('y2'));
  });

  it('shows the value and the running total in the tooltip on focus', () => {
    fixture.detectChanges();
    bars()[1].dispatchEvent(new FocusEvent('focus'));
    fixture.detectChanges();
    expect(element.querySelector('.kc-tooltip__title')?.textContent?.trim()).toBe('Socio');
    expect(texts('.kc-tooltip__name')).toEqual(['Valor', 'Acumulado']);
    expect(texts('.kc-tooltip__value')).toEqual(['-300', '700']);

    bars()[1].dispatchEvent(new FocusEvent('blur'));
    fixture.detectChanges();
    expect(element.querySelector('.kc-tooltip')).toBeNull();

    fixture.componentRef.setInput('data', [null, -300, -60, -10, null]);
    fixture.detectChanges();
    element.querySelector('.kc-waterfall__missing')!.dispatchEvent(new FocusEvent('focus'));
    fixture.detectChanges();
    expect(texts('.kc-tooltip__value')).toEqual(['sin dato']);
  });

  it('emits stepClick on click and Enter', () => {
    const events: WaterfallStepEvent[] = [];
    fixture.componentInstance.stepClick.subscribe((e) => events.push(e));
    fixture.detectChanges();
    bars()[2].dispatchEvent(new MouseEvent('click', { bubbles: true }));
    bars()[4].dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
    expect(events).toEqual([
      { index: 2, category: 'Combustible', value: -60, cumulative: 640, kind: 'down' },
      { index: 4, category: 'Utilidad', value: 630, cumulative: 630, kind: 'total' },
    ]);
  });

  it('formats ticks and labels as currency with currency="USD"', () => {
    fixture.componentRef.setInput('currency', 'USD');
    fixture.detectChanges();
    expect(texts('.kc-value')[0]).toBe('USD 1.000');
    expect(texts('.kc-value')[1]).toBe('USD-300');
    expect(texts('.kc-tick[text-anchor="end"]').every((t) => t.startsWith('USD'))).toBe(true);
  });

  it('shows the empty state without data and the skeleton while loading', () => {
    fixture.componentRef.setInput('data', [null, null, null, null, null]);
    fixture.componentRef.setInput('emptyText', 'Sin resultado');
    fixture.detectChanges();
    expect(element.querySelector('svg')).toBeNull();
    expect(element.textContent).toContain('Sin resultado');

    fixture.componentRef.setInput('loading', true);
    fixture.detectChanges();
    expect(element.querySelector('[aria-busy="true"]')).not.toBeNull();
  });

  it('mirrors the steps in a table with the value and the running total', () => {
    fixture.componentRef.setInput('data', [1000, -300, null, -10, 690]);
    fixture.componentRef.setInput('showTable', true);
    fixture.detectChanges();
    const table = element.querySelector('table.kc-table')!;
    expect(table.querySelector('caption')?.textContent?.trim()).toBe('Resultado del viaje');
    const head = Array.from(table.querySelectorAll('thead th')).map((th) => th.textContent?.trim());
    expect(head.slice(1)).toEqual(['Valor', 'Acumulado']);
    const row = (i: number) =>
      Array.from(table.querySelectorAll('tbody tr')[i].children).map((c) => plain(c.textContent));
    expect(row(1)).toEqual(['Socio', '-300', '700']);
    expect(row(2)).toEqual(['Combustible', '—', '—']);
  });
});
