import { TestBed } from '@angular/core/testing';
import { KcBarChart } from './bar-chart/bar-chart';
import { KcLineChart } from './line-chart/line-chart';

const DAYS = ['lun', 'mar', 'mié', 'jue', 'vie'];
const STEPS = [
  'Verificación',
  '1.ª transcripción',
  '2.ª transcripción',
  '3.ª transcripción',
  'Sala',
];
const expected = [100, 100, 100, 100, 100, 100, null, 100];
const actual = [102, 120, 125, 130, 95, 70, 80, 140];
const TRIPS = expected.map((_, i) => `V${i + 1}`);

describe('reference lines, markers and reference band', () => {
  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [KcBarChart, KcLineChart],
    }).compileComponents();
  });

  it('draws a labelled goal line on bars, outside the legend and inside the table (R5)', () => {
    const fixture = TestBed.createComponent(KcBarChart);
    fixture.componentRef.setInput('categories', DAYS);
    fixture.componentRef.setInput('series', [{ name: 'Actas', data: [95, 130, 110, 80, 125] }]);
    fixture.componentRef.setInput('referenceLines', [{ value: 120, label: 'Meta' }]);
    fixture.componentRef.setInput('showTable', true);
    fixture.detectChanges();
    const root = fixture.nativeElement as HTMLElement;
    expect(root.querySelectorAll('line.kc-reference')).toHaveLength(1);
    expect(root.querySelector('text.kc-reference__label')?.textContent?.trim()).toBe('Meta: 120');
    expect(root.querySelector('.kc-legend')).toBeNull();
    const headers = Array.from(root.querySelectorAll('thead th')).map((t) => t.textContent?.trim());
    expect(headers).toContain('Meta');
  });

  it('marks the p90 of each step, lists it in the legend, the tooltip and the table (R2)', () => {
    const fixture = TestBed.createComponent(KcBarChart);
    fixture.componentRef.setInput('categories', STEPS);
    fixture.componentRef.setInput('series', [{ name: 'Mediana', data: [0.8, 3.4, 3.4, 3.5, 2.7] }]);
    fixture.componentRef.setInput('markers', [{ name: 'p90', data: [2.1, 8.0, 7.9, 9.2, 12.5] }]);
    fixture.componentRef.setInput('showTable', true);
    fixture.detectChanges();
    const root = fixture.nativeElement as HTMLElement;
    expect(root.querySelectorAll('line.kc-marker--tick')).toHaveLength(5);
    const legend = Array.from(root.querySelectorAll('.kc-legend__item')).map((b) =>
      b.textContent?.trim(),
    );
    expect(legend).toEqual(['Mediana', 'p90']);
    expect(root.querySelector('.kc-legend__swatch--tick')).not.toBeNull();
    const headers = Array.from(root.querySelectorAll('thead th')).map((t) => t.textContent?.trim());
    expect(headers).toEqual(expect.arrayContaining(['Mediana', 'p90']));
    root.querySelectorAll('path.kc-bar')[4].dispatchEvent(new FocusEvent('focus'));
    fixture.detectChanges();
    expect(root.querySelector('.kc-tooltip')?.textContent).toContain('p90');
    (root.querySelectorAll('.kc-legend__item')[1] as HTMLElement).click();
    fixture.detectChanges();
    expect(root.querySelectorAll('line.kc-marker--tick')).toHaveLength(0);
  });

  it('draws the band, the points outside, the sustained alert and reports them', () => {
    const fixture = TestBed.createComponent(KcLineChart);
    const reports: number[][] = [];
    fixture.componentInstance.outsideChange.subscribe((indexes) => reports.push(indexes));
    fixture.componentRef.setInput('categories', TRIPS);
    fixture.componentRef.setInput('series', [
      { name: 'Tabulado', data: expected },
      { name: 'GPS', data: actual },
    ]);
    fixture.componentRef.setInput('reference', { series: 'Tabulado', tolerancePercent: 10 });
    fixture.componentRef.setInput('highlightOutside', true);
    fixture.componentRef.setInput('consecutiveAlert', 3);
    fixture.componentRef.setInput('referenceLines', [{ value: 120, label: 'Límite' }]);
    fixture.detectChanges();
    TestBed.tick();
    const root = fixture.nativeElement as HTMLElement;
    expect(root.querySelector('path.kc-line__band')).not.toBeNull();
    expect(root.querySelectorAll('circle.kc-point--outside')).toHaveLength(5);
    expect(root.querySelectorAll('path.kc-line__alert')).toHaveLength(1);
    expect(root.querySelectorAll('line.kc-reference')).toHaveLength(1);
    expect(reports.at(-1)).toEqual([1, 2, 3, 5, 7]);
    root.querySelectorAll('circle.kc-point')[0].dispatchEvent(new FocusEvent('focus'));
    fixture.detectChanges();
    expect(root.querySelector('.kc-tooltip')?.textContent).toContain('Banda');
  });
});
