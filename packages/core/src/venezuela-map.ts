import { KC_TEXTS } from './texts.js';
import { seriesColor } from './palette.js';
import { round2 } from './text.js';
import { clamp } from './tone.js';
import { ValueFormatter } from './types.js';
import { TooltipRow } from './bar-chart.js';
import { STATE_MAPS } from './data/states/index.js';
import type { MapProjection, MapRegionGeometry, RegionMapGeometry } from './data/map-types.js';
import { VENEZUELA_PROJECTION, VENEZUELA_STATES, VENEZUELA_VIEWBOX } from './data/venezuela.js';

export {
  VENEZUELA_STATES,
  VENEZUELA_VIEWBOX,
  type MapProjection,
  type MapRegionGeometry,
  type RegionMapGeometry,
};

/** The national map: the 26 regions (states) of Venezuela. State maps come from `loadStateMap()`. */
export const VENEZUELA_MAP: RegionMapGeometry = {
  id: 'VE',
  name: 'Venezuela',
  viewBox: VENEZUELA_VIEWBOX,
  projection: VENEZUELA_PROJECTION,
  regions: VENEZUELA_STATES,
};

/** A value for one region. `id` may be an ISO 3166-2 code (`VE-V`) or the state name. */
export interface MapDatum {
  id: string;
  value: number | null | undefined;
  /** Overrides the region name in tooltips and tables. */
  label?: string;
}

/** A point of interest (mobile unit, office…). */
export interface MapMarker {
  id: string;
  lat: number;
  lng: number;
  label?: string;
  value?: number;
  color?: string;
}

export interface MapRegionView extends MapRegionGeometry {
  value: number | null;
  valueText: string;
  hasData: boolean;
  /** Fill opacity 0–1 for regions with data (0 when there is none; 1 with a `colorScale`). */
  opacity: number;
  /** Resolved fill of a region with data when a `colorScale` is set, else `null` (the renderer uses `color` + `opacity`). */
  fill: string | null;
  ariaLabel: string;
  highlighted: boolean;
  /** Projected capital (state capital / municipal seat) in viewBox px, `null` when none. */
  capitalPoint: { name: string; x: number; y: number } | null;
  /** The consumer's own object from `data`, as it came (`undefined` without data). */
  datum?: MapDatum;
}

export interface MapMarkerView {
  id: string;
  x: number;
  y: number;
  label: string;
  valueText: string;
  color: string;
  ariaLabel: string;
}

export interface MapLegend {
  min: number;
  max: number;
  minText: string;
  maxText: string;
  /** False when no region has data yet. */
  visible: boolean;
  /** CSS `linear-gradient(...)` of a continuous `colorScale`, else `null` (the CSS default). */
  gradient: string | null;
  /** One entry per class of a stepped scale (`scaleType` `steps` / `quantile`), else `null`. */
  classes: MapLegendClass[] | null;
}

/** A class of a stepped map scale, for the legend. */
export interface MapLegendClass {
  color: string;
  from: number;
  to: number;
  /** `1.000 – 2.500` (the last class closes with the maximum). */
  label: string;
}

/** Two colors to mix from the lowest to the highest value, or the colors of each class. */
export type MapColorScale = { from: string; to: string } | readonly string[];
/** `linear` (default): one color per value; `steps`: equal ranges; `quantile`: equal counts. */
export type MapScaleType = 'linear' | 'quantile' | 'steps';
/** Where the map legend goes. */
export type MapLegendPosition = 'bottom' | 'top' | 'none';
/** How the region under the pointer is marked: darker fill (default) or an outline. */
export type MapHoverStyle = 'darken' | 'outline';

export interface MapModel {
  regions: MapRegionView[];
  markers: MapMarkerView[];
  legend: MapLegend;
  /** Ids from `data` that matched no region (typos, unsupported names). */
  unmatched: string[];
  /** Regions with data / total regions, e.g. "12 de 26". */
  filled: number;
  /** Regions without data (grey): `total - filled`. */
  empty: number;
  total: number;
  /** Capital of the whole map (the state capital on a state map) in viewBox px, `null` when none. */
  capital: { name: string; x: number; y: number } | null;
}

