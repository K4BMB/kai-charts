import { fireEvent, render } from '@testing-library/react';
import { vi } from 'vitest';
import { BarChart } from './bar-chart';
import { DataTable } from './data-table';
import { GaugeChart } from './gauge-chart';
import { RankingTable } from './ranking-table';
import { RingChart } from './ring-chart';

describe('render props (R13.3)', () => {
  it('renderCell / renderHeader / toolbar render with their context in the data table', () => {
    const onRowClick = vi.fn();
    const opened = vi.fn();
    const { container } = render(
      <DataTable
        columns={[
          { key: 'office', header: 'Oficina' },
          { key: 'total', header: 'Actas', type: 'number' },
        ]}
        rows={[
          { office: 'Chacao', total: 5 },
          { office: 'Baruta', total: 7 },
        ]}
        exportFileName="actas"
        onRowClick={onRowClick}
        renderCell={{
          office: (value, row, _column, index) => (
            <button
              type="button"
              className="detail"
              onClick={() => opened(`${row.office}#${index}`)}
            >
              Ver {String(value)}
            </button>
          ),
        }}
        renderHeader={{
          total: (text, column) => <span className="help">{`${text} (${column?.type})`}</span>,
        }}
        toolbar={
          <button type="button" className="excel">
            Descargar Excel
          </button>
        }
      />,
    );
    const buttons = container.querySelectorAll<HTMLButtonElement>('button.detail');
    expect(Array.from(buttons).map((b) => b.textContent)).toEqual(['Ver Chacao', 'Ver Baruta']);
    expect(container.querySelector('.help')?.textContent).toBe('Actas (number)');
    expect(container.querySelector('[data-kc-part="toolbar"] .excel')?.textContent).toBe(
      'Descargar Excel',
    );
    expect(container.querySelector('[data-kc-part="export-button"]')).not.toBeNull();

    // A click (or Enter) on the button inside the cell does not emit onRowClick; the row does.
    fireEvent.click(buttons[1]);
    expect(opened).toHaveBeenCalledWith('Baruta#1');
    expect(onRowClick).not.toHaveBeenCalled();
    fireEvent.keyDown(buttons[1], { key: 'Enter' });
    expect(onRowClick).not.toHaveBeenCalled();
    const row = container.querySelector<HTMLTableRowElement>('[data-kc-part="row"]')!;
    expect(row.getAttribute('tabindex')).toBe('0');
    fireEvent.click(row);
    expect(onRowClick).toHaveBeenCalledTimes(1);
    fireEvent.keyDown(row, { key: 'Enter' });
    expect(onRowClick).toHaveBeenCalledTimes(2);
  });

  it('renderEmpty replaces the empty text in tables and charts', () => {
    const { container } = render(
      <>
        <DataTable
          columns={[{ key: 'a', header: 'A' }]}
          rows={[]}
          renderEmpty={(text) => <em className="nothing">{text} · Ver todo</em>}
        />
        <BarChart
          categories={[]}
          series={[]}
          renderEmpty={(text) => <span className="nothing-bar">{text}</span>}
        />
      </>,
    );
    expect(
      container.querySelector('.kc-data-table [data-kc-part="empty"] .nothing')?.textContent,
    ).toContain('Ver todo');
    const bar = container.querySelector('.kc-bar-chart [data-kc-part="empty"]')!;
    expect(bar.getAttribute('role')).toBe('status');
    expect(bar.querySelector('.nothing-bar')?.textContent).not.toBe('');
  });

  it('renderCell / renderHeader in the ranking table; the link inside the cell does not emit', () => {
    const onRowClick = vi.fn();
    const { container } = render(
      <RankingTable
        rows={[{ id: 'r1', label: 'Caracas', values: { total: 10 } }]}
        columns={[{ key: 'total', header: 'Total' }]}
        onRowClick={onRowClick}
        renderCell={{
          total: (value, row) => (
            <a href="#" className="link" onClick={(e) => e.preventDefault()}>
              {row.label}: {String(value)}
            </a>
          ),
        }}
        renderHeader={{ total: (text) => <b className="rank-head">{text}!</b> }}
      />,
    );
    expect(container.querySelector('.link')?.textContent).toBe('Caracas: 10');
    expect(container.querySelector('.rank-head')?.textContent).toBe('Total!');
    fireEvent.click(container.querySelector('.link')!);
    expect(onRowClick).not.toHaveBeenCalled();
    fireEvent.click(container.querySelector('[data-kc-part="row"]')!);
    expect(onRowClick).toHaveBeenCalledTimes(1);
  });

  it('renderTooltip keeps the box and position; renderLegendItem keeps the toggle', () => {
    const { container } = render(
      <BarChart
        categories={['Lun']}
        series={[
          { name: 'Masivo', data: [10] },
          { name: 'Ciudadano', data: [2] },
        ]}
        renderTooltip={(state) => (
          <p className="own-tip">{`${state.title} · ${state.rows.length} filas`}</p>
        )}
        renderLegendItem={(item, index) => <i className="own-legend">{`${index}:${item.name}`}</i>}
      />,
    );
    fireEvent.mouseEnter(container.querySelector('.kc-bar')!);
    const tip = container.querySelector<HTMLElement>('.kc-tooltip')!;
    expect(tip.getAttribute('aria-hidden')).toBe('true');
    expect(tip.style.left).not.toBe('');
    expect(tip.querySelector('.own-tip')?.textContent).toBe('Lun · 2 filas');
    expect(tip.querySelector('.kc-tooltip__row')).toBeNull();
    const legend = Array.from(container.querySelectorAll('.kc-legend__item .own-legend')).map(
      (i) => i.textContent,
    );
    expect(legend).toEqual(['0:Masivo', '1:Ciudadano']);
    expect(container.querySelectorAll('.kc-legend__swatch')).toHaveLength(2);
    fireEvent.click(container.querySelector('.kc-legend__item')!);
    expect(container.querySelectorAll('.kc-bar')).toHaveLength(1);
  });

  it('renderCenter replaces the ring and gauge centers', () => {
    const { container } = render(
      <>
        <RingChart
          items={[{ name: 'A', value: 1 }]}
          centerLabel="Saldo"
          centerValue={0.5}
          renderCenter={(text, label) => (
            <strong className="own-center">{`${label}/${text}`}</strong>
          )}
        />
        <GaugeChart
          value={40}
          max={100}
          renderCenter={(text, _label, value) => (
            <strong className="own-gauge">{`${value}→${text}`}</strong>
          )}
        />
      </>,
    );
    expect(container.querySelector('.own-center')?.textContent).toBe('Saldo/50%');
    expect(container.querySelector('.kc-ring-chart [data-kc-part="center-value"]')).toBeNull();
    expect(container.querySelector('.own-gauge')?.textContent).toBe('40→40%');
  });
});
