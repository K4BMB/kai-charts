import { useState } from 'react';
import { fireEvent, render } from '@testing-library/react';
import type { PeriodChange, PeriodShortcut, PeriodValue } from 'kai-charts-core';
import { PeriodPicker, type PeriodPickerProps } from './period-picker';

/** C15 of the contract (v0.21): «Hoy», «Ayer», «Últimos 7 días», shortcuts and bounds. */
const TODAY = '2026-12-14';
const RELATIVE: PeriodPickerProps['presets'] = ['today', 'yesterday', 'last7', 'month', 'custom'];
const JORNADA: PeriodShortcut[] = [
  {
    id: 'jornada',
    label: 'Toda la jornada',
    range: () => ({ from: '2026-12-08', to: '2026-12-15' }),
  },
];

/** Intl output may contain no-break spaces: compare with plain spaces. */
const norm = (text: string | null | undefined) => (text ?? '').replace(/\s/g, ' ').trim();

describe('PeriodPicker shortcuts and bounds (C15)', () => {
  let element: HTMLElement;
  let changes: PeriodChange[];

  function mount(props: Partial<PeriodPickerProps> = {}) {
    changes = [];
    const result = render(
      <PeriodPicker today={TODAY} onValueChange={(change) => changes.push(change)} {...props} />,
    );
    element = result.container;
    return result;
  }

  /** A host that writes every change back as a plain `{ from, to }`. */
  function Host(props: Partial<PeriodPickerProps>) {
    const [value, setValue] = useState<PeriodValue | undefined>(undefined);
    return (
      <PeriodPicker
        today={TODAY}
        value={value}
        onValueChange={(change) => {
          changes.push(change);
          setValue({ from: change.from, to: change.to });
        }}
        {...props}
      />
    );
  }

  const chips = () =>
    Array.from(element.querySelectorAll<HTMLButtonElement>('.kc-period__presets > button'));
  const chip = (text: string) => chips().find((c) => c.textContent === text)!;
  const pressed = () => chips().filter((c) => c.getAttribute('aria-pressed') === 'true');
  const label = () => norm(element.querySelector('.kc-period__label')?.textContent);
  const steps = () =>
    Array.from(element.querySelectorAll<HTMLButtonElement>('button.kc-period__step'));
  const calendars = () => Array.from(element.querySelectorAll<HTMLElement>('.kc-period__calendar'));
  const day = (calendar: number, iso: string) =>
    calendars()[calendar].querySelector<HTMLButtonElement>(`button[data-date="${iso}"]`)!;

  it('(1) shows the listed presets in order; «Hoy» emits today', () => {
    mount({ presets: ['today', 'last7', 'month', 'custom'] });
    expect(chips().map((c) => c.textContent)).toEqual([
      'Hoy',
      'Últimos 7 días',
      'Mes',
      'Personalizado',
    ]);
    fireEvent.click(chip('Hoy'));
    expect(changes).toEqual([{ from: '2026-12-14', to: '2026-12-14', preset: 'today' }]);
    expect(pressed().map((c) => c.textContent)).toEqual(['Hoy']);
    expect(chip('Hoy').classList.contains('kc-period__chip--active')).toBe(true);
    expect(label()).toBe('14 dic 2026');
  });

  it('(2) «Ayer» emits yesterday and «Últimos 7 días» the week that ends today', () => {
    mount({ presets: RELATIVE });
    fireEvent.click(chip('Ayer'));
    fireEvent.click(chip('Últimos 7 días'));
    expect(changes).toEqual([
      { from: '2026-12-13', to: '2026-12-13', preset: 'yesterday' },
      { from: '2026-12-08', to: '2026-12-14', preset: 'last7' },
    ]);
    expect(calendars()).toHaveLength(0);
  });

  it('(3) a written-back range keeps its chip pressed; ‹ un-presses it and keeps the preset', () => {
    changes = [];
    element = render(<Host presets={RELATIVE} />).container;
    fireEvent.click(chip('Últimos 7 días'));
    expect(changes).toEqual([{ from: '2026-12-08', to: '2026-12-14', preset: 'last7' }]);
    expect(pressed().map((c) => c.textContent)).toEqual(['Últimos 7 días']);
    expect(calendars()).toHaveLength(0);

    fireEvent.click(steps()[0]);
    expect(changes[1]).toEqual({ from: '2026-12-01', to: '2026-12-07', preset: 'last7' });
    expect(pressed()).toHaveLength(0);
    // The written-back 1–7 dic matches no chip, yet the picker does not fall back to «Personalizado».
    expect(calendars()).toHaveLength(0);
    expect(label()).toBe('1–7 dic 2026');
  });

  it('(3c) the emitted range handed back after another value re-syncs instead of keeping', () => {
    const view = mount({ presets: RELATIVE });
    fireEvent.click(chip('Últimos 7 días'));
    view.rerender(
      <PeriodPicker
        today={TODAY}
        presets={RELATIVE}
        value={{ from: '2026-11-01', to: '2026-11-30' }}
        onValueChange={(change) => changes.push(change)}
      />,
    );
    expect(pressed().map((c) => c.textContent)).toEqual(['Mes']);
    view.rerender(
      <PeriodPicker
        today={TODAY}
        presets={RELATIVE}
        value={{ from: '2026-12-08', to: '2026-12-14' }}
        onValueChange={(change) => changes.push(change)}
      />,
    );
    expect(pressed().map((c) => c.textContent)).toEqual(['Últimos 7 días']);
    expect(label()).toBe('8–14 dic 2026');
    expect(changes).toHaveLength(1);
  });

  it('(4) customPresets adds a chip before «Personalizado» that emits its shortcut', () => {
    mount({ presets: RELATIVE, customPresets: JORNADA });
    expect(chips().map((c) => c.textContent)).toEqual([
      'Hoy',
      'Ayer',
      'Últimos 7 días',
      'Mes',
      'Toda la jornada',
      'Personalizado',
    ]);
    const jornada = chip('Toda la jornada');
    expect(jornada.getAttribute('data-shortcut')).toBe('jornada');
    expect(chips().filter((c) => c.hasAttribute('data-shortcut'))).toEqual([jornada]);
    fireEvent.click(jornada);
    expect(changes).toEqual([
      { from: '2026-12-08', to: '2026-12-15', preset: 'custom', shortcut: 'jornada' },
    ]);
    expect(pressed()).toEqual([jornada]);
    expect(calendars()).toHaveLength(0);

    // ‹ moves the shortcut's range by its length and keeps the shortcut.
    fireEvent.click(steps()[0]);
    expect(changes[1]).toEqual({
      from: '2026-11-30',
      to: '2026-12-07',
      preset: 'custom',
      shortcut: 'jornada',
    });
    expect(pressed()).toHaveLength(0);
    expect(calendars()).toHaveLength(0);
  });

  it('(5) max: on «Hoy» › is disabled; «Mes» emits the month cut and labels it by its days', () => {
    mount({ presets: RELATIVE, max: TODAY });
    fireEvent.click(chip('Hoy'));
    const [previous, next] = steps();
    expect(next.disabled).toBe(true);
    expect(previous.disabled).toBe(false);
    fireEvent.click(chip('Mes'));
    expect(changes[1]).toEqual({ from: '2026-12-01', to: '2026-12-14', preset: 'month' });
    expect(label()).toBe('1–14 dic 2026');
    expect(steps()[1].disabled).toBe(true);
  });

  it('(6) min: «Ayer» is a disabled chip and the ‹ of «Hoy» is disabled', () => {
    mount({ presets: RELATIVE, min: TODAY });
    const ayer = chip('Ayer');
    expect(ayer.disabled).toBe(true);
    expect(chips().filter((c) => c.disabled)).toEqual([ayer]);
    fireEvent.click(ayer);
    expect(changes).toEqual([]);
    fireEvent.click(chip('Hoy'));
    expect(changes).toEqual([{ from: '2026-12-14', to: '2026-12-14', preset: 'today' }]);
    expect(steps()[0].disabled).toBe(true);
    expect(steps()[1].disabled).toBe(false);
  });

  it('(7) «Personalizado» with max: later days are disabled buttons that emit nothing', () => {
    mount({ presets: RELATIVE, max: TODAY });
    fireEvent.click(chip('Personalizado'));
    expect(calendars()).toHaveLength(2);
    for (const calendar of [0, 1]) {
      const late = day(calendar, '2026-12-20');
      expect(late.disabled).toBe(true);
      expect(late.classList.contains('kc-calendar__day--disabled')).toBe(true);
      expect(day(calendar, '2026-12-14').disabled).toBe(false);
      expect(day(calendar, '2026-12-14').classList.contains('kc-calendar__day--disabled')).toBe(
        false,
      );
      // No month after December has a day inside: its › is disabled, its ‹ is not.
      const nav =
        calendars()[calendar].querySelectorAll<HTMLButtonElement>('button.kc-calendar__nav');
      expect(nav[0].disabled).toBe(false);
      expect(nav[1].disabled).toBe(true);
    }
    fireEvent.click(day(1, '2026-12-20'));
    fireEvent.keyDown(day(1, '2026-12-20'), { key: 'Enter' });
    expect(changes).toEqual([]);
    fireEvent.click(day(1, '2026-12-10'));
    expect(changes).toEqual([{ from: '2026-12-01', to: '2026-12-10', preset: 'custom' }]);
  });

  it('(8) without the new inputs the DOM is the one of 0.20', () => {
    mount({ value: { from: '2026-11-01', to: '2026-11-30' } });
    expect(chips().map((c) => c.textContent)).toEqual([
      'Semana',
      'Quincena',
      'Mes',
      'Trimestre',
      'Año',
      'Personalizado',
    ]);
    expect(chips().some((c) => c.hasAttribute('disabled'))).toBe(false);
    expect(chips().some((c) => c.hasAttribute('data-shortcut'))).toBe(false);
    expect(steps().some((s) => s.hasAttribute('disabled'))).toBe(false);
    fireEvent.click(chip('Personalizado'));
    expect(calendars()).toHaveLength(2);
    expect(element.querySelector('.kc-calendar__day--disabled')).toBeNull();
    expect(element.querySelector('button[data-kc-part="day"][disabled]')).toBeNull();
    expect(element.querySelector('button.kc-calendar__nav[disabled]')).toBeNull();
  });
});
