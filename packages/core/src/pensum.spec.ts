import { describe, expect, it } from 'vitest';
import { KC_PARTS } from './parts.js';
import {
  DEFAULT_PENSUM_STATUS_STYLES,
  PensumSubject,
  computePensum,
  pensumChain,
  pensumCsv,
  pensumStatusColor,
  resolvePensumStatusStyles,
} from './pensum.js';
import { KC_TEXTS } from './texts.js';

const SEMESTERS = ['1.er', '2.º', '3.er'];

/** Three levels: MAT-1 → MAT-2 → MAT-3 and FIS-2; FIS-2 → FIS-3. QUI-1 is isolated. */
const SUBJECTS: PensumSubject[] = [
  { code: 'MAT-1', name: 'Matemática I', semester: 0, credits: 4, status: 'approved', grade: 15 },
  { code: 'QUI-1', name: 'Química I', semester: 0, credits: 3, status: 'exempt' },
  { code: 'LEN-1', name: 'Lenguaje', semester: 0, credits: 2, status: 'failed', attempts: 1 },
  {
    code: 'MAT-2',
    name: 'Matemática II',
    semester: 1,
    credits: 4,
    status: 'failed',
    attempts: 2,
    prerequisites: ['MAT-1'],
  },
  {
    code: 'FIS-2',
    name: 'Física I',
    semester: 1,
    credits: 3,
    status: 'in-progress',
    prerequisites: ['MAT-1'],
  },
  {
    code: 'MAT-3',
    name: 'Matemática III',
    semester: 2,
    credits: 4,
    status: 'blocked',
    prerequisites: ['MAT-2'],
  },
  {
    code: 'FIS-3',
    name: 'Física II',
    semester: 2,
    credits: null,
    status: 'pending',
    prerequisites: ['FIS-2'],
  },
];

