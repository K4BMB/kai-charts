import { ComponentFixture, TestBed } from '@angular/core/testing';
import { PeriodChange, PeriodPreset, PeriodShortcut } from 'kai-charts-core';
import { KcPeriodPicker } from './period-picker';

const TODAY = '2026-12-14';
const RECENT: PeriodPreset[] = ['today', 'yesterday', 'last7', 'month', 'custom'];
const JORNADA: PeriodShortcut = {
  id: 'jornada',
  label: 'Toda la jornada',
  range: () => ({ from: '2026-12-08', to: '2026-12-15' }),
};

describe('KcPeriodPicker — shortcuts and bounds (C15)', () => {
  let fixture: ComponentFixture<KcPeriodPicker>;
  let element: HTMLElement;
  let changes: PeriodChange[];

  beforeEach(async () => {
    await TestBed.configureTestingModule({ imports: [KcPeriodPicker] }).compileComponents();
    fixture = TestBed.createComponent(KcPeriodPicker);
    element = fixture.nativeElement as HTMLElement;
    changes = [];
    fixture.componentInstance.valueChange.subscribe((c) => changes.push(c));
    fixture.componentRef.setInput('today', TODAY);
  });

  const chips = () => Array.from(element.querySelectorAll<HTMLButtonElement>('.kc-period__chip'));
  const chip = (text: string) => chips().find((c) => c.textContent?.trim() === text)!;
  const names = () => chips().map((c) => c.textContent?.trim());
  const pressed = () =>
    chips()
      .filter((c) => c.getAttribute('aria-pressed') === 'true')
      .map((c) => c.textContent?.trim());
  const active = () =>
    chips()
      .filter((c) => c.classList.contains('kc-period__chip--active'))
      .map((c) => c.textContent?.trim());
  const label = () => element.querySelector('.kc-period__label')!.textContent?.trim();
  const steps = () => Array.from(element.querySelectorAll<HTMLButtonElement>('.kc-period__step'));
  const calendars = () => Array.from(element.querySelectorAll<HTMLElement>('kc-month-calendar'));
  const day = (calendar: number, iso: string) =>
    calendars()[calendar].querySelector<HTMLButtonElement>(`[data-date="${iso}"]`)!;
  const click = (button: HTMLElement) => {
    button.click();
    fixture.detectChanges();
  };

  it('1. renders the listed presets in order and «Hoy» emits today', () => {
    fixture.componentRef.setInput('presets', ['today', 'last7', 'month', 'custom']);
    fixture.detectChanges();
    expect(names()).toEqual(['Hoy', 'Últimos 7 días', 'Mes', 'Personalizado']);
    click(chip('Hoy'));
    expect(changes).toEqual([{ from: '2026-12-14', to: '2026-12-14', preset: 'today' }]);
    expect(pressed()).toEqual(['Hoy']);
    expect(active()).toEqual(['Hoy']);
    expect(label()).toBe('14 dic 2026');
    expect(calendars()).toHaveLength(0);
  });

  it('2. «Ayer» emits 13–13 and «Últimos 7 días» emits 8–14', () => {
    fixture.componentRef.setInput('presets', RECENT);
    fixture.detectChanges();
    click(chip('Ayer'));
    click(chip('Últimos 7 días'));
    expect(changes).toEqual([
      { from: '2026-12-13', to: '2026-12-13', preset: 'yesterday' },
      { from: '2026-12-08', to: '2026-12-14', preset: 'last7' },
    ]);
    expect(pressed()).toEqual(['Últimos 7 días']);
  });

  it('3. keeps the chip when the host writes the range back; ‹ then un-presses it', () => {
    fixture.componentRef.setInput('presets', RECENT);
    fixture.detectChanges();
    click(chip('Últimos 7 días'));
    fixture.componentRef.setInput('value', { from: changes[0].from, to: changes[0].to });
    fixture.detectChanges();
    expect(pressed()).toEqual(['Últimos 7 días']);
    expect(calendars()).toHaveLength(0);
    click(steps()[0]);
    expect(changes[1]).toEqual({ from: '2026-12-01', to: '2026-12-07', preset: 'last7' });
    expect(pressed()).toEqual([]);
    fixture.componentRef.setInput('value', { from: '2026-12-01', to: '2026-12-07' });
    fixture.detectChanges();
    expect(pressed()).toEqual([]);
    expect(calendars()).toHaveLength(0);
    expect(label()).toBe('1–7 dic 2026');
  });

  it('3c. the emitted range handed back after another value re-syncs instead of keeping', () => {
    fixture.componentRef.setInput('presets', RECENT);
    fixture.detectChanges();
    click(chip('Últimos 7 días'));
    fixture.componentRef.setInput('value', { from: '2026-11-01', to: '2026-11-30' });
    fixture.detectChanges();
    expect(pressed()).toEqual(['Mes']);
    fixture.componentRef.setInput('value', { from: '2026-12-08', to: '2026-12-14' });
    fixture.detectChanges();
    expect(pressed()).toEqual(['Últimos 7 días']);
    expect(label()).toBe('8–14 dic 2026');
    expect(changes).toHaveLength(1);
  });

  it('3b. a different value handed in re-syncs the selection', () => {
    fixture.componentRef.setInput('presets', RECENT);
    fixture.componentRef.setInput('value', { from: '2026-12-13', to: '2026-12-13' });
    fixture.detectChanges();
    expect(pressed()).toEqual(['Ayer']);
    fixture.componentRef.setInput('value', { from: '2026-11-01', to: '2026-11-30' });
    fixture.detectChanges();
    expect(pressed()).toEqual(['Mes']);
    fixture.componentRef.setInput('value', { from: '2026-11-03', to: '2026-11-20' });
    fixture.detectChanges();
    expect(pressed()).toEqual(['Personalizado']);
    expect(calendars()).toHaveLength(2);
    expect(changes).toEqual([]);
  });

  it('4. a custom shortcut is a chip before «Personalizado» that emits its id', () => {
    fixture.componentRef.setInput('customPresets', [JORNADA]);
    fixture.detectChanges();
    expect(names()).toEqual([
      'Semana',
      'Quincena',
      'Mes',
      'Trimestre',
      'Año',
      'Toda la jornada',
      'Personalizado',
    ]);
    const shortcut = chip('Toda la jornada');
    expect(shortcut.getAttribute('data-shortcut')).toBe('jornada');
    expect(element.querySelectorAll('[data-shortcut]')).toHaveLength(1);
    click(shortcut);
    expect(changes).toEqual([
      { from: '2026-12-08', to: '2026-12-15', preset: 'custom', shortcut: 'jornada' },
    ]);
    expect(pressed()).toEqual(['Toda la jornada']);
    expect(calendars()).toHaveLength(0);
    // The arrows move the shortcut's range by its length and keep the shortcut.
    click(steps()[1]);
    expect(changes[1]).toEqual({
      from: '2026-12-16',
      to: '2026-12-23',
      preset: 'custom',
      shortcut: 'jornada',
    });
    expect(pressed()).toEqual([]);
    expect(calendars()).toHaveLength(0);
  });

  it('4b. a PeriodChange handed back with its shortcut keeps the shortcut chip', () => {
    fixture.componentRef.setInput('customPresets', [JORNADA]);
    fixture.componentRef.setInput('value', {
      from: '2026-12-08',
      to: '2026-12-15',
      preset: 'custom',
      shortcut: 'jornada',
    });
    fixture.detectChanges();
    expect(pressed()).toEqual(['Toda la jornada']);
    expect(calendars()).toHaveLength(0);
  });

  it('5. max: the › of «Hoy» is disabled and «Mes» emits 1–14 dic', () => {
    fixture.componentRef.setInput('presets', RECENT);
    fixture.componentRef.setInput('max', TODAY);
    fixture.detectChanges();
    expect(label()).toBe('1–14 dic 2026');
    click(chip('Hoy'));
    expect(steps()[1].disabled).toBe(true);
    expect(steps()[0].disabled).toBe(false);
    click(steps()[1]);
    expect(changes).toHaveLength(1);
    click(chip('Mes'));
    expect(changes.at(-1)).toEqual({ from: '2026-12-01', to: '2026-12-14', preset: 'month' });
    expect(label()).toBe('1–14 dic 2026');
    expect(pressed()).toEqual(['Mes']);
  });

  it('6. min: «Ayer» is a disabled chip and the ‹ of «Hoy» is disabled', () => {
    fixture.componentRef.setInput('presets', RECENT);
    fixture.componentRef.setInput('min', TODAY);
    fixture.detectChanges();
    const yesterday = chip('Ayer');
    expect(yesterday.disabled).toBe(true);
    click(yesterday);
    expect(changes).toEqual([]);
    expect(chips().filter((c) => c.disabled)).toHaveLength(1);
    click(chip('Hoy'));
    expect(changes).toEqual([{ from: TODAY, to: TODAY, preset: 'today' }]);
    expect(steps()[0].disabled).toBe(true);
    expect(steps()[1].disabled).toBe(false);
  });

  it('7. «Personalizado» with max disables the calendar days after it', () => {
    fixture.componentRef.setInput('max', TODAY);
    fixture.detectChanges();
    click(chip('Personalizado'));
    expect(calendars()).toHaveLength(2);
    const after = day(1, '2026-12-15');
    expect(after.disabled).toBe(true);
    expect(after.classList).toContain('kc-calendar__day--disabled');
    const last = day(1, TODAY);
    expect(last.disabled).toBe(false);
    expect(last.hasAttribute('disabled')).toBe(false);
    expect(last.classList).not.toContain('kc-calendar__day--disabled');
    click(after);
    after.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter' }));
    fixture.detectChanges();
    expect(changes).toEqual([]);
    const [previous, next] = Array.from(
      calendars()[1].querySelectorAll<HTMLButtonElement>('.kc-calendar__nav'),
    );
    expect(previous.disabled).toBe(false);
    expect(next.disabled).toBe(true);
    click(day(0, '2026-12-03'));
    expect(changes).toEqual([{ from: '2026-12-03', to: '2026-12-14', preset: 'custom' }]);
  });

  it('8. without the new inputs the DOM is the one of 0.20', () => {
    fixture.detectChanges();
    expect(chips()).toHaveLength(6);
    expect(chips().some((c) => c.hasAttribute('disabled'))).toBe(false);
    expect(element.querySelector('[data-shortcut]')).toBeNull();
    expect(steps().map((s) => s.hasAttribute('disabled'))).toEqual([false, false]);
    click(chip('Personalizado'));
    expect(calendars()).toHaveLength(2);
    expect(element.querySelector('[disabled]')).toBeNull();
    expect(element.querySelector('.kc-calendar__day--disabled')).toBeNull();
  });
});
