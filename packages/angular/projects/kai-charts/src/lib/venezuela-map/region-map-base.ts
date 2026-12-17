import {
  Directive,
  Signal,
  booleanAttribute,
  computed,
  inject,
  input,
  numberAttribute,
  output,
  signal,
  contentChild,
} from '@angular/core';
import {
  ChartSeries,
  MapDatum,
  MapMarker,
  MapMarkerView,
  MapRegionView,
  RegionMapGeometry,
  TooltipState,
  VENEZUELA_MAP,
  ValueFormat,
  buildMapModel,
  createValueFormatter,
  mapEmptyLegendText,
  KC_TEXTS,
  mapTooltipPlacement,
  mapTooltipRows,
  regionAnchor,
  seriesColor,
  type TooltipTheme,
  type MapColorScale,
  type MapHoverStyle,
  type MapLegendPosition,
  type MapScaleType,
  type TooltipRowsFn,
} from 'kai-charts-core';
import { optionalNumberAttribute } from '../core/attributes';
import { KC_CONFIG } from '../core/config';
import { observeWidth } from '../core/resize';
import { KcThemed } from '../core/themed';
import { KcEmptyTpl, KcTooltipTpl } from '../core/templates';

/** Payload of `regionClick`: `value` is `null` for a region without data. */
export interface MapRegionClickEvent {
  /** ISO 3166-2 code on the national map (`VE-V`), municipality slug on a state map (`maracaibo`). */
  id: string;
  name: string;
  value: number | null;
  /** INE municipality code on a state map (`2313`); `undefined` on the national map. */
  code?: string;
  /** The consumer's own object from `data`, with its `id` (`undefined` without data). */
  datum?: MapDatum;
}

/** What the template renders: the skeleton, an empty message or the map itself. */
export type RegionMapView = 'loading' | 'empty' | 'map';

/**
 * Everything a region map does — inputs, outputs, data join, tooltip, capital dots, legend and
 * mirror table — parameterised by the geometry it draws: the national map (`KcVenezuelaMap`) or
 * one state by municipalities (`KcStateMap`). Both components extend this class and share one
 * template (`venezuela-map.html`), so their DOM and behaviour cannot drift apart.
 */
@Directive()
export abstract class KcRegionMapBase {
  protected readonly config = inject(KC_CONFIG);
  protected readonly width = observeWidth(600);

  /** Geometry currently drawn; `null` while a state map's chunk is still loading. */
  protected abstract readonly activeGeometry: Signal<RegionMapGeometry | null>;
  /** Text shown instead of the map (unknown state); `null` draws the map. */
  protected abstract readonly emptyMessage: Signal<string | null>;
  /** Header of the first column of the mirror table. */
  protected abstract readonly tableHeader: Signal<string>;

  /** One value per region; `id` accepts ids, names (any accents/case) or official codes. */
  /** `<ng-template kcEmpty>`: replaces the empty placeholder text (R13.3). */
  protected readonly emptyTpl = contentChild(KcEmptyTpl);
  /** `<ng-template kcTooltip let-state>`: the body of the tooltip (R13.3). */
  protected readonly tooltipTpl = contentChild(KcTooltipTpl);
  readonly data = input<readonly MapDatum[]>([]);
  /** Points of interest projected from lat/lng. */
  readonly markers = input<readonly MapMarker[]>([]);
  /** Fill color of the regions with data (defaults to the first palette color). */
  readonly color = input(seriesColor(0));
  /** Ids (or names) drawn with a strong outline. */
  readonly highlight = input<string | readonly string[]>([]);
  /** With `highlight`, the other regions fade (`kc-dim`, `--kc-dim-opacity`) (C18). */
  readonly dimOthers = input(false, { transform: booleanAttribute });
  protected readonly dimming = computed(() => {
    const h = this.highlight();
    return this.dimOthers() && (typeof h === 'string' ? h !== '' : h.length > 0);
  });
  /** Gradient min→max, empty swatch and `filled/total`. */
  readonly showLegend = input(true, { transform: booleanAttribute });
  /** Short region names at their label points. */
  readonly showLabels = input(false, { transform: booleanAttribute });
  /** Mirror table: one row per region. */
  readonly showTable = input(false, { transform: booleanAttribute });
  /**
   * Capital dots: every state capital on the national map, the state capital on a state map.
   * Dots only — the `Capital = …` tooltip row does not depend on it.
   */
  readonly showCapitals = input(true, { transform: booleanAttribute });
  /** State maps: a small dot on every municipal seat (their names are in the tooltip anyway). */
  readonly showSeats = input(false, { transform: booleanAttribute });
  /** Name of the `Capital = …` tooltip row; empty string hides the row. */
  readonly capitalHeader = input(inject(KC_CONFIG).texts.capitalHeader);
  /** Name of the `Municipios = N` tooltip row (national map only); empty string hides it. */
  readonly municipalitiesHeader = input(inject(KC_CONFIG).texts.municipalitiesHeader);
  /** Header of the value column in the table and name of the value tooltip row. */
  readonly valueHeader = input(inject(KC_CONFIG).texts.valueHeader);
  /** Tooltip/table text for regions without data (defaults to the global config). */
  readonly emptyText = input<string | undefined>(undefined);
  /** Text of the grey legend swatch (default `Sin datos: 19 de 26`, the regions WITHOUT data). */
  readonly emptyLegendFormat = input<((empty: number, total: number) => string) | undefined>(
    undefined,
  );
  /** Opacity of the lowest value; the highest is always 1. */
  readonly minOpacity = input(0.18, { transform: numberAttribute });

