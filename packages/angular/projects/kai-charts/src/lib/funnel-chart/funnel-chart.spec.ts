import { ComponentFixture, TestBed } from '@angular/core/testing';
import { FunnelStep } from 'kai-charts-core';
import { ItemClickEvent } from '../core/events';
import { KcFunnelChart } from './funnel-chart';

const STEPS: FunnelStep[] = [
  { label: 'Recibidas', value: 100_000 },
  { label: 'Verificación', value: 99_500 },
  { label: '1.ª transcripción', value: 95_000 },
  { label: '2.ª transcripción', value: 94_800 },
  { label: '3.ª transcripción', value: 70_000 },
  { label: 'Sala Resolutoria', value: 46_000 },
  { label: 'Finalizadas', value: 58_000 },
];

describe('KcFunnelChart', () => {
  let fixture: ComponentFixture<KcFunnelChart>;
  let root: HTMLElement;

  beforeEach(async () => {
    await TestBed.configureTestingModule({ imports: [KcFunnelChart] }).compileComponents();
    fixture = TestBed.createComponent(KcFunnelChart);
    root = fixture.nativeElement as HTMLElement;
    fixture.componentRef.setInput('steps', STEPS);
    fixture.componentRef.setInput('label', 'Actas por etapa');
    fixture.detectChanges();
  });

  it('draws one focusable bar per step and the change between steps', () => {
    const svg = root.querySelector('svg.kc-svg')!;
    expect(svg.getAttribute('role')).toBe('group');
    expect(svg.getAttribute('aria-label')).toBe('Actas por etapa');
    const bars = root.querySelectorAll('rect.kc-funnel__bar');
    expect(bars).toHaveLength(7);
    expect(bars[0].getAttribute('role')).toBe('img');
    expect(bars[0].getAttribute('tabindex')).toBe('0');
    const deltas = root.querySelectorAll('text.kc-funnel__delta');
    expect(deltas).toHaveLength(6);
    expect(deltas[5].classList).toContain('kc-funnel__delta--up');
    expect(deltas[5].textContent?.trim()).toMatch(/^\+12\.000 · \+26,1\s?%$/);
  });

  it('emits the original step on click, Enter and Space', () => {
    const events: ItemClickEvent<FunnelStep>[] = [];
    fixture.componentInstance.stepClick.subscribe((e) => events.push(e));
    const bars = root.querySelectorAll('rect.kc-funnel__bar');
    bars[6].dispatchEvent(new MouseEvent('click'));
    bars[2].dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter' }));
    bars[3].dispatchEvent(new KeyboardEvent('keydown', { key: ' ' }));
    expect(events.map((e) => [e.item.label, e.index])).toEqual([
      ['Finalizadas', 6],
      ['1.ª transcripción', 2],
      ['2.ª transcripción', 3],
    ]);
    expect(events[0].item).toBe(STEPS[6]);
  });

  it('renders the mirror table and the loading and empty states', () => {
    fixture.componentRef.setInput('showTable', true);
    fixture.detectChanges();
    expect(root.querySelector('caption')?.textContent?.trim()).toBe('Actas por etapa');
    const headers = Array.from(root.querySelectorAll('thead th')).map((t) => t.textContent?.trim());
    expect(headers).toEqual(['Paso', 'Valor', 'Del inicio', 'Del anterior']);
    fixture.componentRef.setInput('loading', true);
    fixture.detectChanges();
    expect(root.querySelector('[aria-busy="true"]')).not.toBeNull();
    fixture.componentRef.setInput('loading', false);
    fixture.componentRef.setInput('steps', []);
    fixture.componentRef.setInput('emptyText', 'Sin actas');
    fixture.detectChanges();
    expect(root.textContent).toContain('Sin actas');
  });
});
