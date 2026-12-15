import { numberAttribute } from '@angular/core';

/** Optional numeric input: `undefined`/empty stays unset, anything else goes through Number. */
export function optionalNumber(value: unknown): number | undefined {
  return value == null || value === '' ? undefined : numberAttribute(value);
}
