import { fireEvent, render } from '@testing-library/react';
import type { PeriodChange, PeriodValue } from 'kai-charts-core';
import { PeriodPicker, type PeriodPickerProps } from './period-picker';

const NOVEMBER: PeriodValue = { from: '2026-11-01', to: '2026-11-30' };
/** Outside November: the chips anchor at the `from` of the range. */
const TODAY = '2026-12-11';

describe('PeriodPicker', () => {
  let element: HTMLElement;
  let changes: PeriodChange[];

  function mount(props: Partial<PeriodPickerProps> = {}) {
    changes = [];
    const result = render(
      <PeriodPicker
        value={NOVEMBER}
        today={TODAY}
        onValueChange={(change) => changes.push(change)}
        {...props}
      />,
    );
    element = result.container;
    return result;
  }

  const root = () => element.firstElementChild as HTMLElement;
  const chips = () =>
    Array.from(element.querySelectorAll<HTMLButtonElement>('.kc-period__presets > button'));
  const chip = (text: string) => chips().find((c) => c.textContent === text)!;
  const pressed = () => chips().filter((c) => c.getAttribute('aria-pressed') === 'true');
  const label = () => element.querySelector<HTMLElement>('.kc-period__label')!;
  const steps = () =>
    Array.from(element.querySelectorAll<HTMLButtonElement>('button.kc-period__step'));
  const calendars = () => Array.from(element.querySelectorAll<HTMLElement>('.kc-period__calendar'));
  const day = (calendar: number, iso: string) =>
    calendars()[calendar].querySelector<HTMLButtonElement>(`button[data-date="${iso}"]`)!;
  const title = (calendar: number) =>
    calendars()[calendar].querySelector('.kc-calendar__title')?.textContent?.trim();
  const error = () => element.querySelector('p.kc-period__error');
  const has = (button: HTMLElement, flag: string) =>
    button.classList.contains(`kc-calendar__day--${flag}`);

  it('(1) renders the six preset chips with the detected one pressed', () => {
    mount();
    expect(root().className).toBe('kc-period');
    const group = element.querySelector('.kc-period__bar > .kc-period__presets')!;
    expect(group.getAttribute('role')).toBe('group');
    expect(group.getAttribute('aria-label')).toBe('Período');
    expect(chips().map((c) => c.textContent)).toEqual([
      'Semana',
      'Quincena',
      'Mes',
      'Trimestre',
      'Año',
      'Personalizado',
    ]);
    expect(chips().every((c) => c.getAttribute('type') === 'button')).toBe(true);
    expect(chips().map((c) => c.getAttribute('aria-pressed'))).toEqual([
      'false',
      'false',
      'true',
      'false',
      'false',
      'false',
    ]);
    expect(chip('Mes').className).toBe('kc-period__chip kc-period__chip--active');
    expect(chip('Año').className).toBe('kc-period__chip');
    expect(element.querySelector('.kc-period__custom')).toBeNull();
    expect(error()).toBeNull();
    expect(changes).toEqual([]);
  });

  it('(2) labels November as Nov 2026 with the ISO range as title', () => {
    const { rerender } = mount({ label: 'Período del reporte', className: 'extra' });
    expect(root().className).toBe('kc-period extra');
    expect(element.querySelector('.kc-period__presets')?.getAttribute('aria-label')).toBe(
      'Período del reporte',
    );
    expect(label().textContent).toBe('Nov 2026');
    expect(label().getAttribute('title')).toBe('2026-11-01 – 2026-11-30');
    expect(label().getAttribute('aria-live')).toBe('polite');
    expect(label().parentElement?.className).toBe('kc-period__nav');

    // Without a value: the month of today.
    rerender(<PeriodPicker today={TODAY} />);
    expect(label().textContent).toBe('Dic 2026');
    expect(label().getAttribute('title')).toBe('2026-12-01 – 2026-12-31');
  });

  it('(3) emits the previous and next period from ‹ ›, keeping its own range', () => {
    mount();
    const [prev, next] = steps();
    expect(prev.getAttribute('aria-label')).toBe('Período anterior');
    expect(next.getAttribute('aria-label')).toBe('Período siguiente');
    expect([prev.textContent, next.textContent]).toEqual(['‹', '›']);

    fireEvent.click(prev);
    expect(changes).toEqual([{ from: '2026-10-01', to: '2026-10-31', preset: 'month' }]);
    expect(label().textContent).toBe('Oct 2026');

    // The host did not write `value` back: the picker still moves from its own range.
    fireEvent.click(steps()[1]);
    fireEvent.click(steps()[1]);
    expect(changes.slice(1)).toEqual([
      { from: '2026-11-01', to: '2026-11-30', preset: 'month' },
      { from: '2026-12-01', to: '2026-12-31', preset: 'month' },
    ]);
    expect(label().textContent).toBe('Dic 2026');
  });

  it('(4) applies the Quincena chip around today, or around the start of the range', () => {
    const { unmount } = mount();
    fireEvent.click(chip('Quincena'));
    expect(changes).toEqual([{ from: '2026-11-01', to: '2026-11-15', preset: 'fortnight' }]);
    expect(label().textContent).toBe('1–15 nov 2026');
    expect(pressed().map((c) => c.textContent)).toEqual(['Quincena']);
    fireEvent.click(steps()[1]);
    expect(changes[1]).toEqual({ from: '2026-11-16', to: '2026-11-30', preset: 'fortnight' });
    unmount();

    mount({ today: '2026-11-20' });
    fireEvent.click(chip('Quincena'));
    expect(changes).toEqual([{ from: '2026-11-16', to: '2026-11-30', preset: 'fortnight' }]);
    fireEvent.click(steps()[1]);
    expect(changes[1]).toEqual({ from: '2026-12-01', to: '2026-12-15', preset: 'fortnight' });

    // Week chip: Monday-first week holding the anchor.
    fireEvent.click(chip('Semana'));
    expect(changes[2]).toEqual({ from: '2026-11-30', to: '2026-12-06', preset: 'week' });
    expect(label().textContent).toBe('Sem 49');
  });

  it('(5) opens two calendars with the range band on Personalizado, emitting nothing', () => {
    mount();
    fireEvent.click(chip('Personalizado'));
    expect(changes).toEqual([]);
    expect(pressed().map((c) => c.textContent)).toEqual(['Personalizado']);
    expect(label().textContent).toBe('1–30 nov 2026');

    const custom = element.querySelector('.kc-period__custom')!;
    expect(custom.parentElement).toBe(root());
    expect(calendars()).toHaveLength(2);
    expect(
      calendars().map((c) => c.querySelector('p.kc-period__calendar-title')?.textContent),
    ).toEqual(['Desde', 'Hasta']);
    expect(calendars().map((c) => c.querySelector('.kc-calendar')?.className)).toEqual([
      'kc-chart kc-calendar',
      'kc-chart kc-calendar',
    ]);
    expect([title(0), title(1)]).toEqual(['noviembre de 2026', 'noviembre de 2026']);
    expect(element.querySelector('.kc-calendar__legend')).toBeNull();

    for (const index of [0, 1]) {
      expect(has(day(index, '2026-11-01'), 'range-start')).toBe(true);
      expect(has(day(index, '2026-11-01'), 'in-range')).toBe(true);
      expect(has(day(index, '2026-11-15'), 'in-range')).toBe(true);
      expect(has(day(index, '2026-11-30'), 'range-end')).toBe(true);
      expect(has(day(index, '2026-10-31'), 'in-range')).toBe(false);
    }
    expect(has(day(0, '2026-11-01'), 'selected')).toBe(true);
    expect(has(day(1, '2026-11-30'), 'selected')).toBe(true);
    expect(has(day(0, '2026-11-30'), 'selected')).toBe(false);

    // Picking the ends applies and emits each valid draft.
    fireEvent.click(day(0, '2026-11-10'));
    expect(changes).toEqual([{ from: '2026-11-10', to: '2026-11-30', preset: 'custom' }]);
    expect(has(day(1, '2026-11-10'), 'range-start')).toBe(true);
    expect(has(day(1, '2026-11-09'), 'in-range')).toBe(false);
    expect(label().textContent).toBe('10–30 nov 2026');

    // Each calendar navigates its own month; the other stays.
    fireEvent.click(calendars()[1].querySelector('button[aria-label="Mes siguiente"]')!);
    expect([title(0), title(1)]).toEqual(['noviembre de 2026', 'diciembre de 2026']);
    fireEvent.keyDown(day(1, '2026-12-05'), { key: 'Enter' });
    expect(changes[1]).toEqual({ from: '2026-11-10', to: '2026-12-05', preset: 'custom' });
    expect(label().textContent).toBe('10 nov – 5 dic 2026');
    expect(error()).toBeNull();

    // ‹ › move a custom range by its own length (26 days) and the calendars follow.
    fireEvent.click(steps()[1]);
    expect(changes[2]).toEqual({ from: '2026-12-06', to: '2026-12-31', preset: 'custom' });
    expect([title(0), title(1)]).toEqual(['diciembre de 2026', 'diciembre de 2026']);
  });

  it('(6) shows the error and emits nothing when "Hasta" falls before "Desde"', () => {
    mount();
    fireEvent.click(chip('Personalizado'));
    fireEvent.click(day(1, '2026-10-28')); // padding day of the November grid
    expect(changes).toEqual([]);
    expect(error()?.textContent).toBe('La fecha final es anterior a la inicial');
    expect(error()?.getAttribute('role')).toBe('alert');
    expect(error()?.parentElement).toBe(root());
    expect(label().textContent).toBe('1–30 nov 2026');
    // A reversed draft draws no band; the "Hasta" calendar follows its new end.
    expect(element.querySelector('.kc-calendar__day--in-range')).toBeNull();
    expect(title(1)).toBe('octubre de 2026');

    fireEvent.click(day(0, '2026-10-26'));
    expect(changes).toEqual([{ from: '2026-10-26', to: '2026-10-28', preset: 'custom' }]);
    expect(error()).toBeNull();
  });

  it('(7) blocks ranges longer than maxRangeDays', () => {
    const { unmount } = mount({
      value: { from: '2026-11-01', to: '2026-11-05' },
      maxRangeDays: 10,
    });
    // A range that is no preset opens the calendars right away.
    expect(pressed().map((c) => c.textContent)).toEqual(['Personalizado']);
    expect(calendars()).toHaveLength(2);

    fireEvent.click(day(1, '2026-11-20'));
    expect(changes).toEqual([]);
    expect(error()?.textContent).toBe('El rango no puede superar 10 días');

    fireEvent.click(day(1, '2026-11-08'));
    expect(changes).toEqual([{ from: '2026-11-01', to: '2026-11-08', preset: 'custom' }]);
    expect(error()).toBeNull();

    // A preset longer than the limit is not applied either.
    fireEvent.click(chip('Mes'));
    expect(changes).toHaveLength(1);
    expect(error()?.textContent).toBe('El rango no puede superar 10 días');
    expect(pressed().map((c) => c.textContent)).toEqual(['Personalizado']);
    expect(label().textContent).toBe('1–8 nov 2026');
    unmount();

    mount({ maxRangeDays: null });
    fireEvent.click(chip('Año'));
    fireEvent.click(steps()[1]);
    expect(changes).toEqual([
      { from: '2026-01-01', to: '2026-12-31', preset: 'year' },
      { from: '2027-01-01', to: '2027-12-31', preset: 'year' },
    ]);
    expect(label().textContent).toBe('2027');
  });

  it('(8) limits the chips to the presets given, in their order', () => {
    mount({ presets: ['year', 'quarter', 'month'] });
    expect(chips().map((c) => c.textContent)).toEqual(['Año', 'Trimestre', 'Mes']);
    expect(pressed().map((c) => c.textContent)).toEqual(['Mes']);
    fireEvent.click(chip('Trimestre'));
    expect(changes).toEqual([{ from: '2026-10-01', to: '2026-12-31', preset: 'quarter' }]);
    expect(label().textContent).toBe('T4 2026');
  });

  it('(9) re-syncs the label and the preset when the value changes', () => {
    const { rerender } = mount();
    const props = { today: TODAY, onValueChange: (c: PeriodChange) => changes.push(c) };
    fireEvent.click(steps()[1]);
    expect(label().textContent).toBe('Dic 2026');

    // A new object with the same days is not a change: the picker keeps its own range.
    rerender(<PeriodPicker {...props} value={{ ...NOVEMBER }} />);
    expect(label().textContent).toBe('Dic 2026');

    rerender(<PeriodPicker {...props} value={{ from: '2026-10-01', to: '2026-10-31' }} />);
    expect(label().textContent).toBe('Oct 2026');
    expect(pressed().map((c) => c.textContent)).toEqual(['Mes']);

    rerender(<PeriodPicker {...props} value={{ from: '2026-10-01', to: '2026-10-15' }} />);
    expect(label().textContent).toBe('1–15 oct 2026');
    expect(pressed().map((c) => c.textContent)).toEqual(['Quincena']);

    rerender(<PeriodPicker {...props} value={{ from: '2026-11-03', to: '2026-11-12' }} />);
    expect(label().textContent).toBe('3–12 nov 2026');
    expect(pressed().map((c) => c.textContent)).toEqual(['Personalizado']);
    expect(calendars()).toHaveLength(2);
    expect(has(day(0, '2026-11-03'), 'range-start')).toBe(true);

    rerender(<PeriodPicker {...props} value={{ from: '2026-01-01', to: '2026-12-31' }} />);
    expect(label().textContent).toBe('2026');
    expect(pressed().map((c) => c.textContent)).toEqual(['Año']);
    expect(calendars()).toHaveLength(0);
    // Re-syncing never emits.
    expect(changes).toHaveLength(1);
  });

  it('passes weekStartsOn and locale to the calendars', () => {
    mount({ weekStartsOn: 0, locale: 'en-US', value: { from: '2026-11-03', to: '2026-11-12' } });
    expect(title(0)).toBe('November 2026');
    expect(calendars()[0].querySelector('th.kc-calendar__weekday')?.textContent).toBe('Sun');
    expect(label().textContent).toBe('3–12 Nov 2026');
  });
});
