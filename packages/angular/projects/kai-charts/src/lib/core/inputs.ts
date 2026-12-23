import { numberAttribute } from '@angular/core';
import type { LabelRotation } from 'kai-charts-core';

/** Optional numeric input: `undefined`/empty stays unset, anything else goes through Number. */
export function optionalNumber(value: unknown): number | undefined {
  return value == null || value === '' ? undefined : numberAttribute(value);
}

/** `labelRotation` (R2): `'auto'`, `0`, `35` or `45`, also as attribute strings; anything else = `'auto'`. */
export function labelRotationAttr(value: unknown): LabelRotation {
  if (value === 0 || value === '0') return 0;
  if (value === 35 || value === '35') return 35;
  if (value === 45 || value === '45') return 45;
  return 'auto';
}
