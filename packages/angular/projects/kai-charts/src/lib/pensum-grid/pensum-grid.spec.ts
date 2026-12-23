import { ComponentFixture, TestBed } from '@angular/core/testing';
import { PensumSubject } from 'kai-charts-core';
import { KcPensumGrid, PensumSubjectClick } from './pensum-grid';

const SEMESTERS = ['1.er', '2.º', '3.er'];

/** MAT-1 → MAT-2 → FIS-2; FIS-1 → FIS-2; the rest are loose tiles. */
const SUBJECTS: PensumSubject[] = [
  { code: 'MAT-1', name: 'Matemática I', semester: 0, credits: 4, status: 'approved', grade: 15 },
  { code: 'FIS-1', name: 'Física I', semester: 0, credits: 3, status: 'exempt' },
  { code: 'ING-1', name: 'Inglés I', semester: 0, credits: 2, status: 'failed', attempts: 2 },
  {
    code: 'MAT-2',
    name: 'Matemática II',
    semester: 1,
    credits: 4,
    status: 'in-progress',
    prerequisites: ['MAT-1'],
  },
  { code: 'QUI-1', name: 'Química', semester: 1, credits: null, status: 'pending' },
  {
    code: 'FIS-2',
    name: 'Física II',
    semester: 2,
    credits: 3,
    status: 'blocked',
    prerequisites: ['MAT-2', 'FIS-1'],
  },
];