  /** Real colors from light to intense (`{ from, to }`), or the color of each class (array). */
  readonly colorScale = input<MapColorScale | undefined>(undefined);
  /** `linear` (default), `steps` (equal ranges) or `quantile` (equal counts). */
  readonly scaleType = input<MapScaleType | undefined>(undefined);
  /** Number of classes of a stepped scale (default: the array length, else 5). */
  readonly steps = input<number | undefined, unknown>(undefined, {
    transform: optionalNumberAttribute,
  });
  /** Formats the legend texts (default: `valueFormat`). */
  readonly legendFormat = input<ValueFormat | undefined>(undefined);
  /** Legend under the map (default), above it, or none (same as `showLegend=false`). */
  readonly legendPosition = input<MapLegendPosition>('bottom');
  /** Fill of regions without data (`--kc-map-empty`). */
  readonly emptyColor = input<string | undefined>(undefined);
  /** Border between regions (`--kc-map-border`; the surface color). */
  readonly borderColor = input<string | undefined>(undefined);
  /** Border width in px (`--kc-map-border-width`; 1). */
  readonly borderWidth = input<number | undefined, unknown>(undefined, {
    transform: optionalNumberAttribute,
  });
  /** Region under the pointer: darker fill (default) or an outline. */
  readonly hoverStyle = input<MapHoverStyle>('darken');
  /** Accessible name of the svg; also used as the table caption. */
  readonly label = input('');
  /** Locale for `Intl` formatting (defaults to the global config, `es-VE`). */
  readonly locale = input<string | undefined>(undefined);
  /** `Intl.NumberFormat` options or a custom `(value) => string`. */
  readonly valueFormat = input<ValueFormat | undefined>(undefined);
  readonly loading = input(false, { transform: booleanAttribute });
  /** Tooltip look: `dark` (default) or `light`; defaults to the theme's `tooltipTheme`. */
  readonly tooltipTheme = input<TooltipTheme>(inject(KC_CONFIG).theme.tooltipTheme ?? 'dark');
  /** Consumer hook over the tooltip rows (`{ title, rows }` → rows), same look as the library's. */
  readonly tooltipRows = input<TooltipRowsFn | undefined>(undefined);

  /** Emitted on click, Enter or Space over a region (`value` is `null` without data). */
  readonly regionClick = output<MapRegionClickEvent>();
  /** Emitted on click, Enter or Space over a marker, with the original `MapMarker`. */
  readonly markerClick = output<MapMarker>();

  protected readonly tooltip = signal<TooltipState | null>(null);

  protected readonly formatter = computed(() =>
    createValueFormatter(this.locale() ?? this.config.locale, this.valueFormat()),
  );
  private readonly legendFormatter = computed(() => {
    const format = this.legendFormat();
    return format ? createValueFormatter(this.locale() ?? this.config.locale, format) : undefined;
  });
  private readonly themed = inject(KcThemed);
  /** Value of a token bound from an input (input → the element's own style → theme). */
  protected token(token: string, value: number | string | undefined, unit = ''): string | null {
    return this.themed.token(token, value, unit);
  }
  protected readonly emptyLabel = computed(() => this.emptyText() ?? this.config.emptyText);
  protected readonly loadingText = this.config.loadingText;
  protected readonly minPercent = computed(() => `${Math.round(this.minOpacity() * 100)}%`);

  /** The geometry to measure against: the loaded one, or the national map's frame meanwhile. */
  private readonly frame = computed(() => this.activeGeometry() ?? VENEZUELA_MAP);
  protected readonly isNational = computed(() => this.frame().id === VENEZUELA_MAP.id);
  protected readonly viewBox = computed(() => {
    const { width, height } = this.frame().viewBox;
    return `0 0 ${width} ${height}`;
  });
  protected readonly skeletonHeight = computed(() => {
    const { width, height } = this.frame().viewBox;
    return Math.round((this.width() * height) / width);
  });

