import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { KcBarChart } from './bar-chart/bar-chart';
import { KcDataTable } from './data-table/data-table';
import { KcGaugeChart } from './gauge-chart/gauge-chart';
import { KcRankingTable } from './ranking-table/ranking-table';
import { KcRingChart } from './ring-chart/ring-chart';
import {
  KcCellTpl,
  KcCenterTpl,
  KcEmptyTpl,
  KcHeaderTpl,
  KcLegendItemTpl,
  KcToolbarTpl,
  KcTooltipTpl,
} from './core/templates';

@Component({
  imports: [
    KcBarChart,
    KcDataTable,
    KcRankingTable,
    KcRingChart,
    KcGaugeChart,
    KcCellTpl,
    KcHeaderTpl,
    KcToolbarTpl,
    KcEmptyTpl,
    KcTooltipTpl,
    KcLegendItemTpl,
    KcCenterTpl,
  ],
  template: `
    <kc-data-table
      id="table"
      [columns]="[
        { key: 'office', header: 'Oficina' },
        { key: 'total', header: 'Actas', type: 'number' },
      ]"
      [rows]="rows"
      exportFileName="actas"
      (rowClick)="clicks = clicks + 1"
    >
      <ng-template kcCell="office" let-value let-row="row" let-index="index">
        <button type="button" class="detail" (click)="opened = row.office + '#' + index">
          Ver {{ value }}
        </button>
      </ng-template>
      <ng-template kcHeader="total" let-text let-column="column">
        <span class="help">{{ text }} ({{ column.type }})</span>
      </ng-template>
      <ng-template kcToolbar
        ><button type="button" class="excel">Descargar Excel</button></ng-template
      >
    </kc-data-table>

    <kc-data-table id="empty-table" [columns]="[{ key: 'a', header: 'A' }]" [rows]="[]">
      <ng-template kcEmpty let-text
        ><em class="nothing">{{ text }} · Ver todo</em></ng-template
      >
    </kc-data-table>

    <kc-ranking-table
      id="ranking"
      [rows]="[{ id: 'r1', label: 'Caracas', values: { total: 10 } }]"
      [columns]="[{ key: 'total', header: 'Total' }]"
      (rowClick)="rankClicks = rankClicks + 1"
    >
      <ng-template kcCell="total" let-value let-row="row"
        ><a href="#" class="link" (click)="$event.preventDefault()"
          >{{ row.label }}: {{ value }}</a
        ></ng-template
      >
      <ng-template kcHeader="total" let-text
        ><b class="rank-head">{{ text }}!</b></ng-template
      >
    </kc-ranking-table>

    <kc-bar-chart
      id="bar"
      [categories]="['Lun']"
      [series]="[
        { name: 'Masivo', data: [10] },
        { name: 'Ciudadano', data: [2] },
      ]"
    >
      <ng-template kcTooltip let-state
        ><p class="own-tip">{{ state.title }} · {{ state.rows.length }} filas</p></ng-template
      >
      <ng-template kcLegendItem let-item let-index="index"
        ><i class="own-legend">{{ index }}:{{ item.name }}</i></ng-template
      >
    </kc-bar-chart>

    <kc-bar-chart id="empty-bar" [categories]="[]" [series]="[]">
      <ng-template kcEmpty let-text
        ><span class="nothing-bar">{{ text }}</span></ng-template
      >
    </kc-bar-chart>

    <kc-ring-chart
      id="ring"
      [items]="[{ name: 'A', value: 1 }]"
      centerLabel="Saldo"
      [centerValue]="0.5"
    >
      <ng-template kcCenter let-text let-label="label"
        ><strong class="own-center">{{ label }}/{{ text }}</strong></ng-template
      >
    </kc-ring-chart>

    <kc-gauge-chart id="gauge" [value]="40" [max]="100">
      <ng-template kcCenter let-text let-value="value"
        ><strong class="own-gauge">{{ value }}→{{ text }}</strong></ng-template
      >
    </kc-gauge-chart>
  `,
})
class Host {
  rows = [
    { office: 'Chacao', total: 5 },
    { office: 'Baruta', total: 7 },
  ];
  clicks = 0;
  rankClicks = 0;
  opened = '';
}

