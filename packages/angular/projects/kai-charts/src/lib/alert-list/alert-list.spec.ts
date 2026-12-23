import { NgTemplateOutlet } from '@angular/common';
import { Component, signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { AlertItem } from 'kai-charts-core';
import { AlertSelectEvent, KcAlertIconTpl, KcAlertList } from './alert-list';

const ITEMS: AlertItem[] = [
  { id: 'n1', severity: 'notice', title: 'Aviso uno', who: 'Control', count: 3 },
  { id: 'c1', severity: 'critical', title: 'Crítica, con "comillas"', why: 'Sin nota', count: 28 },
  { id: 'a1', severity: 'attention', title: 'Atención uno', href: '#/a1', count: 5 },
  { id: 'a2', severity: 'attention', title: 'Atención dos', who: 'Dirección', count: null },
  { id: 'n2', severity: 'notice', title: 'Aviso dos', href: '#/n2', count: 1 },
];

describe('KcAlertList', () => {
  let fixture: ComponentFixture<KcAlertList>;
  let element: HTMLElement;

  beforeEach(async () => {
    await TestBed.configureTestingModule({ imports: [KcAlertList] }).compileComponents();
    fixture = TestBed.createComponent(KcAlertList);
    element = fixture.nativeElement as HTMLElement;
    fixture.componentRef.setInput('items', ITEMS);
  });

  const items = () =>
    Array.from(element.querySelectorAll<HTMLLIElement>('li[data-kc-part="item"]'));
  const titles = () =>
    Array.from(element.querySelectorAll('[data-kc-part="title"]')).map((el) =>
      el.textContent?.trim(),
    );

  it('draws the rows in the presenter order with the severity token inline and the count badge', () => {
    fixture.componentRef.setInput('label', 'Alertas de hoy');
    fixture.detectChanges();
    const list = element.querySelector('ul.kc-alerts[data-kc-part="list"]')!;
    expect(list.getAttribute('aria-label')).toBe('Alertas de hoy');
    expect(titles()).toEqual([
      'Aviso uno',
      'Crítica, con "comillas"',
      'Atención uno',
      'Atención dos',
      'Aviso dos',
    ]);
    const rows = items();
    expect(rows.map((li) => li.getAttribute('data-severity'))).toEqual([
      'notice',
      'critical',
      'attention',
      'attention',
      'notice',
    ]);
    expect(rows[1].style.getPropertyValue('--kc-alert-color')).toContain('var(--kc-critical,');
    expect(rows[0].style.getPropertyValue('--kc-alert-color')).toContain('var(--kc-notice,');
    // `count: null` hides the badge; the others carry the aria text.
    const counts = rows.map((li) => li.querySelector('[data-kc-part="count"]'));
    expect(counts[3]).toBeNull();
    expect(counts[1]?.textContent?.trim()).toBe('28');
    expect(counts[1]?.getAttribute('aria-label')).toBe('28 casos');
    expect(counts[4]?.getAttribute('aria-label')).toBe('1 caso');
    expect(rows[1].querySelector('[data-kc-part="why"]')?.textContent?.trim()).toBe('Sin nota');
    expect(rows[0].querySelector('[data-kc-part="who"]')?.textContent?.trim()).toBe('Control');
    // Default icon: a dot in the severity colour.
    expect(rows[0].querySelectorAll('.kc-alerts__icon .kc-alerts__dot')).toHaveLength(1);
  });

  it('emits select on click, Enter and Space only on rows without href; href rows are links', () => {
    const events: AlertSelectEvent[] = [];
    fixture.componentInstance.select.subscribe((e) => events.push(e));
    fixture.detectChanges();
    const rows = items();
    const button = rows[1];
    expect(button.getAttribute('role')).toBe('button');
    expect(button.getAttribute('tabindex')).toBe('0');
    expect(button.classList.contains('kc-alerts__item--clickable')).toBe(true);
    button.click();
    button.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
    button.dispatchEvent(new KeyboardEvent('keydown', { key: ' ', bubbles: true }));
    expect(events.map((e) => [e.datum.id, e.index])).toEqual([
      ['c1', 1],
      ['c1', 1],
      ['c1', 1],
    ]);

    const link = rows[2];
    expect(link.getAttribute('role')).toBeNull();
    const anchor = link.querySelector<HTMLAnchorElement>('a.kc-alerts__item--link')!;
    expect(anchor.getAttribute('href')).toBe('#/a1');
    expect(anchor.querySelector('[data-kc-part="title"]')?.textContent?.trim()).toBe(
      'Atención uno',
    );
    anchor.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    expect(events).toHaveLength(3);
  });

  it('cuts the rows with limit and toggles «Ver todas (M)» / «Ver menos», reporting showAllChange', () => {
    const changes: boolean[] = [];
    fixture.componentInstance.showAllChange.subscribe((v) => changes.push(v));
    fixture.componentRef.setInput('limit', 3);
    fixture.detectChanges();
    expect(items()).toHaveLength(3);
    const more = element.querySelector<HTMLButtonElement>('[data-kc-part="more"]')!;
    expect(more.textContent?.trim()).toBe('Ver todas (2)');
    expect(more.getAttribute('aria-expanded')).toBe('false');
    more.click();
    fixture.detectChanges();
    expect(items()).toHaveLength(5);
    expect(more.textContent?.trim()).toBe('Ver menos');
    expect(more.getAttribute('aria-expanded')).toBe('true');
    more.click();
    fixture.detectChanges();
    expect(items()).toHaveLength(3);
    expect(changes).toEqual([true, false]);

    // The input drives it too, and without hidden rows there is no button.
    fixture.componentRef.setInput('showAll', true);
    fixture.detectChanges();
    expect(items()).toHaveLength(5);
    fixture.componentRef.setInput('showAll', false);
    fixture.componentRef.setInput('limit', null);
    fixture.detectChanges();
    expect(items()).toHaveLength(5);
    expect(element.querySelector('[data-kc-part="more"]')).toBeNull();
  });

  it('sorts by severity (stable) when asked', () => {
    fixture.componentRef.setInput('sort', 'severity');
    fixture.detectChanges();
    expect(titles()).toEqual([
      'Crítica, con "comillas"',
      'Atención uno',
      'Atención dos',
      'Aviso uno',
      'Aviso dos',
    ]);
    // The select index is the position in the original `items`.
    const events: AlertSelectEvent[] = [];
    fixture.componentInstance.select.subscribe((e) => events.push(e));
    items()[2].click();
    expect(events).toEqual([{ datum: ITEMS[3], index: 3 }]);
  });

  it('shows the empty state and the loading skeleton', () => {
    fixture.componentRef.setInput('items', []);
    fixture.detectChanges();
    const empty = element.querySelector('[data-kc-part="empty"]')!;
    expect(empty.textContent?.trim()).toBe('Sin alertas');
    expect(element.querySelector('ul')).toBeNull();
    fixture.componentRef.setInput('emptyText', 'Nada pendiente');
    fixture.detectChanges();
    expect(element.querySelector('[data-kc-part="empty"]')?.textContent?.trim()).toBe(
      'Nada pendiente',
    );

    fixture.componentRef.setInput('items', ITEMS);
    fixture.componentRef.setInput('loading', true);
    fixture.detectChanges();
    const loading = element.querySelector('[data-kc-part="loading"]')!;
    expect(loading.getAttribute('aria-busy')).toBe('true');
    expect(loading.querySelectorAll('.kc-alerts__skeleton')).toHaveLength(3);
    expect(element.querySelector('ul')).toBeNull();
    expect(element.querySelector('[data-kc-part="empty"]')).toBeNull();
  });

  it('downloads every alert as CSV (title,severity,count,who) with a BOM, in the view order', async () => {
    fixture.detectChanges();
    expect(element.querySelector('[data-kc-part="csv"]')).toBeNull();
    const blobs: Blob[] = [];
    const create = URL.createObjectURL;
    const revoke = URL.revokeObjectURL;
    URL.createObjectURL = (blob: Blob) => (blobs.push(blob), 'blob:test');
    URL.revokeObjectURL = () => undefined;
    const downloads: string[] = [];
    const click = HTMLAnchorElement.prototype.click;
    HTMLAnchorElement.prototype.click = function (this: HTMLAnchorElement) {
      downloads.push(this.download);
    };
    try {
      fixture.componentRef.setInput('csv', true);
      fixture.componentRef.setInput('limit', 2);
      fixture.componentRef.setInput('sort', 'severity');
      fixture.detectChanges();
      const button = element.querySelector<HTMLButtonElement>('[data-kc-part="csv"]')!;
      expect(button.textContent?.trim()).toBe('Descargar CSV');
      button.click();
      expect(downloads).toEqual(['alertas.csv']);
      expect(blobs[0].type).toBe('text/csv;charset=utf-8');
      const bytes = new Uint8Array(await blobs[0].arrayBuffer());
      expect(Array.from(bytes.slice(0, 3))).toEqual([0xef, 0xbb, 0xbf]);
      const lines = new TextDecoder().decode(bytes.slice(3)).split('\r\n');
      // Every alert (the limit does not cut the export), sorted like the view.
      expect(lines).toEqual([
        'title,severity,count,who',
        '"Crítica, con ""comillas""",Crítica,28,',
        'Atención uno,Atención,5,',
        'Atención dos,Atención,,Dirección',
        'Aviso uno,Aviso,3,Control',
        'Aviso dos,Aviso,1,',
        '',
      ]);
      fixture.componentRef.setInput('csvFileName', 'hoy.csv');
      fixture.detectChanges();
      button.click();
      expect(downloads[1]).toBe('hoy.csv');
    } finally {
      URL.createObjectURL = create;
      URL.revokeObjectURL = revoke;
      HTMLAnchorElement.prototype.click = click;
    }
  });

  it('merges a partial severities override into labels and tokens', () => {
    fixture.componentRef.setInput('severities', { critical: { label: 'Urgente', token: '--x' } });
    fixture.detectChanges();
    const critical = items()[1];
    expect(critical.style.getPropertyValue('--kc-alert-color')).toContain('var(--x,');
    expect(critical.getAttribute('aria-label')).toBe('Urgente: Crítica, con "comillas"');
    expect(items()[0].getAttribute('aria-label')).toBe('Aviso: Aviso uno');
  });
});

@Component({
  imports: [KcAlertList, KcAlertIconTpl, NgTemplateOutlet],
  template: `
    <kc-alert-list [items]="items" [linkTemplate]="link" (select)="selected.set($event.datum.id)">
      <ng-template kcAlertIcon let-item let-severity="severity">
        <i class="app-icon" [attr.data-id]="item.id" [attr.data-severity]="severity"></i>
      </ng-template>
    </kc-alert-list>
    <ng-template #link let-item let-href="href" let-content="content">
      <a class="kc-alerts__item kc-alerts__item--link app-link" [attr.data-to]="href">
        <ng-container *ngTemplateOutlet="content" />
      </a>
    </ng-template>
    <kc-alert-list [items]="items" [iconTemplate]="icon" />
    <ng-template #icon let-item
      ><b class="input-icon">{{ item.title }}</b></ng-template
    >
  `,
})
class TemplatesHost {
  items = ITEMS;
  selected = signal('');
}

describe('KcAlertList templates', () => {
  it('stamps the kcAlertIcon / iconTemplate per row and renders links through linkTemplate', async () => {
    await TestBed.configureTestingModule({ imports: [TemplatesHost] }).compileComponents();
    const fixture = TestBed.createComponent(TemplatesHost);
    fixture.detectChanges();
    const element = fixture.nativeElement as HTMLElement;
    const [first, second] = Array.from(element.querySelectorAll('kc-alert-list'));
    const icons = Array.from(
      first.querySelectorAll<HTMLElement>('[data-kc-part="icon"] .app-icon'),
    );
    expect(icons.map((i) => i.dataset['id'])).toEqual(['n1', 'c1', 'a1', 'a2', 'n2']);
    expect(icons[1].dataset['severity']).toBe('critical');
    expect(first.querySelectorAll('.kc-alerts__dot')).toHaveLength(0);
    const links = Array.from(first.querySelectorAll<HTMLElement>('a.app-link'));
    expect(links.map((a) => a.dataset['to'])).toEqual(['#/a1', '#/n2']);
    expect(links[0].querySelector('[data-kc-part="title"]')?.textContent?.trim()).toBe(
      'Atención uno',
    );
    expect(links[0].querySelector('.app-icon')).not.toBeNull();
    // The `iconTemplate` input works without content projection.
    expect(
      Array.from(second.querySelectorAll('.input-icon')).map((b) => b.textContent?.trim()),
    ).toEqual([
      'Aviso uno',
      'Crítica, con "comillas"',
      'Atención uno',
      'Atención dos',
      'Aviso dos',
    ]);
    // A row without href still emits select from the host.
    first.querySelectorAll<HTMLElement>('li.kc-alerts__item')[0].click();
    expect(fixture.componentInstance.selected()).toBe('n1');
  });
});
