import { fireEvent, render } from '@testing-library/react';
import type { MapDatum, TooltipRowsContext, TooltipRowsFn } from 'kai-charts-core';
import { BarChart } from './bar-chart';
import { FunnelChart } from './funnel-chart';
import { Heatmap } from './heatmap';
import { LineChart } from './line-chart';
import { RingChart } from './ring-chart';
import { VenezuelaMap } from './venezuela-map';

/** C17 of the contract (v0.21): `tooltipRows` receives the index of what the tooltip shows. */
const WEEKDAYS = ['lun', 'mar', 'mié', 'jue', 'vie', 'lun', 'mar', 'mié', 'jue', 'vie'];
const CREATED = [112, 128, 121, 135, 98, 117, 131, 126, 140, 104];

describe('tooltipRows receives the index (C17)', () => {
  let contexts: TooltipRowsContext[];
  const record: TooltipRowsFn = (context) => {
    contexts.push(context);
    return [...context.rows, { name: 'Posición', value: String((context.index ?? 0) + 1) }];
  };
  beforeEach(() => {
    contexts = [];
  });
  const lastIndex = () => contexts[contexts.length - 1]?.index;

  it('line chart: the sixth point is the second «lun», index 5', () => {
    const { container } = render(
      <LineChart
        categories={WEEKDAYS}
        series={[{ name: 'Trámites creados', data: CREATED }]}
        tooltipRows={record}
      />,
    );
    const points = container.querySelectorAll<SVGCircleElement>('circle.kc-point');
    expect(points).toHaveLength(10);
    fireEvent.focus(points[5]);
    expect(lastIndex()).toBe(5);
    expect(contexts[contexts.length - 1].title).toBe('lun');
    const rows = Array.from(container.querySelectorAll('.kc-tooltip__row'));
    expect(rows[rows.length - 1].textContent).toBe('Posición6');
    fireEvent.focus(points[0]);
    expect(lastIndex()).toBe(0);
  });

  it('bar chart: the category of the bar', () => {
    const { container } = render(
      <BarChart
        categories={['Ene', 'Feb', 'Mar', 'Abr']}
        series={[{ name: 'Actas', data: [10, 20, 30, 40] }]}
        tooltipRows={record}
      />,
    );
    const bars = container.querySelectorAll<SVGPathElement>('path.kc-bar');
    fireEvent.focus(bars[2]);
    expect(lastIndex()).toBe(2);
    expect(contexts[contexts.length - 1].title).toBe('Mar');
  });

  it('ring chart: the index of the item', () => {
    const { container } = render(
      <RingChart
        items={[
          { name: 'Saldo', value: 0.917 },
          { name: 'Emitidas', value: 0.942 },
          { name: 'Recibidas', value: 0.871 },
        ]}
        tooltipRows={record}
      />,
    );
    const rings = container.querySelectorAll<SVGElement>('svg [tabindex="0"]');
    expect(rings).toHaveLength(3);
    fireEvent.focus(rings[1]);
    expect(lastIndex()).toBe(1);
    expect(contexts[contexts.length - 1].title).toBe('Emitidas');
  });

  it('funnel chart: the index of the step', () => {
    const { container } = render(
      <FunnelChart
        steps={[
          { label: 'Recibidas', value: 100 },
          { label: 'Verificadas', value: 80 },
          { label: 'Transcritas', value: 60 },
          { label: 'Entregadas', value: 50 },
        ]}
        tooltipRows={record}
      />,
    );
    const bars = container.querySelectorAll<SVGRectElement>('rect.kc-funnel__bar');
    fireEvent.focus(bars[3]);
    expect(lastIndex()).toBe(3);
    expect(contexts[contexts.length - 1].title).toBe('Entregadas');
  });

  it('annotation flags: the category index of the flag', () => {
    const { container } = render(
      <LineChart
        categories={WEEKDAYS}
        series={[{ name: 'Trámites creados', data: CREATED }]}
        annotations={[{ category: 5, label: 'Feriado' }]}
        tooltipRows={record}
      />,
    );
    fireEvent.focus(container.querySelector<SVGGElement>('g.kc-annotation')!);
    expect(lastIndex()).toBe(5);
  });

  it('heatmap: the column index of the cell', () => {
    const { container } = render(
      <Heatmap
        rows={['Caracas', 'Maracaibo']}
        columns={['lun', 'mar', 'mié']}
        data={[
          [1, 2, 3],
          [4, 5, 6],
        ]}
        tooltipRows={record}
      />,
    );
    fireEvent.focus(
      container.querySelector<HTMLElement>('.kc-heatmap__cell[data-r="1"][data-c="2"]')!,
    );
    expect(lastIndex()).toBe(2);
  });

  it('map: the index of the region datum in data (undefined without one) and of the marker', () => {
    const data: MapDatum[] = [
      { id: 'VE-V', value: 5260 },
      { id: 'VE-M', value: 4940 },
    ];
    const { container } = render(
      <VenezuelaMap
        data={data}
        markers={[
          { id: 'UM-1', lat: 10.6427, lng: -71.6125, label: 'UM-1 · Maracaibo', value: 14 },
          { id: 'UM-2', lat: 10.0678, lng: -69.3467, label: 'UM-2 · Barquisimeto', value: 11 },
        ]}
        tooltipRows={record}
      />,
    );
    const region = (id: string) =>
      container.querySelector<SVGPathElement>(`path.kc-map__region[data-id="${id}"]`)!;
    fireEvent.focus(region('VE-M'));
    expect(lastIndex()).toBe(1);
    fireEvent.focus(region('VE-I'));
    expect(contexts[contexts.length - 1]).toHaveProperty('index', undefined);
    fireEvent.focus(container.querySelectorAll<SVGGElement>('g.kc-map__marker')[1]);
    expect(lastIndex()).toBe(1);
    expect(contexts[contexts.length - 1].title).toBe('UM-2 · Barquisimeto');
  });
});
