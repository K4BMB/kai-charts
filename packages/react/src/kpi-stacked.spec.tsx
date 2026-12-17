import { render } from '@testing-library/react';
import { KpiCard } from './kpi-card';

describe('KpiCard layout="stacked" (C19)', () => {
  it('header first, then value, spark with areas, bar and one meta line; role group', () => {
    const { container } = render(
      <KpiCard
        layout="stacked"
        label="Trámites"
        value={928}
        target={963}
        subtext="Meta al corte: 963"
        spark={[3, 5, 4, null, 6, 7]}
        sparkArea
        sparkPartialLast
        trend={0.04}
        reserveSlots
      />,
    );
    const a = container.firstElementChild as HTMLElement;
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

  it('targetValue drives the bar behind a text value; over the top the bar stops at 100 %', () => {
    const { container } = render(
      <>
        <KpiCard
          layout="stacked"
          label="Estaciones activas"
          value="36 de 38"
          target={38}
          targetValue={36}
          reserveSlots
        />
        <KpiCard layout="stacked" label="Sobre el tope" value={104} target={100} />
      </>,
    );
    const [b, c] = Array.from(container.children) as HTMLElement[];
    expect(b.querySelector('.kc-kpi__value')!.textContent).toBe('36 de 38');
    expect(b.querySelector<HTMLElement>('.kc-kpi__target-bar')!.style.width).toBe(
      '94.73684210526315%',
    );
    expect(b.querySelector('[data-kc-part="caption"]')!.textContent).toBe('95% de la meta');
    expect(b.querySelector('.kc-kpi__slot--spark')).not.toBeNull();
    expect(b.querySelector('.kc-kpi__slot--target')).toBeNull();
    expect(c.querySelector<HTMLElement>('.kc-kpi__target-bar')!.style.width).toBe('100%');
    expect(c.querySelector('.kc-kpi__target--over')).not.toBeNull();
    expect(c.querySelector('[data-kc-part="caption"]')!.textContent).toBe('+4% sobre la meta');
    expect(c.getAttribute('aria-label')).toBe('Sobre el tope: 104; +4% sobre la meta');
  });

  it('the side layout is unchanged: label before value, no header part, no areas', () => {
    const { container } = render(<KpiCard label="Lado" value={1} spark={[1, 2]} />);
    const d = container.firstElementChild as HTMLElement;
    expect(d.classList.contains('kc-kpi--stacked')).toBe(false);
    expect(d.querySelector('[data-kc-part="header"]')).toBeNull();
    expect(d.querySelector('.kc-kpi__spark-area')).toBeNull();
    expect(d.querySelector('svg')!.getAttribute('viewBox')).toBe('0 0 100 28');
    expect(d.getAttribute('role')).toBe('group');
    expect(d.getAttribute('aria-label')).toBe('Lado: 1');
  });
});
