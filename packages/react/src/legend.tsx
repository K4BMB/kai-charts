import type { RenderLegendItem } from './templates';
import type { LegendAlign, LegendItem, LegendMarker, LegendFormatFn } from 'kai-charts-core';

export interface LegendProps {
  items: readonly LegendItem[];
  /** When false the items are plain, disabled buttons (no toggling). */
  interactive?: boolean;
  /** Called with the index of the clicked item so the chart can toggle that series. */
  onToggle?: (index: number) => void;
  /** `top` puts the margin under the legend (it sits above the plot). */
  position?: 'top' | 'bottom';
  align?: LegendAlign;
  marker?: LegendMarker;
  /** Consumer text of each item (`legendFormat` of the chart). */
  format?: LegendFormatFn;
  /** `renderLegendItem` of the host chart (swatch and toggle stay). */
  render?: RenderLegendItem;
}

/**
 * Series legend. Same markup as the Angular `kc-legend` so
 * `kai-charts-core/styles/legend.css` serves both renderers.
 */
export function Legend({
  items,
  interactive = true,
  onToggle,
  position = 'bottom',
  align = 'center',
  marker = 'square',
  format,
  render,
}: LegendProps) {
  let className = 'kc-legend';
  if (position === 'top') className += ' kc-legend--top';
  if (align !== 'center') className += ` kc-legend--${align}`;
  if (marker !== 'square') className += ` kc-legend--marker-${marker}`;
  return (
    <ul className={className} data-kc-part="legend">
      {items.map((item, index) => (
        <li key={index}>
          <button
            type="button"
            data-kc-part="legend-item"
            className={item.hidden ? 'kc-legend__item kc-legend__item--hidden' : 'kc-legend__item'}
            aria-pressed={interactive && !item.info ? !item.hidden : undefined}
            disabled={!interactive || item.info}
            onClick={() => onToggle?.(index)}
          >
            <span
              data-kc-part="legend-marker"
              className={
                item.shape
                  ? `kc-legend__swatch kc-legend__swatch--${item.shape}`
                  : 'kc-legend__swatch'
              }
              style={{ background: item.color }}
              aria-hidden="true"
            />
            {render ? render(item, index) : <span>{format ? format(item, index) : item.name}</span>}
          </button>
        </li>
      ))}
    </ul>
  );
}
