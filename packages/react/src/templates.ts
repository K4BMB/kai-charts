import type { ReactNode } from 'react';
import type { LegendItem, TooltipState } from 'kai-charts-core';

/**
 * Render props (R13.3): the consumer puts its own content in defined places; the component keeps
 * the position, size, focus, keyboard, roles and the mirror table. Same places as the Angular
 * `kc*` template directives.
 */

/** `renderCell={{ key: (value, row, column, index) => … }}` on the tables. */
export type RenderCell<T = unknown, C = unknown> = (
  value: unknown,
  row: T,
  column: C | undefined,
  index: number,
) => ReactNode;

/** `renderHeader={{ key: (text, column, index) => … }}` on the tables. */
export type RenderHeader<C = unknown> = (
  text: string,
  column: C | undefined,
  index: number,
) => ReactNode;

/** `renderEmpty={(text) => …}`: replaces the empty placeholder text (the box and role stay). */
export type RenderEmpty = (text: string) => ReactNode;

/** `renderTooltip={(state) => …}`: the body of the tooltip (box, position and `aria-hidden` stay). */
export type RenderTooltip = (state: TooltipState) => ReactNode;

/** `renderLegendItem={(item, index) => …}`: the content of each legend button (swatch stays). */
export type RenderLegendItem = (item: LegendItem, index: number) => ReactNode;

/** `renderCenter={(text, label, value) => …}`: the center of the ring and gauge charts. */
export type RenderCenter = (text: string, label: string, value: number | null) => ReactNode;

/**
 * True when the event started on an interactive element strictly inside the row that handles it
 * (`event.currentTarget`): a button or link of a render prop keeps its own click.
 */
export function fromInteractiveTemplate(event: {
  target: EventTarget | null;
  currentTarget: EventTarget | null;
}): boolean {
  const target = event.target as Element | null;
  const row = event.currentTarget as Element | null;
  if (!target || !row || target === row) return false;
  const interactive = target.closest('a, button, input, select, textarea, [tabindex]');
  return !!interactive && interactive !== row && row.contains(interactive);
}
