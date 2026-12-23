import type { LabelRotation } from 'kai-charts-react';

/** Choices of the legend fields shared by the bar and line sandboxes. */
export const LEGEND_POSITIONS = [
  { value: 'bottom', label: 'Abajo' },
  { value: 'top', label: 'Arriba' },
  { value: 'none', label: 'Sin leyenda' },
] as const;

export const LEGEND_ALIGNS = [
  { value: 'center', label: 'Centrada' },
  { value: 'start', label: 'Al inicio' },
  { value: 'end', label: 'Al final' },
] as const;

export const LEGEND_MARKERS = [
  { value: 'square', label: 'Cuadrado' },
  { value: 'circle', label: 'Círculo' },
  { value: 'line', label: 'Línea' },
] as const;

/** `labelRotation` (R2) of the bar and line sandboxes, as select options. */
export const LABEL_ROTATIONS = [
  { value: 'auto', label: 'Automática (gira si no caben)' },
  { value: '0', label: 'Sin girar (dos líneas o una de cada N)' },
  { value: '35', label: '35°' },
  { value: '45', label: '45°' },
] as const;
export type LabelRotationOption = (typeof LABEL_ROTATIONS)[number]['value'];

/** The select value as the `labelRotation` prop (`undefined` for the default). */
export function labelRotationOf(option: LabelRotationOption): LabelRotation | undefined {
  if (option === 'auto') return undefined;
  return Number(option) as LabelRotation;
}
