import { fireEvent, render } from '@testing-library/react';
import { BarChart } from './bar-chart';
import { KaiChartsProvider } from './config';
import { LineChart } from './line-chart';
import { MonthCalendar } from './month-calendar';

const EVENTS = [
  { date: '2026-10-05', kind: 'journey' },
  { date: '2026-10-09', kind: 'journey' },
  { date: '2026-10-09', kind: 'closed' },
];
const KINDS = [
  { kind: 'journey', name: 'Jornadas', tone: 'info' as const },
  { kind: 'closed', name: 'Cierres', tone: 'success' as const },
];
const CATEGORIES = ['Lun', 'Mar'];
const SERIES = [{ name: 'Registrados', data: [10, 20] }];

function openTooltip(chart: Element): Element | null {
  fireEvent.focus(chart.querySelector('[role="img"]')!);
  return chart.querySelector('.kc-tooltip');
}

describe('calendar customisation (C14.8)', () => {
  it('without props: same classes, no style, legend under the grid with totals', () => {
    const { container } = render(
      <MonthCalendar year={2026} month={10} events={EVENTS} kinds={KINDS} />,
    );
    const root = container.querySelector('.kc-calendar')!;
    expect(root.className).toBe('kc-chart kc-calendar');
    expect(root.getAttribute('style')).toBeNull();
    const children = Array.from(root.children).map((el) => el.tagName);
    expect(children.indexOf('TABLE')).toBeLessThan(children.indexOf('UL'));
    expect(root.querySelectorAll('.kc-calendar__legend-total')).toHaveLength(2);
  });

  it('sizes become tokens; today filled, ghost nav, legend on top without totals', () => {
    const { container } = render(
      <MonthCalendar
        year={2026}
        month={10}
        events={EVENTS}
        kinds={KINDS}
        today="2026-10-09"
        todayStyle="filled"
        navStyle="ghost"
        legendPosition="top"
        showTotals={false}
        cellSize={36}
        dayRadius={8}
        navSize={28}
        dotSize={5}
        titleSize={15}
        weekdaySize={11}
      />,
    );
    const root = container.querySelector<HTMLElement>('.kc-calendar')!;
    expect(root.classList).toContain('kc-calendar--today-filled');
    expect(root.classList).toContain('kc-calendar--nav-ghost');
    expect(root.classList).toContain('kc-calendar--legend-top');
    expect(root.style.getPropertyValue('--kc-calendar-cell-size')).toBe('36px');
    expect(root.style.getPropertyValue('--kc-calendar-day-radius')).toBe('8px');
    expect(root.style.getPropertyValue('--kc-calendar-nav-size')).toBe('28px');
    expect(root.style.getPropertyValue('--kc-calendar-dot-size')).toBe('5px');
    expect(root.style.getPropertyValue('--kc-calendar-title-size')).toBe('15px');
    expect(root.style.getPropertyValue('--kc-calendar-weekday-size')).toBe('11px');
    const children = Array.from(root.children).map((el) => el.tagName);
    expect(children.indexOf('UL')).toBeLessThan(children.indexOf('TABLE'));
    expect(root.querySelectorAll('.kc-calendar__legend')).toHaveLength(1);
    expect(root.querySelector('.kc-calendar__legend-total')).toBeNull();
    expect(root.querySelector('.kc-calendar__day--today')).not.toBeNull();
  });

  it("legendPosition='none' removes the legend", () => {
    const { container } = render(
      <MonthCalendar year={2026} month={10} events={EVENTS} kinds={KINDS} legendPosition="none" />,
    );
    const root = container.querySelector('.kc-calendar')!;
    expect(root.querySelector('.kc-calendar__legend')).toBeNull();
    expect(root.classList).not.toContain('kc-calendar--legend-top');
  });
});

describe('tooltip theme (C14.9)', () => {
  it('dark by default; tooltipTheme="light" adds kc-tooltip--light in bars and lines', () => {
    const { container } = render(
      <>
        <BarChart categories={CATEGORIES} series={SERIES} className="dark" />
        <BarChart categories={CATEGORIES} series={SERIES} tooltipTheme="light" className="light" />
        <LineChart categories={CATEGORIES} series={SERIES} tooltipTheme="light" className="line" />
      </>,
    );
    expect(openTooltip(container.querySelector('.dark')!)!.classList).not.toContain(
      'kc-tooltip--light',
    );
    expect(openTooltip(container.querySelector('.light')!)!.classList).toContain(
      'kc-tooltip--light',
    );
    expect(openTooltip(container.querySelector('.line')!)!.classList).toContain(
      'kc-tooltip--light',
    );
  });

  it('the theme sets the default and the prop wins', () => {
    const { container } = render(
      <KaiChartsProvider config={{ theme: { tooltipTheme: 'light' } }}>
        <BarChart categories={CATEGORIES} series={SERIES} className="themed" />
        <BarChart categories={CATEGORIES} series={SERIES} tooltipTheme="dark" className="forced" />
      </KaiChartsProvider>,
    );
    expect(openTooltip(container.querySelector('.themed')!)!.classList).toContain(
      'kc-tooltip--light',
    );
    expect(openTooltip(container.querySelector('.forced')!)!.classList).not.toContain(
      'kc-tooltip--light',
    );
  });
});
