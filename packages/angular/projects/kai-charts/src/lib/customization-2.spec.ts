import { Component, type Type } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { KcBarChart } from './bar-chart/bar-chart';
import { provideKaiCharts } from './core/config';
import { KcLineChart } from './line-chart/line-chart';
import { KcMonthCalendar } from './month-calendar/month-calendar';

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

@Component({
  imports: [KcMonthCalendar],
  template: `
    <kc-month-calendar id="plain" [year]="2026" [month]="10" [events]="events" [kinds]="kinds" />
    <kc-month-calendar
      id="custom"
      [year]="2026"
      [month]="10"
      [events]="events"
      [kinds]="kinds"
      today="2026-10-09"
      todayStyle="filled"
      navStyle="ghost"
      legendPosition="top"
      [showTotals]="false"
      [cellSize]="36"
      [dayRadius]="8"
      [navSize]="28"
      [dotSize]="5"
      [titleSize]="15"
      [weekdaySize]="11"
    />
    <kc-month-calendar
      id="none"
      [year]="2026"
      [month]="10"
      [events]="events"
      [kinds]="kinds"
      legendPosition="none"
    />
  `,
})
class Calendars {
  events = EVENTS;
  kinds = KINDS;
}

@Component({
  imports: [KcBarChart, KcLineChart],
  template: `
    <kc-bar-chart id="dark" [categories]="categories" [series]="series" />
    <kc-bar-chart id="light" [categories]="categories" [series]="series" tooltipTheme="light" />
    <kc-line-chart id="line" [categories]="categories" [series]="series" tooltipTheme="light" />
  `,
})
class Tooltips {
  categories = CATEGORIES;
  series = SERIES;
}

@Component({
  imports: [KcBarChart],
  template: `
    <kc-bar-chart id="themed" [categories]="categories" [series]="series" />
    <kc-bar-chart id="forced" [categories]="categories" [series]="series" tooltipTheme="dark" />
  `,
})
class ThemedTooltips {
  categories = CATEGORIES;
  series = SERIES;
}

async function mount(host: Type<unknown>, theme?: unknown) {
  await TestBed.configureTestingModule({
    imports: [host],
    providers: theme ? [provideKaiCharts({ theme: theme as never })] : [],
  }).compileComponents();
  const fixture = TestBed.createComponent(host);
  fixture.detectChanges();
  await fixture.whenStable();
  fixture.detectChanges();
  return { root: fixture.nativeElement as HTMLElement, fixture };
}

function openTooltip(chart: Element, fixture: { detectChanges(): void }): Element | null {
  const shape = chart.querySelector('[role="img"]')!;
  shape.dispatchEvent(new FocusEvent('focus'));
  fixture.detectChanges();
  return chart.querySelector('.kc-tooltip');
}

describe('calendar customisation (C14.8)', () => {
  it('without inputs: same classes, no style, legend under the grid with totals', async () => {
    const { root } = await mount(Calendars);
    const plain = root.querySelector('#plain')!;
    expect(plain.className).toBe('kc-chart kc-calendar');
    expect(plain.getAttribute('style')).toBeNull();
    const children = Array.from(plain.children).map((el) => el.tagName);
    expect(children.indexOf('TABLE')).toBeLessThan(children.indexOf('UL'));
    expect(plain.querySelectorAll('.kc-calendar__legend-total')).toHaveLength(2);
  });

  it('sizes become tokens; today filled, ghost nav, legend on top without totals', async () => {
    const { root } = await mount(Calendars);
    const custom = root.querySelector<HTMLElement>('#custom')!;
    expect(custom.classList).toContain('kc-calendar--today-filled');
    expect(custom.classList).toContain('kc-calendar--nav-ghost');
    expect(custom.classList).toContain('kc-calendar--legend-top');
    expect(custom.style.getPropertyValue('--kc-calendar-cell-size')).toBe('36px');
    expect(custom.style.getPropertyValue('--kc-calendar-day-radius')).toBe('8px');
    expect(custom.style.getPropertyValue('--kc-calendar-nav-size')).toBe('28px');
    expect(custom.style.getPropertyValue('--kc-calendar-dot-size')).toBe('5px');
    expect(custom.style.getPropertyValue('--kc-calendar-title-size')).toBe('15px');
    expect(custom.style.getPropertyValue('--kc-calendar-weekday-size')).toBe('11px');
    const children = Array.from(custom.children).map((el) => el.tagName);
    expect(children.indexOf('UL')).toBeLessThan(children.indexOf('TABLE'));
    expect(custom.querySelectorAll('.kc-calendar__legend')).toHaveLength(1);
    expect(custom.querySelector('.kc-calendar__legend-total')).toBeNull();
    expect(custom.querySelector('.kc-calendar__day--today')).not.toBeNull();
  });

  it("legendPosition='none' removes the legend", async () => {
    const { root } = await mount(Calendars);
    const none = root.querySelector('#none')!;
    expect(none.querySelector('.kc-calendar__legend')).toBeNull();
    expect(none.classList).not.toContain('kc-calendar--legend-top');
  });
});

describe('tooltip theme (C14.9)', () => {
  it('dark by default; tooltipTheme="light" adds kc-tooltip--light in bars and lines', async () => {
    const { root, fixture } = await mount(Tooltips);
    expect(openTooltip(root.querySelector('#dark')!, fixture)!.classList).not.toContain(
      'kc-tooltip--light',
    );
    expect(openTooltip(root.querySelector('#light')!, fixture)!.classList).toContain(
      'kc-tooltip--light',
    );
    expect(openTooltip(root.querySelector('#line')!, fixture)!.classList).toContain(
      'kc-tooltip--light',
    );
  });

  it('the theme sets the default and the input wins', async () => {
    const { root, fixture } = await mount(ThemedTooltips, { tooltipTheme: 'light' });
    expect(openTooltip(root.querySelector('#themed')!, fixture)!.classList).toContain(
      'kc-tooltip--light',
    );
    expect(openTooltip(root.querySelector('#forced')!, fixture)!.classList).not.toContain(
      'kc-tooltip--light',
    );
  });
});
