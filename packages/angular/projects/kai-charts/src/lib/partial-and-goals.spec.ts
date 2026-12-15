import { TestBed } from '@angular/core/testing';
import { KcBarChart } from './bar-chart/bar-chart';
import { KcLineChart } from './line-chart/line-chart';
import { KcProgressList } from './progress-list/progress-list';
import { KcRankingList } from './ranking-list/ranking-list';

const DAYS = ['7 dic', '8 dic', '9 dic', '10 dic', '11 dic', '12 dic', '13 dic', '14 dic'];
const REGISTERED = [120, 180, 175, 190, 760, 1120, 1210, 930];
const LABEL = 'Parcial · corte 14:00';

describe('partial period and goals per item', () => {
  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [KcBarChart, KcLineChart, KcRankingList, KcProgressList],
    }).compileComponents();
  });

  function bar(inputs: Record<string, unknown>) {
    const fixture = TestBed.createComponent(KcBarChart);
    fixture.componentRef.setInput('categories', DAYS);
    fixture.componentRef.setInput('series', [{ name: 'Registrados', data: REGISTERED }]);
    for (const [key, value] of Object.entries(inputs)) fixture.componentRef.setInput(key, value);
    fixture.detectChanges();
    return fixture.nativeElement as HTMLElement;
  }

  it('hatches the partial bar, adds «Parcial» to the legend and the table', () => {
    const root = bar({ partialFrom: 7, partialLabel: LABEL, showTable: true });
    const partial = root.querySelectorAll('path.kc-bar--partial');
    expect(partial).toHaveLength(1);
    expect(partial[0].getAttribute('data-category')).toBe('7');
    expect(partial[0].getAttribute('aria-label')).toContain(LABEL);
    const id = root.querySelector('pattern')?.getAttribute('id');
    expect(id).toMatch(/^kc-partial-\d+$/);
    expect(root.querySelector('path.kc-bar__hatch')?.getAttribute('fill')).toBe(`url(#${id})`);
    const legend = Array.from(root.querySelectorAll('.kc-legend__item'));
    const info = legend.find((b) => b.textContent?.includes(LABEL)) as HTMLButtonElement;
    expect(info.querySelector('.kc-legend__swatch--hatch')).not.toBeNull();
    expect(info.disabled).toBe(true);
    const rows = Array.from(root.querySelectorAll('tbody th')).map((t) => t.textContent?.trim());
    expect(rows.at(-1)).toBe(`14 dic (${LABEL})`);
  });

  it('hatches every segment of a partial stacked category', () => {
    const root = bar({
      stacked: true,
      series: [
        { name: 'Presencial', data: [60, 90, 85, 95, 400, 600, 650, 500] },
        { name: 'En línea', data: [60, 90, 90, 95, 360, 520, 560, 430] },
      ],
      partialFrom: 7,
    });
    expect(root.querySelectorAll('path.kc-bar--partial')).toHaveLength(2);
    expect(root.querySelectorAll('path.kc-bar__hatch')).toHaveLength(2);
  });

  it('without partialFrom draws exactly the 0.12 bars', () => {
    const root = bar({});
    expect(root.querySelector('defs')).toBeNull();
    expect(root.querySelector('.kc-bar__hatch')).toBeNull();
    expect(root.querySelector('.kc-legend')).toBeNull();
  });

  it('dashes the last stretch of a line, makes the point hollow and tells it in the tooltip', () => {
    const fixture = TestBed.createComponent(KcLineChart);
    fixture.componentRef.setInput('categories', DAYS);
    fixture.componentRef.setInput('series', [{ name: 'Registrados', data: REGISTERED }]);
    fixture.componentRef.setInput('partialFrom', 7);
    fixture.componentRef.setInput('partialLabel', LABEL);
    fixture.detectChanges();
    const root = fixture.nativeElement as HTMLElement;
    expect(root.querySelectorAll('path.kc-line--partial')).toHaveLength(1);
    const hollow = root.querySelectorAll<SVGCircleElement>('circle.kc-point--partial');
    expect(hollow).toHaveLength(1);
    expect(hollow[0].style.fill).toBe('');
    expect(hollow[0].style.stroke).not.toBe('');
    expect(root.querySelector('.kc-legend__swatch--dashed-hollow')).not.toBeNull();
    hollow[0].dispatchEvent(new FocusEvent('focus'));
    fixture.detectChanges();
    expect(root.querySelector('.kc-tooltip')?.textContent).toContain(LABEL);
  });

  it('marks the goal of each ranking row and reads it in the aria label', () => {
    const fixture = TestBed.createComponent(KcRankingList);
    fixture.componentRef.setInput('items', [
      { label: 'Jornada A', value: 38.4, target: 38 },
      { label: 'Jornada B', value: 33.2, target: 38 },
      { label: 'Jornada C', value: 27.2, target: 38 },
    ]);
    fixture.componentRef.setInput('valueFormat', { maximumFractionDigits: 1 });
    fixture.detectChanges();
    const root = fixture.nativeElement as HTMLElement;
    const marks = root.querySelectorAll<HTMLElement>('.kc-ranking__target');
    expect(marks).toHaveLength(3);
    expect(marks[0].style.left).toBe('98.96%');
    expect(marks[0].getAttribute('title')).toBe('Meta = 38');
    expect(root.querySelectorAll('.kc-ranking__track--target')).toHaveLength(3);
    const items = root.querySelectorAll('li.kc-ranking__item');
    expect(items[2].getAttribute('aria-label')).toBe('3. Jornada C: 27,2; meta 38');
  });

  it('draws the goal and the projected stretch of a progress row', () => {
    const fixture = TestBed.createComponent(KcProgressList);
    fixture.componentRef.setInput('items', [
      { label: 'Jornada A', value: 954, max: 1330, target: 1330, projected: 1326 },
      { label: 'Jornada B', value: 400, max: 1000 },
    ]);
    fixture.detectChanges();
    const root = fixture.nativeElement as HTMLElement;
    const projected = root.querySelectorAll<HTMLElement>('.kc-progress__projected');
    expect(projected).toHaveLength(1);
    expect(projected[0].style.left).toBe('71.73%');
    expect(projected[0].style.width).toBe('27.97%');
    const target = root.querySelector<HTMLElement>('.kc-progress__target')!;
    expect(target.style.left).toBe('100%');
    expect(target.getAttribute('title')).toBe('Meta = 1.330');
    const items = root.querySelectorAll('li.kc-progress__item');
    expect(items[0].getAttribute('aria-label')).toBe(
      'Jornada A: 954; meta 1.330; proyectado 1.326',
    );
    expect(items[1].querySelector('.kc-progress__target')).toBeNull();
    expect(items[1].querySelector('.kc-progress__track--target')).toBeNull();
  });
});
