import { TestBed } from '@angular/core/testing';
import { KcBarChart } from './bar-chart/bar-chart';
import { KcProgressList } from './progress-list/progress-list';
import { KcRankingList } from './ranking-list/ranking-list';

const DAYS = ['7 dic', '8 dic', '9 dic', '10 dic', '11 dic', '12 dic', '13 dic'];
const DATA = [120, 180, 175, 190, 760, 1120, 1210];

describe('bar thickness, gaps and gradient', () => {
  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [KcBarChart, KcRankingList, KcProgressList],
    }).compileComponents();
  });

  function bar(inputs: Record<string, unknown>) {
    const fixture = TestBed.createComponent(KcBarChart);
    fixture.componentRef.setInput('categories', DAYS);
    fixture.componentRef.setInput('series', [{ name: 'Trámites', data: DATA }]);
    for (const [key, value] of Object.entries(inputs)) fixture.componentRef.setInput(key, value);
    fixture.detectChanges();
    return fixture.nativeElement as HTMLElement;
  }

  const widths = (root: HTMLElement) =>
    Array.from(root.querySelectorAll('path.kc-bar')).map((p) => {
      // barRadius 0: `M x0,y0 H x1 V y1 H x0 Z`
      const [x0, , x1] = (p.getAttribute('d') ?? '').match(/-?\d+(\.\d+)?/g)!.map(Number);
      return Math.round((x1 - x0) * 100) / 100;
    });

  it('barThicknessPx draws 28 px columns', () => {
    expect(new Set(widths(bar({ barThicknessPx: 28, barRadius: 0 })))).toEqual(new Set([28]));
  });

  it('accepts the px inputs as attributes (strings)', () => {
    expect(new Set(widths(bar({ barThicknessPx: '20', barRadius: 0 })))).toEqual(new Set([20]));
  });

  it('fill gradient: one linearGradient per series, unique per chart, used by every bar', () => {
    const a = bar({ fill: 'gradient' });
    const b = bar({ fill: 'gradient', gradient: { direction: 'across', from: 0.2, to: 0.9 } });
    const ga = a.querySelectorAll('linearGradient.kc-bar-gradient');
    expect(ga).toHaveLength(1);
    const id = ga[0].getAttribute('id')!;
    expect(id).toMatch(/^kc-grad-\d+-0-p$/);
    expect(b.querySelector('linearGradient')!.getAttribute('id')).not.toBe(id);
    const stops = ga[0].querySelectorAll('stop');
    expect(stops[0].getAttribute('stop-opacity')).toBe('0.35');
    expect(stops[1].getAttribute('stop-opacity')).toBe('1');
    expect((stops[0] as SVGStopElement).style.stopColor).not.toBe('');
    for (const p of Array.from(a.querySelectorAll<SVGPathElement>('path.kc-bar'))) {
      expect(p.style.fill).toBe(`url("#${id}")`);
    }
    expect(b.querySelector('linearGradient')!.getAttribute('x2')).toBe('1');
  });

  it('per series gradient and solid default: no defs without options', () => {
    const plain = bar({});
    expect(plain.querySelector('defs')).toBeNull();
    const mixed = bar({
      series: [
        { name: 'A', data: DATA },
        { name: 'B', data: DATA, fill: 'gradient' },
      ],
    });
    expect(mixed.querySelectorAll('linearGradient')).toHaveLength(1);
    const filled = Array.from(mixed.querySelectorAll<SVGPathElement>('path.kc-bar')).filter((p) =>
      p.style.fill.startsWith('url('),
    );
    expect(filled.map((p) => p.getAttribute('data-series'))).toEqual(DAYS.map(() => '1'));
  });

  it('lists: barFill gradient adds the modifier and only the opacities given', () => {
    const ranking = TestBed.createComponent(KcRankingList);
    ranking.componentRef.setInput('items', [{ label: 'A', value: 3 }]);
    ranking.componentRef.setInput('barFill', 'gradient');
    ranking.componentRef.setInput('gradient', { from: 0.2 });
    ranking.detectChanges();
    const host = ranking.nativeElement as HTMLElement;
    expect(host.classList).toContain('kc-ranking--gradient');
    expect(host.style.getPropertyValue('--kc-gradient-from-opacity')).toBe('0.2');
    expect(host.style.getPropertyValue('--kc-gradient-to-opacity')).toBe('');
    const progress = TestBed.createComponent(KcProgressList);
    progress.componentRef.setInput('items', [{ label: 'A', value: 3 }]);
    progress.detectChanges();
    const plain = progress.nativeElement as HTMLElement;
    expect(plain.classList).not.toContain('kc-progress--gradient');
    progress.componentRef.setInput('barFill', 'gradient');
    progress.detectChanges();
    expect(plain.classList).toContain('kc-progress--gradient');
  });
});
