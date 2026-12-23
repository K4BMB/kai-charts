import { ComponentFixture, TestBed } from '@angular/core/testing';
import { TimetableEvent } from 'kai-charts-core';
import { KcTimetable, TimetableEventClick } from './timetable';

const EVENTS: TimetableEvent[] = [
  {
    id: 'm2',
    day: 0,
    start: '08:00',
    end: '09:30',
    title: 'Matemática II',
    subtitle: 'Aula 3',
    group: 'A',
  },
  {
    id: 'fi',
    day: 0,
    start: '09:00',
    end: '10:30',
    title: 'Física I',
    subtitle: 'Lab 1',
    group: 'B',
  },
  { id: 'pr', day: 1, start: '10:00', end: '12:00', title: 'Programación', group: 'A' },
  { id: 'ing', day: 2, start: '14:00', end: '15:00', title: 'Inglés', group: 'C' },
  { id: 'his', day: 3, start: '07:00', end: '08:00', title: 'Historia, "comillas"', group: 'C' },
  { id: 'dep', day: 4, start: '16:00', end: '18:00', title: 'Deporte', group: 'B' },
];

describe('KcTimetable', () => {
  let fixture: ComponentFixture<KcTimetable>;
  let element: HTMLElement;

  beforeEach(async () => {
    await TestBed.configureTestingModule({ imports: [KcTimetable] }).compileComponents();
    fixture = TestBed.createComponent(KcTimetable);
    element = fixture.nativeElement as HTMLElement;
    fixture.componentRef.setInput('events', EVENTS);
    // jsdom measures 0 px: force the whole-week layout (the `auto` density would turn compact).
    fixture.componentRef.setInput('density', 'comfortable');
  });

  const blocks = () => Array.from(element.querySelectorAll<SVGGElement>('g[data-kc-part="event"]'));

  it('draws one block per event, with its data attributes, texts and <title>', () => {
    fixture.componentRef.setInput('label', 'Horario');
    fixture.detectChanges();
    const svg = element.querySelector('svg.kc-svg[data-kc-part="plot"]')!;
    expect(svg.getAttribute('aria-label')).toBe('Horario');
    expect(element.querySelectorAll('[data-kc-part="day-header"]')).toHaveLength(6);
    expect(element.querySelectorAll('[data-kc-part="time-label"]')).toHaveLength(15);
    expect(blocks()).toHaveLength(6);
    const first = blocks()[0];
    expect(first.getAttribute('data-id')).toBe('m2');
    expect(first.getAttribute('data-day')).toBe('0');
    expect(first.getAttribute('role')).toBe('button');
    expect(first.getAttribute('tabindex')).toBe('0');
    expect(first.querySelector('rect.kc-timetable__block')).not.toBeNull();
    expect(first.querySelector('text.kc-timetable__title')?.textContent?.trim()).toBe(
      'Matemática II',
    );
    expect(first.querySelector('text.kc-timetable__subtitle')?.textContent?.trim()).toBe('Aula 3');
    expect(first.querySelector('title')?.textContent).toBe(
      'Matemática II · 08:00–09:30 · 1 h 30 min · Choque con Física I',
    );
    expect(blocks()[2].querySelector('title')?.textContent).toBe(
      'Programación · 10:00–12:00 · 2 h',
    );
    expect(element.querySelector('[data-kc-part="day-switch"]')).toBeNull();
    expect(element.querySelector('[data-kc-part="now-line"]')).toBeNull();
    // Three groups → the legend.
    expect(element.querySelectorAll('[data-kc-part="legend-item"]')).toHaveLength(3);
  });

  it('flags the overlapping pair as a conflict and halves their width', () => {
    fixture.detectChanges();
    const [a, b, c] = blocks();
    expect(a.getAttribute('data-conflict')).toBe('true');
    expect(b.getAttribute('data-conflict')).toBe('true');
    expect(c.getAttribute('data-conflict')).toBe('false');
    const width = (g: Element) => Number(g.querySelector('rect')!.getAttribute('width'));
    expect(width(a)).toBe(width(b));
    expect(width(c)).toBeCloseTo(width(a) * 2, 0);
  });

  it('emits eventClick on click, Enter and Space with the datum and its index', () => {
    const clicks: TimetableEventClick[] = [];
    fixture.componentInstance.eventClick.subscribe((e) => clicks.push(e));
    fixture.detectChanges();
    const [, physics, , english] = blocks();
    physics.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    english.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
    english.dispatchEvent(new KeyboardEvent('keydown', { key: ' ', bubbles: true }));
    english.dispatchEvent(new KeyboardEvent('keydown', { key: 'a', bubbles: true }));
    expect(clicks.map((c) => [c.datum.id, c.index])).toEqual([
      ['fi', 1],
      ['ing', 3],
      ['ing', 3],
    ]);
  });

  it('compact: one day, a switcher with aria-pressed, ← → and dayChange', () => {
    const changes: number[] = [];
    fixture.componentInstance.day.subscribe((d) => changes.push(d!));
    fixture.componentRef.setInput('density', 'compact');
    fixture.componentRef.setInput('day', 0);
    fixture.detectChanges();
    expect(element.classList).toContain('kc-timetable--compact');
    const buttons = () =>
      Array.from(element.querySelectorAll<HTMLButtonElement>('[data-kc-part="day-button"]'));
    expect(buttons()).toHaveLength(6);
    expect(buttons().map((b) => b.getAttribute('aria-pressed'))).toEqual([
      'true',
      'false',
      'false',
      'false',
      'false',
      'false',
    ]);
    expect(element.querySelectorAll('[data-kc-part="day-header"]')).toHaveLength(1);
    expect(blocks().map((g) => g.getAttribute('data-id'))).toEqual(['m2', 'fi']);
    // Conflict flags are resolved over the whole week.
    expect(blocks()[0].getAttribute('data-conflict')).toBe('true');

    buttons()[2].click();
    fixture.detectChanges();
    expect(changes).toEqual([2]);
    expect(buttons()[2].getAttribute('aria-pressed')).toBe('true');
    expect(blocks().map((g) => g.getAttribute('data-id'))).toEqual(['ing']);

    const group = element.querySelector('[data-kc-part="day-switch"]')!;
    buttons()[2].focus();
    group.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true }));
    fixture.detectChanges();
    expect(changes).toEqual([2, 3]);
    expect(blocks().map((g) => g.getAttribute('data-id'))).toEqual(['his']);
    expect(document.activeElement).toBe(buttons()[3]);
    group.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowLeft', bubbles: true }));
    group.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowLeft', bubbles: true }));
    fixture.detectChanges();
    expect(changes).toEqual([2, 3, 2, 1]);
  });

  it('empty and loading states', () => {
    fixture.componentRef.setInput('events', []);
    fixture.detectChanges();
    const empty = element.querySelector('[data-kc-part="empty"]')!;
    expect(empty.textContent?.trim()).toBe('Sin clases');
    expect(element.querySelector('svg')).toBeNull();

    fixture.componentRef.setInput('emptyText', 'Nada por ahora');
    fixture.detectChanges();
    expect(element.querySelector('[data-kc-part="empty"]')?.textContent?.trim()).toBe(
      'Nada por ahora',
    );

    fixture.componentRef.setInput('events', EVENTS);
    fixture.componentRef.setInput('loading', true);
    fixture.detectChanges();
    expect(element.querySelector('[data-kc-part="loading"]')?.getAttribute('aria-busy')).toBe(
      'true',
    );
    expect(element.querySelector('svg')).toBeNull();
  });

  it('mirror table: one row per event with día, inicio, fin, título, subtítulo, grupo', () => {
    fixture.componentRef.setInput('showTable', true);
    fixture.componentRef.setInput('label', 'Horario semanal');
    fixture.detectChanges();
    const table = element.querySelector('[data-kc-part="mirror-table"] table')!;
    expect(table.querySelector('caption')?.textContent?.trim()).toBe('Horario semanal');
    expect(
      Array.from(table.querySelectorAll('thead th')).map((th) => th.textContent?.trim()),
    ).toEqual(['Día', 'Inicio', 'Fin', 'Título', 'Subtítulo', 'Grupo']);
    const rows = Array.from(table.querySelectorAll('tbody tr'));
    expect(rows).toHaveLength(6);
    expect(Array.from(rows[0].children).map((c) => c.textContent?.trim())).toEqual([
      'Lun',
      '08:00',
      '09:30',
      'Matemática II',
      'Aula 3',
      'A',
    ]);
    expect(rows[2].children[4].textContent?.trim()).toBe('');
  });

  it('csv: downloads day, start, end, title, subtitle, group, conflict with the BOM', async () => {
    fixture.componentRef.setInput('csv', true);
    fixture.detectChanges();
    const button = element.querySelector<HTMLButtonElement>('[data-kc-part="csv"]')!;
    expect(button.textContent?.trim()).toBe('Descargar CSV');
    let blob: Blob | null = null;
    let download = '';
    vi.spyOn(URL, 'createObjectURL').mockImplementation((b) => {
      blob = b as Blob;
      return 'blob:kc';
    });
    vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => undefined);
    vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function (
      this: HTMLAnchorElement,
    ) {
      download = this.download;
    });
    button.click();
    expect(download).toBe('horario.csv');
    const text = await blob!.text();
    // The BOM is prepended for Excel (`blob.size` counts its 3 bytes); `text()` may strip it.
    expect(blob!.size).toBe(new TextEncoder().encode(text.replace(/^\uFEFF/, '')).length + 3);
    const lines = text.replace(/^\uFEFF/, '').split('\r\n');
    expect(lines[0]).toBe('day,start,end,title,subtitle,group,conflict');
    expect(lines[1]).toBe('Lun,08:00,09:30,Matemática II,Aula 3,A,true');
    expect(lines[3]).toBe('Mar,10:00,12:00,Programación,,A,false');
    expect(lines[5]).toBe('Jue,07:00,08:00,"Historia, ""comillas""",,C,false');
    expect(lines).toHaveLength(8);
    vi.restoreAllMocks();
  });

  it('nowLine draws the line at the given time and skips it outside the range', () => {
    fixture.componentRef.setInput('nowLine', true);
    fixture.componentRef.setInput('now', '09:15');
    fixture.detectChanges();
    const line = element.querySelector<SVGLineElement>('line[data-kc-part="now-line"]')!;
    expect(line).not.toBeNull();
    // 07:00 → header (24 px); 09:15 = 2.25 h × 48 px.
    expect(Number(line.getAttribute('y1'))).toBe(24 + 2.25 * 48);
    expect(element.querySelector('.kc-timetable__now-label')?.textContent?.trim()).toBe('Ahora');

    fixture.componentRef.setInput('now', '23:00');
    fixture.detectChanges();
    expect(element.querySelector('[data-kc-part="now-line"]')).toBeNull();
  });

  it('shows the tooltip of a block on focus with the time, the group and the conflict', () => {
    fixture.detectChanges();
    const physics = blocks()[1];
    physics.dispatchEvent(new FocusEvent('focus'));
    fixture.detectChanges();
    const tip = element.querySelector('[data-kc-part="tooltip"]')!;
    expect(tip).not.toBeNull();
    expect(tip.querySelector('.kc-tooltip__title')?.textContent?.trim()).toBe('Física I');
    const names = Array.from(tip.querySelectorAll('.kc-tooltip__name')).map((n) =>
      n.textContent?.trim(),
    );
    expect(names).toEqual(['Lab 1', '09:00 – 10:30', 'B', 'Choque con Matemática II']);
    physics.dispatchEvent(new FocusEvent('blur'));
    fixture.detectChanges();
    expect(element.querySelector('[data-kc-part="tooltip"]')).toBeNull();
  });
});
