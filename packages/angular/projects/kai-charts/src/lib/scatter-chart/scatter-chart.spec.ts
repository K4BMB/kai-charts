import { Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { KcScatterChart, type ScatterPointEvent } from './scatter-chart';

const MASSIVE = Array.from({ length: 10 }, (_, i) => ({
  x: i + 1,
  y: 200 + i * 20,
  size: 100 + i * 50,
}));
const CITIZEN = [
  ...Array.from({ length: 10 }, (_, i) => ({ x: i + 1, y: 0.5 + i * 0.1, size: 1 + i })),
  { x: 5, y: 0, size: 3 },
];

@Component({
  imports: [KcScatterChart],
  template: `
    <kc-scatter-chart
      [series]="series"
      yScale="log"
      [yTicks]="[1, 10, 100, 1000]"
      showMedian
      showTable
      showSizeLegend
      label="Tiempos"
      (pointClick)="clicked = $event"
    />
  `,
})
class Host {
  series = [
    { name: 'Masivo', points: MASSIVE },
    { name: 'Ciudadano', points: CITIZEN },
  ];
  clicked: ScatterPointEvent | null = null;
}

describe('KcScatterChart (R11)', () => {
  async function mount() {
    await TestBed.configureTestingModule({ imports: [Host] }).compileComponents();
    const fixture = TestBed.createComponent(Host);
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
    return { fixture, el: fixture.nativeElement as HTMLElement, host: fixture.componentInstance };
  }

  it('draws one marker per point with a shape per series, medians, note, size legend and table', async () => {
    const { el } = await mount();
    expect(el.querySelectorAll('circle.kc-scatter__point')).toHaveLength(10);
    expect(el.querySelectorAll('path.kc-scatter__point')).toHaveLength(10);
    expect(el.querySelectorAll('.kc-scatter__median')).toHaveLength(2);
    expect(el.querySelector('.kc-scatter__median-label')?.textContent?.trim()).toMatch(
      /^Mediana Masivo = /,
    );
    expect(el.querySelector('.kc-scatter__note')?.textContent?.trim()).toBe(
      '1 punto con valor ≤ 0 no se dibuja en escala logarítmica',
    );
    expect(el.querySelector('.kc-scatter__sizes')).not.toBeNull();
    expect(el.querySelectorAll('.kc-table tbody tr')).toHaveLength(21);
    expect(el.querySelectorAll('.kc-legend__item')).toHaveLength(2);
    const ticks = Array.from(el.querySelectorAll('[data-kc-part="axis-y"] text')).map((t) =>
      t.textContent?.trim(),
    );
    expect(ticks).toEqual(['1', '10', '100', '1.000']);
  });

  it('keyboard: one tab stop, arrows walk the points, Enter emits, Escape leaves', async () => {
    const { el, fixture, host } = await mount();
    const group = el.querySelector<SVGGElement>('.kc-scatter__points')!;
    expect(group.getAttribute('tabindex')).toBe('0');
    expect(el.querySelectorAll('[tabindex="0"]')).toHaveLength(1);
    group.dispatchEvent(new FocusEvent('focus'));
    fixture.detectChanges();
    expect(group.getAttribute('aria-activedescendant')).toBe('kc-scatter-0-0');
    expect(el.querySelector('.kc-tooltip')?.textContent).toContain('Masivo');
    group.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true }));
    fixture.detectChanges();
    expect(group.getAttribute('aria-activedescendant')).toBe('kc-scatter-0-1');
    group.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true }));
    fixture.detectChanges();
    expect(group.getAttribute('aria-activedescendant')).toBe('kc-scatter-1-1');
    group.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
    fixture.detectChanges();
    expect(host.clicked).toEqual({ series: host.series[1], point: CITIZEN[1], index: 1 });
    group.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    fixture.detectChanges();
    expect(el.querySelector('.kc-tooltip')).toBeNull();
  });

  it('the legend hides a series by name', async () => {
    const { el, fixture } = await mount();
    el.querySelector<HTMLButtonElement>('.kc-legend__item')!.click();
    fixture.detectChanges();
    expect(el.querySelectorAll('circle.kc-scatter__point')).toHaveLength(0);
    expect(el.querySelectorAll('path.kc-scatter__point')).toHaveLength(10);
  });
});

describe('KcScatterChart shapeBy (§5)', () => {
  @Component({
    imports: [KcScatterChart],
    template: `
      <kc-scatter-chart
        [series]="series"
        [shapeBy]="shapeBy()"
        [showLegend]="false"
        label="Cohortes"
      />
    `,
  })
  class ShapeHost {
    series = [
      {
        name: '2024',
        points: [
          { x: 1, y: 10, shapeKey: 'Activo' },
          { x: 2, y: 12, shapeKey: 'Retirado' },
          { x: 3, y: 14 },
        ],
      },
      { name: '2025', shape: 'square' as const, points: [{ x: 4, y: 16, shapeKey: 'Egresado' }] },
    ];
    shapeBy = signal<Record<string, 'circle' | 'square' | 'triangle' | 'diamond'> | null>({
      Activo: 'circle',
      Retirado: 'triangle',
      Egresado: 'diamond',
    });
  }

  it('draws the mapped shape per point and a shape legend row with the keys', async () => {
    await TestBed.configureTestingModule({ imports: [ShapeHost] }).compileComponents();
    const fixture = TestBed.createComponent(ShapeHost);
    fixture.detectChanges();
    const el = fixture.nativeElement as HTMLElement;
    const points = Array.from(el.querySelectorAll('[data-kc-part="point"]'));
    // «Activo» → circle, «Retirado» → triangle path, no key → the series circle, «Egresado» →
    // diamond path (instead of the series square).
    expect(points.map((p) => p.tagName.toLowerCase())).toEqual([
      'circle',
      'path',
      'circle',
      'path',
    ]);
    const legend = el.querySelector('[data-kc-part="shape-legend"]')!;
    expect(legend).not.toBeNull();
    const items = Array.from(legend.querySelectorAll('.kc-scatter__shape'));
    expect(items.map((i) => i.textContent?.trim())).toEqual(['Activo', 'Retirado', 'Egresado']);
    expect(items.map((i) => i.getAttribute('data-shape'))).toEqual([
      'circle',
      'triangle',
      'diamond',
    ]);
    expect(items[0].querySelector('circle')).not.toBeNull();
    expect(items[1].querySelector('path')).not.toBeNull();

    fixture.componentInstance.shapeBy.set(null);
    fixture.detectChanges();
    expect(el.querySelector('[data-kc-part="shape-legend"]')).toBeNull();
    expect(
      Array.from(el.querySelectorAll('[data-kc-part="point"]')).map((p) => p.tagName.toLowerCase()),
    ).toEqual(['circle', 'circle', 'circle', 'path']);
  });
});
