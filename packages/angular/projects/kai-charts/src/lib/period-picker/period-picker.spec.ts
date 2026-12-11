import { ComponentFixture, TestBed } from '@angular/core/testing';
import { PeriodChange } from 'kai-charts-core';
import { KcPeriodPicker } from './period-picker';

const NOVEMBER = { from: '2026-11-01', to: '2026-11-30' };

describe('KcPeriodPicker', () => {
  let fixture: ComponentFixture<KcPeriodPicker>;
  let element: HTMLElement;
  let changes: PeriodChange[];

  beforeEach(async () => {
    await TestBed.configureTestingModule({ imports: [KcPeriodPicker] }).compileComponents();
    fixture = TestBed.createComponent(KcPeriodPicker);
    element = fixture.nativeElement as HTMLElement;
    changes = [];
    fixture.componentInstance.valueChange.subscribe((c) => changes.push(c));
    fixture.componentRef.setInput('value', NOVEMBER);
    fixture.componentRef.setInput('today', '2026-11-18');
  });

  const chips = () => Array.from(element.querySelectorAll<HTMLButtonElement>('.kc-period__chip'));
  const chip = (text: string) => chips().find((c) => c.textContent?.trim() === text)!;
  const label = () => element.querySelector('.kc-period__label')!;
  const steps = () => Array.from(element.querySelectorAll<HTMLButtonElement>('.kc-period__step'));
  const calendars = () => Array.from(element.querySelectorAll<HTMLElement>('kc-month-calendar'));
  const day = (calendar: number, iso: string) =>
    calendars()[calendar].querySelector<HTMLButtonElement>(`[data-date="${iso}"]`)!;
  const click = (button: HTMLElement) => {
    button.click();
    fixture.detectChanges();
  };

  it('renders the six preset chips with the detected preset pressed', () => {
    fixture.detectChanges();
    expect(element.classList).toContain('kc-period');
    expect(chips().map((c) => c.textContent?.trim())).toEqual([
      'Semana',
      'Quincena',
      'Mes',
      'Trimestre',
      'Año',
      'Personalizado',
    ]);
    expect(chips().map((c) => c.getAttribute('aria-pressed'))).toEqual([
      'false',
      'false',
      'true',
      'false',
      'false',
      'false',
    ]);
    expect(chip('Mes').classList).toContain('kc-period__chip--active');
    const group = element.querySelector('.kc-period__presets')!;
    expect(group.getAttribute('role')).toBe('group');
    expect(group.getAttribute('aria-label')).toBe('Período');
  });

  it('labels the period and keeps the exact range in the title', () => {
    fixture.detectChanges();
    expect(label().textContent?.trim()).toBe('Nov 2026');
    expect(label().getAttribute('title')).toBe('2026-11-01 – 2026-11-30');
    expect(label().getAttribute('aria-live')).toBe('polite');
  });

  it('moves to the previous and next period with the arrows', () => {
    fixture.detectChanges();
    const [prev, next] = steps();
    expect(prev.getAttribute('aria-label')).toBe('Período anterior');
    click(prev);
    expect(label().textContent?.trim()).toBe('Oct 2026');
    click(next);
    click(next);
    expect(changes).toEqual([
      { from: '2026-10-01', to: '2026-10-31', preset: 'month' },
      { from: '2026-11-01', to: '2026-11-30', preset: 'month' },
      { from: '2026-12-01', to: '2026-12-31', preset: 'month' },
    ]);
  });

  it('applies the fortnight around today, or around the start when today is outside', () => {
    fixture.detectChanges();
    click(chip('Quincena'));
    expect(changes.at(-1)).toEqual({ from: '2026-11-16', to: '2026-11-30', preset: 'fortnight' });
    expect(label().textContent?.trim()).toBe('16–30 nov 2026');
    expect(chip('Quincena').getAttribute('aria-pressed')).toBe('true');

    fixture.componentRef.setInput('value', { from: '2026-09-01', to: '2026-09-30' });
    fixture.detectChanges();
    click(chip('Quincena'));
    expect(changes.at(-1)).toEqual({ from: '2026-09-01', to: '2026-09-15', preset: 'fortnight' });
  });

  it('opens two calendars drawing the range as a band for a custom period', () => {
    fixture.detectChanges();
    expect(calendars()).toHaveLength(0);
    click(chip('Personalizado'));
    expect(changes).toEqual([]);
    expect(calendars()).toHaveLength(2);
    const titles = Array.from(element.querySelectorAll('.kc-period__calendar-title'));
    expect(titles.map((t) => t.textContent?.trim())).toEqual(['Desde', 'Hasta']);
    expect(day(0, '2026-11-01').classList).toContain('kc-calendar__day--range-start');
    expect(day(0, '2026-11-15').classList).toContain('kc-calendar__day--in-range');
    expect(day(1, '2026-11-30').classList).toContain('kc-calendar__day--range-end');
    expect(day(0, '2026-12-01').classList).not.toContain('kc-calendar__day--in-range');

    click(day(0, '2026-11-10'));
    expect(changes).toEqual([{ from: '2026-11-10', to: '2026-11-30', preset: 'custom' }]);
    expect(label().textContent?.trim()).toBe('10–30 nov 2026');
  });

  it('shows an error and emits nothing when the end comes before the start', () => {
    fixture.detectChanges();
    click(chip('Personalizado'));
    click(day(1, '2026-10-28'));
    expect(changes).toEqual([]);
    const error = element.querySelector('.kc-period__error')!;
    expect(error.getAttribute('role')).toBe('alert');
    expect(error.textContent?.trim()).toBe('La fecha final es anterior a la inicial');
    // The applied range does not change; custom mode labels it as a range.
    expect(label().textContent?.trim()).toBe('1–30 nov 2026');
  });

  it('blocks custom ranges longer than maxRangeDays', () => {
    fixture.componentRef.setInput('maxRangeDays', 31);
    fixture.detectChanges();
    click(chip('Personalizado'));
    click(day(0, '2026-10-26'));
    expect(changes).toEqual([]);
    expect(element.querySelector('.kc-period__error')?.textContent?.trim()).toBe(
      'El rango no puede superar 31 días',
    );
  });

  it('does not apply a preset longer than maxRangeDays and says why', () => {
    fixture.componentRef.setInput('maxRangeDays', 31);
    fixture.detectChanges();
    click(chip('Año'));
    expect(changes).toEqual([]);
    expect(label().textContent?.trim()).toBe('Nov 2026');
    expect(element.querySelector('.kc-period__error')?.textContent?.trim()).toBe(
      'El rango no puede superar 31 días',
    );
    click(chip('Semana'));
    expect(changes).toEqual([{ from: '2026-11-16', to: '2026-11-22', preset: 'week' }]);
    expect(element.querySelector('.kc-period__error')).toBeNull();
  });

  it('only shows the requested presets', () => {
    fixture.componentRef.setInput('presets', ['month', 'year']);
    fixture.detectChanges();
    expect(chips().map((c) => c.textContent?.trim())).toEqual(['Mes', 'Año']);
  });

  it('re-syncs the label and the preset when the value input changes', () => {
    fixture.detectChanges();
    fixture.componentRef.setInput('value', { from: '2026-10-01', to: '2026-12-31' });
    fixture.detectChanges();
    expect(label().textContent?.trim()).toBe('T4 2026');
    expect(chip('Trimestre').getAttribute('aria-pressed')).toBe('true');

    fixture.componentRef.setInput('value', { from: '2026-10-03', to: '2026-10-09' });
    fixture.detectChanges();
    expect(chip('Personalizado').getAttribute('aria-pressed')).toBe('true');
    expect(label().textContent?.trim()).toBe('3–9 oct 2026');
    expect(calendars()).toHaveLength(2);
  });
});
