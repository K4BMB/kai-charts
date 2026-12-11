import { ComponentFixture, TestBed } from '@angular/core/testing';
import { KcBarChart } from './bar-chart/bar-chart';
import { KcKpiCard } from './kpi-card/kpi-card';
import { KcLineChart } from './line-chart/line-chart';

const LONG = ['Transcripción 1', 'Transcripción 2', 'Transcripción 3', 'Transcripción 4'];
const STAGES = ['Verificación', 'Sala Resolutoria de la Comisión Nacional', 'Finalizadas'];

describe('axis labels and value axis (bar and line charts)', () => {
  let bar: ComponentFixture<KcBarChart>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [KcBarChart, KcLineChart, KcKpiCard],
    }).compileComponents();
    bar = TestBed.createComponent(KcBarChart);
  });

  const categoryTicks = (root: HTMLElement) =>
    Array.from(root.querySelectorAll<SVGTextElement>('text.kc-tick')).filter((t) =>
      t.querySelector('title'),
    );

  it('rotates category labels that do not fit their band and keeps them whole', () => {
    bar.componentRef.setInput('categories', [...LONG, 'Transcripción 5', 'Transcripción 6']);
    bar.componentRef.setInput('series', [{ name: 'Actas', data: [1, 2, 3, 4, 5, 6] }]);
    bar.detectChanges();
    const ticks = categoryTicks(bar.nativeElement).filter((t) => t.getAttribute('transform'));
    expect(ticks).toHaveLength(6);
    expect(ticks[0].getAttribute('transform')).toMatch(/^rotate\(-35 /);
    expect(ticks[0].getAttribute('text-anchor')).toBe('end');
    expect(ticks[0].textContent).toContain('Transcripción 1');
    expect(ticks[0].textContent).not.toContain('…');
  });

  it('wraps long names of a horizontal bar chart into two lines', () => {
    bar.componentRef.setInput('orientation', 'horizontal');
    bar.componentRef.setInput('height', 300);
    bar.componentRef.setInput('categories', STAGES);
    bar.componentRef.setInput('series', [{ name: 'Min', data: [0.8, 2.7, 1.2] }]);
    bar.detectChanges();
    const wrapped = categoryTicks(bar.nativeElement).find((t) => t.querySelector('tspan'))!;
    const lines = Array.from(wrapped.querySelectorAll('tspan')).map((s) => s.textContent?.trim());
    expect(lines).toHaveLength(2);
    expect(lines[0]).toBe('Sala Resolutoria de la');
    expect(wrapped.querySelector('title')?.textContent).toBe(STAGES[1]);
    expect(wrapped.querySelectorAll('tspan')[1].getAttribute('dy')).toBe('1.2em');
  });

  it('formats the value axis with axisFormat and colors bars by sign', () => {
    bar.componentRef.setInput('categories', ['A', 'B', 'C']);
    bar.componentRef.setInput('series', [{ name: 'Neto', data: [1200, -800, 400] }]);
    bar.componentRef.setInput('axisFormat', (v: number) => `${v / 1000}k`);
    bar.componentRef.setInput('colorBySign', true);
    bar.detectChanges();
    const valueTicks = Array.from(
      (bar.nativeElement as HTMLElement).querySelectorAll<SVGTextElement>(
        'text.kc-tick[text-anchor="end"]',
      ),
    ).map((t) => t.textContent?.trim());
    expect(valueTicks.length).toBeGreaterThan(1);
    expect(valueTicks.every((t) => t?.endsWith('k'))).toBe(true);
    const fills = Array.from(
      (bar.nativeElement as HTMLElement).querySelectorAll<SVGPathElement>('path.kc-bar'),
    ).map((b) => b.style.fill);
    expect(fills[0]).toContain('--kc-positive');
    expect(fills[1]).toContain('--kc-negative');
  });

  it('formats the line-chart value axis with axisFormat', () => {
    const line = TestBed.createComponent(KcLineChart);
    line.componentRef.setInput('categories', ['ene', 'feb', 'mar']);
    line.componentRef.setInput('series', [{ name: 'Monto', data: [1500, 2500, 2000] }]);
    line.componentRef.setInput('axisFormat', (v: number) => `${v / 1000}k`);
    line.detectChanges();
    const valueTicks = Array.from(
      (line.nativeElement as HTMLElement).querySelectorAll('text.kc-tick[text-anchor="end"]'),
    ).map((t) => t.textContent?.trim());
    expect(valueTicks.every((t) => t?.endsWith('k'))).toBe(true);
  });

  it('draws the card frame with variant="card"', () => {
    const kpi = TestBed.createComponent(KcKpiCard);
    kpi.componentRef.setInput('label', 'Viajes');
    kpi.componentRef.setInput('value', 12);
    kpi.detectChanges();
    const host = kpi.nativeElement as HTMLElement;
    expect(host.classList).not.toContain('kc-kpi--card');
    kpi.componentRef.setInput('variant', 'card');
    kpi.detectChanges();
    expect(host.classList).toContain('kc-kpi--card');
  });
});
