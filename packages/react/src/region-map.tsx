import {
  useCallback,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type KeyboardEvent,
} from 'react';
import {
  VENEZUELA_MAP,
  buildMapModel,
  mapEmptyLegendText,
  KC_TEXTS,
  createValueFormatter,
  mapTooltipPlacement,
  mapTooltipRows,
  regionAnchor,
  round2,
  seriesColor,
  type ChartSeries,
  type MapDatum,
  type MapMarker,
  type MapMarkerView,
  type MapRegionView,
  type RegionMapGeometry,
  type TooltipState,
  type ValueFormat,
  type TooltipTheme,
  type MapColorScale,
  type MapHoverStyle,
  type MapLegendPosition,
  type MapScaleType,
  type TooltipRowsFn,
} from 'kai-charts-core';
import { ChartState } from './chart-state';
import { ChartTable } from './chart-table';
import { useKaiChartsConfig, useThemedStyle, withTokens } from './config';
import { Tooltip } from './tooltip';
import { useContainerWidth } from './use-container-width';
import type { RenderEmpty, RenderTooltip } from './templates';

/** Payload of `onRegionClick`. `value` is `null` for a region without data. */
export interface MapRegionClickEvent {
  /** ISO 3166-2 code on the national map (`VE-V`), municipality slug on a state map (`maracaibo`). */
  id: string;
  /** Region name (or the datum `label` when given). */
  name: string;
  value: number | null;
  /** INE municipality code on a state map (`2313`); `undefined` on the national map. */
  code?: string;
  /** The consumer's own object from `data`, with its `id` (`undefined` without data). */
  datum?: MapDatum;
}