describe('computePensum', () => {
  const layout = computePensum({ semesters: SEMESTERS, subjects: SUBJECTS });

  it('groups the tiles by column and writes the credit footers', () => {
    expect(layout.columns.map((c) => c.label)).toEqual(SEMESTERS);
    expect(layout.columns.map((c) => c.tiles.map((t) => t.code))).toEqual([
      ['MAT-1', 'QUI-1', 'LEN-1'],
      ['MAT-2', 'FIS-2'],
      ['MAT-3', 'FIS-3'],
    ]);
    // Approved + exempt count as earned; a null credit adds nothing.
    expect(layout.columns.map((c) => [c.approvedCredits, c.credits])).toEqual([
      [7, 9],
      [0, 7],
      [0, 4],
    ]);
    expect(layout.columns.map((c) => c.footerText)).toEqual(['7 / 9 UC', '0 / 7 UC', '0 / 4 UC']);
    expect(layout.totals).toEqual({ credits: 20, approved: 7 });
    expect(layout.empty).toBe(false);
    expect(layout.tiles).toHaveLength(7);
    expect(layout.tiles.map((t) => t.index)).toEqual([0, 1, 2, 3, 4, 5, 6]);
  });

  it('formats the tile texts and the tooltip', () => {
    const mat2 = layout.tiles[3];
    expect(mat2.creditsText).toBe('4 UC');
    expect(mat2.gradeText).toBe('');
    expect(mat2.attemptsText).toBe('2 intentos');
    expect(layout.tiles[2].attemptsText).toBe('1 intento');
    expect(layout.tiles[0].gradeText).toBe('15');
    expect(layout.tiles[6].creditsText).toBe('');
    expect(mat2.prerequisites).toEqual(['MAT-1']);
    expect(mat2.dependents).toEqual(['MAT-3']);
    expect(mat2.title).toBe(
      'Matemática II · Reprobada · 2 intentos · Requiere: MAT-1 · Habilita: MAT-3',
    );
    expect(layout.tiles[0].title).toBe('Matemática I · Aprobada · 15 · Habilita: MAT-2, FIS-2');
    expect(mat2.subject).toBe(SUBJECTS[3]);
  });

  it('counts the legend per status present, in the canonical order', () => {
    expect(layout.legend.map((l) => [l.status, l.count])).toEqual([
      ['approved', 1],
      ['in-progress', 1],
      ['failed', 2],
      ['pending', 1],
      ['blocked', 1],
      ['exempt', 1],
    ]);
    const only = computePensum({ semesters: SEMESTERS, subjects: SUBJECTS.slice(0, 1) });
    expect(only.legend.map((l) => l.status)).toEqual(['approved']);
    expect(only.legend[0]).toMatchObject({
      label: 'Aprobada',
      token: '--kc-success',
      hatched: false,
    });
  });

  it('hatches blocked and exempt by default, with the right labels and tokens', () => {
    const byStatus = new Map(layout.tiles.map((t) => [t.status, t]));
    expect(byStatus.get('blocked')).toMatchObject({
      label: 'Bloqueada',
      token: '--kc-muted',
      hatched: true,
    });
    expect(byStatus.get('exempt')).toMatchObject({
      label: 'Exonerada',
      token: '--kc-success',
      hatched: true,
    });
    expect(byStatus.get('approved')).toMatchObject({
      label: 'Aprobada',
      token: '--kc-success',
      hatched: false,
    });
    expect(byStatus.get('in-progress')).toMatchObject({ label: 'En curso', token: '--kc-color-1' });
    expect(byStatus.get('failed')).toMatchObject({ label: 'Reprobada', token: '--kc-danger' });
    expect(byStatus.get('pending')).toMatchObject({
      label: 'Pendiente',
      token: '--kc-muted',
      hatched: false,
    });
    expect(DEFAULT_PENSUM_STATUS_STYLES.blocked.hatched).toBe(true);
    expect(DEFAULT_PENSUM_STATUS_STYLES.exempt.hatched).toBe(true);
  });

  it('merges partial status style overrides', () => {
    const styles = resolvePensumStatusStyles({
      approved: { label: 'Passed' },
      blocked: { hatched: false, token: '--kc-warning' },
    });
    expect(styles.approved).toEqual({ label: 'Passed', token: '--kc-success', hatched: false });
    expect(styles.blocked).toEqual({ label: 'Bloqueada', token: '--kc-warning', hatched: false });
    expect(styles.exempt).toBe(DEFAULT_PENSUM_STATUS_STYLES.exempt);
    const custom = computePensum({
      semesters: SEMESTERS,
      subjects: SUBJECTS,
      statusStyles: { approved: { label: 'Passed' } },
    });
    expect(custom.tiles[0].label).toBe('Passed');
    expect(custom.legend[0].label).toBe('Passed');
  });

  it('colours resolve without tokens.css', () => {
    expect(pensumStatusColor('approved')).toBe('var(--kc-success, #16a34a)');
    expect(pensumStatusColor('in-progress')).toBe('var(--kc-color-1, #2563eb)');
    expect(pensumStatusColor('failed')).toBe('var(--kc-danger, #dc2626)');
    expect(pensumStatusColor('pending')).toBe('var(--kc-muted, #94a3b8)');
    const styles = resolvePensumStatusStyles({
      failed: { token: '--kc-critical' },
      pending: { token: '--kc-color-3' },
      blocked: { token: '--my-token' },
      exempt: { token: '#0ea5e9' },
    });
    expect(pensumStatusColor('failed', styles)).toBe(
      'var(--kc-critical, var(--kc-danger, #dc2626))',
    );
    expect(pensumStatusColor('pending', styles)).toBe('var(--kc-color-3, #f59e0b)');
    expect(pensumStatusColor('blocked', styles)).toBe('var(--my-token, currentColor)');
    expect(pensumStatusColor('exempt', styles)).toBe('#0ea5e9');
    expect(layout.tiles[0].color).toBe('var(--kc-success, #16a34a)');
    expect(layout.legend[0].color).toBe('var(--kc-success, #16a34a)');
  });

  it('reports unknown prerequisite codes and leaves them out of the tiles', () => {
    const subjects: PensumSubject[] = [
      ...SUBJECTS,
      {
        code: 'EXT-9',
        name: 'Externa',
        semester: 2,
        status: 'pending',
        prerequisites: ['NOPE-1', 'MAT-1', 'NOPE-0'],
      },
    ];
    const l = computePensum({ semesters: SEMESTERS, subjects });
    expect(l.unknownCodes).toEqual(['NOPE-0', 'NOPE-1']);
    const ext = l.tiles[l.tiles.length - 1];
    expect(ext.prerequisites).toEqual(['MAT-1']);
    expect(ext.title).toBe('Externa · Pendiente · Requiere: MAT-1');
    expect(layout.unknownCodes).toEqual([]);
  });

  it('sends subjects with a semester out of range to the last column and reports them', () => {
    const subjects: PensumSubject[] = [
      ...SUBJECTS,
      { code: 'LATE', name: 'Tardía', semester: 7, status: 'pending' },
      { code: 'NEG', name: 'Negativa', semester: -1, status: 'pending' },
      { code: 'NAN', name: 'Sin semestre', semester: Number.NaN, status: 'pending' },
    ];
    const l = computePensum({ semesters: SEMESTERS, subjects });
    expect(l.outOfRange).toEqual(['LATE', 'NEG', 'NAN']);
    expect(l.columns).toHaveLength(3);
    expect(l.columns[2].tiles.map((t) => t.code)).toEqual(['MAT-3', 'FIS-3', 'LATE', 'NEG', 'NAN']);
    expect(l.tiles.filter((t) => t.code === 'LATE')[0].column).toBe(2);
    expect(layout.outOfRange).toEqual([]);
  });

  it('derives the columns from the subjects when no semesters are given', () => {
    const l = computePensum({ subjects: SUBJECTS });
    expect(l.columns.map((c) => c.label)).toEqual(['1', '2', '3']);
    expect(l.outOfRange).toEqual([]);
  });

  it('is empty without subjects and hides credits with showCredits: false', () => {
    const none = computePensum({ semesters: SEMESTERS });
    expect(none.empty).toBe(true);
    expect(none.columns).toHaveLength(3);
    expect(none.legend).toEqual([]);
    expect(none.totals).toEqual({ credits: 0, approved: 0 });
    expect(computePensum().columns).toEqual([]);
    const hidden = computePensum({ semesters: SEMESTERS, subjects: SUBJECTS, showCredits: false });
    expect(hidden.tiles.every((t) => t.creditsText === '')).toBe(true);
    expect(hidden.columns.every((c) => c.footerText === '')).toBe(true);
    expect(hidden.totals).toEqual({ credits: 20, approved: 7 });
  });

  it('takes the texts from the dictionary', () => {
    const l = computePensum({
      semesters: SEMESTERS,
      subjects: SUBJECTS,
      texts: {
        pensumCredits: (n) => `${n} cr`,
        pensumFooter: (a, t) => `${a} of ${t}`,
        pensumRequires: (c) => `Needs ${c}`,
      },
    });
    expect(l.tiles[0].creditsText).toBe('4 cr');
    expect(l.columns[0].footerText).toBe('7 of 9');
    expect(l.tiles[3].title).toContain('Needs MAT-1');
    expect(KC_TEXTS.pensumEmpty).toBe('Sin materias');
    expect(KC_TEXTS.pensumCsv).toBe('Descargar CSV');
    expect(KC_TEXTS.pensumUnlocks('X')).toBe('Habilita: X');
  });
});

