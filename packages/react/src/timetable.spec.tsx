import { fireEvent, render } from '@testing-library/react';
import type { TimetableEvent } from 'kai-charts-core';
import { ScatterChart } from './scatter-chart';
import { Timetable, type TimetableEventClickEvent, type TimetableProps } from './timetable';

const EVENTS: TimetableEvent[] = [
  {
    id: 'm1',
    day: 0,
    start: '08:00',
    end: '09:30',
    title: 'Matemática I',
    subtitle: 'Aula 1',
    group: 'A',
  },
  {
    id: 'f1',
    day: 0,
    start: '09:00',
    end: '10:30',
    title: 'Física I',
    subtitle: 'Lab',
    group: 'B',
  },
  { id: 'q1', day: 1, start: '10:00', end: '12:00', title: 'Química', group: 'A' },
  { id: 'h1', day: 2, start: '14:00', end: '15:00', title: 'Historia', group: 'C' },
  { id: 'e1', day: 4, start: '07:00', end: '08:00', title: 'Inglés', group: 'B' },
];

describe('Timetable', () => {
  let element: HTMLElement;

  function mount(props: Partial<TimetableProps> = {}) {
    const result = render(<Timetable events={EVENTS} density="comfortable" {...props} />);
    element = result.container;
    return result;
  }

  const blocks = () => Array.from(element.querySelectorAll<SVGGElement>('g[data-kc-part="event"]'));
  const byId = (id: string) =>
    element.querySelector<SVGGElement>(`g[data-kc-part="event"][data-id="${id}"]`)!;

  it('draws one block per event with its texts, <title> and the conflict attribute', () => {
    mount({ label: 'Horario' });
    expect(element.querySelector('.kc-timetable')).not.toBeNull();
    expect(element.querySelector('svg[data-kc-part="plot"]')?.getAttribute('aria-label')).toBe(
      'Horario',
    );
    expect(blocks()).toHaveLength(5);
    expect(element.querySelectorAll('[data-kc-part="day-header"]')).toHaveLength(6);
    expect(element.querySelectorAll('[data-kc-part="day-switch"]')).toHaveLength(0);

    const m1 = byId('m1');
    expect(m1.getAttribute('tabindex')).toBe('0');
    expect(m1.getAttribute('role')).toBeNull();
    expect(m1.getAttribute('data-day')).toBe('0');
    expect(m1.getAttribute('data-conflict')).toBe('true');
    expect(byId('f1').getAttribute('data-conflict')).toBe('true');
    expect(byId('q1').getAttribute('data-conflict')).toBe('false');
    expect(m1.querySelector('rect.kc-timetable__block')).not.toBeNull();
    expect(m1.querySelector('text.kc-timetable__title')?.textContent).toBe('Matemática I');
    expect(m1.querySelector('text.kc-timetable__subtitle')?.textContent).toBe('Aula 1');
    expect(m1.querySelector('title')?.textContent).toBe(
      'Matemática I · 08:00–09:30 · 1 h 30 min · Choque con Física I',
    );
    expect(byId('q1').querySelector('title')?.textContent).toBe('Química · 10:00–12:00 · 2 h');
    // Both members of the overlap share the day column (two lanes).
    const w = (id: string) => Number(byId(id).querySelector('rect')!.getAttribute('width'));
    expect(w('m1')).toBeCloseTo(w('f1'), 1);
    expect(w('q1')).toBeGreaterThan(w('m1') * 1.8);
  });

  it('omits the subtitle when the block does not fit two lines', () => {
    mount({
      events: [{ id: 's', day: 0, start: '08:00', end: '08:20', title: 'Corta', subtitle: 'x' }],
      hourHeight: 48,
    });
    expect(byId('s').querySelector('text.kc-timetable__title')).not.toBeNull();
    expect(byId('s').querySelector('text.kc-timetable__subtitle')).toBeNull();
  });

  it('emits onEventClick with datum and index on click, Enter and Space (role=button)', () => {
    const events: TimetableEventClickEvent[] = [];
    mount({ onEventClick: (e) => events.push(e) });
    const f1 = byId('f1');
    expect(f1.getAttribute('role')).toBe('button');
    fireEvent.click(f1);
    fireEvent.keyDown(byId('h1'), { key: 'Enter' });
    fireEvent.keyDown(byId('e1'), { key: ' ' });
    fireEvent.keyDown(byId('e1'), { key: 'a' });
    expect(events).toEqual([
      { datum: EVENTS[1], index: 1 },
      { datum: EVENTS[3], index: 3 },
      { datum: EVENTS[4], index: 4 },
    ]);
  });

  it('compact: a day switcher with aria-pressed, click and ← → change the day', () => {
    const changes: number[] = [];
    mount({ density: 'compact', day: 1, onDayChange: (d) => changes.push(d) });
    expect(element.querySelector('.kc-timetable--compact')).not.toBeNull();
    const switcher = element.querySelector<HTMLDivElement>('[data-kc-part="day-switch"]')!;
    const buttons = Array.from(
      switcher.querySelectorAll<HTMLButtonElement>('button[data-kc-part="day-button"]'),
    );
    expect(buttons).toHaveLength(6);
    expect(buttons.map((b) => b.getAttribute('aria-pressed'))).toEqual([
      'false',
      'true',
      'false',
      'false',
      'false',
      'false',
    ]);
    // Only the selected day is drawn.
    expect(element.querySelectorAll('[data-kc-part="day-header"]')).toHaveLength(1);
    expect(blocks().map((b) => b.getAttribute('data-id'))).toEqual(['q1']);

    fireEvent.click(buttons[4]);
    fireEvent.keyDown(switcher, { key: 'ArrowLeft' });
    fireEvent.keyDown(switcher, { key: 'ArrowRight' });
    expect(changes).toEqual([4, 0, 2]);
  });

  it('compact uncontrolled: the switcher moves the day itself and clamps at the ends', () => {
    mount({ density: 'compact', days: ['Lun', 'Mar'] });
    const switcher = element.querySelector<HTMLDivElement>('[data-kc-part="day-switch"]')!;
    const pressed = () =>
      Array.from(switcher.querySelectorAll('button')).map((b) => b.getAttribute('aria-pressed'));
    fireEvent.click(switcher.querySelectorAll('button')[1]);
    expect(pressed()).toEqual(['false', 'true']);
    fireEvent.keyDown(switcher, { key: 'ArrowRight' });
    expect(pressed()).toEqual(['false', 'true']);
    fireEvent.keyDown(switcher, { key: 'ArrowLeft' });
    expect(pressed()).toEqual(['true', 'false']);
    expect(blocks().map((b) => b.getAttribute('data-id'))).toEqual(['m1', 'f1']);
  });

  it('empty and loading states', () => {
    mount({ events: [] });
    const empty = element.querySelector('[data-kc-part="empty"]')!;
    expect(empty.textContent).toBe('Sin clases');
    expect(blocks()).toHaveLength(0);

    mount({ events: [], emptyText: 'Nada' });
    expect(element.querySelector('[data-kc-part="empty"]')?.textContent).toBe('Nada');

    mount({ loading: true });
    expect(element.querySelector('[data-kc-part="loading"]')).not.toBeNull();
    expect(element.querySelector('svg')).toBeNull();
  });

  it('mirror table: one row per event with día, inicio, fin, título, subtítulo, grupo', () => {
    mount({ showTable: true, label: 'Horario' });
    const table = element.querySelector('[data-kc-part="mirror-table"] table')!;
    expect(table.querySelector('caption')?.textContent).toBe('Horario');
    expect(Array.from(table.querySelectorAll('thead th')).map((th) => th.textContent)).toEqual([
      'Día',
      'Inicio',
      'Fin',
      'Título',
      'Subtítulo',
      'Grupo',
    ]);
    const rows = table.querySelectorAll('tbody tr');
    expect(rows).toHaveLength(5);
    expect(Array.from(rows[1].querySelectorAll('th, td')).map((c) => c.textContent)).toEqual([
      'Lun',
      '09:00',
      '10:30',
      'Física I',
      'Lab',
      'B',
    ]);
  });

  it('draws the now line only with nowLine and a time inside the range', () => {
    mount({ now: '09:15' });
    expect(element.querySelector('[data-kc-part="now-line"]')).toBeNull();

    mount({ nowLine: true, now: '09:15', hourHeight: 60 });
    const line = element.querySelector<SVGLineElement>('line[data-kc-part="now-line"]')!;
    expect(line).not.toBeNull();
    // 07:00 start, header 24 px, 60 px per hour: 09:15 → 24 + 2.25 * 60.
    expect(Number(line.getAttribute('y1'))).toBe(159);
    expect(element.querySelector('.kc-timetable__now-label')?.textContent).toBe('Ahora');

    mount({ nowLine: true, now: '23:00' });
    expect(element.querySelector('[data-kc-part="now-line"]')).toBeNull();
  });

  it('shows the tooltip on hover with the time, group and conflict lines', () => {
    mount();
    fireEvent.mouseEnter(byId('m1'));
    const tooltip = element.querySelector('[data-kc-part="tooltip"]')!;
    expect(tooltip.querySelector('.kc-tooltip__title')?.textContent).toBe('Matemática I');
    expect(
      Array.from(tooltip.querySelectorAll('[data-kc-part="tooltip-row"] .kc-tooltip__value')).map(
        (r) => r.textContent,
      ),
    ).toEqual(['Aula 1', '08:00 – 09:30 · 1 h 30 min', 'A', 'Choque con Física I']);
    fireEvent.mouseLeave(byId('m1'));
    expect(element.querySelector('[data-kc-part="tooltip"]')).toBeNull();
  });

  it('legend of groups and printable halo class', () => {
    mount({ printable: true });
    expect(element.querySelector('.kc-timetable--printable')).not.toBeNull();
    expect(
      Array.from(element.querySelectorAll('[data-kc-part="legend-item"]')).map(
        (i) => i.textContent,
      ),
    ).toEqual(['A', 'B', 'C']);
    mount({ colorBy: 'none' });
    expect(element.querySelector('[data-kc-part="legend"]')).toBeNull();
  });

  describe('CSV', () => {
    const originalCreate = URL.createObjectURL;
    const originalRevoke = URL.revokeObjectURL;
    let blobs: Blob[];
    let downloads: string[];

    beforeEach(() => {
      blobs = [];
      downloads = [];
      URL.createObjectURL = vi.fn((blob: Blob) => {
        blobs.push(blob);
        return 'blob:kc-test';
      });
      URL.revokeObjectURL = vi.fn();
      vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function (
        this: HTMLAnchorElement,
      ) {
        downloads.push(this.download);
      });
    });

    afterEach(() => {
      URL.createObjectURL = originalCreate;
      URL.revokeObjectURL = originalRevoke;
      vi.restoreAllMocks();
    });

    it('downloads day,start,end,title,subtitle,group,conflict with a BOM', async () => {
      mount();
      expect(element.querySelector('[data-kc-part="csv"]')).toBeNull();
      mount({ csv: true, csvFileName: 'horario-a' });
      const button = element.querySelector<HTMLButtonElement>('button[data-kc-part="csv"]')!;
      expect(button.textContent).toBe('Descargar CSV');
      fireEvent.click(button);
      expect(blobs).toHaveLength(1);
      const bytes = new Uint8Array(await blobs[0].arrayBuffer());
      expect(Array.from(bytes.slice(0, 3))).toEqual([0xef, 0xbb, 0xbf]);
      const text = new TextDecoder('utf-8', { ignoreBOM: true }).decode(bytes);
      expect(text.split('\r\n')).toEqual([
        '\uFEFFday,start,end,title,subtitle,group,conflict',
        'Lun,08:00,09:30,Matemática I,Aula 1,A,true',
        'Lun,09:00,10:30,Física I,Lab,B,true',
        'Mar,10:00,12:00,Química,,A,false',
        'Mié,14:00,15:00,Historia,,C,false',
        'Vie,07:00,08:00,Inglés,,B,false',
        '',
      ]);
      expect(downloads).toEqual(['horario-a.csv']);
    });
  });
});

