import { annotationListItems, layoutAnnotations, resolveAnnotationIndex } from './annotations.js';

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
    expect(a).toMatchObject({ index: 2, x: 250, y: 28, text: '1', number: 1 });
    expect(a.line).toEqual({ x1: 250, y1: 40, x2: 250, y2: 240 });
    expect(a.ariaLabel).toBe('9 dic: Falla del lector de huellas (estación 6)');
    expect(b).toMatchObject({ index: 4, x: 450, text: '2', number: 2 });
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

  it('list items number every note and keep the category', () => {
    const l = layoutAnnotations(notes, categories, { centers, plot, warn: false });
    const items = annotationListItems(l.flags);
    expect(items.map((i) => [i.number, i.category])).toEqual([
      [1, '9 dic'],
      [2, '11 dic'],
      [3, '11 dic'],
    ]);
  });

  it('resolves by label or index', () => {
    expect(resolveAnnotationIndex('8 dic', categories)).toBe(1);
    expect(resolveAnnotationIndex(3, categories)).toBe(3);
    expect(resolveAnnotationIndex(9, categories)).toBeNull();
    expect(resolveAnnotationIndex('x', categories)).toBeNull();
  });
});
