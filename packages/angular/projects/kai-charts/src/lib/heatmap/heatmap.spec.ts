import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { KcHeatmap, type HeatmapCellEvent } from './heatmap';

const days = ['7 dic', '8 dic', '9 dic', '10 dic', '11 dic', '12 dic', '13 dic', '14 dic'];
const stations = [
  'Estación 1',
  'Estación 2',
  'Estación 3',
  'Estación 4',
  'Estación 5',
  'Estación 6',
];
const data = stations.map((_, r) =>
  days.map((_, c) => (r >= 4 && c < 3 ? 3 : r === 3 && c === 1 ? 1 : r === 5 && c === 5 ? 2 : 0)),
);
const details = data.map((row) => row.map(() => null as string | null));
details[3][1] = 'Faltan 7 trámites';

@Component({
  imports: [KcHeatmap],
  template: `
    <kc-heatmap
      id="status"
      [rows]="stations"
      [columns]="days"
      [data]="data"
      [categories]="[
        { value: 0, label: 'Cuadra', tone: 'success' },
        { value: 1, label: 'Descuadre', tone: 'danger', symbol: '!' },
        { value: 2, label: 'Sin cierre', tone: 'warning' },
        { value: 3, label: 'Sin actividad', tone: 'neutral' },
      ]"
      [rowGroups]="[
        { label: 'Jornada Norte', rows: 4 },
        { label: 'Jornada Sur', rows: 2 },
      ]"
      [details]="details"
      [today]="7"
      [partialFrom]="7"
      rowTotals
      columnTotals
      showTable
      label="Cuadre diario"
      (cellClick)="clicked = $event"
    />
    <kc-heatmap
      id="pct"
      [rows]="['Oficina 01', 'Oficina 02']"
      [columns]="['S1', 'S2']"
      [data]="[
        [5, 25],
        [0, 12],
      ]"
      [counts]="[
        [100, 2],
        [80, 90],
      ]"
      [minCount]="30"
      [valueFormat]="pct"
      cellLabel
      rowSort="total-desc"
    />
    <kc-heatmap id="empty" [rows]="[]" [columns]="[]" [data]="[]" />
    <kc-heatmap
      id="cohort"
      preset="cohort"
      [rows]="['2019-1', '2019-2']"
      [columns]="['P0', 'P1']"
      [data]="[
        [100, 80],
        [100, null],
      ]"
      [rowSubtitles]="['n = 128', 'n = 132']"
      [structural]="[
        [false, false],
        [false, true],
      ]"
      rowTotals
      showTable
    />
  `,
})
class Host {
  stations = stations;
  days = days;
  data = data;
  details = details;
  pct = (v: number) => `${v} %`;
  clicked: HeatmapCellEvent | null = null;
}

