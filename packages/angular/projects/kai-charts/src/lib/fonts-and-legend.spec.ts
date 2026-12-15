import { TestBed } from '@angular/core/testing';
import { vi } from 'vitest';
import { KcBarChart } from './bar-chart/bar-chart';
import { KcLineChart } from './line-chart/line-chart';

const DAYS = ['8 dic', '9 dic', '10 dic', '11 dic', '12 dic', '13 dic', '14 dic'];
const ENDS = [
  { name: 'Meta del día', data: [900, 910, 920, 930, 940, 950, 963] },
  { name: 'Registrados', data: [700, 760, 820, 860, 900, 915, 928] },
  { name: 'Llegaron a Central', data: [600, 650, 700, 740, 780, 800, 811] },
];

/** Pretends the kai-charts stylesheet applies with every text at `size` (boxes 16 px tall). */
function mockFonts(size: string) {
  const proto = SVGElement.prototype as unknown as { getBBox?: () => DOMRect };
  proto.getBBox = () => ({ x: 0, y: 0, width: 40, height: 15.6 }) as DOMRect;
  const real = globalThis.getComputedStyle.bind(globalThis);
  return vi.spyOn(globalThis, 'getComputedStyle').mockImplementation((el: Element) => {
    const style = real(el);
    return new Proxy(style, {
      get(target, prop) {
        if (prop === 'fontSize') return size;
        if (prop === 'getPropertyValue') {
          return (name: string) =>
            name === '--kc-measure-fonts' ? '1' : target.getPropertyValue(name);
        }
        const value = Reflect.get(target, prop);
        return typeof value === 'function' ? value.bind(target) : value;
      },
    });
  });
}

const endYs = (root: HTMLElement) =>
  Array.from(root.querySelectorAll('text.kc-value'))
    .map((t) => Number(t.getAttribute('y')))
    .sort((a, b) => a - b);

describe('font sizes and legend placement', () => {
  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [KcBarChart, KcLineChart],
    }).compileComponents();
  });

  async function line(inputs: Record<string, unknown>) {
    const fixture = TestBed.createComponent(KcLineChart);
    fixture.componentRef.setInput('categories', DAYS);
    fixture.componentRef.setInput('series', ENDS);
    for (const [key, value] of Object.entries(inputs)) fixture.componentRef.setInput(key, value);
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
    return fixture.nativeElement as HTMLElement;
  }

  it('C4.1: with a 13 px theme the end labels are at least 16 px apart (their measured box)', async () => {
    const spy = mockFonts('13px');
    const root = await line({ showEndValues: true, endLabel: 'both', height: 300 });
    spy.mockRestore();
    delete (SVGElement.prototype as unknown as { getBBox?: unknown }).getBBox;
    const ys = endYs(root);
    expect(ys).toHaveLength(3);
    for (let i = 1; i < ys.length; i++) expect(ys[i] - ys[i - 1]).toBeGreaterThanOrEqual(16 - 0.01);
  });

  it('without the stylesheet the 12 px layout stays (14 px apart)', async () => {
    const ys = endYs(await line({ showEndValues: true, endLabel: 'both', height: 300 }));
    expect(Math.min(...ys.slice(1).map((y, i) => y - ys[i]))).toBeLessThan(15);
  });

  it('tickFontSize / valueFontSize set the tokens on the host', () => {
    const fixture = TestBed.createComponent(KcBarChart);
    fixture.componentRef.setInput('categories', DAYS);
    fixture.componentRef.setInput('series', ENDS);
    fixture.componentRef.setInput('tickFontSize', 14);
    fixture.componentRef.setInput('valueFontSize', '13');
    fixture.detectChanges();
    const host = fixture.nativeElement as HTMLElement;
    expect(host.style.getPropertyValue('--kc-tick-font-size')).toBe('14px');
    expect(host.style.getPropertyValue('--kc-value-font-size')).toBe('13px');
  });

  it('legendPosition top, align start and circle markers; none hides it', async () => {
    const fixture = TestBed.createComponent(KcBarChart);
    fixture.componentRef.setInput('categories', DAYS);
    fixture.componentRef.setInput('series', ENDS);
    fixture.componentRef.setInput('legendPosition', 'top');
    fixture.componentRef.setInput('legendAlign', 'start');
    fixture.componentRef.setInput('legendMarker', 'circle');
    fixture.detectChanges();
    const host = fixture.nativeElement as HTMLElement;
    const legend = host.querySelector('ul.kc-legend')!;
    expect(legend.className.trim().split(/\s+/).sort()).toEqual(
      ['kc-legend', 'kc-legend--marker-circle', 'kc-legend--start', 'kc-legend--top'].sort(),
    );
    expect(host.firstElementChild!.tagName.toLowerCase()).toBe('kc-legend');
    expect((await line({ legendPosition: 'none' })).querySelector('.kc-legend')).toBeNull();
    const plain = await line({});
    expect(plain.querySelector('ul.kc-legend')!.className.trim()).toBe('kc-legend');
    expect(plain.lastElementChild!.tagName.toLowerCase()).toBe('kc-legend');
  });
});