export interface MapModelOptions {
  highlight?: readonly string[];
  emptyText?: string;
  /** Opacity of the lowest value; the highest is always 1. */
  minOpacity?: number;
  /** Map to join the data with (default: the national map, `VENEZUELA_MAP`). */
  geometry?: RegionMapGeometry;
  /**
   * Real colors from light to intense instead of one color and its opacity: `{ from, to }` are
   * mixed with `color-mix` (any CSS color works), an array gives the color of each class.
   */
  colorScale?: MapColorScale;
  /** How values map to colors (default `linear`, or `steps` when `colorScale` is an array). */
  scaleType?: MapScaleType;
  /** Number of classes of a stepped scale (default: the array length, else 5). */
  steps?: number;
  /** Formats the legend texts (default: the value formatter). */
  legendFormat?: ValueFormatter;
}

/** `from` → `to` at `t` (0–1) as a CSS color, with `color-mix` so any CSS color works. */
export function mixColors(from: string, to: string, t: number): string {
  const pct = Math.round(clamp(t, 0, 1) * 100);
  if (pct <= 0) return from;
  if (pct >= 100) return to;
  return `color-mix(in srgb, ${to} ${pct}%, ${from})`;
}

/** The `steps` colors of a scale: the array itself, or `from` → `to` mixed evenly. */
function scaleColors(scale: MapColorScale, steps: number): string[] {
  if (Array.isArray(scale)) return [...(scale as readonly string[])];
  const { from, to } = scale as { from: string; to: string };
  if (steps <= 1) return [to];
  return Array.from({ length: steps }, (_, i) => mixColors(from, to, i / (steps - 1)));
}

/** Upper bounds of each class: equal ranges (`steps`) or equal counts (`quantile`). */
function classBounds(values: number[], min: number, max: number, k: number, quantile: boolean) {
  if (!quantile) {
    const span = max - min;
    return Array.from({ length: k }, (_, i) => (i === k - 1 ? max : min + (span * (i + 1)) / k));
  }
  const sorted = [...values].sort((a, b) => a - b);
  return Array.from({ length: k }, (_, i) => {
    if (i === k - 1) return max;
    const pos = ((i + 1) / k) * (sorted.length - 1);
    const lo = Math.floor(pos);
    const hi = Math.ceil(pos);
    return sorted[lo] + (sorted[hi] - sorted[lo]) * (pos - lo);
  });
}

/** Lon/lat → viewBox px with the exact parameters used to build a map's geometry. */
export function projectPoint(
  projection: MapProjection,
  lat: number,
  lng: number,
): { x: number; y: number } {
  const { minLng, maxLat, cosMid, scale } = projection;
  return { x: round2((lng - minLng) * cosMid * scale), y: round2((maxLat - lat) * scale) };
}

/** Lon/lat → px on the national map (`projectPoint(VENEZUELA_MAP.projection, …)`). */
export function projectVenezuela(lat: number, lng: number): { x: number; y: number } {
  return projectPoint(VENEZUELA_PROJECTION, lat, lng);
}

const VENEZUELA_ALIASES: Record<string, string> = {
  caracas: 'VE-A',
  'dtto capital': 'VE-A',
  'distrito federal': 'VE-A',
  vargas: 'VE-X',
  'estado vargas': 'VE-X',
  'dependencias federales': 'VE-W',
  'dep federales': 'VE-W',
  esequibo: 'VE-GE',
  'estado guayana esequiba': 'VE-GE',
  'zona en reclamacion': 'VE-GE',
  // Id used by kai-charts < 0.5 for the same region.
  've zr': 'VE-GE',
};

/**
 * Municipalities known in official catalogs by a former name or by their seat, per state map
 * (folded alias → region id). Everything else is reached by the word-prefix match.
 */
const MUNICIPALITY_ALIASES: Readonly<Record<string, Readonly<Record<string, string>>>> = {
  'VE-F': { 'angostura del orinoco': 'heres', angostura: 'heres' },
  'VE-H': { 'ezequiel zamora': 'san-carlos' },
  'VE-J': { 'juan german roscio n': 'juan-german-roscio', 'juan jose rondon': 'las-mercedes' },
  'VE-S': { 'capacho nuevo': 'independencia', 'capacho viejo': 'libertad' },
  'VE-U': { 'coronel jose joaquin veroes': 'veroes', 'jose joaquin veroes': 'veroes' },
};

/** Administrative prefixes and regime words that are never part of a region name. */
const PREFIX_WORDS = new Set([
  'edo',
  'estado',
  'mp',
  'mun',
  'municipio',
  'autonomo',
  'bolivariano',
  'blvno',
  'indigena',
]);

/** Abbreviations that are not a prefix of the word they stand for (`fco` → `francisco`). */
const ABBREVIATIONS: Readonly<Record<string, string>> = {
  dtto: 'distrito',
  nva: 'nueva',
  sta: 'santa',
  sto: 'santo',
  fco: 'francisco',
  gral: 'general',
  cnel: 'coronel',
  mcl: 'mariscal',
  pto: 'puerto',
};

