import { DestroyRef, Signal, inject, signal } from '@angular/core';

/**
 * `true` while the document prints (C20): charts drop the scrollable layout and draw the whole
 * axis as on paper. Uses `beforeprint`/`afterprint` and the `print` media query as a fallback.
 */
export function observePrinting(): Signal<boolean> {
  const printing = signal(false);
  if (typeof window === 'undefined') return printing.asReadonly();
  const destroyRef = inject(DestroyRef);
  const on = () => printing.set(true);
  const off = () => printing.set(false);
  window.addEventListener('beforeprint', on);
  window.addEventListener('afterprint', off);
  const media = typeof window.matchMedia === 'function' ? window.matchMedia('print') : null;
  const onMedia = (e: MediaQueryListEvent) => printing.set(e.matches);
  media?.addEventListener?.('change', onMedia);
  destroyRef.onDestroy(() => {
    window.removeEventListener('beforeprint', on);
    window.removeEventListener('afterprint', off);
    media?.removeEventListener?.('change', onMedia);
  });
  return printing.asReadonly();
}
