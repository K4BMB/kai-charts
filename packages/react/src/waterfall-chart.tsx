import {
  useCallback,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type KeyboardEvent,
} from 'react';
import {
  computeWaterfallLayout,
  createValueFormatter,
  waterfallTooltip,
  type ChartSeries,
  type ChartValue,
  type TooltipState,
  type ValueFormat,
  type WaterfallColors,
  type WaterfallOrientation,
  type WaterfallStepKind,
  type WaterfallStepView,
  type TooltipTheme,
  type TooltipRowsFn,
} from 'kai-charts-core';
import { ChartState } from './chart-state';
import { ChartTable } from './chart-table';
import { CategoryTick } from './category-tick';
import { useKaiChartsConfig, useThemedStyle } from './config';
import { Tooltip } from './tooltip';
import { useContainerWidth } from './use-container-width';
import type { RenderEmpty, RenderTooltip } from './templates';

/** Payload of `onStepClick`. */
export interface WaterfallStepEvent {
  index: number;
  category: string;
  value: number | null;
  cumulative: number | null;
  kind: WaterfallStepKind;
}

export interface WaterfallChartProps {
  /** One label per step. */
  categories?: readonly string[];
  /** One value per step: positive goes up, negative goes down, `null` = no data (never 0). */
  data?: readonly ChartValue[];
  /** Steps drawn from zero with the total color (default: the first and the last). */
  totalIndexes?: readonly number[];
  /** Chart height in px. Width always follows the container. */
  height?: number;
  /**
   * `vertical` (default): one column per step. `horizontal`: one row per step from top to
   * bottom with the full step names at the left, for long names (give it ~32 px per step).
   */
  orientation?: WaterfallOrientation;
  /** Print each value (signed for intermediate steps) at the end of its bar. */
  showValues?: boolean;
  /** ISO 4217 code: values and ticks use the `Intl` currency format in whole units. */
  currency?: string | null;
  /** `Intl.NumberFormat` options or a custom `(value) => string`, used without `currency`. */
  valueFormat?: ValueFormat;
  /** Format of the value-axis ticks only (default: the value format), e.g. compact amounts. */
  axisFormat?: ValueFormat;
  /** Colors of the rising, falling and total steps (default: the sign and series tokens). */
  colors?: WaterfallColors;
  /** Name of the value in the tooltip and the mirror table. */
  valueName?: string;
  /** Text of a step without data. */
  missingText?: string;
  /** Render the steps and the running total as an accessible table below the chart. */
  showTable?: boolean;
  /** Replace the chart by a skeleton with `aria-busy`. */
  loading?: boolean;
  /** Accessible name of the chart; also used as the table caption. */
  label?: string;
  /** Empty-state text (defaults to the provider config). */
  emptyText?: string;
  /** Locale for `Intl` formatting (defaults to the provider config, `es-VE`). */
  locale?: string;
  /** Called on click, Enter or Space over a bar. */
  onStepClick?: (event: WaterfallStepEvent) => void;
  /** Extra classes for the root element (which always carries `kc-chart kc-waterfall-chart`). */
  /** Tooltip look: `dark` (default) or `light`; defaults to the theme's `tooltipTheme`. */
  tooltipTheme?: TooltipTheme;
  /** Consumer hook over the tooltip rows (`{ title, rows }` → rows), same look as the library's. */
  tooltipRows?: TooltipRowsFn;
  /** Replaces the empty placeholder text (the box and role stay). */
  renderEmpty?: RenderEmpty;
  /** The body of the tooltip (box, position and `aria-hidden` stay). */
  renderTooltip?: RenderTooltip;
  className?: string;
  style?: CSSProperties;
}

const NO_CATEGORIES: readonly string[] = [];
const NO_DATA: readonly ChartValue[] = [];
/** Header of the running-total column of the mirror table. */