/** Ignored by the word match: articles and the stray `d` / `l` of `D L COSTA`, `L/DIEGO`. */
const STOP_WORDS = new Set(['de', 'del', 'la', 'las', 'los', 'el', 'y', 'd', 'l']);

/** Folded words without prefixes / regime words, abbreviations expanded (articles kept). */
function cleanWords(folded: string): string[] {
  return folded
    .split(' ')
    .filter(Boolean)
    .map((word) => ABBREVIATIONS[word] ?? word)
    .filter((word) => !PREFIX_WORDS.has(word));
}

function matchWords(folded: string): string[] {
  return cleanWords(folded).filter((word) => !STOP_WORDS.has(word));
}

interface RegionLookup {
  exact: Map<string, string>;
  /** Match words of each region's name and short name. */
  words: { id: string; name: string[]; short: string[] }[];
}

/** Per-geometry lookup: folded id, name, short name, code and aliases → region id. */
const LOOKUPS = new WeakMap<RegionMapGeometry, RegionLookup>();

function lookup(geometry: RegionMapGeometry): RegionLookup {
  let table = LOOKUPS.get(geometry);
  if (!table) {
    const exact = new Map<string, string>();
    for (const region of geometry.regions) {
      exact.set(fold(region.id), region.id);
      exact.set(fold(region.name), region.id);
      exact.set(fold(region.short), region.id);
      if (region.code) exact.set(fold(region.code), region.id);
    }
    const aliases =
      geometry === VENEZUELA_MAP ? VENEZUELA_ALIASES : MUNICIPALITY_ALIASES[geometry.id];
    for (const [alias, id] of Object.entries(aliases ?? {})) exact.set(alias, id);
    const words = geometry.regions.map((region) => ({
      id: region.id,
      name: matchWords(fold(region.name)),
      short: matchWords(fold(region.short)),
    }));
    table = { exact, words };
    LOOKUPS.set(geometry, table);
  }
  return table;
}

/** Every input word is the prefix of a candidate word, in the same order (gaps allowed). */
function prefixesInOrder(input: readonly string[], candidate: readonly string[]): boolean {
  let j = 0;
  for (const word of input) {
    while (j < candidate.length && !candidate[j].startsWith(word)) j++;
    if (j === candidate.length) return false;
    j++;
  }
  return true;
}

/**
 * Resolves an id, a name (accent- and case-insensitive), a short name or an official code to
 * the region id of a map: `VE-V` / `Zulia` / `zulia` on the national map, `maracaibo` /
 * `Maracaibo` / `2313` (INE code) on the Zulia map. Also understands the names of official
 * catalogs (electoral registry style): administrative prefixes (`EDO. MIRANDA`, `MP. BARUTA`,
 * `EDO.NVA.ESPARTA`), regime words (`MP. BLVNO LIBERTADOR`), abbreviations and initials
 * (`MP. A JOSE DE SUCRE`, `MP. FCO DE MIRANDA`), surnames and truncations (`MP. INFANTE`,
 * `MP. ARISTIDES BASTID`) and parentheses (`MP.VILLALBA(I.COCHE)`).
 *
 * Deterministic order: exact match → exact match without prefixes, abbreviations expanded
 * (and the alias table) → word-prefix match (every input word, articles aside, is the prefix
 * of a word of the region name, in order). A word match must be unique — or the only one with
 * the same number of words; anything else returns `undefined`: it never guesses. Numeric codes
 * are the geometry's own (INE on state maps); other schemes go through `regionFromCode()`.
 */
export function resolveRegionId(geometry: RegionMapGeometry, input: string): string | undefined {
  const folded = fold(input.replace(/\([^)]*\)/g, ' '));
  if (!folded) return undefined;
  const table = lookup(geometry);
  const exact = table.exact.get(folded) ?? table.exact.get(cleanWords(folded).join(' '));
  if (exact) return exact;
  const words = matchWords(folded);
  if (!words.length || words.every((word) => /^\d+$/.test(word))) return undefined;
  const hits = table.words.filter(
    (region) => prefixesInOrder(words, region.name) || prefixesInOrder(words, region.short),
  );
  if (hits.length === 1) return hits[0].id;
  const sameLength = hits.filter((region) => region.name.length === words.length);
  return sameLength.length === 1 ? sameLength[0].id : undefined;
}

/**
 * Resolves `VE-V`, `ve-v`, `Zulia`, `zulia`, `Dtto. Capital`, `Vargas`… to the region id of
 * the national map (ISO 3166-2 code, or `VE-GE` for Guayana Esequiba).
 */
