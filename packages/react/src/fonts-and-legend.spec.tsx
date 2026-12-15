import { render } from '@testing-library/react';
import { vi } from 'vitest';
import { BarChart } from './bar-chart';
import { LineChart } from './line-chart';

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
  it('C4.1: with a 13 px theme the end labels are at least 16 px apart (their measured box)', () => {
    const spy = mockFonts('13px');
    const { container } = render(
      <LineChart categories={DAYS} series={ENDS} showEndValues endLabel="both" height={300} />,
    );
    spy.mockRestore();
    delete (SVGElement.prototype as unknown as { getBBox?: unknown }).getBBox;
    const ys = endYs(container);
    expect(ys).toHaveLength(3);
    for (let i = 1; i < ys.length; i++) expect(ys[i] - ys[i - 1]).toBeGreaterThanOrEqual(16 - 0.01);
  });

  it('without the stylesheet the 12 px layout stays (14 px apart)', () => {
    const { container } = render(
      <LineChart categories={DAYS} series={ENDS} showEndValues endLabel="both" height={300} />,
    );
    const ys = endYs(container);
    expect(Math.min(...ys.slice(1).map((y, i) => y - ys[i]))).toBeLessThan(15);
  });

  it('tickFontSize / valueFontSize set the tokens on the root', () => {
    const { container } = render(
      <BarChart categories={DAYS} series={ENDS} tickFontSize={14} valueFontSize={13} />,
    );
    const root = container.querySelector<HTMLElement>('.kc-bar-chart')!;
    expect(root.style.getPropertyValue('--kc-tick-font-size')).toBe('14px');
    expect(root.style.getPropertyValue('--kc-value-font-size')).toBe('13px');
  });

  it('legendPosition top, align start and circle markers; none hides it', () => {
    const { container } = render(
      <>
        <BarChart
          categories={DAYS}
          series={ENDS}
          legendPosition="top"
          legendAlign="start"
          legendMarker="circle"
        />
        <LineChart categories={DAYS} series={ENDS} legendPosition="none" />
        <LineChart categories={DAYS} series={ENDS} />
      </>,
    );
    const [bar, hidden, plain] = Array.from(container.querySelectorAll<HTMLElement>('.kc-chart'));
    const legend = bar.querySelector('.kc-legend')!;
    expect(legend.className).toBe(
      'kc-legend kc-legend--top kc-legend--start kc-legend--marker-circle',
    );
    expect(bar.firstElementChild).toBe(legend);
    expect(hidden.querySelector('.kc-legend')).toBeNull();
    expect(plain.querySelector('.kc-legend')!.className).toBe('kc-legend');
    expect(plain.lastElementChild!.className).toBe('kc-legend');
  });
});
