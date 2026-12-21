import { fireEvent, render } from '@testing-library/react';
import { BarChart } from './bar-chart';
import { LineChart } from './line-chart';
import type { VisibleRange } from './scroll-axis';

function days(count: number): string[] {
  return Array.from({ length: count }, (_, i) => {
    const d = new Date(2026, 8, 1 + i);
    return `${String(d.getDate()).padStart(2, '0')}/${String(d.getMonth() + 1).padStart(2, '0')}`;
  });
}
const DAYS = days(90);
const SERIES = [
  { name: 'Enviado', data: DAYS.map((_, i) => (i % 7 < 5 ? (i % 5) + 1 : 0)) },
  { name: 'Pendiente de envío', data: DAYS.map((_, i) => (i % 7 < 5 ? i % 3 : 0)) },
];
const labelsOf = (svg: Element) =>
  Array.from(svg.querySelectorAll('[data-kc-part="axis-label"]')).map((t) =>
    (t.querySelector('title')?.textContent ?? t.textContent)!.trim(),
  );

describe('scrollable category axis (C20)', () => {
  for (const [name, Chart, part] of [
    ['BarChart', BarChart, 'bar'],
    ['LineChart', LineChart, 'point'],
  ] as const) {
    describe(name, () => {
      it('without scrollable: no scroller, no fixed axis, svg at 100%', () => {
        const { container } = render(<Chart categories={DAYS} series={SERIES} height={260} />);
        expect(container.querySelector('[data-kc-part="scroll"]')).toBeNull();
        expect(container.querySelector('[data-kc-part="value-axis"]')).toBeNull();
        expect(container.querySelector('[data-kc-part="plot"] > svg.kc-svg')).not.toBeNull();
        expect(container.querySelector('svg.kc-svg')!.getAttribute('width')).toBe('100%');
      });

      it('scrollable with 90 days: wide svg in the scroller, fixed axis, 90 upright labels, buttons, mirror table', () => {
        const ranges: VisibleRange[] = [];
        const { container } = render(
          <Chart
            categories={DAYS}
            series={SERIES}
            height={260}
            scrollable
            scrollButtons
            showTable
            label="Por día"
            onVisibleRangeChange={(r) => ranges.push(r)}
          />,
        );
        const scroller = container.querySelector<HTMLElement>('[data-kc-part="scroll"]')!;
        expect(scroller).not.toBeNull();
        const svg = scroller.querySelector('svg.kc-svg')!;
        expect(Number(svg.getAttribute('width'))).toBeGreaterThan(90 * 40);
        expect(svg.getAttribute('aria-label')).toBe('Por día');
        const labels = labelsOf(svg);
        for (const day of DAYS) expect(labels).toContain(day);
        expect(svg.querySelectorAll('[data-kc-part="axis-label"][transform]')).toHaveLength(0);
        const axis = container.querySelector('[data-kc-part="value-axis"]')!;
        expect(axis.querySelectorAll('text').length).toBeGreaterThan(1);
        const buttons = container.querySelectorAll('[data-kc-part="scroll-button"]');
        expect(buttons).toHaveLength(2);
        expect(buttons[0].getAttribute('aria-label')).toBe('Ver anteriores');
        expect(container.querySelectorAll('[data-kc-part="mirror-table"] tbody tr')).toHaveLength(
          90,
        );
      });

      it('when the categories fit, scrollable changes nothing', () => {
        const { container } = render(
          <Chart categories={DAYS.slice(0, 5)} series={SERIES} scrollable />,
        );
        expect(container.querySelector('[data-kc-part="scroll"]')).toBeNull();
        expect(container.querySelector('svg.kc-svg')!.getAttribute('width')).toBe('100%');
      });

      it('a click after a drag does not count; a still click does', async () => {
        let clicks = 0;
        const props =
          part === 'bar' ? { onBarClick: () => clicks++ } : { onPointClick: () => clicks++ };
        const { container } = render(
          <Chart categories={DAYS} series={SERIES} height={260} scrollable {...props} />,
        );
        const scroller = container.querySelector<HTMLElement>('[data-kc-part="scroll"]')!;
        const item = container.querySelector<SVGElement>(`[data-kc-part="${part}"]`)!;
        const pointer = (type: string, x: number) =>
          fireEvent(
            scroller,
            new PointerEvent(type, {
              pointerId: 1,
              clientX: x,
              clientY: 10,
              button: 0,
              bubbles: true,
              pointerType: 'mouse',
            }),
          );
        pointer('pointerdown', 100);
        pointer('pointermove', 150);
        pointer('pointermove', 300);
        pointer('pointerup', 300);
        fireEvent.click(item);
        expect(clicks).toBe(0);
        await new Promise((r) => setTimeout(r, 5));
        pointer('pointerdown', 100);
        pointer('pointerup', 101);
        fireEvent.click(item);
        expect(clicks).toBe(1);
      });

      it('ArrowRight focuses the next category; End and Home reach the edges', () => {
        const { container } = render(
          <Chart categories={DAYS} series={SERIES} height={260} scrollable />,
        );
        const items = container.querySelectorAll<SVGElement>(
          `[data-kc-part="${part}"][data-series="0"]`,
        );
        items[10].focus();
        fireEvent.keyDown(items[10], { key: 'ArrowRight' });
        expect(document.activeElement?.getAttribute('data-category')).toBe('11');
        fireEvent.keyDown(document.activeElement!, { key: 'End' });
        expect(document.activeElement?.getAttribute('data-category')).toBe('89');
        fireEvent.keyDown(document.activeElement!, { key: 'Home' });
        expect(document.activeElement?.getAttribute('data-category')).toBe('0');
      });
    });
  }
});