  protected readonly view = computed<RegionMapView>(() => {
    if (this.loading()) return 'loading';
    if (this.emptyMessage() !== null) return 'empty';
    return this.activeGeometry() ? 'map' : 'loading';
  });

  private readonly highlightIds = computed<readonly string[]>(() => {
    const value = this.highlight();
    return typeof value === 'string' ? (value ? [value] : []) : value;
  });

  protected readonly model = computed(() =>
    buildMapModel(this.data(), this.markers(), this.formatter(), {
      highlight: this.highlightIds(),
      emptyText: this.emptyLabel(),
      minOpacity: this.minOpacity(),
      geometry: this.frame(),
      colorScale: this.colorScale(),
      scaleType: this.scaleType(),
      steps: this.steps(),
      legendFormat: this.legendFormatter(),
    }),
  );
  protected readonly legendShown = computed(
    () => this.showLegend() && this.legendPosition() !== 'none' && this.model().legend.visible,
  );

  /** Regions without data, with data, highlighted: drawn in that order so outlines stay visible. */
  protected readonly regionGroups = computed<readonly MapRegionView[][]>(() => {
    const regions = this.model().regions;
    return [
      regions.filter((r) => !r.hasData && !r.highlighted),
      regions.filter((r) => r.hasData && !r.highlighted),
      regions.filter((r) => r.highlighted),
    ];
  });

  protected readonly tableCategories = computed(() => this.model().regions.map((r) => r.name));
  protected readonly emptyLegendText = computed(() =>
    mapEmptyLegendText(
      this.model(),
      this.emptyLabel(),
      this.emptyLegendFormat() ??
        (this.config.texts.mapEmpty === KC_TEXTS.mapEmpty ? undefined : this.config.texts.mapEmpty),
    ),
  );
  protected readonly tableSeries = computed<ChartSeries[]>(() => [
    { name: this.valueHeader(), data: this.model().regions.map((r) => r.value) },
  ]);

  /**
   * Dots on the regions' capitals, drawn after every region so no path paints over them: state
   * capitals on the national map (`showCapitals`), municipal seats on a state map (`showSeats`).
   */
  protected readonly capitals = computed(() => {
    const show = this.isNational() ? this.showCapitals() : this.showSeats();
    return show
      ? this.model()
          .regions.filter((r) => r.capitalPoint)
          .map((r) => ({ id: r.id, ...r.capitalPoint! }))
      : [];
  });
  /** The map's own capital (the state capital on a state map), drawn after the seats. */
  protected readonly stateCapital = computed(() =>
    this.showCapitals() ? this.model().capital : null,
  );

  protected showRegionTooltip(region: MapRegionView): void {
    const geometry = this.frame();
    const { x, y } = regionAnchor(region, this.width(), geometry.viewBox.width);
    this.tooltip.set({
      x,
      y,
      placement: mapTooltipPlacement(x, this.width()),
      title: region.name,
      rows: mapTooltipRows(region, {
        valueHeader: this.valueHeader(),
        color: this.color(),
        capitalHeader: this.capitalHeader(),
        municipalitiesHeader: this.municipalitiesHeader(),
        geometry,
      }),
      index: this.datumIndex(region),
    });
  }

  /** Index of the region's datum in `data` (`undefined` when the region has none). */
  private datumIndex(region: MapRegionView): number | undefined {
    const index = region.datum ? this.data().indexOf(region.datum) : -1;
    return index >= 0 ? index : undefined;
  }

  protected showMarkerTooltip(marker: MapMarkerView, index: number): void {
    const k = this.width() / this.frame().viewBox.width;
    const x = Math.round(marker.x * k * 100) / 100;
    this.tooltip.set({
      x,
      y: Math.round(marker.y * k * 100) / 100,
      placement: mapTooltipPlacement(x, this.width()),
      title: marker.label,
      rows: [{ name: this.valueHeader(), value: marker.valueText, color: marker.color }],
      index,
    });
  }

  protected hideTooltip(): void {
    this.tooltip.set(null);
  }

  protected activateRegion(region: MapRegionView, event?: Event): void {
    event?.preventDefault();
    this.regionClick.emit({
      id: region.id,
      name: region.name,
      value: region.value,
      ...(region.code !== undefined ? { code: region.code } : {}),
      ...(region.datum ? { datum: region.datum } : {}),
    });
  }

  protected activateMarker(index: number, event?: Event): void {
    event?.preventDefault();
    const marker = this.markers()[index];
    if (marker) this.markerClick.emit(marker);
  }
}
