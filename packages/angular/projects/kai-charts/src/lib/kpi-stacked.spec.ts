import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { KcKpiCard } from './kpi-card/kpi-card';

@Component({
  imports: [KcKpiCard],
  template: `
    <kc-kpi-card
      id="a"
      layout="stacked"
      label="Trámites"
      [value]="928"
      [target]="963"
      subtext="Meta al corte: 963"
      [spark]="[3, 5, 4, null, 6, 7]"
      sparkArea
      sparkPartialLast
      [trend]="0.04"
      reserveSlots
    />
    <kc-kpi-card
      id="b"
      layout="stacked"
      label="Estaciones activas"
      value="36 de 38"
      [target]="38"
      [targetValue]="36"
      reserveSlots
    />
    <kc-kpi-card id="c" layout="stacked" label="Sobre el tope" [value]="104" [target]="100" />
    <kc-kpi-card id="d" label="Lado" [value]="1" [spark]="[1, 2]" />
    <kc-kpi-card id="e" layout="stacked" label="Otra" [value]="2" [spark]="[1, 2, 3]" sparkArea />
  `,
})
class Host {}

describe('kpi card layout="stacked" (C19)', () => {
  async function mount() {
    await TestBed.configureTestingModule({ imports: [Host] }).compileComponents();
    const fixture = TestBed.createComponent(Host);
    fixture.detectChanges();
    const el = fixture.nativeElement as HTMLElement;
    return (id: string) => el.querySelector<HTMLElement>(`#${id}`)!;
  }

  it('header first, then value, spark with areas, bar and one meta line; role group', async () => {
    const q = await mount();
    const a = q('a');
    expect(a.classList.contains('kc-kpi--stacked')).toBe(true);
    expect(a.getAttribute('role')).toBe('group');
    expect(a.getAttribute('aria-label')).toBe('Trámites: 928; 96% de la meta; tendencia en alza');
    const parts = Array.from(a.querySelectorAll('[data-kc-part]')).map((e) =>
      e.getAttribute('data-kc-part'),
    );
    expect(parts.slice(0, 5)).toEqual(['header', 'label', 'value', 'spark', 'target']);
    expect(a.querySelectorAll('.kc-kpi__spark-area')).toHaveLength(2);
    expect(a.querySelector('svg')!.getAttribute('preserveAspectRatio')).toBe('xMidYMid meet');
    expect(a.querySelector('svg')!.getAttribute('viewBox')).toBe('0 0 200 32');
    expect(a.querySelector('.kc-kpi__spark-dot--partial')).not.toBeNull();
    expect(a.querySelector('.kc-kpi__target-text')).toBeNull();
    expect(a.querySelector('[data-kc-part="caption"]')!.textContent).toBe(
      '96% de la meta · Meta al corte: 963',
    );
    expect(a.querySelector('[data-kc-part="slot"]')).toBeNull();
  });

  it('targetValue drives the bar behind a text value; over the top the bar stops at 100 %', async () => {
    const q = await mount();
    const b = q('b');
    expect(b.querySelector('.kc-kpi__value')!.textContent).toBe('36 de 38');
    expect(b.querySelector<HTMLElement>('.kc-kpi__target-bar')!.style.width).toBe(
      '94.73684210526315%',
    );
    expect(b.querySelector('[data-kc-part="caption"]')!.textContent).toBe('95% de la meta');
    expect(b.querySelector('.kc-kpi__slot--spark')).not.toBeNull();
    expect(b.querySelector('.kc-kpi__slot--target')).toBeNull();
    const c = q('c');
    expect(c.querySelector<HTMLElement>('.kc-kpi__target-bar')!.style.width).toBe('100%');
    expect(c.querySelector('.kc-kpi__target--over')).not.toBeNull();
    expect(c.querySelector('[data-kc-part="caption"]')!.textContent).toBe('+4% sobre la meta');
    expect(c.getAttribute('aria-label')).toBe('Sobre el tope: 104; +4% sobre la meta');
  });

  it('the side layout is unchanged: label before value, no header, no areas', async () => {
    const q = await mount();
    const d = q('d');
    expect(d.classList.contains('kc-kpi--stacked')).toBe(false);
    expect(d.querySelector('[data-kc-part="header"]')).toBeNull();
    expect(d.querySelector('.kc-kpi__spark-area')).toBeNull();
    expect(d.querySelector('svg')!.getAttribute('viewBox')).toBe('0 0 100 28');
    expect(d.getAttribute('role')).toBe('group');
    expect(d.getAttribute('aria-label')).toBe('Lado: 1');
  });

  it('spark area is a vertical gradient with a unique id per card (C19.1)', async () => {
    const q = await mount();
    const grads = [q('a'), q('e')].map((card) => card.querySelector('linearGradient')!);
    expect(grads[0].id).toMatch(/^kc-grad-\d+$/);
    expect(grads[1].id).toMatch(/^kc-grad-\d+$/);
    expect(grads[0].id).not.toBe(grads[1].id);
    expect(grads[0].getAttribute('y2')).toBe('1');
    expect(
      grads[0].querySelectorAll('stop.kc-kpi__spark-grad-start, stop.kc-kpi__spark-grad-end'),
    ).toHaveLength(2);
    const area = q('a').querySelector('.kc-kpi__spark-area')!;
    expect(area.getAttribute('fill')).toBe(`url(#${grads[0].id})`);
    // Side layout without sparkArea: no gradient at all.
    expect(q('d').querySelector('linearGradient')).toBeNull();
  });
});