describe('templates (R13.3)', () => {
  async function mount() {
    await TestBed.configureTestingModule({ imports: [Host] }).compileComponents();
    const fixture = TestBed.createComponent(Host);
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
    return { fixture, el: fixture.nativeElement as HTMLElement, host: fixture.componentInstance };
  }

  it('kcCell / kcHeader / kcToolbar render with their context in the data table', async () => {
    const { el } = await mount();
    const buttons = el.querySelectorAll<HTMLButtonElement>('#table button.detail');
    expect(Array.from(buttons).map((b) => b.textContent?.trim())).toEqual([
      'Ver Chacao',
      'Ver Baruta',
    ]);
    expect(el.querySelector('#table .help')?.textContent).toBe('Actas (number)');
    expect(el.querySelector('#table [data-kc-part="toolbar"] .excel')?.textContent).toBe(
      'Descargar Excel',
    );
    expect(el.querySelector('#table [data-kc-part="export-button"]')).not.toBeNull();
  });

  it('a click (or Enter) on a button inside a cell does not emit rowClick; the row itself does', async () => {
    const { el, fixture, host } = await mount();
    const button = el.querySelectorAll<HTMLButtonElement>('#table button.detail')[1];
    button.click();
    fixture.detectChanges();
    expect(host.opened).toBe('Baruta#1');
    expect(host.clicks).toBe(0);
    button.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
    fixture.detectChanges();
    expect(host.clicks).toBe(0);
    const row = el.querySelector<HTMLTableRowElement>('#table [data-kc-part="row"]')!;
    row.click();
    expect(host.clicks).toBe(1);
    row.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
    expect(host.clicks).toBe(2);
    expect(row.getAttribute('tabindex')).toBe('0');
  });

  it('kcEmpty replaces the empty text in tables and charts', async () => {
    const { el } = await mount();
    expect(el.querySelector('#empty-table [data-kc-part="empty"] .nothing')?.textContent).toContain(
      'Ver todo',
    );
    const bar = el.querySelector('#empty-bar [data-kc-part="empty"]')!;
    expect(bar.getAttribute('role')).toBe('status');
    expect(bar.querySelector('.nothing-bar')?.textContent?.trim()).not.toBe('');
  });

  it('kcCell / kcHeader in the ranking table; the link inside the cell does not emit rowClick', async () => {
    const { el, fixture, host } = await mount();
    expect(el.querySelector('#ranking .link')?.textContent).toBe('Caracas: 10');
    expect(el.querySelector('#ranking .rank-head')?.textContent).toBe('Total!');
    el.querySelector<HTMLAnchorElement>('#ranking .link')!.click();
    fixture.detectChanges();
    expect(host.rankClicks).toBe(0);
    el.querySelector<HTMLElement>('#ranking [data-kc-part="row"]')!.click();
    expect(host.rankClicks).toBe(1);
  });

  it('kcTooltip keeps the box and position; kcLegendItem keeps the toggle', async () => {
    const { el, fixture } = await mount();
    el.querySelector<SVGElement>('#bar .kc-bar')!.dispatchEvent(
      new MouseEvent('mouseenter', { bubbles: true }),
    );
    fixture.detectChanges();
    const tip = el.querySelector<HTMLElement>('#bar .kc-tooltip')!;
    expect(tip.getAttribute('aria-hidden')).toBe('true');
    expect(tip.style.left).not.toBe('');
    expect(tip.querySelector('.own-tip')?.textContent).toBe('Lun · 2 filas');
    expect(tip.querySelector('.kc-tooltip__row')).toBeNull();
    const legend = Array.from(el.querySelectorAll('#bar .kc-legend__item .own-legend')).map(
      (i) => i.textContent,
    );
    expect(legend).toEqual(['0:Masivo', '1:Ciudadano']);
    expect(el.querySelectorAll('#bar .kc-legend__swatch')).toHaveLength(2);
    el.querySelector<HTMLButtonElement>('#bar .kc-legend__item')!.click();
    fixture.detectChanges();
    expect(el.querySelectorAll('#bar .kc-bar')).toHaveLength(1);
  });

  it('kcCenter replaces the ring and gauge centers', async () => {
    const { el } = await mount();
    expect(el.querySelector('#ring .own-center')?.textContent).toBe('Saldo/50%');
    expect(el.querySelector('#ring [data-kc-part="center-value"]')).toBeNull();
    expect(el.querySelector('#gauge .own-gauge')?.textContent).toBe('40→40%');
  });
});
