import { computeFunnelLayout, funnelTooltipRows, type FunnelStep } from './funnel-layout.js';

const plain = (text: string) => text.replace(/\u00a0/g, ' ');
const number = new Intl.NumberFormat('es-VE');
const percent = new Intl.NumberFormat('es-VE', { style: 'percent', maximumFractionDigits: 1 });
const format = (v: number) => number.format(v);
const percentFormat = (v: number) => plain(percent.format(v));
const pct = percentFormat;

// Fictitious example data: records that skip steps make a later step larger than the previous.
const STEPS: FunnelStep[] = [
  { label: 'Recibidas', value: 100_000 },
  { label: 'Verificación', value: 99_500 },
  { label: '1.ª transcripción', value: 95_000 },
  { label: '2.ª transcripción', value: 94_800 },
  { label: '3.ª transcripción', value: 70_000 },
  { label: 'Sala Resolutoria', value: 46_000 },
  { label: 'Finalizadas', value: 58_000 },
];
const layout = (o: Partial<Parameters<typeof computeFunnelLayout>[0]> = {}) =>
  computeFunnelLayout({ width: 602, steps: STEPS, format, percentFormat, ...o });

describe('computeFunnelLayout', () => {
  it('draws one bar per step with widths proportional to the largest value', () => {
    const l = layout();
    expect(l.steps).toHaveLength(7);
    expect(l.steps[0].w).toBe(600);
    expect(l.steps[5].w).toBe(276);
    expect(l.steps[6].w).toBe(348);
    // center: every bar is centred on the svg
    for (const s of l.steps) expect(s.x + s.w / 2).toBeCloseTo(301, 1);
    // rows go down without overlapping
    for (let i = 1; i < 7; i++) expect(l.steps[i].y).toBeGreaterThan(l.steps[i - 1].y + 30);
    expect(l.height).toBeGreaterThan(l.steps[6].y + 30);
  });

  it('shows a rise as a rise, never as a negative loss', () => {
    const l = layout();
    const deltas = l.deltas.map((d) => [d.kind, d.text]);
    expect(deltas[0]).toEqual(['down', `−500 · −${pct(0.005)}`]);
    expect(deltas[1]).toEqual(['down', `−4.500 · −${pct(4500 / 99500)}`]);
    expect(deltas[5]).toEqual(['up', `+12.000 · +${pct(12000 / 46000)}`]);
    expect(pct(12000 / 46000)).toMatch(/^26,1\s?%$/);
    expect(l.steps[6].ariaLabel).toContain('+12.000');
  });

  it('labels the share of the first step in es-VE format', () => {
    const l = layout();
    // Intl es-VE: «46%» (other locales or a custom percentFormat may add a space)
    expect(pct(0.46)).toMatch(/^46\s?%$/);
    expect(l.steps[5].fullText).toBe(`Sala Resolutoria · 46.000 · ${pct(0.46)}`);
    expect(l.steps[6].fromStartText).toBe(pct(0.58));
    expect(l.steps[6].fromPreviousText).toBe(pct(58000 / 46000));
    const rows = funnelTooltipRows(l.steps[6]).map((r) => `${r.name} = ${r.value}`);
    expect(rows).toEqual([
      'Valor = 58.000',
      `Del inicio = ${pct(0.58)}`,
      `Del anterior = ${pct(58000 / 46000)}`,
    ]);
  });

  it('puts the text inside wide bars and below narrow ones (phone width)', () => {
    const wide = layout();
    expect(wide.steps.every((s) => s.inside)).toBe(true);
    const phone = layout({ width: 330 });
    expect(phone.steps[0].inside).toBe(true);
    const sala = phone.steps[5];
    expect(sala.inside).toBe(false);
    expect(sala.textY).toBeGreaterThan(sala.y + sala.h);
    expect(sala.text).toBe(`Sala Resolutoria · 46.000 · ${pct(0.46)}`);
  });

  it('draws zero as a minimal bar and null as a step without data', () => {
    const l = layout({
      steps: [
        { label: 'A', value: 10 },
        { label: 'B', value: 0 },
        { label: 'C', value: null },
      ],
    });
    expect(l.steps[1].w).toBe(3);
    expect(l.steps[1].fullText).toBe(`B · 0 · ${pct(0)}`);
    expect(l.steps[2]).toMatchObject({ missing: true, w: 0, fullText: 'C · sin dato' });
    // no change is computed across a step without data
    expect(l.deltas.map((d) => d.index)).toEqual([1]);
  });

  it('aligns to the left and hides conversions on request', () => {
    const l = layout({ align: 'start', showConversion: false });
    expect(l.steps.every((s) => s.x === 1)).toBe(true);
    expect(l.deltas).toHaveLength(0);
    expect(l.steps[5].fullText).toBe('Sala Resolutoria · 46.000');
  });
});
