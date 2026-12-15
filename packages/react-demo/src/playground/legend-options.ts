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