describe('pensumChain', () => {
  const layout = computePensum({ semesters: SEMESTERS, subjects: SUBJECTS });

  it('lights the code, its upstream and its downstream transitively', () => {
    expect([...pensumChain(layout, 'MAT-2')].sort()).toEqual(['MAT-1', 'MAT-2', 'MAT-3']);
    expect([...pensumChain(layout, 'MAT-1')].sort()).toEqual([
      'FIS-2',
      'FIS-3',
      'MAT-1',
      'MAT-2',
      'MAT-3',
    ]);
    expect([...pensumChain(layout, 'FIS-3')].sort()).toEqual(['FIS-2', 'FIS-3', 'MAT-1']);
    expect([...pensumChain(layout, 'QUI-1')]).toEqual(['QUI-1']);
  });

  it('is empty for an unknown or null code and survives cycles', () => {
    expect(pensumChain(layout, 'NOPE').size).toBe(0);
    expect(pensumChain(layout, null).size).toBe(0);
    const cyclic = computePensum({
      semesters: ['a', 'b'],
      subjects: [
        { code: 'A', name: 'A', semester: 0, status: 'pending', prerequisites: ['B'] },
        { code: 'B', name: 'B', semester: 1, status: 'pending', prerequisites: ['A'] },
      ],
    });
    expect([...pensumChain(cyclic, 'A')].sort()).toEqual(['A', 'B']);
  });
});

describe('pensumCsv', () => {
  it('writes one line per subject with the contract columns', () => {
    const csv = pensumCsv(SUBJECTS.slice(0, 4));
    const lines = csv.split('\r\n');
    expect(lines[0]).toBe('code,name,semester,credits,status,grade,attempts,prerequisites');
    expect(lines[1]).toBe('MAT-1,Matemática I,0,4,Aprobada,15,,');
    expect(lines[4]).toBe('MAT-2,Matemática II,1,4,Reprobada,,2,MAT-1');
    expect(csv.endsWith('\r\n')).toBe(true);
  });

  it('labels the semester, quotes fields and joins prerequisites with ; ', () => {
    const csv = pensumCsv(
      [
        {
          code: 'X',
          name: 'Nombre, con coma',
          semester: 1,
          credits: null,
          status: 'blocked',
          prerequisites: ['A', 'B'],
        },
      ],
      { semesters: SEMESTERS, statusStyles: { blocked: { label: 'Locked' } } },
    );
    expect(csv.split('\r\n')[1]).toBe('X,"Nombre, con coma",2.º,,Locked,,,A; B');
  });
});

describe('KC_PARTS pensum-grid', () => {
  it('lists the parts of the contract', () => {
    expect(KC_PARTS['pensum-grid']).toEqual([
      'scroll',
      'column',
      'column-header',
      'tile',
      'code',
      'name',
      'credits',
      'grade',
      'column-footer',
      'legend',
      'legend-item',
      'legend-marker',
      'empty',
      'loading',
      'csv',
    ]);
  });
});
