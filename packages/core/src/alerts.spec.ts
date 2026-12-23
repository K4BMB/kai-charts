import { describe, expect, it } from 'vitest';
import {
  DEFAULT_ALERT_SEVERITIES,
  alertListCsv,
  computeAlertList,
  resolveAlertSeverities,
  type AlertItem,
} from './alerts.js';
import { KC_PARTS } from './parts.js';
import { KC_TEXTS } from './texts.js';

const ITEMS: AlertItem[] = [
  { id: 'n1', severity: 'notice', title: 'Aviso uno', count: 3 },
  { id: 'c1', severity: 'critical', title: 'Crítica uno', who: 'Coordinación', count: 1234.5 },
  { id: 'a1', severity: 'attention', title: 'Atención uno', count: null, href: '/x' },
  { id: 'c2', severity: 'critical', title: 'Crítica, "dos"', why: 'porque sí', count: 0 },
  { id: 'n2', severity: 'notice', title: 'Aviso dos' },
];

describe('computeAlertList', () => {
  it('keeps the presenter order by default and reports the original index', () => {
    const view = computeAlertList(ITEMS);
    expect(view.items.map((i) => i.id)).toEqual(['n1', 'c1', 'a1', 'c2', 'n2']);
    expect(view.items.map((i) => i.index)).toEqual([0, 1, 2, 3, 4]);
    expect(view).toMatchObject({ hidden: 0, total: 5 });
    expect(computeAlertList([])).toEqual({ items: [], hidden: 0, total: 0 });
  });

  it('sort=severity is stable: critical → attention → notice, original order inside each', () => {
    const view = computeAlertList(ITEMS, { sort: 'severity' });
    expect(view.items.map((i) => i.id)).toEqual(['c1', 'c2', 'a1', 'n1', 'n2']);
    expect(view.items.map((i) => i.index)).toEqual([1, 3, 2, 0, 4]);
  });

  it('limit cuts after sorting and counts the hidden rows', () => {
    const view = computeAlertList(ITEMS, { sort: 'severity', limit: 3 });
    expect(view.items.map((i) => i.id)).toEqual(['c1', 'c2', 'a1']);
    expect(view).toMatchObject({ hidden: 2, total: 5 });
    expect(computeAlertList(ITEMS, { limit: null }).hidden).toBe(0);
    expect(computeAlertList(ITEMS, { limit: 0 }).hidden).toBe(0);
    expect(computeAlertList(ITEMS, { limit: 10 }).hidden).toBe(0);
  });

  it('formats the count with es-VE and hides it when null or absent (0 is data)', () => {
    const [n1, c1, a1, c2, n2] = computeAlertList(ITEMS).items;
    expect(c1.countText).toBe('1.234,5');
    expect(c1.countLabel).toBe('1.234,5 casos');
    expect(n1.countLabel).toBe('3 casos');
    expect(c2).toMatchObject({ count: 0, countText: '0', countLabel: '0 casos' });
    expect(a1).toMatchObject({ count: null, countText: '', countLabel: '' });
    expect(n2).toMatchObject({ count: null, countText: '', countLabel: '' });
    expect(computeAlertList(ITEMS, { locale: 'en-US' }).items[1].countText).toBe('1,234.5');
    expect(KC_TEXTS.alertsCount(1, '1')).toBe('1 caso');
    expect(
      computeAlertList(ITEMS, { texts: { alertsCount: (_n, text) => `${text} cases` } }).items[0]
        .countLabel,
    ).toBe('3 cases');
  });

  it('resolves label and token from the defaults', () => {
    const [n1, c1, a1] = computeAlertList(ITEMS).items;
    expect(c1).toMatchObject({ label: 'Crítica', token: '--kc-critical' });
    expect(a1).toMatchObject({ label: 'Atención', token: '--kc-attention', href: '/x' });
    expect(n1).toMatchObject({ label: 'Aviso', token: '--kc-notice' });
    expect(DEFAULT_ALERT_SEVERITIES.critical).toEqual({ label: 'Crítica', token: '--kc-critical' });
  });

  it('a partial severities override changes only what it sets', () => {
    const severities = resolveAlertSeverities({
      critical: { label: 'Critical' },
      notice: { token: '--my-info' },
    });
    expect(severities.critical).toEqual({ label: 'Critical', token: '--kc-critical' });
    expect(severities.attention).toEqual(DEFAULT_ALERT_SEVERITIES.attention);
    expect(severities.notice).toEqual({ label: 'Aviso', token: '--my-info' });
    expect(resolveAlertSeverities(null)).toEqual(DEFAULT_ALERT_SEVERITIES);
    const view = computeAlertList(ITEMS, { severities: { critical: { label: 'Critical' } } });
    expect(view.items[1].label).toBe('Critical');
    expect(view.items[0].label).toBe('Aviso');
  });
});

describe('alertListCsv', () => {
  it('writes title,severity,count,who with RFC 4180 quoting and CRLF', () => {
    const csv = alertListCsv(ITEMS);
    expect(csv.split('\r\n')).toEqual([
      'title,severity,count,who',
      'Aviso uno,Aviso,3,',
      'Crítica uno,Crítica,1234.5,Coordinación',
      'Atención uno,Atención,,',
      '"Crítica, ""dos""",Crítica,0,',
      'Aviso dos,Aviso,,',
      '',
    ]);
  });

  it('accepts a view (sorted, limited) or the raw items (every row, sort optional)', () => {
    const view = computeAlertList(ITEMS, { sort: 'severity', limit: 2 });
    expect(alertListCsv(view).split('\r\n')).toHaveLength(4);
    const all = alertListCsv(ITEMS, { sort: 'severity' }).split('\r\n');
    expect(all).toHaveLength(7);
    expect(all[1]).toBe('Crítica uno,Crítica,1234.5,Coordinación');
  });
});

describe('alert list parts and texts', () => {
  it('registers the alert-list parts', () => {
    expect(KC_PARTS['alert-list']).toEqual([
      'list',
      'item',
      'icon',
      'title',
      'why',
      'who',
      'count',
      'more',
      'csv',
      'empty',
      'loading',
    ]);
  });

  it('has the es-VE alert texts', () => {
    expect(KC_TEXTS.alertsEmpty).toBe('Sin alertas');
    expect(KC_TEXTS.alertsShowAll(3)).toBe('Ver todas (3)');
    expect(KC_TEXTS.alertsShowLess).toBe('Ver menos');
    expect(KC_TEXTS.alertsCsv).toBe('Descargar CSV');
    expect(KC_TEXTS.alertsCount(28, '28')).toBe('28 casos');
  });
});
