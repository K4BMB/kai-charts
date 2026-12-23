import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import type { CohortRow } from 'kai-charts-core';
import { KcCohortMatrix } from './cohort-matrix';
import type { HeatmapCellEvent } from '../heatmap/heatmap';

/** 8 cohorts, decreasing retention, a triangle: the first cohort has 8 periods, the last one 1. */
const COHORTS: CohortRow[] = Array.from({ length: 8 }, (_, i) => ({
  label: `${2019 + Math.floor(i / 2)}-${(i % 2) + 1}`,
  size: 128 + i * 4,
  values: Array.from({ length: 8 - i }, (_, p) => Math.round(100 - p * 7 - i)),
}));

@Component({
  imports: [KcCohortMatrix],
  template: `
    <kc-cohort-matrix
      id="pct"
      [cohorts]="cohorts"
      [columnLabels]="labels"
      label="Retención por cohorte"
      rowHeader="Cohorte"
      showTable
      (cellClick)="clicked = $event"
    />
    <kc-cohort-matrix
      id="count"
      mode="count"
      [cohorts]="[{ label: 'A', size: 200, values: [200, 150, null] }]"
    />
    <kc-cohort-matrix id="empty" [cohorts]="[]" />
    <kc-cohort-matrix id="busy" [cohorts]="cohorts" loading />
  `,
})
class Host {
  cohorts = COHORTS;
  labels = ['P0', 'P1', 'P2', 'P3', 'P4', 'P5', 'P6', 'P7'];
  clicked: HeatmapCellEvent | null = null;
}

describe('KcCohortMatrix (SCA §4, v0.31)', () => {
  async function mount() {
    await TestBed.configureTestingModule({ imports: [Host] }).compileComponents();
    const fixture = TestBed.createComponent(Host);
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
    return { fixture, el: fixture.nativeElement as HTMLElement, host: fixture.componentInstance };
  }

  it('draws rows × columns cells, 28 structural ones in the 8×8 triangle, without fill nor tooltip', async () => {
    const { el, fixture } = await mount();
    const m = el.querySelector('#pct')!;
    expect(m.querySelector('kc-heatmap')).not.toBeNull();
    expect(m.querySelectorAll('.kc-heatmap__cell')).toHaveLength(64);
    const structural = Array.from(m.querySelectorAll<HTMLElement>('.kc-heatmap__cell--structural'));
    expect(structural).toHaveLength(28);
    for (const cell of structural) {
      expect(cell.style.background).toBe('');
      expect(cell.classList).not.toContain('kc-heatmap__cell--clickable');
      expect(cell.textContent?.trim()).toBe('');
      expect(cell.getAttribute('aria-disabled')).toBe('true');
    }
    structural[0].dispatchEvent(new MouseEvent('mouseenter', { bubbles: true }));
    fixture.detectChanges();
    expect(m.querySelector('.kc-tooltip')).toBeNull();
    // Real cells: percent with 0 decimals printed inside, a fill and the tooltip on hover.
    const first = m.querySelector<HTMLElement>('.kc-heatmap__cell[data-row="0"][data-col="0"]')!;
    expect(first.textContent?.trim()).toBe('100 %');
    expect(first.style.background).not.toBe('');
    first.dispatchEvent(new MouseEvent('mouseenter', { bubbles: true }));
    fixture.detectChanges();
    expect(m.querySelector('.kc-tooltip')?.textContent).toContain('2019-1 · P0');
    // Headers P0…P7, no totals under the preset, gradient legend 0 % → 100 %.
    expect(
      Array.from(m.querySelectorAll('[data-kc-part="column-header"]')).map((h) =>
        h.textContent?.trim(),
      ),
    ).toEqual(['P0', 'P1', 'P2', 'P3', 'P4', 'P5', 'P6', 'P7']);
    expect(m.querySelectorAll('[data-kc-part="row-total"]')).toHaveLength(0);
    expect(m.querySelectorAll('[data-kc-part="column-total"]')).toHaveLength(0);
    expect(m.querySelector('.kc-heatmap__gradient')?.textContent).toContain('100 %');
  });

  it('prints «n = 128» under each row label as [data-kc-part="row-subtitle"]', async () => {
    const { el } = await mount();
    const m = el.querySelector('#pct')!;
    const subtitles = Array.from(m.querySelectorAll('[data-kc-part="row-subtitle"]'));
    expect(subtitles).toHaveLength(8);
    expect(subtitles[0].classList).toContain('kc-heatmap__row-subtitle');
    expect(subtitles[0].textContent?.trim()).toBe('n = 128');
    expect(subtitles[0].closest('[data-kc-part="row-header"]')?.textContent).toContain('2019-1');
  });

  it('emits cellClick with the cohort and period on a real cell, never on a structural one', async () => {
    const { el, host } = await mount();
    const m = el.querySelector('#pct')!;
    m.querySelector<HTMLButtonElement>('.kc-heatmap__cell[data-row="2"][data-col="3"]')!.click();
    expect(host.clicked).toEqual({
      row: 2,
      col: 3,
      value: 77,
      rowLabel: '2020-1',
      colLabel: 'P3',
      category: null,
    });
    host.clicked = null;
    m.querySelector<HTMLButtonElement>('.kc-heatmap__cell[data-row="7"][data-col="7"]')!.click();
    expect(host.clicked).toBeNull();
  });

  it('mirror table shows «—» in the structural cells and the percentages elsewhere', async () => {
    const { el } = await mount();
    const table = el.querySelector('#pct .kc-table')!;
    expect(table.querySelectorAll('thead th')[0].textContent?.trim()).toBe('Cohorte');
    expect(table.querySelectorAll('thead th')).toHaveLength(9);
    const rows = table.querySelectorAll('tbody tr');
    expect(rows).toHaveLength(8);
    const last = Array.from(rows[7].querySelectorAll('td')).map((td) => td.textContent?.trim());
    expect(last[0]).toBe('93 %');
    expect(last.slice(1)).toEqual(['—', '—', '—', '—', '—', '—', '—']);
  });

  it('mode="count" converts head counts to % of the size; a null inside the triangle is empty, not structural', async () => {
    const { el } = await mount();
    const m = el.querySelector('#count')!;
    const texts = Array.from(m.querySelectorAll('.kc-heatmap__cell')).map((c) =>
      c.textContent?.trim(),
    );
    expect(texts).toEqual(['100 %', '75 %', '']);
    expect(m.querySelectorAll('.kc-heatmap__cell--structural')).toHaveLength(0);
    expect(m.querySelectorAll('.kc-heatmap__cell--empty')).toHaveLength(1);
    expect(m.querySelector('[data-kc-part="row-subtitle"]')?.textContent?.trim()).toBe('n = 200');
  });

  it('empty and loading states come from the heatmap', async () => {
    const { el } = await mount();
    expect(el.querySelector('#empty .kc-state--empty')).not.toBeNull();
    expect(el.querySelector('#busy [aria-busy="true"]')).not.toBeNull();
  });
});
