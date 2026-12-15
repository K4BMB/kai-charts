import { fireEvent, render } from '@testing-library/react';
import { BarChart } from './bar-chart';
import { LineChart } from './line-chart';
import { ProgressList } from './progress-list';
import { RankingList } from './ranking-list';

const DAYS = ['7 dic', '8 dic', '9 dic', '10 dic', '11 dic', '12 dic', '13 dic', '14 dic'];
const REGISTERED = [120, 180, 175, 190, 760, 1120, 1210, 930];
const LABEL = 'Parcial · corte 14:00';
const SERIES = [{ name: 'Registrados', data: REGISTERED }];

describe('partial period and goals per item', () => {
  it('hatches the partial bar, adds «Parcial» to the legend and the table', () => {
    const { container } = render(
      <BarChart categories={DAYS} series={SERIES} partialFrom={7} partialLabel={LABEL} showTable />,
    );
    const partial = container.querySelectorAll('path.kc-bar--partial');
    expect(partial).toHaveLength(1);
    expect(partial[0].getAttribute('data-category')).toBe('7');
    expect(partial[0].getAttribute('aria-label')).toContain(LABEL);
    const id = container.querySelector('pattern')?.getAttribute('id');
    expect(id).toMatch(/^kc-partial-[\w-]+$/);
    expect(container.querySelector('path.kc-bar__hatch')?.getAttribute('fill')).toBe(`url(#${id})`);
    const legend = Array.from(container.querySelectorAll('.kc-legend__item'));
    const info = legend.find((b) => b.textContent?.includes(LABEL)) as HTMLButtonElement;
    expect(info.querySelector('.kc-legend__swatch--hatch')).not.toBeNull();
    expect(info.disabled).toBe(true);
    const rows = Array.from(container.querySelectorAll('tbody th')).map((t) => t.textContent);
    expect(rows.at(-1)).toBe(`14 dic (${LABEL})`);
  });

  it('hatches every segment of a partial stacked category', () => {
    const { container } = render(
      <BarChart
        categories={DAYS}
        stacked
        series={[
          { name: 'Presencial', data: [60, 90, 85, 95, 400, 600, 650, 500] },
          { name: 'En línea', data: [60, 90, 90, 95, 360, 520, 560, 430] },
        ]}
        partialFrom={7}
      />,
    );
    expect(container.querySelectorAll('path.kc-bar--partial')).toHaveLength(2);
    expect(container.querySelectorAll('path.kc-bar__hatch')).toHaveLength(2);
  });

  it('without partialFrom draws exactly the 0.12 bars', () => {
    const { container } = render(<BarChart categories={DAYS} series={SERIES} />);
    expect(container.querySelector('defs')).toBeNull();
    expect(container.querySelector('.kc-bar__hatch')).toBeNull();
    expect(container.querySelector('.kc-legend')).toBeNull();
  });

  it('dashes the last stretch of a line, makes the point hollow and tells it in the tooltip', () => {
    const { container } = render(
      <LineChart categories={DAYS} series={SERIES} partialFrom={7} partialLabel={LABEL} />,
    );
    expect(container.querySelectorAll('path.kc-line--partial')).toHaveLength(1);
    const hollow = container.querySelectorAll<SVGCircleElement>('circle.kc-point--partial');
    expect(hollow).toHaveLength(1);
    expect(hollow[0].style.fill).toBe('');
    expect(hollow[0].style.stroke).not.toBe('');
    expect(container.querySelector('.kc-legend__swatch--dashed-hollow')).not.toBeNull();
    fireEvent.focus(hollow[0]);
    expect(container.querySelector('.kc-tooltip')?.textContent).toContain(LABEL);
  });

  it('marks the goal of each ranking row and reads it in the aria label', () => {
    const { container } = render(
      <RankingList
        items={[
          { label: 'Jornada A', value: 38.4, target: 38 },
          { label: 'Jornada B', value: 33.2, target: 38 },
          { label: 'Jornada C', value: 27.2, target: 38 },
        ]}
        valueFormat={{ maximumFractionDigits: 1 }}
      />,
    );
    const marks = container.querySelectorAll<HTMLElement>('.kc-ranking__target');
    expect(marks).toHaveLength(3);
    expect(marks[0].style.left).toBe('98.96%');
    expect(marks[0].getAttribute('title')).toBe('Meta = 38');
    expect(container.querySelectorAll('.kc-ranking__track--target')).toHaveLength(3);
    const items = container.querySelectorAll('li.kc-ranking__item');
    expect(items[2].getAttribute('aria-label')).toBe('3. Jornada C: 27,2; meta 38');
  });

  it('draws the goal and the projected stretch of a progress row', () => {
    const { container } = render(
      <ProgressList
        items={[
          { label: 'Jornada A', value: 954, max: 1330, target: 1330, projected: 1326 },
          { label: 'Jornada B', value: 400, max: 1000 },
        ]}
      />,
    );
    const projected = container.querySelectorAll<HTMLElement>('.kc-progress__projected');
    expect(projected).toHaveLength(1);
    expect(projected[0].style.left).toBe('71.73%');
    expect(projected[0].style.width).toBe('27.97%');
    const target = container.querySelector<HTMLElement>('.kc-progress__target')!;
    expect(target.style.left).toBe('100%');
    expect(target.getAttribute('title')).toBe('Meta = 1.330');
    const items = container.querySelectorAll('li.kc-progress__item');
    expect(items[0].getAttribute('aria-label')).toBe(
      'Jornada A: 954; meta 1.330; proyectado 1.326',
    );
    expect(items[1].querySelector('.kc-progress__target')).toBeNull();
    expect(items[1].querySelector('.kc-progress__track--target')).toBeNull();
  });
});
