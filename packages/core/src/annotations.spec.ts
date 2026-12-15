import {
  annotationListItems,
  layoutAnnotations,
  mostSeriousTone,
  resolveAnnotationIndex,
} from './annotations.js';

const categories = ['7 dic', '8 dic', '9 dic', '10 dic', '11 dic'];
const centers = [50, 150, 250, 350, 450];
const plot = { x: 20, y: 40, w: 460, h: 200 };
const notes = [
  {
    category: '9 dic',
    label: 'Falla del lector de huellas (estación 6)',
    tone: 'warning' as const,
  },
  { category: '11 dic', label: 'Inician 2 jornadas', tone: 'info' as const },
  { category: 4, label: 'Llega el kit 0.1.69' },
  { category: 'nunca', label: 'Ignorada' },
];

describe('layoutAnnotations (C3)', () => {
  it('one flag per annotated category, shared when several notes coincide, unmatched ignored', () => {
    const l = layoutAnnotations(notes, categories, { centers, plot, warn: false });
    expect(l.flags).toHaveLength(2);
    expect(l.unmatched).toHaveLength(1);
    const [a, b] = l.flags;
    expect(a).toMatchObject({ index: 2, x: 250, y: 28, text: '1', number: 1, firstIndex: 0 });
    expect(a.line).toEqual({ x1: 250, y1: 40, x2: 250, y2: 240 });
    expect(a.ariaLabel).toBe('9 dic: Falla del lector de huellas (estación 6)');
    expect(b).toMatchObject({
      index: 4,
      x: 450,
      text: '2',
      number: 2,
      firstIndex: 1,
      indices: [1, 2],
    });
    expect(b.items).toHaveLength(2);
    expect(b.ariaLabel).toBe('11 dic: 2 notas — Inician 2 jornadas; Llega el kit 0.1.69');
  });

  it('horizontal: the flag sits left of the plot and the line crosses it', () => {
    const l = layoutAnnotations([notes[0]], categories, {
      centers,
      plot,
      horizontal: true,
      warn: false,
    });
    expect(l.flags[0]).toMatchObject({ x: 9, y: 250 });
    expect(l.flags[0].line).toEqual({ x1: 20, y1: 250, x2: 480, y2: 250 });
  });

  it('list items repeat the number of their flag and carry the input position (C3.1)', () => {
    const l = layoutAnnotations(notes, categories, { centers, plot, warn: false });
    const items = annotationListItems(l.flags);
    expect(items.map((i) => [i.number, i.index, i.category])).toEqual([
      [1, 0, '9 dic'],
      [2, 1, '11 dic'],
      [2, 2, '11 dic'],
    ]);
  });

  it('9 notes over 5 days: flags 1 to 5, click index = input position, most serious tone (C3.1)', () => {
    const nine = [
      { category: '7 dic', label: 'a' },
      { category: '8 dic', label: 'b', tone: 'info' as const },
      { category: '8 dic', label: 'c', tone: 'danger' as const },
      { category: '9 dic', label: 'd' },
      { category: '9 dic', label: 'e', tone: 'warning' as const },
      { category: '10 dic', label: 'f' },
      { category: '11 dic', label: 'g' },
      { category: '11 dic', label: 'h' },
      { category: '11 dic', label: 'i' },
    ];
    const l = layoutAnnotations(nine, categories, { centers, plot, warn: false });
    expect(l.flags.map((f) => f.text)).toEqual(['1', '2', '3', '4', '5']);
    expect(l.flags.map((f) => f.firstIndex)).toEqual([0, 1, 3, 5, 6]);
    expect(l.flags[4].indices).toEqual([6, 7, 8]);
    expect(annotationListItems(l.flags).map((i) => i.number)).toEqual([1, 2, 2, 3, 3, 4, 5, 5, 5]);
    expect(mostSeriousTone(l.flags[1].items)).toBe('danger');
    expect(l.flags[1].color).not.toBe(l.flags[0].color);
    expect(mostSeriousTone(l.flags[2].items)).toBe('warning');
    expect(mostSeriousTone(l.flags[0].items)).toBe('neutral');
  });

  it('resolves by label or index', () => {
    expect(resolveAnnotationIndex('8 dic', categories)).toBe(1);
    expect(resolveAnnotationIndex(3, categories)).toBe(3);
    expect(resolveAnnotationIndex(9, categories)).toBeNull();
    expect(resolveAnnotationIndex('x', categories)).toBeNull();
  });
});
