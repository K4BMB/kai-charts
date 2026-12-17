import { Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { KcBarChart } from './bar-chart/bar-chart';
import { KcDataTable, type DataTableSelectionChange } from './data-table/data-table';
import { KcRankingList } from './ranking-list/ranking-list';
import { KcRingChart } from './ring-chart/ring-chart';
import { KcVenezuelaMap } from './venezuela-map/venezuela-map';

const ROWS = Array.from({ length: 6 }, (_, i) => ({
  id: `e${i + 1}`,
  name: `Estación ${i + 1}`,
  pending: (i * 7) % 11,
}));

@Component({
  imports: [KcDataTable, KcBarChart, KcRankingList, KcRingChart, KcVenezuelaMap],
  template: `
    <kc-data-table
      id="table"
      [columns]="[
        { key: 'name', header: 'Estación' },
        { key: 'pending', header: 'Por transmitir', type: 'number' },
      ]"
      [rows]="rows"
      [selectedKey]="selected()"
      sortable
      (selectionChange)="onSelection($event)"
    />
    <kc-bar-chart
      id="bars"
      [categories]="['A', 'B', 'C']"
      [series]="[{ name: 'S', data: [1, 2, 3] }]"
      [selectedIndex]="bar()"
      (selectedIndexChange)="bar.set($event)"
    />
    <kc-ranking-list
      id="ranking"
      [items]="[
        { label: 'Zulia', value: 30 },
        { label: 'Lara', value: 50 },
        { label: 'Mérida', value: 10 },
      ]"
      [selectedIndex]="rank()"
      (selectedIndexChange)="rank.set($event)"
    />
    <kc-ring-chart
      id="rings"
      [items]="[
        { name: 'Masivo', value: 60 },
        { name: 'Ciudadano', value: 40 },
      ]"
      [selectedIndex]="ring()"
      (selectedIndexChange)="ring.set($event)"
    />
    <kc-venezuela-map
      id="map"
      [data]="[
        { id: 'VE-V', value: 10 },
        { id: 'VE-M', value: 20 },
        { id: 'VE-A', value: 5 },
      ]"
      highlight="Zulia"
      dimOthers
    />
  `,
})
class Host {
  rows = ROWS;
  selected = signal<string | null>(null);
  events: DataTableSelectionChange[] = [];
  bar = signal<number | null>(null);
  rank = signal<number | null>(null);
  ring = signal<number | null>(null);
  onSelection(e: DataTableSelectionChange): void {
    this.events.push(e);
    this.selected.set(e.key);
  }
}

describe('visible selection and cross filter (C18)', () => {
  async function mount() {
    await TestBed.configureTestingModule({ imports: [Host] }).compileComponents();
    const fixture = TestBed.createComponent(Host);
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
    return { fixture, el: fixture.nativeElement as HTMLElement, host: fixture.componentInstance };
  }
  const key = (el: Element, k: string) =>
    el.dispatchEvent(new KeyboardEvent('keydown', { key: k, bubbles: true }));

  it('table: click selects, second click drops, Esc drops, kept after sorting; aria-description', async () => {
    const { el, fixture, host } = await mount();
    const table = el.querySelector('#table')!;
    const row = (i: number) => table.querySelectorAll<HTMLElement>('[data-kc-part="row"]')[i];
    row(2).click();
    fixture.detectChanges();
    expect(host.selected()).toBe('e3');
    expect(host.events.at(-1)).toEqual({ key: 'e3', row: ROWS[2], keys: ['e3'], rows: [ROWS[2]] });
    expect(row(2).getAttribute('aria-selected')).toBe('true');
    expect(row(2).getAttribute('aria-description')).toBe('Fila elegida');
    // Sort by «Por transmitir»: still marked.
    table.querySelectorAll<HTMLButtonElement>('[data-kc-part="sort-button"]')[1].click();
    fixture.detectChanges();
    expect(table.querySelector('[aria-selected="true"]')!.getAttribute('data-key')).toBe('e3');
    // Second click on the selected row drops it.
    table.querySelector<HTMLElement>('[aria-selected="true"]')!.click();
    fixture.detectChanges();
    expect(host.selected()).toBeNull();
    expect(host.events.at(-1)).toEqual({ key: null, row: null, keys: [], rows: [] });
    expect(table.querySelector('[aria-selected="true"]')).toBeNull();
    // Esc drops too.
    row(0).click();
    fixture.detectChanges();
    expect(host.selected()).toBe(
      table.querySelector('[aria-selected="true"]')!.getAttribute('data-key'),
    );
    key(row(0), 'Escape');
    fixture.detectChanges();
    expect(host.selected()).toBeNull();
  });

  it('bars, ranking and rings: selectedIndex dims the others; click toggles; Esc clears', async () => {
    const { el, fixture, host } = await mount();
    const bars = el.querySelector('#bars')!;
    bars
      .querySelectorAll<SVGElement>('[data-kc-part="bar"]')[1]
      .dispatchEvent(new MouseEvent('click', { bubbles: true }));
    fixture.detectChanges();
    expect(host.bar()).toBe(1);
    expect(bars.querySelectorAll('[data-kc-part="bar"].kc-dim')).toHaveLength(2);
    expect(
      bars.querySelectorAll<SVGElement>('[data-kc-part="bar"]')[1].classList.contains('kc-dim'),
    ).toBe(false);
    bars
      .querySelectorAll<SVGElement>('[data-kc-part="bar"]')[1]
      .dispatchEvent(new MouseEvent('click', { bubbles: true }));
    fixture.detectChanges();
    expect(host.bar()).toBeNull();
    expect(bars.querySelectorAll('.kc-dim')).toHaveLength(0);

    const ranking = el.querySelector('#ranking')!;
    const items = () => ranking.querySelectorAll<HTMLElement>('[data-kc-part="item"]');
    items()[0].click(); // sorted desc: Lara (input index 1)
    fixture.detectChanges();
    expect(host.rank()).toBe(1);
    expect(ranking.querySelectorAll('.kc-dim')).toHaveLength(2);
    expect(items()[0].classList.contains('kc-dim')).toBe(false);
    key(items()[0], 'Escape');
    fixture.detectChanges();
    expect(host.rank()).toBeNull();

    const rings = el.querySelector('#rings')!;
    rings
      .querySelectorAll<SVGElement>('[data-kc-part="arc"]')[0]
      .dispatchEvent(new MouseEvent('click', { bubbles: true }));
    fixture.detectChanges();
    expect(host.ring()).toBe(0);
    expect(rings.querySelectorAll('[data-kc-part="arc"].kc-dim')).toHaveLength(1);
    expect(rings.querySelectorAll('[data-kc-part="legend-item"].kc-dim')).toHaveLength(1);
  });

  it('map: dimOthers fades the regions that are not highlighted', async () => {
    const { el } = await mount();
    const map = el.querySelector('#map')!;
    const regions = Array.from(map.querySelectorAll('[data-kc-part="region"]'));
    const dim = regions.filter((r) => r.classList.contains('kc-dim'));
    expect(dim.length).toBe(regions.length - 1);
    expect(map.querySelector('.kc-map__region--highlighted')!.classList.contains('kc-dim')).toBe(
      false,
    );
  });
});
