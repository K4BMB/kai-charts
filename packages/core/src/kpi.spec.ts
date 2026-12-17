import { computeSparkline, describeTarget } from './kpi.js';

describe('computeSparkline (C6)', () => {
  it('scales values to the box and breaks the line at null', () => {
    const s = computeSparkline([3100, 3350, null, 3900, 4100, 4400, 4672], {
      width: 100,
      height: 28,
      padding: 3,
      curve: 'linear',
    });
    expect(s.empty).toBe(false);
    expect(s.points).toHaveLength(6);
    expect(s.points[0]).toEqual({ x: 3, y: 25, index: 0 });
    expect(s.last).toEqual({ x: 97, y: 3, index: 6 });
    // Two runs: [0,1] and [3..6]; the gap at index 2 starts a new `M`.
    expect(s.d.match(/M/g)).toHaveLength(2);
    expect(s.d.startsWith('M3 25L')).toBe(true);
  });

  it('a flat series sits in the middle; a single value is centered; no values = empty', () => {
    const flat = computeSparkline([5, 5, 5], { width: 50, height: 20, padding: 0 });
    expect(flat.points.every((p) => p.y === 10)).toBe(true);
    const one = computeSparkline([7], { width: 50, height: 20, padding: 0 });
    expect(one.points).toEqual([{ x: 25, y: 10, index: 0 }]);
    expect(one.d).toBe('');
    expect(computeSparkline([null, undefined]).empty).toBe(true);
  });
});

describe('describeTarget (C6)', () => {
  const percent = (v: number) =>
    new Intl.NumberFormat('es-VE', { style: 'percent', maximumFractionDigits: 0 }).format(v);

  it('under the goal: bar = share, text «90% de la meta»', () => {
    const t = describeTarget(4672, 5181)!;
    expect(t.over).toBe(false);
    expect(t.share).toBe(0.9);
    expect(t.ratio).toBeCloseTo(0.9018, 3);
    expect(t.text).toBe(`${percent(4672 / 5181)} de la meta`);
  });

  it('over the goal: bar stops at 100 %, text «+8% sobre la meta»', () => {
    const t = describeTarget(108, 100)!;
    expect(t.over).toBe(true);
    expect(t.ratio).toBe(1);
    expect(t.percentText).toBe(`+${percent(0.08)}`);
    expect(t.text).toBe(`+${percent(0.08)} sobre la meta`);
  });

  it('custom words and invalid goals', () => {
    expect(describeTarget(50, 100, 'es-VE', 'del objetivo')!.text).toBe(
      `${percent(0.5)} del objetivo`,
    );
    expect(describeTarget(50, 0)).toBeNull();
    expect(describeTarget(NaN, 100)).toBeNull();
  });
});

describe('sparkline areas (C19)', () => {
  it('one closed area per run, down to the bottom edge; a null splits line and areas', () => {
    const l = computeSparkline([1, 3, 2, null, 4, 5], { width: 100, height: 28, padding: 3 });
    expect(l.areas).toHaveLength(2);
    expect(l.d.split('M')).toHaveLength(3);
    for (const area of l.areas) {
      expect(area.startsWith('M')).toBe(true);
      expect(area.endsWith(' 25Z')).toBe(true);
    }
    expect(computeSparkline([7], { width: 100, height: 28 }).areas).toEqual([]);
    expect(computeSparkline([]).areas).toEqual([]);
  });
});
