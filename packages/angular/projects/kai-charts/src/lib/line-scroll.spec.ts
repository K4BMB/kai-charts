import { Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { KcLineChart } from './line-chart/line-chart';
import type { VisibleRange } from './core/scroll';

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

@Component({
  imports: [KcLineChart],
  template: `
    <div style="width: 600px">
      <kc-line-chart
        id="plain"
        [categories]="categories()"
        [series]="series"
        [height]="260"
        [showTable]="true"
      />
      <kc-line-chart
        id="scroll"
        [categories]="categories()"
        [series]="series"
        [height]="260"
        scrollable
        scrollButtons
        [referenceLines]="[{ value: 4, label: 'Meta' }]"
        [showTable]="true"
        label="Trámites finalizados por día"
        (visibleRangeChange)="ranges.push($event)"
        (pointClick)="clicks = clicks + 1"
      />
      <kc-line-chart
        id="fits"
        [categories]="categories().slice(0, 5)"
        [series]="series"
        scrollable
      />
    </div>
  `,
})
class Host {
  categories = signal(DAYS);
  series = SERIES;
  ranges: VisibleRange[] = [];
  clicks = 0;
}

describe('kc-line-chart scrollable (C20)', () => {
  async function mount() {
    await TestBed.configureTestingModule({ imports: [Host] }).compileComponents();
    const fixture = TestBed.createComponent(Host);
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
    const el = fixture.nativeElement as HTMLElement;
    return {
      fixture,
      host: fixture.componentInstance,
      q: (id: string) => el.querySelector<HTMLElement>(`#${id}`)!,
    };
  }

  it('without scrollable the plot has no scroller, no fixed axis (DOM as before)', async () => {
    const { q } = await mount();
    const plain = q('plain');
    expect(plain.querySelector('[data-kc-part="scroll"]')).toBeNull();
    expect(plain.querySelector('[data-kc-part="value-axis"]')).toBeNull();
    expect(plain.querySelector('[data-kc-part="plot"] > svg.kc-svg')).not.toBeNull();
    expect(plain.querySelector('svg.kc-svg')!.getAttribute('width')).toBe('100%');
  });

  it('scrollable + many days: wide SVG inside the scroller, fixed value axis, all 90 labels upright, buttons', async () => {
    const { q } = await mount();
    const chart = q('scroll');
    const scroller = chart.querySelector<HTMLElement>('[data-kc-part="scroll"]')!;
    expect(scroller).not.toBeNull();
    const svg = scroller.querySelector('svg.kc-svg')!;
    const width = Number(svg.getAttribute('width'));
    expect(width).toBeGreaterThan(90 * 40);
    expect(svg.getAttribute('aria-label')).toBe('Trámites finalizados por día');
    const labels = Array.from(svg.querySelectorAll('[data-kc-part="axis-label"]')).map((t) =>
      (t.querySelector('title')?.textContent ?? t.textContent)!.trim(),
    );
    for (const day of DAYS) expect(labels).toContain(day);
    expect(svg.querySelectorAll('[data-kc-part="axis-label"][transform]')).toHaveLength(0);
    const axis = chart.querySelector('[data-kc-part="value-axis"]')!;
    expect(axis).not.toBeNull();
    expect(axis.querySelectorAll('text').length).toBeGreaterThan(1);
    expect(chart.querySelectorAll('[data-kc-part="scroll-button"]')).toHaveLength(2);
    expect(chart.querySelector('[data-kc-part="scroll-button"]')!.getAttribute('aria-label')).toBe(
      'Ver anteriores',
    );
    // Mirror table keeps every category.
    expect(chart.querySelectorAll('[data-kc-part="mirror-table"] tbody tr')).toHaveLength(90);
  });

  it('when the categories fit, scrollable changes nothing', async () => {
    const { q } = await mount();
    expect(q('fits').querySelector('[data-kc-part="scroll"]')).toBeNull();
    expect(q('fits').querySelector('svg.kc-svg')!.getAttribute('width')).toBe('100%');
  });

  it('a click after a drag does not count; a still click does', async () => {
    const { q, host, fixture } = await mount();
    const chart = q('scroll');
    const scroller = chart.querySelector<HTMLElement>('[data-kc-part="scroll"]')!;
    const bar = chart.querySelector<SVGElement>('[data-kc-part="point"]')!;
    const pointer = (type: string, x: number) =>
      scroller.dispatchEvent(
        new PointerEvent(type, {
          pointerId: 1,
          clientX: x,
          clientY: 10,
          button: 0,
          bubbles: true,
          pointerType: 'mouse',
        }),
      );
    scroller.setPointerCapture = () => undefined;
    pointer('pointerdown', 100);
    pointer('pointermove', 150);
    pointer('pointermove', 300);
    pointer('pointerup', 300);
    bar.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    fixture.detectChanges();
    expect(host.clicks).toBe(0);
    await new Promise((r) => setTimeout(r, 5));
    pointer('pointerdown', 100);
    pointer('pointerup', 101);
    bar.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    expect(host.clicks).toBe(1);
  });

  it('ArrowRight moves the focus to the next category; Home and End reach the edges', async () => {
    const { q } = await mount();
    const chart = q('scroll');
    const bars = chart.querySelectorAll<SVGElement>('[data-kc-part="point"][data-series="0"]');
    bars[10].focus();
    const key = (k: string) =>
      bars[10].dispatchEvent(new KeyboardEvent('keydown', { key: k, bubbles: true }));
    key('ArrowRight');
    expect(document.activeElement?.getAttribute('data-category')).toBe('11');
    (document.activeElement as SVGElement).dispatchEvent(
      new KeyboardEvent('keydown', { key: 'End', bubbles: true }),
    );
    expect(document.activeElement?.getAttribute('data-category')).toBe('89');
    (document.activeElement as SVGElement).dispatchEvent(
      new KeyboardEvent('keydown', { key: 'Home', bubbles: true }),
    );
    expect(document.activeElement?.getAttribute('data-category')).toBe('0');
  });
});