export function normalizeRegionId(input: string): string | undefined {
  return resolveRegionId(VENEZUELA_MAP, input);
}

/**
 * Text next to the grey swatch of a map legend: it counts the GREY regions (`Sin datos: 19 de 26`).
 * `format` replaces it (`emptyLegendFormat`). Renderers hide the swatch when every region has data.
 */
export function mapEmptyLegendText(
  model: Pick<MapModel, 'empty' | 'total'>,
  emptyText?: string,
  format?: (empty: number, total: number) => string,
): string {
  if (format) return format(model.empty, model.total);
  // An explicit `emptyText` keeps the 0.15 text; otherwise the dictionary (`mapEmpty`) writes it.
  return emptyText !== undefined
    ? `${emptyText}: ${model.empty} de ${model.total}`
    : KC_TEXTS.mapEmpty(model.empty, model.total);
}

/** Joins geometry and data: value per region, opacity scale, markers, capitals and legend. */
export function buildMapModel(
  data: readonly MapDatum[],
  markers: readonly MapMarker[],
  format: ValueFormatter,
  options: MapModelOptions = {},
): MapModel {
  const geometry = options.geometry ?? VENEZUELA_MAP;
  const emptyText = options.emptyText ?? '—';
  const minOpacity = options.minOpacity ?? 0.18;
  const legendFormat = options.legendFormat ?? format;
  const scale = options.colorScale;
  const scaleIsArray = Array.isArray(scale);
  const scaleType: MapScaleType = options.scaleType ?? (scaleIsArray ? 'steps' : 'linear');
  const steps = Math.max(
    1,
    Math.round(options.steps ?? (scaleIsArray ? (scale as readonly string[]).length : 5)),
  );
  const resolve = (input: string) => resolveRegionId(geometry, input);
  const highlight = new Set((options.highlight ?? []).map((h) => resolve(h) ?? h));
  const project = (lat: number, lng: number) => projectPoint(geometry.projection, lat, lng);

  const values = new Map<string, { value: number | null; label?: string; datum: MapDatum }>();
  const unmatched: string[] = [];
  for (const datum of data) {
    const id = resolve(datum.id);
    if (!id) {
      unmatched.push(datum.id);
      continue;
    }
    values.set(id, {
      value: isFinite(datum.value) ? datum.value : null,
      label: datum.label,
      datum,
    });
  }

  const present = [...values.values()].map((v) => v.value).filter(isFinite);
  const min = present.length ? Math.min(...present) : 0;
  const max = present.length ? Math.max(...present) : 0;
  const span = max - min;

  // Color scale: a continuous mix (`linear`) or `steps` classes with their legend.
  let fillOf: ((value: number) => string) | null = null;
  let gradient: string | null = null;
  let classes: MapLegendClass[] | null = null;
  if (scale) {
    if (scaleType === 'linear' && !scaleIsArray) {
      const { from, to } = scale as { from: string; to: string };
      fillOf = (value) => mixColors(from, to, span === 0 ? 1 : (value - min) / span);
      gradient = `linear-gradient(to right, ${from}, ${to})`;
    } else {
      const colors = scaleColors(scale, steps);
      const k = colors.length;
      const bounds = classBounds(present, min, max, k, scaleType === 'quantile');
      fillOf = (value) => {
        let i = bounds.findIndex((bound) => value <= bound);
        if (i < 0) i = k - 1;
        return colors[i];
      };
      classes = colors.map((color, i) => {
        const from = i === 0 ? min : bounds[i - 1];
        const to = bounds[i];
        return {
          color,
          from: round2(from),
          to: round2(to),
          label: `${legendFormat(from)} – ${legendFormat(to)}`,
        };
      });
    }
  }

  const regions: MapRegionView[] = geometry.regions.map((region) => {
    const entry = values.get(region.id);
    const value = entry?.value ?? null;
    const hasData = value !== null;
    const name = entry?.label ?? region.name;
    const valueText = hasData ? format(value) : emptyText;
    const opacity = !hasData
      ? 0
      : span === 0
        ? 1
        : round2(minOpacity + ((value - min) / span) * (1 - minOpacity));
    const fill = hasData && fillOf ? fillOf(value) : null;
    return {
      ...region,
      name,
      value,
      valueText,
      hasData,
      opacity: fill ? 1 : clamp(opacity, 0, 1),
      fill,
      ariaLabel: `${name}: ${valueText}`,
      highlighted: highlight.has(region.id),
      capitalPoint: region.capital
        ? { name: region.capital.name, ...project(region.capital.lat, region.capital.lng) }
        : null,
      ...(entry ? { datum: entry.datum } : {}),
    };
  });

  const markerViews: MapMarkerView[] = markers.map((marker) => {
    const { x, y } = project(marker.lat, marker.lng);
    const label = marker.label ?? marker.id;
    const valueText = marker.value == null ? '' : format(marker.value);
    return {
      id: marker.id,
      x,
      y,
      label,
      valueText,
      color: marker.color ?? seriesColor(0),
      ariaLabel: valueText ? `${label}: ${valueText}` : label,
    };
  });

  return {
    regions,
    markers: markerViews,
    legend: {
      min,
      max,
      minText: legendFormat(min),
      maxText: legendFormat(max),
      visible: present.length > 0,
      gradient,
      classes,
    },
    unmatched,
    filled: regions.filter((r) => r.hasData).length,
    empty: regions.filter((r) => !r.hasData).length,
    total: regions.length,
    capital: geometry.capital
      ? { name: geometry.capital.name, ...project(geometry.capital.lat, geometry.capital.lng) }
      : null,
  };
}