describe('ScatterChart shapeBy (§5)', () => {
  const series = [
    {
      name: 'Cohorte 2024',
      points: [
        { x: 1, y: 2, shapeKey: 'regular' },
        { x: 2, y: 3, shapeKey: 'retirado' },
        { x: 3, y: 1 },
      ],
    },
  ];

  it('draws the mapped shape per point and a shape legend row', () => {
    const { container, rerender } = render(
      <ScatterChart series={series} shapeBy={{ regular: 'circle', retirado: 'triangle' }} />,
    );
    const points = container.querySelectorAll('[data-kc-part="point"]');
    expect(points).toHaveLength(3);
    expect(points[0].tagName.toLowerCase()).toBe('circle');
    expect(points[1].tagName.toLowerCase()).toBe('path');
    expect(points[2].tagName.toLowerCase()).toBe('circle');
    const legend = container.querySelector('[data-kc-part="shape-legend"]')!;
    expect(legend).not.toBeNull();
    expect(
      Array.from(legend.querySelectorAll('.kc-scatter__shape')).map((s) => [
        s.getAttribute('data-shape'),
        s.textContent,
      ]),
    ).toEqual([
      ['circle', 'regular'],
      ['triangle', 'retirado'],
    ]);

    rerender(<ScatterChart series={series} />);
    expect(container.querySelector('[data-kc-part="shape-legend"]')).toBeNull();
    expect(container.querySelectorAll('circle[data-kc-part="point"]')).toHaveLength(3);
  });
});
