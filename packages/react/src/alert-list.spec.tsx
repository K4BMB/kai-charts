import { fireEvent, render } from '@testing-library/react';
import type { AlertItem } from 'kai-charts-core';
import { AlertList, type AlertListProps, type AlertSelectEvent } from './alert-list';

const ALERTS: AlertItem[] = [
  { id: 'n1', severity: 'notice', title: 'Actas sin firmar', why: 'Cierre de lapso', count: 3 },
  {
    id: 'c1',
    severity: 'critical',
    title: 'Secciones sin docente',
    why: 'Inicio de clases en 2 días',
    who: 'Coordinación',
    count: 1234,
    href: '/secciones?sin=docente',
  },
  {
    id: 'a1',
    severity: 'attention',
    title: 'Notas vencidas',
    who: 'Docentes',
    count: 28,
    meta: { kind: 'notas' },
  },
  { id: 'a2', severity: 'attention', title: 'Inscripción "pendiente", sin pago', count: null },
];

describe('AlertList', () => {
  let element: HTMLElement;

  function mount(props: Partial<AlertListProps> = {}) {
    const result = render(<AlertList items={ALERTS} {...props} />);
    element = result.container;
    return result;
  }

  const rows = () => Array.from(element.querySelectorAll<HTMLLIElement>('li.kc-alerts__item'));
  const more = () => element.querySelector<HTMLButtonElement>('button[data-kc-part="more"]');

  it('renders one row per item with title, why, who and the count badge', () => {
    mount({ label: 'Alertas de hoy' });
    const list = element.querySelector('ul.kc-alerts')!;
    expect(list.getAttribute('data-kc-part')).toBe('list');
    expect(list.getAttribute('role')).toBe('list');
    expect(list.getAttribute('aria-label')).toBe('Alertas de hoy');
    expect(rows()).toHaveLength(4);
    const [, critical, , noCount] = rows();
    expect(critical.getAttribute('data-severity')).toBe('critical');
    expect(critical.querySelector('[data-kc-part="title"]')?.textContent).toBe(
      'Secciones sin docente',
    );
    expect(critical.querySelector('[data-kc-part="why"]')?.textContent).toBe(
      'Inicio de clases en 2 días',
    );
    expect(critical.querySelector('[data-kc-part="who"]')?.textContent).toBe('Coordinación');
    const count = critical.querySelector('[data-kc-part="count"]')!;
    expect(count.textContent).toBe('1.234');
    expect(count.getAttribute('aria-label')).toBe('1.234 casos');
    expect(noCount.querySelector('[data-kc-part="count"]')).toBeNull();
    expect(noCount.querySelector('[data-kc-part="why"]')).toBeNull();
  });

  it('sets --kc-alert-color from the severity token, overrides included', () => {
    mount({ severities: { notice: { token: '--my-notice', label: 'Nota' } } });
    const [notice, critical] = rows();
    expect(critical.style.getPropertyValue('--kc-alert-color')).toContain('var(--kc-critical,');
    expect(notice.style.getPropertyValue('--kc-alert-color')).toContain('var(--my-notice,');
  });

  it('emits select with datum and index on click, Enter and Space, only without href', () => {
    const events: AlertSelectEvent[] = [];
    mount({ onSelect: (e) => events.push(e) });
    const [notice, critical, attention] = rows();
    expect(attention.getAttribute('role')).toBe('button');
    expect(attention.getAttribute('tabindex')).toBe('0');
    expect(attention.classList.contains('kc-alerts__item--clickable')).toBe(true);
    fireEvent.click(attention);
    fireEvent.keyDown(attention, { key: 'Enter' });
    fireEvent.keyDown(notice, { key: ' ' });
    fireEvent.keyDown(notice, { key: 'a' });
    expect(events).toEqual([
      { datum: ALERTS[2], index: 2 },
      { datum: ALERTS[2], index: 2 },
      { datum: ALERTS[0], index: 0 },
    ]);

    // Rows with href are plain links: no role/tabindex and no select event.
    expect(critical.hasAttribute('role')).toBe(false);
    expect(critical.hasAttribute('tabindex')).toBe(false);
    expect(critical.classList.contains('kc-alerts__item--link')).toBe(true);
    const link = critical.querySelector('a')!;
    expect(link.getAttribute('href')).toBe('/secciones?sin=docente');
    expect(link.querySelector('[data-kc-part="title"]')).not.toBeNull();
    fireEvent.click(critical);
    expect(events).toHaveLength(3);
  });

  it('is not clickable without onSelect', () => {
    mount();
    expect(rows()[0].hasAttribute('tabindex')).toBe(false);
    expect(rows()[0].classList.contains('kc-alerts__item--clickable')).toBe(false);
  });

  it('renders the link through renderLink when given', () => {
    const seen: string[] = [];
    mount({
      renderLink: (item, children) => {
        seen.push(item.id);
        return (
          <span data-router-link={item.href} style={{ display: 'contents' }}>
            {children}
          </span>
        );
      },
    });
    expect(seen).toEqual(['c1']);
    const critical = rows()[1];
    expect(critical.querySelector('a')).toBeNull();
    const link = critical.querySelector('[data-router-link]')!;
    expect(link.getAttribute('data-router-link')).toBe('/secciones?sin=docente');
    expect(link.querySelector('[data-kc-part="count"]')?.textContent).toBe('1.234');
  });

  it('renders the default dot or the renderIcon slot', () => {
    const { rerender } = mount();
    expect(rows()[0].querySelector('[data-kc-part="icon"] .kc-alerts__dot')).not.toBeNull();

    rerender(
      <AlertList items={ALERTS} renderIcon={(item) => <i data-icon={item.severity}>!</i>} />,
    );
    const icon = rows()[1].querySelector('[data-kc-part="icon"]')!;
    expect(icon.querySelector('.kc-alerts__dot')).toBeNull();
    expect(icon.querySelector('i')?.getAttribute('data-icon')).toBe('critical');
  });

  it('sorts by severity keeping the original order and index inside each group', () => {
    const events: AlertSelectEvent[] = [];
    mount({ sort: 'severity', onSelect: (e) => events.push(e) });
    expect(rows().map((r) => r.getAttribute('data-severity'))).toEqual([
      'critical',
      'attention',
      'attention',
      'notice',
    ]);
    expect(rows().map((r) => r.querySelector('[data-kc-part="title"]')?.textContent)).toEqual([
      'Secciones sin docente',
      'Notas vencidas',
      'Inscripción "pendiente", sin pago',
      'Actas sin firmar',
    ]);
    fireEvent.click(rows()[3]);
    expect(events).toEqual([{ datum: ALERTS[0], index: 0 }]);
  });

  it('limits the rows and toggles «Ver todas» / «Ver menos» (uncontrolled)', () => {
    const changes: boolean[] = [];
    mount({ limit: 2, onShowAllChange: (v) => changes.push(v) });
    expect(rows()).toHaveLength(2);
    expect(more()?.textContent).toBe('Ver todas (2)');
    expect(more()?.getAttribute('aria-expanded')).toBe('false');
    fireEvent.click(more()!);
    expect(rows()).toHaveLength(4);
    expect(more()?.textContent).toBe('Ver menos');
    expect(more()?.getAttribute('aria-expanded')).toBe('true');
    fireEvent.click(more()!);
    expect(rows()).toHaveLength(2);
    expect(changes).toEqual([true, false]);
  });

  it('follows showAll when controlled and hides the button without hidden rows', () => {
    const changes: boolean[] = [];
    const { rerender } = mount({
      limit: 2,
      showAll: false,
      onShowAllChange: (v) => changes.push(v),
    });
    fireEvent.click(more()!);
    // The host did not update showAll: still 2 rows.
    expect(rows()).toHaveLength(2);
    expect(changes).toEqual([true]);
    rerender(<AlertList items={ALERTS} limit={2} showAll />);
    expect(rows()).toHaveLength(4);
    expect(more()?.textContent).toBe('Ver menos');

    rerender(<AlertList items={ALERTS} limit={4} />);
    expect(rows()).toHaveLength(4);
    expect(more()).toBeNull();
    rerender(<AlertList items={ALERTS} limit={0} />);
    expect(rows()).toHaveLength(4);
    expect(element.querySelector('.kc-alerts__actions')).toBeNull();
  });

  it('shows the empty state (custom text too) and the loading skeleton', () => {
    const { rerender } = mount({ items: [], limit: 2, csv: true });
    expect(rows()).toHaveLength(0);
    expect(element.querySelector('[data-kc-part="empty"]')?.textContent).toBe('Sin alertas');
    expect(element.querySelector('ul.kc-alerts')?.hasAttribute('role')).toBe(false);
    expect(more()).toBeNull();
    expect(element.querySelector<HTMLButtonElement>('[data-kc-part="csv"]')?.disabled).toBe(true);

    rerender(<AlertList items={[]} emptyText="Nada pendiente" />);
    expect(element.querySelector('[data-kc-part="empty"]')?.textContent).toBe('Nada pendiente');

    rerender(<AlertList items={ALERTS} loading limit={2} csv />);
    expect(rows()).toHaveLength(0);
    expect(element.querySelector('ul.kc-alerts')?.getAttribute('aria-busy')).toBe('true');
    expect(element.querySelector('[data-kc-part="empty"]')).toBeNull();
    expect(element.querySelector('[data-kc-part="csv"]')).toBeNull();
    expect(element.querySelectorAll('[data-kc-part="loading"] .kc-alerts__skeleton')).toHaveLength(
      3,
    );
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

    it('downloads every row (limit ignored) in the sorted order with a BOM', async () => {
      const { rerender } = mount();
      expect(element.querySelector('[data-kc-part="csv"]')).toBeNull();

      rerender(<AlertList items={ALERTS} csv sort="severity" limit={2} />);
      const button = element.querySelector<HTMLButtonElement>('button[data-kc-part="csv"]')!;
      expect(button.textContent).toBe('Descargar CSV');
      fireEvent.click(button);

      expect(blobs).toHaveLength(1);
      expect(blobs[0].type).toBe('text/csv;charset=utf-8');
      const bytes = new Uint8Array(await blobs[0].arrayBuffer());
      expect(Array.from(bytes.slice(0, 3))).toEqual([0xef, 0xbb, 0xbf]);
      const text = new TextDecoder('utf-8', { ignoreBOM: true }).decode(bytes);
      expect(text.split('\r\n')).toEqual([
        '\uFEFFtitle,severity,count,who',
        'Secciones sin docente,Crítica,1234,Coordinación',
        'Notas vencidas,Atención,28,Docentes',
        '"Inscripción ""pendiente"", sin pago",Atención,,',
        'Actas sin firmar,Aviso,3,',
        '',
      ]);
      expect(downloads).toEqual(['alertas.csv']);
      expect(URL.revokeObjectURL).toHaveBeenCalledWith('blob:kc-test');
    });

    it('uses csvFileName', () => {
      mount({ csv: true, csvFileName: 'hoy.csv' });
      fireEvent.click(element.querySelector('button[data-kc-part="csv"]')!);
      expect(downloads).toEqual(['hoy.csv']);
    });
  });
});
