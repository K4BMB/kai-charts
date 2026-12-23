import { fireEvent, render } from '@testing-library/react';
import type { PensumSubject } from 'kai-charts-core';
import { PensumGrid, type PensumGridProps, type PensumSubjectClickEvent } from './pensum-grid';

const SEMESTERS = ['1.er', '2.º', '3.er'];

/** MAT-1 → MAT-2 → FIS-2; MAT-2 also unlocks nothing else; QUI-1 is isolated. */
const SUBJECTS: PensumSubject[] = [
  { code: 'MAT-1', name: 'Matemática I', semester: 0, credits: 4, status: 'approved', grade: 15 },
  { code: 'QUI-1', name: 'Química', semester: 0, credits: 3, status: 'exempt' },
  {
    code: 'MAT-2',
    name: 'Matemática II',
    semester: 1,
    credits: 4,
    status: 'in-progress',
    attempts: 2,
    prerequisites: ['MAT-1'],
  },
  { code: 'FIS-1', name: 'Física I', semester: 1, credits: 4, status: 'failed', grade: 8 },
  {
    code: 'FIS-2',
    name: 'Física II',
    semester: 2,
    credits: 4,
    status: 'blocked',
    prerequisites: ['MAT-2', 'FIS-1'],
  },
  { code: 'ELE-1', name: 'Electiva', semester: 2, status: 'pending', meta: { area: 'libre' } },
];