describe('KcHeatmap (C10 / R14)', () => {
  async function mount() {
    await TestBed.configureTestingModule({ imports: [Host] }).compileComponents();
    const fixture = TestBed.createComponent(Host);
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
    return { fixture, el: fixture.nativeElement as HTMLElement, host: fixture.componentInstance };
  }

  it('draws the matrix with groups, symbols, totals, legend, today and partial', async () => {
    const { el } = await mount();
    const m = el.querySelector('#status')!;
    expect(m.querySelectorAll('.kc-heatmap__cell')).toHaveLength(48);
    expect(m.querySelectorAll('.kc-heatmap__group th').length).toBe(2);
    const bad = m.querySelector<HTMLElement>('.kc-heatmap__cell[data-row="3"][data-col="1"]')!;
    expect(bad.textContent?.trim()).toBe('!');
    expect(bad.getAttribute('aria-label')).toBe(
      'Estación 4 · 8 dic = Descuadre. Faltan 7 trámites',
    );
    expect(m.querySelectorAll('.kc-heatmap__cell--partial')).toHaveLength(6);
    expect(m.querySelectorAll('.kc-heatmap__cell--today')).toHaveLength(6);
    expect(m.querySelectorAll('.kc-heatmap__legend-item')).toHaveLength(5);
    const totals = Array.from(m.querySelectorAll('[data-kc-part="row-total"]')).map((t) =>
      t.textContent?.trim(),
    );
    expect(totals[3]).toBe('1 descuadre');
    expect(m.querySelectorAll('[data-kc-part="column-total"]')).toHaveLength(8);
    // Mirror table: one row per station, one column per day, with the category name.
    const table = m.querySelector('.kc-table')!;
    expect(table.querySelectorAll('tbody tr')).toHaveLength(6);
    expect(table.querySelectorAll('thead th')).toHaveLength(9);
    expect(
      table.querySelectorAll('tbody tr')[3].querySelectorAll('td')[1].textContent?.trim(),
    ).toBe('Descuadre');
    expect(m.querySelector('.kc-heatmap__row-label')).not.toBeNull();
  });

  it('roving tabindex: one tab stop, arrows move and never leave, Enter emits, tooltip on focus', async () => {
    const { el, fixture, host } = await mount();
    const m = el.querySelector('#status')!;
    expect(m.querySelectorAll('.kc-heatmap__cell[tabindex="0"]')).toHaveLength(1);
    const first = m.querySelector<HTMLButtonElement>('.kc-heatmap__cell[data-r="0"][data-c="0"]')!;
    first.focus();
    first.dispatchEvent(new FocusEvent('focus'));
    fixture.detectChanges();
    expect(m.querySelector('.kc-tooltip')?.textContent).toContain('Estación 1 · 7 dic');
    first.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowLeft', bubbles: true }));
    fixture.detectChanges();
    expect(first.getAttribute('tabindex')).toBe('0');
    first.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true }));
    fixture.detectChanges();
    const second = m.querySelector<HTMLButtonElement>('.kc-heatmap__cell[data-r="0"][data-c="1"]')!;
    expect(second.getAttribute('tabindex')).toBe('0');
    expect(first.getAttribute('tabindex')).toBe('-1');
    second.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true }));
    fixture.detectChanges();
    const third = m.querySelector<HTMLButtonElement>('.kc-heatmap__cell[data-r="1"][data-c="1"]')!;
    expect(third.getAttribute('tabindex')).toBe('0');
    third.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
    expect(host.clicked).toMatchObject({
      row: 1,
      col: 1,
      value: 0,
      rowLabel: 'Estación 2',
      colLabel: '8 dic',
    });
    expect(host.clicked?.category?.label).toBe('Cuadra');
  });

  it('sequential: value labels, low-count hatch with its tooltip, rowSort and gradient legend', async () => {
    const { el, fixture } = await mount();
    const m = el.querySelector('#pct')!;
    const rows = Array.from(m.querySelectorAll('[data-kc-part="row-header"]')).map((r) =>
      r.textContent?.trim(),
    );
    expect(rows).toEqual(['Oficina 01', 'Oficina 02']);
    const low = m.querySelector<HTMLButtonElement>('.kc-heatmap__cell--low')!;
    expect(low.textContent?.trim()).toBe('25 %');
    low.dispatchEvent(new MouseEvent('mouseenter', { bubbles: true }));
    fixture.detectChanges();
    expect(m.querySelector('.kc-tooltip')?.textContent).toContain('n = 2 (poca muestra)');
    expect(m.querySelector('.kc-heatmap__gradient')?.textContent).toContain('0 %');
    expect(m.querySelector('.kc-heatmap__gradient')?.textContent).toContain('25 %');
    expect(el.querySelector('#empty .kc-state--empty')).not.toBeNull();
  });

  it('preset="cohort": percent labels, domain 0–100, no totals, row subtitles and structural cells', async () => {
    const { el, host, fixture } = await mount();
    const m = el.querySelector('#cohort')!;
    const texts = Array.from(m.querySelectorAll('.kc-heatmap__cell')).map((c) =>
      c.textContent?.trim(),
    );
    expect(texts).toEqual(['100 %', '80 %', '100 %', '']);
    expect(m.querySelectorAll('[data-kc-part="row-total"]')).toHaveLength(0);
    expect(m.querySelector('.kc-heatmap__gradient')?.textContent?.replace(/\s+/g, ' ')).toContain(
      '0 %',
    );
    expect(
      Array.from(m.querySelectorAll('[data-kc-part="row-subtitle"]')).map((s) =>
        s.textContent?.trim(),
      ),
    ).toEqual(['n = 128', 'n = 132']);
    const structural = m.querySelector<HTMLElement>('.kc-heatmap__cell--structural')!;
    expect(structural.getAttribute('data-row')).toBe('1');
    expect(structural.getAttribute('data-col')).toBe('1');
    expect(structural.style.background).toBe('');
    structural.click();
    expect(host.clicked).toBeNull();
    structural.dispatchEvent(new MouseEvent('mouseenter', { bubbles: true }));
    fixture.detectChanges();
    expect(m.querySelector('.kc-tooltip')).toBeNull();
    const cells = m
      .querySelector('.kc-table')!
      .querySelectorAll('tbody tr')[1]
      .querySelectorAll('td');
    expect(Array.from(cells).map((td) => td.textContent?.trim())).toEqual(['100 %', '—']);
  });
});