/** Props shared by `VenezuelaMap` and `StateMap`. */
export interface RegionMapProps {
  /** One value per region; `id` accepts ids, names (any accents/case) or official codes. */
  data?: readonly MapDatum[];
  /** Points of interest (mobile units, offices) projected from lat/lng. */
  markers?: readonly MapMarker[];
  /** Fill color of the regions with data (default: first palette color). */
  color?: string;
  /** Region ids (or names) drawn with a strong outline. */
  highlight?: string | readonly string[];
  /** With `highlight`, the other regions fade (`kc-dim`, `--kc-dim-opacity`) (C18). */
  dimOthers?: boolean;
  /** Gradient min → max, the empty swatch and `filled/total`. */
  showLegend?: boolean;
  /** Short region names at their label points. */
  showLabels?: boolean;
  /** Mirror table: region · value. */
  showTable?: boolean;
  /**
   * Capital dots: every state capital on the national map, the state capital on a state map.
   * Dots only — the `Capital = …` tooltip row does not depend on it. Default `true`.
   */
  showCapitals?: boolean;
  /** State maps: a small dot on every municipal seat (their names are in the tooltip anyway). */
  showSeats?: boolean;
  /** Name of the `Capital = …` tooltip row; empty string hides the row. Default `Capital`. */
  capitalHeader?: string;
  /** Name of the `Municipios = N` row (national map only); empty string hides it. Default `Municipios`. */
  municipalitiesHeader?: string;
  /** Name of the value in the tooltip and the table column header. */
  valueHeader?: string;
  /** Tooltip/table text for regions without data (defaults to the provider config). */
  emptyText?: string;
  /** Text of the grey legend swatch (default `Sin datos: 19 de 26`, the regions WITHOUT data). */
  emptyLegendFormat?: (empty: number, total: number) => string;
  /** Fill opacity of the lowest value; the highest is always 1. */
  minOpacity?: number;
  /** Real colors from light to intense (`{ from, to }`), or the color of each class (array). */
  colorScale?: MapColorScale;
  /** `linear` (default), `steps` (equal ranges) or `quantile` (equal counts). */
  scaleType?: MapScaleType;
  /** Number of classes of a stepped scale (default: the array length, else 5). */
  steps?: number;
  /** Formats the legend texts (default: `valueFormat`). */
  legendFormat?: ValueFormat;
  /** Legend under the map (default), above it, or none (same as `showLegend={false}`). */
  legendPosition?: MapLegendPosition;
  /** Fill of regions without data (`--kc-map-empty`). */
  emptyColor?: string;
  /** Border between regions (`--kc-map-border`; the surface color). */
  borderColor?: string;
  /** Border width in px (`--kc-map-border-width`; 1). */
  borderWidth?: number;
  /** Region under the pointer: darker fill (default) or an outline. */
  hoverStyle?: MapHoverStyle;
  /** Accessible name of the svg; also used as the table caption. */
  label?: string;
  /** Locale for `Intl` formatting (defaults to the provider config, `es-VE`). */
  locale?: string;
  /** `Intl.NumberFormat` options or a custom `(value) => string`. */
  valueFormat?: ValueFormat;
  /** Replace the map by a skeleton with `aria-busy`. */
  loading?: boolean;
  /** Called on click, Enter or Space over a region (`value` is `null` without data). */
  onRegionClick?: (event: MapRegionClickEvent) => void;
  /** Called on click, Enter or Space over a marker, with the original `MapMarker`. */
  onMarkerClick?: (marker: MapMarker) => void;
  /** Extra classes for the root element (which always carries `kc-chart kc-map`). */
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

/** Internal props of the shared renderer: the geometry to draw and how the table names regions. */
export interface RegionMapInternalProps extends RegionMapProps {
  /** Geometry to draw; `null` renders the skeleton (a state chunk still loading). */
  geometry: RegionMapGeometry | null;
  /** Text shown instead of the map (unknown state); `undefined` draws the map. */
  emptyMessage?: string;
  /** Header of the first column of the mirror table (defaults to the provider config). */
  regionHeader?: string;
}

const NO_DATA: readonly MapDatum[] = [];
const NO_MARKERS: readonly MapMarker[] = [];
const NO_HIGHLIGHT: readonly string[] = [];

/**
 * Everything a region map does — data join, draw order, tooltip, capital dots, legend and
 * mirror table — parameterised by the geometry it draws. `VenezuelaMap` (national map) and
 * `StateMap` (one state by municipalities) render this, so their DOM cannot drift apart. Same
 * DOM as the Angular `kc-venezuela-map` / `kc-state-map`.
 */
export function RegionMap({
  geometry,
  emptyMessage,
  regionHeader,
  data = NO_DATA,
  markers = NO_MARKERS,
  color = seriesColor(0),
  highlight = NO_HIGHLIGHT,
  dimOthers = false,
  showLegend = true,
  showLabels = false,
  showTable = false,
  showCapitals = true,
  showSeats = false,
  capitalHeader: capitalHeaderProp,
  municipalitiesHeader: municipalitiesHeaderProp,
  valueHeader: valueHeaderProp,
  emptyText,
  emptyLegendFormat,
  minOpacity = 0.18,
  colorScale,
  scaleType,
  steps,
  legendFormat,
  legendPosition = 'bottom',
  emptyColor,
  borderColor,
  borderWidth,
  hoverStyle = 'darken',
  label = '',
  locale,
  valueFormat,
  loading = false,
  onRegionClick,
  onMarkerClick,
  tooltipTheme: tooltipThemeProp,
  tooltipRows,
  renderEmpty,
  renderTooltip,
  className,
  style: styleProp,
}: RegionMapInternalProps) {
  const style = useThemedStyle(styleProp);
  const config = useKaiChartsConfig();
  const tooltipTheme = tooltipThemeProp ?? config.theme.tooltipTheme ?? 'dark';
  const capitalHeader = capitalHeaderProp ?? config.texts.capitalHeader;
  const municipalitiesHeader = municipalitiesHeaderProp ?? config.texts.municipalitiesHeader;
  const valueHeader = valueHeaderProp ?? config.texts.valueHeader;
  const rootRef = useRef<HTMLDivElement>(null);
  const width = useContainerWidth(rootRef, 600);

  const [tooltip, setTooltip] = useState<TooltipState | null>(null);

  // The geometry to measure against: the loaded one, or the national map's frame meanwhile.
  const frame = geometry ?? VENEZUELA_MAP;
  const isNational = frame.id === VENEZUELA_MAP.id;
  const { width: viewW, height: viewH } = frame.viewBox;

  const resolvedLocale = locale ?? config.locale;
  const resolvedEmptyText = emptyText ?? config.emptyText;
  const formatter = useMemo(
    () => createValueFormatter(resolvedLocale, valueFormat),
    [resolvedLocale, valueFormat],
  );
  const highlightIds = useMemo(
    () => (typeof highlight === 'string' ? [highlight] : highlight),
    [highlight],
  );
  const legendFormatter = useMemo(
    () => (legendFormat ? createValueFormatter(resolvedLocale, legendFormat) : undefined),
    [resolvedLocale, legendFormat],
  );
  const model = useMemo(
    () =>
      buildMapModel(data, markers, formatter, {
        highlight: highlightIds,
        emptyText: resolvedEmptyText,
        minOpacity,
        geometry: frame,
        colorScale,
        scaleType,
        steps,
        legendFormat: legendFormatter,
      }),
    [
      data,
      markers,
      formatter,
      highlightIds,
      resolvedEmptyText,
      minOpacity,
      frame,
      colorScale,
      scaleType,
      steps,
      legendFormatter,
    ],
  );
  // Draw order: regions without data, then with data, then highlighted (outlines stay visible).
  const orderedRegions = useMemo(() => {
    const empty: MapRegionView[] = [];
    const filled: MapRegionView[] = [];
    const highlighted: MapRegionView[] = [];
    for (const region of model.regions) {
      (region.highlighted ? highlighted : region.hasData ? filled : empty).push(region);
    }
    return [...empty, ...filled, ...highlighted];
  }, [model]);
  const tableSeries = useMemo<ChartSeries[]>(
    () => [{ name: valueHeader, data: model.regions.map((region) => region.value) }],
    [model, valueHeader],
  );
  const tableCategories = useMemo(() => model.regions.map((region) => region.name), [model]);
  // Dots on the regions' capitals: state capitals on the national map (`showCapitals`),
  // municipal seats on a state map (`showSeats`); drawn after every region so no path paints
  // over them. The map's own capital (the state capital) comes after the seats.
  const capitals = useMemo(() => {
    const show = isNational ? showCapitals : showSeats;
    return show ? model.regions.filter((region) => region.capitalPoint) : [];
  }, [model, isNational, showCapitals, showSeats]);
  const stateCapital = showCapitals ? model.capital : null;

  const hideTooltip = useCallback(() => setTooltip(null), []);
  /** Index of the region's datum in `data` (`undefined` for a region without data). */
  const datumIndex = (region: MapRegionView): number | undefined => {
    const index = region.datum ? data.indexOf(region.datum) : -1;
    return index >= 0 ? index : undefined;
  };
  const showRegionTooltip = (region: MapRegionView) => {
    const { x, y } = regionAnchor(region, width, viewW);
    setTooltip({
      x,
      y,
      placement: mapTooltipPlacement(x, width),
      title: region.name,
      rows: mapTooltipRows(region, {
        valueHeader,
        color,
        capitalHeader,
        municipalitiesHeader,
        geometry: frame,
      }),
      index: datumIndex(region),
    });
  };
  const showMarkerTooltip = (marker: MapMarkerView, index: number) => {
    const k = width / viewW;
    const x = round2(marker.x * k);
    setTooltip({
      x,
      y: round2(marker.y * k),
      placement: mapTooltipPlacement(x, width),
      title: marker.label,
      rows: [{ name: valueHeader, value: marker.valueText, color: marker.color }],
      index,
    });
  };

  const activateRegion = (region: MapRegionView, event?: KeyboardEvent<SVGPathElement>) => {
    event?.preventDefault();
    onRegionClick?.({
      id: region.id,
      name: region.name,
      value: region.value,
      ...(region.code !== undefined ? { code: region.code } : {}),
      ...(region.datum ? { datum: region.datum } : {}),
    });
  };
  const onRegionKeyDown = (region: MapRegionView, event: KeyboardEvent<SVGPathElement>) => {
    if (event.key === 'Enter' || event.key === ' ') activateRegion(region, event);
  };
  const activateMarker = (index: number, event?: KeyboardEvent<SVGGElement>) => {
    event?.preventDefault();
    const marker = markers[index];
    if (marker) onMarkerClick?.(marker);
  };
  const onMarkerKeyDown = (index: number, event: KeyboardEvent<SVGGElement>) => {
    if (event.key === 'Enter' || event.key === ' ') activateMarker(index, event);
  };

  const regionsClickable = onRegionClick !== undefined;
  const markersClickable = onMarkerClick !== undefined;
  const rootClasses = ['kc-chart', 'kc-map'];
  if (hoverStyle === 'outline') rootClasses.push('kc-map--hover-outline');
  if (legendPosition === 'top') rootClasses.push('kc-map--legend-top');
  if (className) rootClasses.push(className);
  const rootClass = rootClasses.join(' ');
  const rootStyle = withTokens(
    {
      ...style,
      '--kc-map-fill': color,
      '--kc-map-min': `${round2(minOpacity * 100)}%`,
    } as CSSProperties,
    [
      ['--kc-map-empty', emptyColor],
      ['--kc-map-border', borderColor],
      ['--kc-map-border-width', borderWidth],
    ],
  );
  const skeletonHeight = Math.round((width * viewH) / viewW);

  const legendShown = showLegend && legendPosition !== 'none' && model.legend.visible;
  const legend = legendShown ? (
    <div data-kc-part="legend" className="kc-map__legend">
      {model.legend.classes ? (
        model.legend.classes.map((c, i) => (
          <span key={i} className="kc-map__legend-class">
            <i className="kc-map__legend-class-swatch" style={{ background: c.color }} />
            {c.label}
          </span>
        ))
      ) : (
        <>
          <span className="kc-map__legend-min">{model.legend.minText}</span>
          <span
            className="kc-map__legend-bar"
            style={model.legend.gradient ? { background: model.legend.gradient } : undefined}
          />
          <span className="kc-map__legend-max">{model.legend.maxText}</span>
        </>
      )}
      {model.empty > 0 && (
        <span className="kc-map__legend-empty">
          <i className="kc-map__legend-swatch" />
          {mapEmptyLegendText(
            model,
            resolvedEmptyText,
            emptyLegendFormat ??
              (config.texts.mapEmpty === KC_TEXTS.mapEmpty ? undefined : config.texts.mapEmpty),
          )}
        </span>
      )}
    </div>
  ) : null;

  let content;
  if (loading || (!geometry && emptyMessage === undefined)) {
    content = <ChartState kind="loading" height={skeletonHeight} text={config.loadingText} />;
  } else if (emptyMessage !== undefined) {
    content = (
      <ChartState
        kind="empty"
        renderEmpty={renderEmpty}
        height={skeletonHeight}
        text={emptyMessage}
      />
    );
  } else {
    content = (
      <>
        {legendPosition === 'top' && legend}
        <div data-kc-part="plot" className="kc-plot">
          <svg
            className="kc-svg kc-map__svg"
            viewBox={`0 0 ${viewW} ${viewH}`}
            role="group"
            aria-label={label || undefined}
            onMouseLeave={hideTooltip}
          >
            {orderedRegions.map((region) => {
              const classes = ['kc-map__region'];
              if (!region.hasData) classes.push('kc-map__region--empty');
              if (region.highlighted) classes.push('kc-map__region--highlighted');
              if (dimOthers && highlightIds.length > 0 && !region.highlighted)
                classes.push('kc-dim');
              if (regionsClickable) classes.push('kc-map__region--clickable');
              return (
                <path
                  key={region.id}
                  data-kc-part="region"
                  className={classes.join(' ')}
                  d={region.path}
                  style={region.hasData ? { fill: region.fill ?? color } : undefined}
                  fillOpacity={region.hasData ? region.opacity : undefined}
                  role="img"
                  tabIndex={0}
                  aria-label={region.ariaLabel}
                  data-id={region.id}
                  onMouseEnter={() => showRegionTooltip(region)}
                  onFocus={() => showRegionTooltip(region)}
                  onBlur={hideTooltip}
                  onClick={() => activateRegion(region)}
                  onKeyDown={(event) => onRegionKeyDown(region, event)}
                />
              );
            })}
            {showLabels &&
              model.regions.map((region) => (
                <text
                  key={region.id}
                  data-kc-part="region-label"
                  className="kc-map__label"
                  x={region.labelX}
                  y={region.labelY}
                >
                  {region.short}
                </text>
              ))}
            {capitals.map((region) => (
              <circle
                key={region.id}
                data-kc-part="capital"
                className="kc-map__capital"
                cx={region.capitalPoint!.x}
                cy={region.capitalPoint!.y}
                r="3"
                aria-hidden="true"
              />
            ))}
            {stateCapital && (
              <circle
                data-kc-part="capital"
                className="kc-map__capital kc-map__capital--state"
                cx={stateCapital.x}
                cy={stateCapital.y}
                r="3"
                aria-hidden="true"
              />
            )}
            {model.markers.map((marker, index) => (
              <g
                key={marker.id}
                data-kc-part="marker"
                className={
                  markersClickable ? 'kc-map__marker kc-map__marker--clickable' : 'kc-map__marker'
                }
                transform={`translate(${marker.x} ${marker.y})`}
                style={{ '--kc-marker-color': marker.color } as CSSProperties}
                role="img"
                tabIndex={0}
                aria-label={marker.ariaLabel}
                onMouseEnter={() => showMarkerTooltip(marker, index)}
                onFocus={() => showMarkerTooltip(marker, index)}
                onBlur={hideTooltip}
                onClick={() => activateMarker(index)}
                onKeyDown={(event) => onMarkerKeyDown(index, event)}
              >
                <circle className="kc-map__marker-halo" r="9" />
                <circle className="kc-map__marker-dot" r="4.5" />
              </g>
            ))}
          </svg>
          <Tooltip state={tooltip} theme={tooltipTheme} rows={tooltipRows} render={renderTooltip} />
        </div>
        {legendPosition !== 'top' && legend}
        {showTable && (
          <ChartTable
            categories={tableCategories}
            series={tableSeries}
            format={formatter}
            caption={label}
            categoryHeader={regionHeader ?? config.categoryHeader}
            emptyText={resolvedEmptyText}
          />
        )}
      </>
    );
  }

  return (
    <div ref={rootRef} className={rootClass} style={rootStyle}>
      {content}
    </div>
  );
}
