import {
  CNE_MUNICIPALITY_CODES,
  CNE_STATE_CODES,
  INE_MUNICIPALITY_CODES,
  INE_STATE_CODES,
} from './data/region-codes.js';
import type { RegionMapGeometry } from './data/map-types.js';
import { VENEZUELA_MAP, normalizeRegionId, resolveRegionId } from './venezuela-map.js';

export { CNE_MUNICIPALITY_CODES, CNE_STATE_CODES, INE_MUNICIPALITY_CODES, INE_STATE_CODES };

/** Administrative level of a region name or code. */
export type RegionLevel = 'state' | 'municipality' | 'parish';

/** Numbering of an official code: `cne` (electoral registry) or `ine` (statistics institute). */
export type RegionCodeScheme = 'cne' | 'ine';

export interface RegionCodeMatch {
  level: 'state' | 'municipality';
  /** State id on the national map (`VE-M`). */
  stateId: string;
  /** `stateId` for a state; the municipality id on that state's map (`baruta`) otherwise. */
  regionId: string;
}

/**
 * Resolves an official numeric code to map ids — `'13'` (CNE) → Miranda, `'1316'` (CNE) →
 * Baruta, `'1503'` (INE) → Baruta. The scheme is explicit because the two numberings collide
 * (`13` is Miranda for the CNE and Lara for the INE). Accepts strings or numbers; a leading zero
 * lost by a numeric column is restored (`101` → `0101`). The municipality's state comes from
 * the code itself, never from a parent record. Unknown codes and other lengths (parishes) →
 * `undefined`.
 */
export function regionFromCode(
  code: string | number,
  scheme: RegionCodeScheme,
): RegionCodeMatch | undefined {
  let digits = String(code).trim();
  if (!/^\d+$/.test(digits)) return undefined;
  if (digits.length % 2 === 1) digits = `0${digits}`;
  const states = scheme === 'cne' ? CNE_STATE_CODES : INE_STATE_CODES;
  const stateId = states[digits.slice(0, 2)];
  if (!stateId) return undefined;
  if (digits.length === 2) return { level: 'state', stateId, regionId: stateId };
  if (digits.length !== 4) return undefined;
  const regionId = (scheme === 'cne' ? CNE_MUNICIPALITY_CODES : INE_MUNICIPALITY_CODES)[digits];
  return regionId ? { level: 'municipality', stateId, regionId } : undefined;
}

const DISPLAY_PREFIXES = new Set(['edo', 'estado', 'mp', 'mun', 'municipio', 'pq', 'parroquia']);
const DISPLAY_REGIME = new Set([
  'autonomo',
  'autónomo',
  'bolivariano',
  'blvno',
  'indigena',
  'indígena',
]);
const DISPLAY_ABBREVIATIONS: Readonly<Record<string, string>> = {
  dtto: 'distrito',
  nva: 'nueva',
  sta: 'santa',
  sto: 'santo',
  fco: 'francisco',
  gral: 'general',
  cnel: 'coronel',
  mcl: 'mariscal',
  mons: 'monseñor',
  ob: 'obispo',
  penin: 'península',
  pto: 'puerto',
};
const LOWERCASE = new Set(['de', 'del', 'la', 'las', 'los', 'el', 'y']);

/**
 * Display name of a region as written in an official catalog: no administrative prefix
 * (`EDO.`, `MP.`, `PQ.`, `C.M.`), no regime word (`BLVNO`, `AUTONOMO`), no parentheses,
 * abbreviations expanded and title case — `MP. BLVNO LIBERTADOR` → `Libertador`. States resolve
 * to their official name (`EDO.NVA.ESPARTA` → `Nueva Esparta`, `DTTO. FEDERAL` → `Distrito
 * Capital`, `EDO. VARGAS` → `La Guaira`). Pass the state `geometry` to get a municipality's
 * official name (`MP. A JOSE DE SUCRE` → `Antonio José de Sucre` on the Barinas map).
 */
export function cleanRegionName(
  input: string,
  level?: RegionLevel,
  geometry?: RegionMapGeometry,
): string {
  if (geometry) {
    const id = resolveRegionId(geometry, input);
    const region = id ? geometry.regions.find((r) => r.id === id) : undefined;
    if (region) return region.name;
  }
  const words = input
    .replace(/\([^)]*\)/g, ' ')
    .replace(/^\s*c\s*\.?\s*m\s*\.\s*/i, ' ')
    .split(/[^\p{L}\p{N}]+/u)
    .filter(Boolean);
  const isState = level === 'state' || (!level && /^(edo|estado|dtto)$/i.test(words[0] ?? ''));
  if (isState) {
    const id = normalizeRegionId(input);
    const state = id ? VENEZUELA_MAP.regions.find((r) => r.id === id) : undefined;
    if (state) return state.name;
  }
  while (words.length > 1 && DISPLAY_PREFIXES.has(words[0].toLowerCase())) words.shift();
  const named = words.filter((word) => !DISPLAY_REGIME.has(word.toLowerCase()));
  return (named.length ? named : words)
    .map((word) => DISPLAY_ABBREVIATIONS[word.toLowerCase()] ?? word.toLowerCase())
    .map((word, i) =>
      i > 0 && LOWERCASE.has(word) ? word : word.charAt(0).toUpperCase() + word.slice(1),
    )
    .join(' ');
}
