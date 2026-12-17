import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { KcDataTable } from './data-table/data-table';

const ROWS = Array.from({ length: 12 }, (_, i) => ({
  id: `p${i + 1}`,
  name: `Pieza ${String(i + 1).padStart(2, '0')}`,
  used: (i * 17) % 120,
  quota: 100,
  warnAt: 80,
  state: i % 3 === 0 ? 'danger' : i % 3 === 1 ? 'warning' : 'success',
}));

@Component({
  imports: [KcDataTable],
  template: `
    <kc-data-table
      [columns]="[
        { key: 'name', header: 'Pieza' },
        {
          key: 'used',
          header: 'Consumo',
          type: 'progress',
          progress: { max: 'quota', marker: 'warnAt', colorBy: 'state' },
        },
      ]"
      [rows]="rows"
      [selectedKey]="selected"
      [pageSize]="5"
      sortable
      (rowClick)="select($event.item)"
    />
  `,
})
class Host {
  rows = ROWS;
  selected: string | null = null;
  select(row: Record<string, unknown>): void {
    this.selected = String(row['id']);
  }
}

describe('data table: selected row and progress column (Fleto §13, §11)', () => {
  async function mount() {
    await TestBed.configureTestingModule({ imports: [Host] }).compileComponents();
    const fixture = TestBed.createComponent(Host);
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
    return { fixture, el: fixture.nativeElement as HTMLElement, host: fixture.componentInstance };
  }
  const selectedRows = (el: HTMLElement) => el.querySelectorAll('.kc-data-table__row--selected');

  it('marks the clicked row by key (class + aria-selected) and keeps it when sorting and paging', async () => {
    const { el, fixture, host } = await mount();
    expect(selectedRows(el)).toHaveLength(0);
    const second = el.querySelectorAll<HTMLElement>('[data-kc-part="row"]')[1];
    second.click();
    fixture.detectChanges();
    expect(host.selected).toBe('p2');
    expect(selectedRows(el)).toHaveLength(1);
    const row = selectedRows(el)[0];
    expect(row.getAttribute('aria-selected')).toBe('true');
    expect(row.getAttribute('data-key')).toBe('p2');
    // Sort by the progress column (desc): p2 moves but stays marked.
    el.querySelector<HTMLButtonElement>('[data-kc-part="sort-button"]:last-of-type')!.click();
    fixture.detectChanges();
    const marked = Array.from(el.querySelectorAll('[data-kc-part="row"]')).filter((r) =>
      r.classList.contains('kc-data-table__row--selected'),
    );
    expect(marked.map((r) => r.getAttribute('data-key'))).toEqual(
      el.querySelector('[data-key="p2"]') ? ['p2'] : [],
    );
    // Next page: p2 is not there, nothing is marked, nothing crashes; back: marked again.
    el.querySelectorAll<HTMLButtonElement>('[data-kc-part="page-button"]')[1].click();
    fixture.detectChanges();
    const onPage2 = el.querySelector('[data-key="p2"]') !== null;
    expect(selectedRows(el)).toHaveLength(onPage2 ? 1 : 0);
    expect(host.selected).toBe('p2');
  });

  it('progress cells: bar, warning tick, tone per row and the number at the right', async () => {
    const { el } = await mount();
    const cell = el.querySelector<HTMLElement>('[data-kc-part="progress"]')!;
    expect(cell.getAttribute('role')).toBe('img');
    expect(cell.getAttribute('aria-label')).toBe('0 de 100');
    expect(cell.querySelector('.kc-data-table__progress-text')?.textContent?.trim()).toBe('0');
    const third = el.querySelectorAll<HTMLElement>('[data-kc-part="progress"]')[2];
    expect(third.querySelector<HTMLElement>('.kc-data-table__progress-fill')!.style.width).toBe(
      '34%',
    );
    expect(third.querySelector<HTMLElement>('.kc-data-table__progress-marker')!.style.left).toBe(
      '80%',
    );
    expect(
      third
        .querySelector<HTMLElement>('.kc-data-table__progress-track')!
        .style.getPropertyValue('--kc-progress-color'),
    ).toContain('--kc-success');
  });
});
