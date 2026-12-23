import {
  useCallback,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type KeyboardEvent,
} from 'react';
import {
  computeFunnelLayout,
  createValueFormatter,
  funnelTooltipRows,
  type ChartSeries,
  type FunnelAlign,
  type FunnelStep,
  type FunnelStepView,
  type TooltipState,
  type ValueFormat,
  type ValueFormatter,
  type TooltipTheme,
  type TooltipRowsFn,
} from 'kai-charts-core';
import { ChartState } from './chart-state';
import { ChartTable } from './chart-table';
import { useKaiChartsConfig, useThemedStyle } from './config';
import { Tooltip } from './tooltip';
import { useContainerWidth } from './use-container-width';
import { useFontSizes } from './use-font-sizes';
import type { RenderEmpty, RenderTooltip } from './templates';

export interface FunnelChartProps {
  /** Steps in order. */
  steps?: readonly FunnelStep[];
  /** `center`: a funnel shape; `start`: bars aligned to the left. */
  align?: FunnelAlign;
  /** Share of the first step in each label and the change between steps. */
  showConversion?: boolean;
  /** Bar thickness in px. The height follows the number of steps. */
  barHeight?: number;
  /** `Intl.NumberFormat` options or a custom `(value) => string`. */
  valueFormat?: ValueFormat;
  /** Format of the shares (default `{ style: 'percent', maximumFractionDigits: 1 }`). */
  percentFormat?: ValueFormat;
  /** Name of the value in the tooltip and the table. */
  valueName?: string;
  /** Header of the step column of the table. */
  stepHeader?: string;
  /** Text of a step without data. */
  missingText?: string;
  /** Render the steps as an accessible table below the chart. */
  showTable?: boolean;
  /**
   * Print-safe labels (R5): the step texts carry `.kc-funnel__label--svg` (text color with a
   * halo of the surface, `paint-order: stroke`) so a serialized `<svg>` keeps them legible.
   */
  printable?: boolean;
  /** Replace the chart by a skeleton with `aria-busy`. */
  loading?: boolean;
  /** Accessible name of the chart; also used as the table caption. */
  label?: string;
  /** Empty-state text (defaults to the provider config). */
  emptyText?: string;
  /** Locale for `Intl` formatting (defaults to the provider config, `es-VE`). */
  locale?: string;
  /** Called on click, Enter or Space over a step, with the original step and its index. */
  onStepClick?: (step: FunnelStep, index: number) => void;
  /** Extra classes for the root element (which always carries `kc-chart kc-funnel-chart`). */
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

const NO_STEPS: readonly FunnelStep[] = [];
const PERCENT: Intl.NumberFormatOptions = { style: 'percent', maximumFractionDigits: 1 };

/**
 * Funnel chart: how many reach each step of a process. One bar per step, its width
 * proportional to the largest value, labelled `Step · value · % of the first`; between two
 * steps, the change from the previous one (a loss in red, a rise in green: values may go up
 * when records skip steps). Zero draws a minimal bar; `null` reads `sin dato`. The geometry
 * comes from `computeFunnelLayout` of `kai-charts-core`; same DOM as the Angular
 * `kc-funnel-chart`.
 *
 * ```tsx
 * <FunnelChart steps={[{ label: 'Recibidas', value: 100000 }, { label: 'Finalizadas', value: 58000 }]}
 *   label="Actas por etapa" onStepClick={(step) => open(step)} />
 * ```
 */
export function FunnelChart({
  steps = NO_STEPS,
  align = 'center',
  showConversion = true,
  barHeight = 30,
  valueFormat,
  percentFormat,
  valueName: valueNameProp,
  stepHeader: stepHeaderProp,
  missingText: missingTextProp,
  showTable = false,
  printable = false,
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
}: FunnelChartProps) {
  const style = useThemedStyle(styleProp);
  const config = useKaiChartsConfig();
  const tooltipTheme = tooltipThemeProp ?? config.theme.tooltipTheme ?? 'dark';
  const valueName = valueNameProp ?? config.texts.valueHeader;
  const stepHeader = stepHeaderProp ?? config.texts.stepHeader;
  const missingText = missingTextProp ?? config.texts.missingText;
  const rootRef = useRef<HTMLDivElement>(null);
  const width = useContainerWidth(rootRef, 600);
  /** Font size as drawn (theme tokens included), measured after each render. */
  const fonts = useFontSizes(rootRef);
  const [tooltip, setTooltip] = useState<TooltipState | null>(null);

  const resolvedLocale = locale ?? config.locale;
  const formatter = useMemo(
    () => createValueFormatter(resolvedLocale, valueFormat),
    [resolvedLocale, valueFormat],
  );
  const percentFormatter = useMemo(
    () => createValueFormatter(resolvedLocale, percentFormat ?? PERCENT),
    [resolvedLocale, percentFormat],
  );
  const layout = useMemo(
    () =>
      computeFunnelLayout({
        texts: config.texts,
        width,
        fontSize: fonts.tick,
        steps,
        align,
        showConversion,
        format: formatter,
        percentFormat: percentFormatter,
        missingText,
        barHeight,
      }),
    [
      width,
      fonts.tick,
      steps,
      align,
      showConversion,
      formatter,
      percentFormatter,
      missingText,
      barHeight,
      config.texts,
    ],
  );
  /** Mirror table: value, share of the first step and of the previous one. */
  const tableCategories = useMemo(() => steps.map((step) => step.label), [steps]);
  const tableSeries = useMemo<ChartSeries[]>(
    () => [
      { name: valueName, data: layout.steps.map((v) => v.value) },
      { name: config.texts.fromStartHeader, data: layout.steps.map((v) => v.fromStart) },
      { name: config.texts.fromPreviousHeader, data: layout.steps.map((v) => v.fromPrevious) },
    ],
    [valueName, layout],
  );
  const tableFormats = useMemo<(ValueFormatter | undefined)[]>(
    () => [undefined, percentFormatter, percentFormatter],
    [percentFormatter],
  );

  const hideTooltip = useCallback(() => setTooltip(null), []);
  const showTooltip = (view: FunnelStepView) =>
    setTooltip({
      x: view.missing ? view.textX : view.x + view.w / 2,
      y: view.missing ? view.textY - 8 : view.y,
      placement: 'top',
      title: view.step.label,
      rows: funnelTooltipRows(view, valueName, config.texts),
      index: view.index,
    });
  const activate = (view: FunnelStepView, event?: KeyboardEvent<SVGElement>) => {
    event?.preventDefault();
    onStepClick?.(view.step, view.index);
  };
  const onKeyDown = (view: FunnelStepView, event: KeyboardEvent<SVGElement>) => {
    if (event.key === 'Enter' || event.key === ' ') activate(view, event);
  };
  /** Shared props of a focusable step (bar or `sin dato` text). */
  const stepProps = (view: FunnelStepView) => ({
    role: 'img',
    tabIndex: 0,
    'aria-label': view.ariaLabel,
    'data-index': view.index,
    onMouseEnter: () => showTooltip(view),
    onFocus: () => showTooltip(view),
    onBlur: hideTooltip,
    onClick: () => activate(view),
    onKeyDown: (event: KeyboardEvent<SVGElement>) => onKeyDown(view, event),
  });

  const rootClass = className
    ? `kc-chart kc-funnel-chart ${className}`
    : 'kc-chart kc-funnel-chart';
  const empty = steps.length === 0 || steps.every((step) => step.value == null);
  const stateHeight = Math.max(160, Math.min(steps.length || 5, 8) * (barHeight + 26));

  let content;
  if (loading) {
    content = <ChartState kind="loading" height={stateHeight} text={config.loadingText} />;
  } else if (empty) {
    content = (
      <ChartState
        kind="empty"
        renderEmpty={renderEmpty}
        height={stateHeight}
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
            {layout.deltas.map((d) => (
              <text
                key={d.key}
                data-kc-part="change"
                className={`kc-funnel__delta kc-funnel__delta--${d.kind}`}
                x={d.x}
                y={d.y}
                textAnchor={d.anchor}
              >
                {d.text}
              </text>
            ))}
            {layout.steps.map((view) =>
              view.missing ? (
                <text
                  key={view.key}
                  data-kc-part="missing"
                  className="kc-funnel__missing"
                  x={view.textX}
                  y={view.textY}
                  textAnchor={view.anchor}
                  {...stepProps(view)}
                >
                  {view.text}
                </text>
              ) : (
                <g key={view.key}>
                  <rect
                    data-kc-part="bar"
                    className="kc-funnel__bar"
                    x={view.x}
                    y={view.y}
                    width={view.w}
                    height={view.h}
                    rx={4}
                    style={{ fill: view.color }}
                    {...stepProps(view)}
                  />
                  <text
                    data-kc-part="step-label"
                    className={
                      (view.inside
                        ? 'kc-funnel__text kc-funnel__text--inside'
                        : 'kc-funnel__text') + (printable ? ' kc-funnel__label--svg' : '')
                    }
                    x={view.textX}
                    y={view.textY}
                    textAnchor={view.anchor}
                  >
                    {view.lines
                      ? view.lines.map((line, i) => (
                          <tspan key={i} x={view.textX} dy={i === 0 ? 0 : '1.2em'}>
                            {line}
                          </tspan>
                        ))
                      : view.text}
                  </text>
                </g>
              ),
            )}
          </svg>
          <Tooltip state={tooltip} theme={tooltipTheme} rows={tooltipRows} render={renderTooltip} />
        </div>
        {showTable && (
          <ChartTable
            categories={tableCategories}
            series={tableSeries}
            format={formatter}
            formats={tableFormats}
            caption={label}
            categoryHeader={stepHeader}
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