describe('PensumGrid', () => {
  let element: HTMLElement;

  function mount(props: Partial<PensumGridProps> = {}) {
    const result = render(<PensumGrid semesters={SEMESTERS} subjects={SUBJECTS} {...props} />);
    element = result.container;
    return result;
  }

  const columns = () =>
    Array.from(element.querySelectorAll<HTMLElement>('[data-kc-part="column"]'));
  const tiles = () =>
    Array.from(element.querySelectorAll<HTMLButtonElement>('button[data-kc-part="tile"]'));
  const tile = (code: string) =>
    element.querySelector<HTMLButtonElement>(`button[data-kc-part="tile"][data-code="${code}"]`)!;
  const classesOf = (code: string) =>
    Array.from(tile(code).classList).filter((c) => c.startsWith('kc-pensum__tile--'));

  it('draws one column per semester with its tiles, header and footer', () => {
    mount({ label: 'Pensum' });
    const root = element.firstElementChild!;
    expect(root.className).toBe('kc-chart kc-pensum');
    const scroll = element.querySelector('[data-kc-part="scroll"]')!;
    expect(scroll.classList.contains('kc-pensum__scroll')).toBe(true);
    expect(scroll.getAttribute('aria-label')).toBe('Pensum');
    expect(columns()).toHaveLength(3);
    expect(columns().map((c) => c.querySelectorAll('[data-kc-part="tile"]').length)).toEqual([
      2, 2, 2,
    ]);
    expect(
      columns().map((c) => c.querySelector('[data-kc-part="column-header"]')?.textContent),
    ).toEqual(SEMESTERS);
    expect(
      columns().map((c) => c.querySelector('[data-kc-part="column-footer"]')?.textContent),
    ).toEqual(['7 / 7 UC', '0 / 8 UC', '0 / 4 UC']);
    expect(tiles()).toHaveLength(6);
    expect(tiles().every((t) => t.type === 'button')).toBe(true);
  });

  it('tiles carry data-code, data-status, title, colour and their texts', () => {
    mount();
    const mat1 = tile('MAT-1');
    expect(mat1.getAttribute('data-status')).toBe('approved');
    expect(mat1.querySelector('[data-kc-part="code"]')?.textContent).toBe('MAT-1');
    expect(mat1.querySelector('[data-kc-part="name"]')?.textContent).toBe('Matemática I');
    expect(mat1.querySelector('[data-kc-part="credits"]')?.textContent).toBe('4 UC');
    expect(mat1.querySelector('[data-kc-part="grade"]')?.textContent).toBe('15');
    expect(mat1.style.getPropertyValue('--kc-pensum-color')).toBe('var(--kc-success, #16a34a)');
    expect(mat1.getAttribute('title')).toBe('Matemática I · Aprobada · 15 · Habilita: MAT-2');
    const mat2 = tile('MAT-2');
    expect(mat2.getAttribute('data-status')).toBe('in-progress');
    expect(mat2.getAttribute('title')).toBe(
      'Matemática II · En curso · 2 intentos · Requiere: MAT-1 · Habilita: FIS-2',
    );
    expect(mat2.style.getPropertyValue('--kc-pensum-color')).toBe('var(--kc-color-1, #2563eb)');
    const ele = tile('ELE-1');
    expect(ele.querySelector('[data-kc-part="credits"]')).toBeNull();
    expect(ele.querySelector('[data-kc-part="grade"]')).toBeNull();
    expect(tile('FIS-1').style.getPropertyValue('--kc-pensum-color')).toBe(
      'var(--kc-danger, #dc2626)',
    );
  });

  it('hatches blocked and exempt tiles by default; statusStyles override label/token/hatch', () => {
    mount();
    expect(classesOf('FIS-2')).toEqual(['kc-pensum__tile--hatched']);
    expect(classesOf('QUI-1')).toEqual(['kc-pensum__tile--hatched']);
    expect(classesOf('MAT-1')).toEqual([]);
    mount({
      statusStyles: { blocked: { hatched: false, label: 'Cerrada', token: '--my-blocked' } },
    });
    expect(tiles().filter((t) => t.getAttribute('data-status') === 'blocked')).toHaveLength(1);
    expect(classesOf('FIS-2')).toEqual([]);
    expect(tile('FIS-2').style.getPropertyValue('--kc-pensum-color')).toBe(
      'var(--my-blocked, currentColor)',
    );
    expect(tile('FIS-2').getAttribute('title')).toContain('Cerrada');
  });

  it('showCredits=false hides the credit texts and the footers', () => {
    mount({ showCredits: false });
    expect(element.querySelectorAll('[data-kc-part="credits"]')).toHaveLength(0);
    expect(element.querySelectorAll('[data-kc-part="column-footer"]')).toHaveLength(0);
  });

  it('emits subjectClick with datum and index on click, Enter and Space', () => {
    const events: PensumSubjectClickEvent[] = [];
    mount({ onSubjectClick: (e) => events.push(e) });
    fireEvent.click(tile('ELE-1'));
    fireEvent.keyDown(tile('MAT-2'), { key: 'Enter' });
    fireEvent.keyDown(tile('MAT-1'), { key: ' ' });
    fireEvent.keyDown(tile('MAT-1'), { key: 'a' });
    expect(events).toEqual([
      { datum: SUBJECTS[5], index: 5 },
      { datum: SUBJECTS[2], index: 2 },
      { datum: SUBJECTS[0], index: 0 },
    ]);
    expect(events[0].datum.meta).toEqual({ area: 'libre' });
  });

  it('highlightPath marks active/upstream/downstream, dims the rest and toggles on click', () => {
    const changes: (string | null)[] = [];
    const { rerender } = mount({
      highlightPath: 'MAT-2',
      onHighlightPathChange: (code) => changes.push(code),
    });
    expect(classesOf('MAT-2')).toEqual(['kc-pensum__tile--active']);
    expect(tile('MAT-2').getAttribute('aria-pressed')).toBe('true');
    expect(classesOf('MAT-1')).toEqual(['kc-pensum__tile--upstream']);
    expect(classesOf('FIS-2')).toEqual(['kc-pensum__tile--hatched', 'kc-pensum__tile--downstream']);
    expect(classesOf('FIS-1')).toEqual(['kc-pensum__tile--dim']);
    expect(classesOf('QUI-1')).toEqual(['kc-pensum__tile--hatched', 'kc-pensum__tile--dim']);
    expect(classesOf('ELE-1')).toEqual(['kc-pensum__tile--dim']);
    expect(tile('MAT-1').getAttribute('aria-pressed')).toBe('false');

    // Click on the active one → null; click on another → its code.
    fireEvent.click(tile('MAT-2'));
    fireEvent.click(tile('FIS-1'));
    expect(changes).toEqual([null, 'FIS-1']);

    // The host owns the value: nothing changes until it re-renders.
    expect(classesOf('MAT-2')).toEqual(['kc-pensum__tile--active']);
    rerender(<PensumGrid semesters={SEMESTERS} subjects={SUBJECTS} highlightPath={null} />);
    expect(tiles().some((t) => t.className.includes('--dim'))).toBe(false);
    expect(tiles().every((t) => t.getAttribute('aria-pressed') === 'false')).toBe(true);
  });

  it('hover highlights the chain locally without emitting highlightPathChange', () => {
    const changes: (string | null)[] = [];
    mount({ onHighlightPathChange: (code) => changes.push(code) });
    fireEvent.mouseEnter(tile('FIS-2'));
    expect(classesOf('FIS-2')).toEqual(['kc-pensum__tile--hatched', 'kc-pensum__tile--active']);
    expect(classesOf('MAT-2')).toEqual(['kc-pensum__tile--upstream']);
    expect(classesOf('MAT-1')).toEqual(['kc-pensum__tile--upstream']);
    expect(classesOf('FIS-1')).toEqual(['kc-pensum__tile--upstream']);
    expect(classesOf('ELE-1')).toEqual(['kc-pensum__tile--dim']);
    // Hover does not press the tile.
    expect(tile('FIS-2').getAttribute('aria-pressed')).toBe('false');
    fireEvent.mouseLeave(tile('FIS-2'));
    expect(classesOf('FIS-2')).toEqual(['kc-pensum__tile--hatched']);
    expect(classesOf('ELE-1')).toEqual([]);
    expect(changes).toEqual([]);
  });

  it('marks the current semester column and scrolls it into view after mount', () => {
    const scrolled: Element[] = [];
    const original = Element.prototype.scrollIntoView;
    Element.prototype.scrollIntoView = function (this: Element) {
      scrolled.push(this);
    };
    try {
      mount({ currentSemester: 1 });
      const current = element.querySelectorAll('.kc-pensum__column--current');
      expect(current).toHaveLength(1);
      expect(current[0]).toBe(columns()[1]);
      expect(scrolled).toEqual([columns()[1]]);
    } finally {
      Element.prototype.scrollIntoView = original;
    }
  });

  it('shows the empty text without subjects and the skeleton while loading', () => {
    mount({ subjects: [] });
    expect(element.querySelector('[data-kc-part="scroll"]')).toBeNull();
    expect(element.querySelector('[data-kc-part="legend"]')).toBeNull();
    const empty = element.querySelector('[data-kc-part="empty"]')!;
    expect(empty.textContent).toBe('Sin materias');
    expect(empty.getAttribute('role')).toBe('status');
    mount({ subjects: [], emptyText: 'Sin pensum cargado' });
    expect(element.querySelector('[data-kc-part="empty"]')?.textContent).toBe('Sin pensum cargado');

    mount({ loading: true, csv: true });
    expect(element.querySelector('[data-kc-part="scroll"]')).toBeNull();
    expect(element.querySelector('[data-kc-part="empty"]')).toBeNull();
    expect(element.querySelector('[data-kc-part="csv"]')).toBeNull();
    const loading = element.querySelector('[data-kc-part="loading"]')!;
    expect(loading.getAttribute('aria-busy')).toBe('true');
    expect(loading.querySelectorAll('.kc-pensum__skeleton').length).toBeGreaterThan(0);
  });

  it('legend lists the statuses present with their counts, in status order; showLegend hides it', () => {
    mount();
    const items = Array.from(element.querySelectorAll<HTMLElement>('[data-kc-part="legend-item"]'));
    expect(items.map((i) => i.getAttribute('data-status'))).toEqual([
      'approved',
      'in-progress',
      'failed',
      'pending',
      'blocked',
      'exempt',
    ]);
    expect(items.map((i) => i.textContent)).toEqual([
      'Aprobada1',
      'En curso1',
      'Reprobada1',
      'Pendiente1',
      'Bloqueada1',
      'Exonerada1',
    ]);
    expect(items[4].querySelector('.kc-pensum__legend-marker--hatched')).not.toBeNull();
    expect(items[0].querySelector('.kc-pensum__legend-marker--hatched')).toBeNull();
    expect(items[0].style.getPropertyValue('--kc-pensum-color')).toBe('var(--kc-success, #16a34a)');
    mount({ showLegend: false });
    expect(element.querySelector('[data-kc-part="legend"]')).toBeNull();
  });

  it('csv downloads the subjects with BOM through a temporary link', async () => {
    const originalCreate = URL.createObjectURL;
    const originalRevoke = URL.revokeObjectURL;
    const blobs: Blob[] = [];
    URL.createObjectURL = (blob: Blob) => {
      blobs.push(blob);
      return 'blob:pensum';
    };
    URL.revokeObjectURL = () => undefined;
    const links: HTMLAnchorElement[] = [];
    const originalClick = HTMLAnchorElement.prototype.click;
    HTMLAnchorElement.prototype.click = function (this: HTMLAnchorElement) {
      links.push(this);
    };
    try {
      mount();
      expect(element.querySelector('[data-kc-part="csv"]')).toBeNull();
      mount({ csv: true, csvFileName: 'mi-pensum' });
      const button = element.querySelector<HTMLButtonElement>('button[data-kc-part="csv"]')!;
      expect(button.textContent).toBe('Descargar CSV');
      expect(button.disabled).toBe(false);
      fireEvent.click(button);
      expect(links).toHaveLength(1);
      expect(links[0].download).toBe('mi-pensum.csv');
      expect(blobs).toHaveLength(1);
      const bytes = new Uint8Array(await blobs[0].arrayBuffer());
      expect(Array.from(bytes.slice(0, 3))).toEqual([0xef, 0xbb, 0xbf]);
      const lines = new TextDecoder('utf-8').decode(bytes).split('\r\n');
      expect(lines[0]).toBe('code,name,semester,credits,status,grade,attempts,prerequisites');
      expect(lines[1]).toBe('MAT-1,Matemática I,1.er,4,Aprobada,15,,');
      expect(lines[5]).toBe('FIS-2,Física II,3.er,4,Bloqueada,,,MAT-2; FIS-1');
    } finally {
      URL.createObjectURL = originalCreate;
      URL.revokeObjectURL = originalRevoke;
      HTMLAnchorElement.prototype.click = originalClick;
    }
  });

  it('csv button is disabled without subjects', () => {
    mount({ subjects: [], csv: true });
    expect(element.querySelector<HTMLButtonElement>('button[data-kc-part="csv"]')?.disabled).toBe(
      true,
    );
  });
});
