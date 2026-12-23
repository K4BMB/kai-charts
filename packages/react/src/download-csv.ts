/**
 * Downloads a CSV through a temporary `<a download>`: BOM-prefixed UTF-8 so Excel reads the
 * accents, `.csv` appended when the name has no extension. Shared by the data table and the
 * alert list. No-op without a `document` (server rendering).
 */
export function downloadCsv(csv: string, fileName: string): void {
  if (typeof document === 'undefined') return;
  const blob = new Blob(['\uFEFF' + csv], { type: 'text/csv;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = /\.csv$/i.test(fileName) ? fileName : `${fileName}.csv`;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}
