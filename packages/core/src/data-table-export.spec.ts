import { describe, expect, it } from 'vitest';
import {
  dataTableCsv,
  dataTableExportEvent,
  resolveStickyColumns,
  stickyColumnOffsets,
  type DataTableColumn,
  type DataTableRow,
} from './data-table.js';

const COLUMNS: DataTableColumn[] = [
  { key: 'oficina', header: 'Oficina', wrap: true, maxWidth: '9rem' },
  { key: 'recibidas', header: 'Recibidas', type: 'number' },
  { key: 'masivo', header: 'Masivo', type: 'number' },
  { key: 'ciudadano', header: 'Ciudadano', type: 'number' },
  { key: 'enSala', header: 'En la Sala', type: 'number' },
  { key: 'finalizadas', header: 'Finalizadas', type: 'number' },
  { key: 'avance', header: 'Avance', type: 'percent', decimals: 1 },
];
const SAMPLE: DataTableRow = {
  oficina: 'Unidad de Registro Civil Hospital Central de Ejemplo',
  recibidas: 1000,
  masivo: 900,
  ciudadano: 100,
  enSala: 400,
  finalizadas: 600,
  avance: 60.5,
};
const QUOTED: DataTableRow = { ...SAMPLE, oficina: 'Unidad "Centro"; Sede 2', recibidas: 10 };

describe('CSV for Excel in Spanish (excel-es)', () => {
  it('criterion 1: BOM-free body, `;` and `,` and no thousands separators', () => {
    const csv = dataTableCsv(COLUMNS, [SAMPLE], null, 'es-VE', { preset: 'excel-es' });
    expect(csv.split('\r\n')[0]).toBe(
      'Oficina;Recibidas;Masivo;Ciudadano;En la Sala;Finalizadas;Avance',
    );
    expect(csv.split('\r\n')[1]).toBe(
      'Unidad de Registro Civil Hospital Central de Ejemplo;1000;900;100;400;600;60,5',
    );
    expect(csv.endsWith('\r\n')).toBe(true);
  });

  it('criterion 2: quotes, doubled quotes and the delimiter inside a text', () => {
    const csv = dataTableCsv(COLUMNS, [QUOTED], null, 'es-VE', { preset: 'excel-es' });
    expect(csv.split('\r\n')[1].startsWith('"Unidad ""Centro""; Sede 2";10;')).toBe(true);
  });

  it('criterion 3: every page, in the table order', () => {
    const rows = Array.from({ length: 60 }, (_, i) => ({
      ...SAMPLE,
      oficina: `Oficina ${i + 1}`,
      recibidas: i,
    }));
    const csv = dataTableCsv(COLUMNS, rows, { key: 'recibidas', direction: 'desc' }, 'es-VE', {
      preset: 'excel-es',
    });
    const body = csv.trimEnd().split('\r\n').slice(1);
    expect(body).toHaveLength(60);
    expect(body[0].startsWith('Oficina 60;59;')).toBe(true);
  });

  it('separate delimiter and decimal; tab-separated', () => {
    const csv = dataTableCsv(COLUMNS, [SAMPLE], null, 'es-VE', { delimiter: '\t', decimal: ',' });
    expect(csv.split('\r\n')[1].split('\t')).toHaveLength(7);
    expect(csv.split('\r\n')[1].endsWith('\t60,5')).toBe(true);
  });

  it('criterion 6: without options the CSV is the 0.15 one, byte for byte', () => {
    const csv = dataTableCsv(COLUMNS, [SAMPLE, QUOTED], null, 'es-VE');
    expect(csv).toBe(
      'Oficina,Recibidas,Masivo,Ciudadano,En la Sala,Finalizadas,Avance\r\n' +
        'Unidad de Registro Civil Hospital Central de Ejemplo,1000,900,100,400,600,60.5\r\n' +
        '"Unidad ""Centro""; Sede 2",10,900,100,400,600,60.5\r\n',
    );
  });

  it('criterion 4: the export event carries every row in the visible order', () => {
    const event = dataTableExportEvent(
      COLUMNS,
      [QUOTED, SAMPLE],
      { key: 'recibidas', direction: 'desc' },
      'es-VE',
    );
    expect(event.rows.map((r) => r['recibidas'])).toEqual([1000, 10]);
    expect(event.sort).toEqual({ key: 'recibidas', direction: 'desc' });
    expect(event.search).toBe('');
    expect(event.columns).toBe(COLUMNS);
  });
});

describe('fixed columns', () => {
  it('clamps the count to the columns', () => {
    expect(resolveStickyColumns(undefined, 7)).toBe(0);
    expect(resolveStickyColumns(1, 7)).toBe(1);
    expect(resolveStickyColumns(9, 7)).toBe(7);
    expect(resolveStickyColumns(-2, 7)).toBe(0);
    expect(resolveStickyColumns(1.8, 7)).toBe(1);
  });

  it('offsets come from the measured widths', () => {
    expect(stickyColumnOffsets([144.5, 80])).toEqual({ lefts: [0, 144.5], width: 224.5 });
    expect(stickyColumnOffsets([])).toEqual({ lefts: [], width: 0 });
  });
});
