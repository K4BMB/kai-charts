import { TestBed } from '@angular/core/testing';
import { FunnelStep, RingItem, TooltipRowsContext, TooltipRowsFn } from 'kai-charts-core';
import { KcBarChart } from './bar-chart/bar-chart';
import { KcFunnelChart } from './funnel-chart/funnel-chart';
import { KcLineChart } from './line-chart/line-chart';
import { KcRingChart } from './ring-chart/ring-chart';

const WEEKDAYS_2W = 'lun mar mié jue vie lun mar mié jue vie'.split(' ');

describe('tooltipRows receives the index (C17)', () => {
  let contexts: TooltipRowsContext[];
  const record: TooltipRowsFn = (context) => {
    contexts.push(context);
    return context.rows;
  };
  const last = () => contexts.at(-1)!;

  beforeEach(async () => {
    contexts = [];
    await TestBed.configureTestingModule({
      imports: [KcLineChart, KcBarChart, KcRingChart, KcFunnelChart],
    }).compileComponents();
  });

  const focus = (el: Element, detect: () => void) => {
    el.dispatchEvent(new FocusEvent('focus'));
    detect();
  };

  it('tells apart the two «lun» of a line chart by their index', () => {
    const fixture = TestBed.createComponent(KcLineChart);
    fixture.componentRef.setInput('categories', WEEKDAYS_2W);
    fixture.componentRef.setInput('series', [
      { name: 'Trámites creados', data: [112, 128, 121, 135, 98, 117, 131, 126, 140, 104] },
    ]);
    fixture.componentRef.setInput('tooltipRows', record);
    fixture.detectChanges();
    const points = (fixture.nativeElement as HTMLElement).querySelectorAll('circle.kc-point');
    focus(points[5], () => fixture.detectChanges());
    expect(last().title).toBe('lun');
    expect(last().index).toBe(5);
    focus(points[0], () => fixture.detectChanges());
    expect(last().title).toBe('lun');
    expect(last().index).toBe(0);
  });

  it('gives the category of a bar', () => {
    const fixture = TestBed.createComponent(KcBarChart);
    fixture.componentRef.setInput('categories', ['Ene', 'Feb', 'Mar']);
    fixture.componentRef.setInput('series', [{ name: 'Viajes', data: [4, 7, 5] }]);
    fixture.componentRef.setInput('tooltipRows', record);
    fixture.detectChanges();
    const bars = (fixture.nativeElement as HTMLElement).querySelectorAll('.kc-bar');
    expect(bars).toHaveLength(3);
    focus(bars[2], () => fixture.detectChanges());
    expect(last().title).toBe('Mar');
    expect(last().index).toBe(2);
  });

  it('gives the index of the ring in items', () => {
    const items: RingItem[] = [
      { name: 'Saldo', value: 0.917 },
      { name: 'Emitidas', value: 0.942 },
      { name: 'Recibidas', value: 0.871 },
    ];
    const fixture = TestBed.createComponent(KcRingChart);
    fixture.componentRef.setInput('items', items);
    fixture.componentRef.setInput('tooltipRows', record);
    fixture.detectChanges();
    const arcs = (fixture.nativeElement as HTMLElement).querySelectorAll('circle.kc-ring__arc');
    expect(arcs).toHaveLength(3);
    const seen: (number | undefined)[] = [];
    arcs.forEach((arc) => {
      focus(arc, () => fixture.detectChanges());
      expect(last().index).toBe(items.findIndex((item) => item.name === last().title));
      seen.push(last().index);
    });
    expect([...seen].sort()).toEqual([0, 1, 2]);
  });

  it('gives the step index of the funnel', () => {
    const steps: FunnelStep[] = [
      { label: 'Recibidas', value: 1000 },
      { label: 'Verificadas', value: 800 },
      { label: 'Finalizadas', value: 600 },
    ];
    const fixture = TestBed.createComponent(KcFunnelChart);
    fixture.componentRef.setInput('steps', steps);
    fixture.componentRef.setInput('tooltipRows', record);
    fixture.detectChanges();
    const bars = (fixture.nativeElement as HTMLElement).querySelectorAll('rect.kc-funnel__bar');
    expect(bars).toHaveLength(3);
    focus(bars[1], () => fixture.detectChanges());
    expect(last().title).toBe('Verificadas');
    expect(last().index).toBe(1);
  });
});