/**
 * Tooltip anchor for a region: its label point in px for a rendered width (`viewBoxWidth` is
 * the width the geometry was built in; the national map's by default).
 */
export function regionAnchor(
  region: MapRegionGeometry,
  renderedWidth: number,
  viewBoxWidth: number = VENEZUELA_VIEWBOX.width,
): { x: number; y: number } {
  const k = renderedWidth / viewBoxWidth;
  return { x: round2(region.labelX * k), y: round2(region.labelY * k) };
}

/**
 * Tooltip placement for an anchor inside the rendered map: sideways near the left/right edges
 * (Zulia, Delta Amacuro) so the bubble stays inside the chart, `top` elsewhere.
 */
export function mapTooltipPlacement(x: number, renderedWidth: number): 'top' | 'right' | 'left' {
  if (x < renderedWidth * 0.2) return 'right';
  if (x > renderedWidth * 0.8) return 'left';
  return 'top';
}

/** States drawn as a single region because they have no official municipal division. */
const NO_MUNICIPAL_DIVISION = new Set(['VE-GE', 'VE-W']);

/**
 * Number of municipalities of a state (`Zulia` → 21, `VE-A` → 1); `undefined` for unknown
 * input and for Guayana Esequiba and Dependencias Federales, which have no municipal division.
 */
export function municipalityCount(state: string): number | undefined {
  const id = normalizeRegionId(state);
  if (!id || NO_MUNICIPAL_DIVISION.has(id)) return undefined;
  return STATE_MAPS.find((s) => s.id === id)?.regions;
}

export interface MapTooltipRowsOptions {
  /** Name of the value row (`Ciudadanos`). */
  valueHeader: string;
  /** Swatch color of the value row (the map fill). */
  color: string;
  /** Name of the capital row; empty string hides it. Default `Capital`. */
  capitalHeader?: string;
  /**
   * Name of the `Municipios = N` row, added on the national map only (states with a municipal
   * division). Omit to leave it out.
   */
  municipalitiesHeader?: string;
  /** Map the region belongs to (default: the national map). */
  geometry?: RegionMapGeometry;
}

/**
 * Tooltip rows of a region, the same in every renderer: `Ciudadanos = 5.260`, then
 * `Capital = Maracaibo` when the region has a capital (state capital on the national map,
 * municipal seat on a state map) and `Municipios = 21` on the national map when asked for.
 */
export function mapTooltipRows(
  region: MapRegionView,
  options: MapTooltipRowsOptions,
): TooltipRow[] {
  const geometry = options.geometry ?? VENEZUELA_MAP;
  const capitalHeader = options.capitalHeader ?? 'Capital';
  const rows: TooltipRow[] = [
    { name: options.valueHeader, value: region.valueText, color: options.color },
  ];
  if (capitalHeader && region.capitalPoint) {
    rows.push({ name: capitalHeader, value: region.capitalPoint.name });
  }
  if (options.municipalitiesHeader && geometry.id === VENEZUELA_MAP.id) {
    const count = municipalityCount(region.id);
    if (count !== undefined)
      rows.push({ name: options.municipalitiesHeader, value: String(count) });
  }
  return rows;
}

function isFinite(value: number | null | undefined): value is number {
  return typeof value === 'number' && Number.isFinite(value);
}

/** Lowercase, no accents, no punctuation: `Dtto. Capital` → `dtto capital`. */
function fold(text: string): string {
  return text
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}