describe('KcPensumGrid', () => {
  let fixture: ComponentFixture<KcPensumGrid>;
  let element: HTMLElement;

  beforeEach(async () => {
    await TestBed.configureTestingModule({ imports: [KcPensumGrid] }).compileComponents();
    fixture = TestBed.createComponent(KcPensumGrid);
    element = fixture.nativeElement as HTMLElement;
    fixture.componentRef.setInput('semesters', SEMESTERS);
    fixture.componentRef.setInput('subjects', SUBJECTS);
  });

  const columns = () =>
    Array.from(element.querySelectorAll<HTMLElement>('[data-kc-part="column"]'));
  const tiles = (root: ParentNode = element) =>
    Array.from(root.querySelectorAll<HTMLButtonElement>('button[data-kc-part="tile"]'));
  const tile = (code: string) =>
    element.querySelector<HTMLButtonElement>(`[data-kc-part="tile"][data-code="${code}"]`)!;
  const modifiers = (code: string) =>
    Array.from(tile(code).classList)
      .filter((c) => c.startsWith('kc-pensum__tile--'))
      .map((c) => c.replace('kc-pensum__tile--', ''))
      .sort();

  it('draws one column per semester with its tiles, status attributes, texts and footers', () => {
    fixture.componentRef.setInput('label', 'Pensum');
    fixture.detectChanges();
    expect(element.classList).toContain('kc-pensum');
    const scroll = element.querySelector('.kc-pensum__scroll[data-kc-part="scroll"]')!;
    expect(scroll.getAttribute('aria-label')).toBe('Pensum');
    const cols = columns();
    expect(cols).toHaveLength(3);
    expect(
      cols.map((c) => c.querySelector('[data-kc-part="column-header"]')?.textContent?.trim()),
    ).toEqual(SEMESTERS);
    expect(cols.map((c) => tiles(c).length)).toEqual([3, 2, 1]);
    expect(tiles().map((t) => t.getAttribute('data-status'))).toEqual([
      'approved',
      'exempt',
      'failed',
      'in-progress',
      'pending',
      'blocked',
    ]);
    expect(tiles().every((t) => t.type === 'button')).toBe(true);
    const first = tile('MAT-1');
    expect(first.querySelector('[data-kc-part="code"]')?.textContent?.trim()).toBe('MAT-1');
    expect(first.querySelector('[data-kc-part="name"]')?.textContent?.trim()).toBe('Matemática I');
    expect(first.querySelector('[data-kc-part="credits"]')?.textContent?.trim()).toBe('4 UC');
    expect(first.querySelector('[data-kc-part="grade"]')?.textContent?.trim()).toBe('15');
    expect(first.style.getPropertyValue('--kc-pensum-color')).toContain('var(--kc-success,');
    expect(tile('MAT-2').style.getPropertyValue('--kc-pensum-color')).toContain(
      'var(--kc-color-1,',
    );
    expect(tile('QUI-1').style.getPropertyValue('--kc-pensum-color')).toContain('var(--kc-muted,');
    // No grade / credits → no span; the title carries the tooltip.
    expect(tile('QUI-1').querySelector('[data-kc-part="grade"]')).toBeNull();
    expect(tile('QUI-1').querySelector('[data-kc-part="credits"]')).toBeNull();
    expect(tile('FIS-2').getAttribute('title')).toBe(
      'Física II · Bloqueada · Requiere: MAT-2, FIS-1',
    );
    expect(tile('MAT-1').getAttribute('title')).toBe(
      'Matemática I · Aprobada · 15 · Habilita: MAT-2',
    );
    expect(tile('ING-1').getAttribute('title')).toBe('Inglés I · Reprobada · 2 intentos');
    expect(
      cols.map((c) => c.querySelector('[data-kc-part="column-footer"]')?.textContent?.trim()),
    ).toEqual(['7 / 9 UC', '0 / 4 UC', '0 / 3 UC']);
    // Nothing highlighted: no modifiers besides the hatch.
    expect(tiles().filter((t) => t.classList.contains('kc-pensum__tile--dim'))).toHaveLength(0);
    expect(tiles().filter((t) => t.getAttribute('aria-pressed') === 'true')).toHaveLength(0);
  });

  it('hatches blocked and exempt tiles by default', () => {
    fixture.detectChanges();
    expect(
      tiles()
        .filter((t) => t.classList.contains('kc-pensum__tile--hatched'))
        .map((t) => t.getAttribute('data-code')),
    ).toEqual(['FIS-1', 'FIS-2']);
    fixture.componentRef.setInput('statusStyles', {
      blocked: { hatched: false, label: 'Trancada' },
    });
    fixture.detectChanges();
    expect(modifiers('FIS-2')).toEqual([]);
    expect(tile('FIS-2').getAttribute('title')).toContain('Trancada');
  });

  it('hides credits and footers with showCredits=false', () => {
    fixture.componentRef.setInput('showCredits', false);
    fixture.detectChanges();
    expect(element.querySelectorAll('[data-kc-part="credits"]')).toHaveLength(0);
    expect(element.querySelectorAll('[data-kc-part="column-footer"]')).toHaveLength(0);
  });

  it('emits subjectClick with the subject and its index, and toggles the highlighted chain on click', () => {
    const clicks: PensumSubjectClick[] = [];
    const paths: (string | null)[] = [];
    fixture.componentInstance.subjectClick.subscribe((e) => clicks.push(e));
    fixture.componentInstance.highlightPathChange.subscribe((p) => paths.push(p));
    fixture.detectChanges();
    tile('MAT-2').click();
    fixture.detectChanges();
    expect(clicks).toEqual([{ datum: SUBJECTS[3], index: 3 }]);
    expect(paths).toEqual(['MAT-2']);
    expect(modifiers('MAT-2')).toEqual(['active']);
    expect(tile('MAT-2').getAttribute('aria-pressed')).toBe('true');
    expect(modifiers('MAT-1')).toEqual(['upstream']);
    expect(modifiers('FIS-2')).toEqual(['downstream', 'hatched']);
    // FIS-1 is a prerequisite of FIS-2 but not of MAT-2: dimmed, like the loose tiles.
    expect(modifiers('FIS-1')).toEqual(['dim', 'hatched']);
    expect(modifiers('ING-1')).toEqual(['dim']);
    expect(modifiers('QUI-1')).toEqual(['dim']);
    // Second click on the active tile clears the highlight.
    tile('MAT-2').click();
    fixture.detectChanges();
    expect(paths).toEqual(['MAT-2', null]);
    expect(clicks).toHaveLength(2);
    expect(tile('MAT-2').getAttribute('aria-pressed')).toBe('false');
    expect(tiles().filter((t) => t.classList.contains('kc-pensum__tile--dim'))).toHaveLength(0);
    // Clicking another tile moves the highlight.
    tile('FIS-2').click();
    fixture.detectChanges();
    expect(paths).toEqual(['MAT-2', null, 'FIS-2']);
    expect(modifiers('FIS-2')).toEqual(['active', 'hatched']);
    expect(modifiers('MAT-2')).toEqual(['upstream']);
    expect(modifiers('MAT-1')).toEqual(['upstream']);
    expect(modifiers('FIS-1')).toEqual(['hatched', 'upstream']);
  });

  it('follows the highlightPath input', () => {
    fixture.componentRef.setInput('highlightPath', 'MAT-1');
    fixture.detectChanges();
    expect(modifiers('MAT-1')).toEqual(['active']);
    expect(modifiers('MAT-2')).toEqual(['downstream']);
    expect(modifiers('FIS-2')).toEqual(['downstream', 'hatched']);
    expect(tile('MAT-1').getAttribute('aria-pressed')).toBe('true');
    fixture.componentRef.setInput('highlightPath', null);
    fixture.detectChanges();
    expect(modifiers('MAT-1')).toEqual([]);
    // An unknown code highlights nothing.
    fixture.componentRef.setInput('highlightPath', 'XXX');
    fixture.detectChanges();
    expect(tiles().filter((t) => t.classList.contains('kc-pensum__tile--dim'))).toHaveLength(0);
  });

  it('highlights the chain on hover without emitting, and drops it on leave', () => {
    const paths: (string | null)[] = [];
    fixture.componentInstance.highlightPathChange.subscribe((p) => paths.push(p));
    fixture.detectChanges();
    tile('MAT-2').dispatchEvent(new Event('pointerenter'));
    fixture.detectChanges();
    expect(modifiers('MAT-2')).toEqual(['active']);
    expect(modifiers('MAT-1')).toEqual(['upstream']);
    expect(modifiers('ING-1')).toEqual(['dim']);
    // Hover is not a selection.
    expect(tile('MAT-2').getAttribute('aria-pressed')).toBe('false');
    expect(paths).toEqual([]);
    tile('MAT-2').dispatchEvent(new Event('pointerleave'));
    fixture.detectChanges();
    expect(modifiers('MAT-2')).toEqual([]);
    expect(modifiers('ING-1')).toEqual([]);
  });

  it('marks the current column and shows the empty and loading states', () => {
    fixture.componentRef.setInput('currentSemester', 1);
    fixture.detectChanges();
    const current = element.querySelectorAll('.kc-pensum__column--current');
    expect(current).toHaveLength(1);
    expect(current[0].getAttribute('data-index')).toBe('1');
    expect(current[0].getAttribute('aria-current')).toBe('true');

    fixture.componentRef.setInput('subjects', []);
    fixture.detectChanges();
    expect(element.querySelector('[data-kc-part="scroll"]')).toBeNull();
    expect(element.querySelector('[data-kc-part="legend"]')).toBeNull();
    expect(element.querySelector('[data-kc-part="empty"]')?.textContent?.trim()).toBe(
      'Sin materias',
    );
    fixture.componentRef.setInput('emptyText', 'Nada que mostrar');
    fixture.detectChanges();
    expect(element.querySelector('[data-kc-part="empty"]')?.textContent?.trim()).toBe(
      'Nada que mostrar',
    );

    fixture.componentRef.setInput('subjects', SUBJECTS);
    fixture.componentRef.setInput('loading', true);
    fixture.detectChanges();
    const loading = element.querySelector('[data-kc-part="loading"]')!;
    expect(loading.getAttribute('aria-busy')).toBe('true');
    expect(loading.querySelectorAll('.kc-pensum__skeleton').length).toBeGreaterThan(0);
    expect(element.querySelector('[data-kc-part="tile"]')).toBeNull();
    expect(element.querySelector('[data-kc-part="empty"]')).toBeNull();
  });

  it('lists the statuses present in the legend with their counts, and hides it on demand', () => {
    fixture.detectChanges();
    const items = Array.from(element.querySelectorAll('[data-kc-part="legend-item"]'));
    expect(items.map((li) => li.getAttribute('data-status'))).toEqual([
      'approved',
      'in-progress',
      'failed',
      'pending',
      'blocked',
      'exempt',
    ]);
    expect(items.map((li) => li.textContent?.replace(/\s+/g, ' ').trim())).toEqual([
      'Aprobada 1',
      'En curso 1',
      'Reprobada 1',
      'Pendiente 1',
      'Bloqueada 1',
      'Exonerada 1',
    ]);
    expect(
      items.map((li) =>
        li
          .querySelector('[data-kc-part="legend-marker"]')
          ?.classList.contains('kc-pensum__legend-marker--hatched'),
      ),
    ).toEqual([false, false, false, false, true, true]);
    expect((items[0] as HTMLElement).style.getPropertyValue('--kc-pensum-color')).toContain(
      'var(--kc-success,',
    );
    fixture.componentRef.setInput('subjects', SUBJECTS.slice(0, 2));
    fixture.detectChanges();
    expect(
      Array.from(element.querySelectorAll('[data-kc-part="legend-item"]')).map((li) =>
        li.getAttribute('data-status'),
      ),
    ).toEqual(['approved', 'exempt']);
    fixture.componentRef.setInput('showLegend', false);
    fixture.detectChanges();
    expect(element.querySelector('[data-kc-part="legend"]')).toBeNull();
  });

  it('downloads every subject as CSV with a BOM and the semester labels', async () => {
    fixture.detectChanges();
    expect(element.querySelector('[data-kc-part="csv"]')).toBeNull();
    const blobs: Blob[] = [];
    const create = URL.createObjectURL;
    const revoke = URL.revokeObjectURL;
    URL.createObjectURL = (blob: Blob) => (blobs.push(blob), 'blob:test');
    URL.revokeObjectURL = () => undefined;
    const downloads: string[] = [];
    const click = HTMLAnchorElement.prototype.click;
    HTMLAnchorElement.prototype.click = function (this: HTMLAnchorElement) {
      downloads.push(this.download);
    };
    try {
      fixture.componentRef.setInput('csv', true);
      fixture.detectChanges();
      const button = element.querySelector<HTMLButtonElement>('[data-kc-part="csv"]')!;
      expect(button.textContent?.trim()).toBe('Descargar CSV');
      button.click();
      expect(downloads).toEqual(['pensum.csv']);
      expect(blobs[0].type).toBe('text/csv;charset=utf-8');
      const bytes = new Uint8Array(await blobs[0].arrayBuffer());
      expect(Array.from(bytes.slice(0, 3))).toEqual([0xef, 0xbb, 0xbf]);
      const lines = new TextDecoder().decode(bytes.slice(3)).split('\r\n');
      expect(lines).toEqual([
        'code,name,semester,credits,status,grade,attempts,prerequisites',
        'MAT-1,Matemática I,1.er,4,Aprobada,15,,',
        'FIS-1,Física I,1.er,3,Exonerada,,,',
        'ING-1,Inglés I,1.er,2,Reprobada,,2,',
        'MAT-2,Matemática II,2.º,4,En curso,,,MAT-1',
        'QUI-1,Química,2.º,,Pendiente,,,',
        'FIS-2,Física II,3.er,3,Bloqueada,,,MAT-2; FIS-1',
        '',
      ]);
      fixture.componentRef.setInput('csvFileName', 'mi-pensum.csv');
      fixture.detectChanges();
      button.click();
      expect(downloads[1]).toBe('mi-pensum.csv');
    } finally {
      URL.createObjectURL = create;
      URL.revokeObjectURL = revoke;
      HTMLAnchorElement.prototype.click = click;
    }
  });
});