/**
 * Waterfall (bridge) chart: how a starting amount turns into a result step by step. Totals
 * (by default the first and the last step) stand on the axis; every other step floats from
 * the running total, going up when positive and down when negative, joined by connectors.
 * A `null` step is drawn as a focusable "sin dato" label, never as 0. The geometry comes from
 * `computeWaterfallLayout` of `kai-charts-core`; same DOM as the Angular `kc-waterfall-chart`.
 *
 * ```tsx
 * <WaterfallChart categories={['Ingreso', 'Socio', 'Combustible', 'Peajes', 'Utilidad']}
 *   data={[1000, -300, -60, -10, 630]} currency="USD" label="Resultado del viaje" />
 * ```
 */
export function WaterfallChart({
  categories = NO_CATEGORIES,
  data = NO_DATA,
  totalIndexes,
  height = 280,
  orientation = 'vertical',
  showValues = true,
  currency = null,
  valueFormat,
  axisFormat,
  colors,
  valueName: valueNameProp,
  missingText: missingTextProp,
  showTable = false,
  loading = false,
  label = '',
  emptyText,
  locale,
  onStepClick,
  tooltipTheme: tooltipThemeProp,
  tooltipRows,
  renderEmpty,
  renderTooltip,
  className,
  style: styleProp,
}: WaterfallChartProps) {
  const style = useThemedStyle(styleProp);
  const config = useKaiChartsConfig();
  const tooltipTheme = tooltipThemeProp ?? config.theme.tooltipTheme ?? 'dark';
  const valueName = valueNameProp ?? config.texts.valueHeader;
  const missingText = missingTextProp ?? config.texts.missingText;
  const rootRef = useRef<HTMLDivElement>(null);
  const width = useContainerWidth(rootRef, 600);
  const [tooltip, setTooltip] = useState<TooltipState | null>(null);

  const resolvedLocale = locale ?? config.locale;
  const formatter = useMemo(
    () =>
      createValueFormatter(
        resolvedLocale,
        currency
          ? { style: 'currency', currency, minimumFractionDigits: 0, maximumFractionDigits: 0 }
          : valueFormat,
      ),
    [resolvedLocale, currency, valueFormat],
  );
  const axisFormatter = useMemo(
    () => (axisFormat === undefined ? undefined : createValueFormatter(resolvedLocale, axisFormat)),
    [resolvedLocale, axisFormat],
  );
  const layout = useMemo(
    () =>
      computeWaterfallLayout({
        cumulativeText: config.texts.cumulativeHeader,
        width,
        height,
        orientation,
        categories,
        data,
        totalIndexes,
        format: formatter,
        axisFormat: axisFormatter,
        showValues,
        colors,
        missingText,
      }),
    [
      width,
      height,
      orientation,
      categories,
      data,
      totalIndexes,
      formatter,
      axisFormatter,
      showValues,
      colors,
      missingText,
      config.texts.cumulativeHeader,
    ],
  );
  const bars = useMemo(() => layout.steps.filter((step) => step.kind !== 'missing'), [layout]);
  /** Steps by key, so a missing label finds its step. */
  const stepByKey = useMemo(() => new Map(layout.steps.map((step) => [step.key, step])), [layout]);
  /** Mirror table: the value and the running total of each step (`null` for missing ones). */
  const tableSeries = useMemo<ChartSeries[]>(
    () => [
      { name: valueName, data: [...data] },
      {
        name: config.texts.cumulativeHeader,
        data: layout.steps.map((step) => (step.kind === 'missing' ? null : step.cumulative)),
      },
    ],
    [valueName, data, layout],
  );

  const hideTooltip = useCallback(() => setTooltip(null), []);
  /** Above the bar (vertical), at its end (horizontal) or at the `sin dato` of a missing step. */
  const showTooltip = (step: WaterfallStepView) =>
    setTooltip(waterfallTooltip(layout, step, valueName, config.texts.cumulativeHeader));
  const activate = (step: WaterfallStepView, event?: KeyboardEvent<SVGPathElement>) => {
    event?.preventDefault();
    onStepClick?.({
      index: step.index,
      category: step.category,
      value: step.value,
      cumulative: step.cumulative,
      kind: step.kind,
    });
  };
  const onBarKeyDown = (step: WaterfallStepView, event: KeyboardEvent<SVGPathElement>) => {
    if (event.key === 'Enter' || event.key === ' ') activate(step, event);
  };

  const rootClass = className
    ? `kc-chart kc-waterfall-chart ${className}`
    : 'kc-chart kc-waterfall-chart';
  const empty =
    categories.length === 0 || data.every((value) => value === null || value === undefined);

  let content;
  if (loading) {
    content = <ChartState kind="loading" height={height} text={config.loadingText} />;
  } else if (empty) {
    content = (
      <ChartState
        kind="empty"
        renderEmpty={renderEmpty}
        height={height}
        text={emptyText ?? config.emptyText}
      />
    );
  } else {
    content = (
      <>
        <div data-kc-part="plot" className="kc-plot">
          <svg
            className="kc-svg"
            viewBox={`0 0 ${layout.width} ${layout.height}`}
            height={layout.height}
            width="100%"
            role="group"
            aria-label={label || undefined}
            onMouseLeave={hideTooltip}
          >
            {layout.gridLines.map((g) => (
              <line
                key={g.key}
                data-kc-part="grid-line"
                className="kc-grid"
                x1={g.x1}
                y1={g.y1}
                x2={g.x2}
                y2={g.y2}
              />
            ))}
            {layout.valueTicks.map((t) => (
              <text
                key={t.key}
                data-kc-part="axis-label"
                className="kc-tick"
                x={t.x}
                y={t.y}
                textAnchor={t.anchor}
              >
                {t.label}
              </text>
            ))}
            {layout.categoryTicks.map((t) => (
              <CategoryTick key={t.key} tick={t} />
            ))}
            <line
              data-kc-part="axis-line"
              className="kc-axis"
              x1={layout.axisLine.x1}
              y1={layout.axisLine.y1}
              x2={layout.axisLine.x2}
              y2={layout.axisLine.y2}
            />
            {layout.connectors.map((c) => (
              <line
                key={c.key}
                data-kc-part="connector"
                className={
                  c.gap
                    ? 'kc-waterfall__connector kc-waterfall__connector--gap'
                    : 'kc-waterfall__connector'
                }
                x1={c.x1}
                y1={c.y1}
                x2={c.x2}
                y2={c.y2}
              />
            ))}
            {bars.map((step) => (
              <path
                key={step.key}
                data-kc-part="bar"
                className={`kc-waterfall__bar kc-waterfall__bar--${step.kind}`}
                d={step.d}
                style={{ fill: step.color }}
                role="img"
                tabIndex={0}
                aria-label={step.ariaLabel}
                data-index={step.index}
                onMouseEnter={() => showTooltip(step)}
                onFocus={() => showTooltip(step)}
                onBlur={hideTooltip}
                onClick={() => activate(step)}
                onKeyDown={(event) => onBarKeyDown(step, event)}
              />
            ))}
            {layout.missingLabels.map((m) => {
              const step = stepByKey.get(m.key);
              if (!step) return null;
              return (
                <text
                  key={m.key}
                  data-kc-part="missing"
                  className="kc-waterfall__missing"
                  x={m.x}
                  y={m.y}
                  textAnchor={m.anchor}
                  role="img"
                  tabIndex={0}
                  aria-label={step.ariaLabel}
                  onMouseEnter={() => showTooltip(step)}
                  onFocus={() => showTooltip(step)}
                  onBlur={hideTooltip}
                >
                  {m.text}
                </text>
              );
            })}
            {layout.valueLabels.map((v) => (
              <text
                key={v.key}
                data-kc-part="value-label"
                className="kc-value"
                x={v.x}
                y={v.y}
                textAnchor={v.anchor}
              >
                {v.text}
              </text>
            ))}
          </svg>
          <Tooltip state={tooltip} theme={tooltipTheme} rows={tooltipRows} render={renderTooltip} />
        </div>
        {showTable && (
          <ChartTable
            categories={categories}
            series={tableSeries}
            format={formatter}
            caption={label}
            categoryHeader={config.categoryHeader}
          />
        )}
      </>
    );
  }

  return (
    <div ref={rootRef} className={rootClass} style={style}>
      {content}
    </div>
  );
}
