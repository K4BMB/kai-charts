import { ValueFormat, ValueFormatter } from './types.js';

/**
 * Drops the minus sign of a negative number that prints as zero (`-0`, `-0,00`, `-0%`, a tiny
 * negative rounded away): no chart, tooltip, table or CSV ever writes «-0».
 */
export function withoutNegativeZero(text: string, value: number): string {
  return value < 0 && !/[1-9]/.test(text) && /0/.test(text) ? text.replace(/[-\u2212]/, '') : text;
}

/**
 * Builds a value formatter. A function is used as is; Intl options are merged over
 * `{ maximumFractionDigits: 2 }` and applied with the given locale. `-0` is formatted as `0`
 * either way.
 */
export function createValueFormatter(locale: string, format?: ValueFormat): ValueFormatter {
  if (typeof format === 'function') return (value) => format(value === 0 ? 0 : value);
  const numberFormat = new Intl.NumberFormat(locale, { maximumFractionDigits: 2, ...format });
  return (value) => {
    const v = value === 0 ? 0 : value;
    return withoutNegativeZero(numberFormat.format(v), v);
  };
}
