import type { RenderTooltip } from './templates';
import {
  applyTooltipRows,
  type TooltipRowsFn,
  type TooltipState,
  type TooltipTheme,
} from 'kai-charts-core';

export interface TooltipProps {
  /** `null` renders nothing. */
  state: TooltipState | null;
  /** `dark` (default) or `light` (surface color with a hairline). */
  theme?: TooltipTheme;
  /** Consumer hook over the rows (`tooltipRows` of the chart). */
  rows?: TooltipRowsFn;
  /** `renderTooltip` of the host chart: replaces title and rows, keeps the box. */
  render?: RenderTooltip;
}

/**
 * Visual tooltip, absolutely positioned inside the chart `.kc-plot`. It is `aria-hidden`:
 * the data point that opens it already carries the same information in its `aria-label`.
 */
export function Tooltip({ state: raw, theme = 'dark', rows, render }: TooltipProps) {
  if (!raw) return null;
  const state = applyTooltipRows(raw, rows);
  const placement =
    state.placement === 'right'
      ? ' kc-tooltip--right'
      : state.placement === 'left'
        ? ' kc-tooltip--left'
        : '';
  const light = theme === 'light' ? ' kc-tooltip--light' : '';
  return (
    <div
      data-kc-part="tooltip"
      className={`kc-tooltip${placement}${light}`}
      style={{ left: `${state.x}px`, top: `${state.y}px` }}
      aria-hidden="true"
    >
      {render ? (
        render(state)
      ) : (
        <>
          <div className="kc-tooltip__title">{state.title}</div>
          {state.rows.map((row, index) => (
            <div
              key={index}
              data-kc-part="tooltip-row"
              className={row.active ? 'kc-tooltip__row kc-tooltip__row--active' : 'kc-tooltip__row'}
            >
              {row.color ? (
                <span className="kc-tooltip__swatch" style={{ background: row.color }} />
              ) : null}
              <span className="kc-tooltip__name">{row.name}</span>
              <span className="kc-tooltip__value">{row.value}</span>
            </div>
          ))}
        </>
      )}
    </div>
  );
}
