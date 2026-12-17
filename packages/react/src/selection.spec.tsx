import { fireEvent, render } from '@testing-library/react';
import { useState } from 'react';
import { BarChart } from './bar-chart';
import { DataTable, type DataTableSelectionChange } from './data-table';
import { RankingList } from './ranking-list';
import { RingChart } from './ring-chart';
import { VenezuelaMap } from './venezuela-map';

const ROWS = Array.from({ length: 6 }, (_, i) => ({
  id: `e${i + 1}`,
  name: `Estación ${i + 1}`,
  pending: (i * 7) % 11,
}));
const COLUMNS = [
  { key: 'name', header: 'Estación' },
  { key: 'pending', header: 'Por transmitir', type: 'number' as const },
];

function TableHost({ log }: { log: DataTableSelectionChange[] }) {
  const [selected, setSelected] = useState<string | null>(null);
  return (
    <DataTable
      columns={COLUMNS}
      rows={ROWS}
      selectedKey={selected}
      sortable
      onSelectionChange={(e) => {
        log.push(e);
        setSelected(e.key);
      }}
    />
  );
}

function ChartsHost({ out }: { out: Record<string, number | null> }) {
  const [bar, setBar] = useState<number | null>(null);
  const [rank, setRank] = useState<number | null>(null);
  const [ring, setRing] = useState<number | null>(null);
  out.bar = bar;
  out.rank = rank;
  out.ring = ring;
  return (
    <>
      <div id="bars">
        <BarChart
          categories={['A', 'B', 'C']}
          series={[{ name: 'S', data: [1, 2, 3] }]}
          selectedIndex={bar}
          onSelectedIndexChange={setBar}
        />
      </div>
      <div id="ranking">
        <RankingList
          items={[
            { label: 'Zulia', value: 30 },
            { label: 'Lara', value: 50 },
            { label: 'Mérida', value: 10 },
          ]}
          selectedIndex={rank}
          onSelectedIndexChange={setRank}
        />
      </div>
      <div id="rings">
        <RingChart
          items={[
            { name: 'Masivo', value: 60 },
            { name: 'Ciudadano', value: 40 },
          ]}
          selectedIndex={ring}
          onSelectedIndexChange={setRing}
        />
      </div>
    </>
  );
}

describe('visible selection and cross filter (C18)', () => {
  it('table: click selects, second click drops, Esc drops, kept after sorting; aria-description', () => {
    const log: DataTableSelectionChange[] = [];
    const { container } = render(<TableHost log={log} />);
    const rows = () => container.querySelectorAll<HTMLElement>('[data-kc-part="row"]');
    fireEvent.click(rows()[2]);
    expect(log.at(-1)).toEqual({ key: 'e3', row: ROWS[2], keys: ['e3'], rows: [ROWS[2]] });
    expect(rows()[2].getAttribute('aria-selected')).toBe('true');
    expect(rows()[2].getAttribute('aria-description')).toBe('Fila elegida');
    fireEvent.click(container.querySelectorAll('[data-kc-part="sort-button"]')[1]);
    const marked = container.querySelector('[aria-selected="true"]')!;
    expect(marked.getAttribute('data-key')).toBe('e3');
    fireEvent.click(marked);
    expect(log.at(-1)).toEqual({ key: null, row: null, keys: [], rows: [] });
    expect(container.querySelector('[aria-selected="true"]')).toBeNull();
    fireEvent.click(rows()[0]);
    expect(container.querySelector('[aria-selected="true"]')).not.toBeNull();
    fireEvent.keyDown(rows()[0], { key: 'Escape' });
    expect(container.querySelector('[aria-selected="true"]')).toBeNull();
  });

  it('bars, ranking and rings: selectedIndex dims the others; click toggles; Esc clears', () => {
    const out: Record<string, number | null> = {};
    const { container } = render(<ChartsHost out={out} />);
    const bars = () => container.querySelectorAll('#bars [data-kc-part="bar"]');
    fireEvent.click(bars()[1]);
    expect(out.bar).toBe(1);
    expect(container.querySelectorAll('#bars [data-kc-part="bar"].kc-dim')).toHaveLength(2);
    expect(bars()[1].classList.contains('kc-dim')).toBe(false);
    fireEvent.click(bars()[1]);
    expect(out.bar).toBeNull();
    expect(container.querySelectorAll('#bars .kc-dim')).toHaveLength(0);

    const items = () => container.querySelectorAll<HTMLElement>('#ranking [data-kc-part="item"]');
    fireEvent.click(items()[0]); // sorted desc: Lara (input index 1)
    expect(out.rank).toBe(1);
    expect(container.querySelectorAll('#ranking .kc-dim')).toHaveLength(2);
    expect(items()[0].classList.contains('kc-dim')).toBe(false);
    fireEvent.keyDown(items()[0], { key: 'Escape' });
    expect(out.rank).toBeNull();

    fireEvent.click(container.querySelectorAll('#rings [data-kc-part="arc"]')[0]);
    expect(out.ring).toBe(0);
    expect(container.querySelectorAll('#rings [data-kc-part="arc"].kc-dim')).toHaveLength(1);
    expect(container.querySelectorAll('#rings [data-kc-part="legend-item"].kc-dim')).toHaveLength(
      1,
    );
  });

  it('map: dimOthers fades the regions that are not highlighted', () => {
    const { container } = render(
      <VenezuelaMap
        data={[
          { id: 'VE-V', value: 10 },
          { id: 'VE-M', value: 20 },
          { id: 'VE-A', value: 5 },
        ]}
        highlight="Zulia"
        dimOthers
      />,
    );
    const regions = Array.from(container.querySelectorAll('[data-kc-part="region"]'));
    expect(regions.filter((r) => r.classList.contains('kc-dim'))).toHaveLength(regions.length - 1);
    expect(
      container.querySelector('.kc-map__region--highlighted')!.classList.contains('kc-dim'),
    ).toBe(false);
  });
});
