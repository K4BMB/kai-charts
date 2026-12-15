import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { KcBarChart } from './bar-chart/bar-chart';
import { KcLineChart } from './line-chart/line-chart';

@Component({
  imports: [KcBarChart, KcLineChart],
  template: `
    <kc-line-chart
      id="line"
      [categories]="days"
      [series]="[
        { name: 'Acumulado', data: [10, 20, 30, 40], forecastFrom: 2 },
        { name: 'Meta', data: [12, 24, 36, 48] },
      ]"
      [annotations]="[
        { category: 'D2', label: 'Falla' },
        { category: 'D2', label: 'Corte' },
      ]"
      showTable
      tooltipShared
    />
    <kc-bar-chart
      id="bar"
      [categories]="days"
      [series]="[
        { name: 'A', data: [1, 2, 3, 4] },
        { name: 'B', data: [2, 3, 4, 5] },
      ]"
      showTable
      tooltipShared
    />
    <kc-bar-chart
      id="bar-plain"
      [categories]="days"
      [series]="[{ name: 'A', data: [1, 2, 3, 4] }]"
      showTable
    />
  `,
})
class Host {
  days = ['D1', 'D2', 'D3', 'D4'];
}

describe('mirror table «(proyectado)» and «Nota», tooltipShared (0.19)', () => {
  async function mount() {
    await TestBed.configureTestingModule({ imports: [Host] }).compileComponents();
    const fixture = TestBed.createComponent(Host);
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
    return { fixture, el: fixture.nativeElement as HTMLElement };
  }

  it('projected cells say «(proyectado)» and the «Nota» column lists the annotations per category', async () => {
    const { el } = await mount();
    const line = el.querySelector('#line')!;
    const headers = Array.from(line.querySelectorAll('.kc-table thead th')).map((h) =>
      h.textContent?.trim(),
    );
    expect(headers).toEqual(['Categoría', 'Acumulado', 'Meta', 'Nota']);
    const rows = Array.from(line.querySelectorAll('.kc-table tbody tr')).map((tr) =>
      Array.from(tr.querySelectorAll('td')).map((td) => td.textContent?.trim()),
    );
    expect(rows[1]).toEqual(['20', '24', 'Falla; Corte']);
    expect(rows[2]).toEqual(['30 (proyectado)', '36', '']);
    expect(rows[3][0]).toBe('40 (proyectado)');
    // Without annotations or forecast the table has no extra column and no suffix.
    const plain = el.querySelector('#bar-plain')!;
    expect(plain.querySelectorAll('.kc-table thead th')).toHaveLength(2);
    expect(plain.querySelector('.kc-table tbody td')?.textContent?.trim()).toBe('1');
  });

  it('tooltipShared: moving over the plot opens one tooltip with every series and no active row', async () => {
    const { el, fixture } = await mount();
    for (const id of ['#line', '#bar']) {
      const svg = el.querySelector<SVGSVGElement>(`${id} svg.kc-svg`)!;
      svg.getBoundingClientRect = () => ({ left: 0, top: 0, width: 600, height: 300 }) as DOMRect;
      svg.dispatchEvent(new MouseEvent('mousemove', { clientX: 590, clientY: 100, bubbles: true }));
      fixture.detectChanges();
      const tip = el.querySelector(`${id} .kc-tooltip`)!;
      expect(tip).not.toBeNull();
      expect(tip.querySelector('.kc-tooltip__title')?.textContent?.trim()).toBe('D4');
      expect(tip.querySelectorAll('.kc-tooltip__row')).toHaveLength(2);
      expect(tip.querySelector('.kc-tooltip__row--active')).toBeNull();
      svg.dispatchEvent(new MouseEvent('mouseleave', { bubbles: false }));
      fixture.detectChanges();
      expect(el.querySelector(`${id} .kc-tooltip`)).toBeNull();
    }
    // Without the input, moving over the plot does nothing.
    const plain = el.querySelector<SVGSVGElement>('#bar-plain svg.kc-svg')!;
    plain.getBoundingClientRect = () => ({ left: 0, top: 0, width: 600, height: 300 }) as DOMRect;
    plain.dispatchEvent(new MouseEvent('mousemove', { clientX: 300, clientY: 100, bubbles: true }));
    fixture.detectChanges();
    expect(el.querySelector('#bar-plain .kc-tooltip')).toBeNull();
  });
});
