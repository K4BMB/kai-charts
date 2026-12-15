import { Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import type { GaugeClickEvent } from 'kai-charts-core';
import { KcGaugeChart } from './gauge-chart';

const BANDS = [
  { from: 0, to: 50, label: 'Bajo', tone: 'danger' as const },
  { from: 50, to: 80, label: 'Aceptable', tone: 'warning' as const },
  { from: 80, to: 100, label: 'Bueno', tone: 'success' as const },
];

@Component({
  imports: [KcGaugeChart],
  template: `
    <kc-gauge-chart
      [value]="value()"
      [bands]="bands"
      [target]="{ value: 80 }"
      caption="terminan sin ir a la Sala"
      label="Precisión"
      showTable
      (gaugeClick)="clicks.push($event)"
    />
  `,
})
class Host {
  readonly value = signal<number | null>(72.5);
  readonly bands = BANDS;
  readonly clicks: GaugeClickEvent[] = [];
}

const pct = (v: number) =>
  new Intl.NumberFormat('es-VE', { style: 'percent', maximumFractionDigits: 1 })
    .format(v / 100)
    .replace(/\u00a0/g, ' ');
const text = (el: Element | null) => el?.textContent?.replace(/\u00a0/g, ' ').trim();

async function mount() {
  await TestBed.configureTestingModule({ imports: [Host] }).compileComponents();
  const fixture = TestBed.createComponent(Host);
  fixture.detectChanges();
  await fixture.whenStable();
  fixture.detectChanges();
  return fixture;
}

describe('KcGaugeChart (R12)', () => {
  it('72,5: number, band label, goal line and meter semantics', async () => {
    const fixture = await mount();
    const root = fixture.nativeElement as HTMLElement;
    const meter = root.querySelector('[role="meter"]')!;
    expect(meter.getAttribute('aria-valuemin')).toBe('0');
    expect(meter.getAttribute('aria-valuemax')).toBe('100');
    expect(meter.getAttribute('aria-valuenow')).toBe('72.5');
    expect(text(root.querySelector('[data-kc-part="center-value"]'))).toBe(pct(72.5));
    expect(text(root.querySelector('[data-kc-part="band-label"]'))).toBe('Aceptable');
    expect(text(root.querySelector('[data-kc-part="target-label"]'))).toBe(`Meta ${pct(80)}`);
    expect(root.querySelectorAll('[data-kc-part="band"]')).toHaveLength(3);
  });

  it('112 and null; click reports the value and its band', async () => {
    const fixture = await mount();
    const root = fixture.nativeElement as HTMLElement;
    fixture.componentInstance.value.set(112);
    fixture.detectChanges();
    const meter = root.querySelector<HTMLElement>('[role="meter"]')!;
    expect(meter.getAttribute('aria-valuenow')).toBe('100');
    expect(meter.getAttribute('aria-valuetext')!.replace(/\u00a0/g, ' ')).toBe(
      `${pct(112)}, Bueno, por encima del máximo`,
    );
    const cells = [...root.querySelectorAll('.kc-table td')].map((td) => text(td));
    expect(cells).toEqual([pct(112), 'Bueno', `Meta ${pct(80)}`]);
    meter.click();
    expect(fixture.componentInstance.clicks.at(-1)).toEqual({ value: 112, band: BANDS[2] });

    fixture.componentInstance.value.set(null);
    fixture.detectChanges();
    expect(root.querySelector('kc-gauge-chart')!.classList).toContain('kc-gauge--no-data');
    expect(root.querySelector('[data-kc-part="value-arc"]')).toBeNull();
    expect(text(root.querySelector('[data-kc-part="center-value"]'))).toBe('Sin datos');
    expect(root.querySelector('[role="meter"]')!.hasAttribute('aria-valuenow')).toBe(false);
  });
});
