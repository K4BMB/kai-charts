import {
  CNE_MUNICIPALITY_CODES,
  CNE_STATE_CODES,
  INE_MUNICIPALITY_CODES,
  cleanRegionName,
  regionFromCode,
} from './region-codes.js';
import { STATE_MAPS, hasStateMap, loadStateMap } from './state-map.js';
import { normalizeRegionId, resolveRegionId } from './venezuela-map.js';

/** State names as electoral-registry style catalogs write them (prefixes, abbreviations). */
const CATALOG_STATES: [string, string][] = [
  ['DTTO. CAPITAL', 'VE-A'],
  ['DTTO. FEDERAL', 'VE-A'],
  ['EDO. AMAZONAS', 'VE-Z'],
  ['EDO. ANZOATEGUI', 'VE-B'],
  ['EDO. APURE', 'VE-C'],
  ['EDO. ARAGUA', 'VE-D'],
  ['EDO. BARINAS', 'VE-E'],
  ['EDO. BOLIVAR', 'VE-F'],
  ['EDO. CARABOBO', 'VE-G'],
  ['EDO. COJEDES', 'VE-H'],
  ['EDO. DELTA AMAC', 'VE-Y'],
  ['EDO. FALCON', 'VE-I'],
  ['EDO. GUARICO', 'VE-J'],
  ['EDO. LA GUAIRA', 'VE-X'],
  ['EDO. LARA', 'VE-K'],
  ['EDO. MERIDA', 'VE-L'],
  ['EDO. MIRANDA', 'VE-M'],
  ['EDO. MONAGAS', 'VE-N'],
  ['EDO. PORTUGUESA', 'VE-P'],
  ['EDO. SUCRE', 'VE-R'],
  ['EDO. TACHIRA', 'VE-S'],
  ['EDO. TRUJILLO', 'VE-T'],
  ['EDO. VARGAS', 'VE-X'],
  ['EDO. YARACUY', 'VE-U'],
  ['EDO. ZULIA', 'VE-V'],
  ['EDO.NVA.ESPARTA', 'VE-O'],
];

describe('catalog names', () => {
  it('resolves the 26 catalog state names with prefixes and abbreviations (acceptance 1)', () => {
    for (const [name, id] of CATALOG_STATES) {
      expect(normalizeRegionId(name), name).toBe(id);
      expect(hasStateMap(name), name).toBe(true);
    }
    expect(normalizeRegionId('Estado Miranda')).toBe('VE-M');
    expect(normalizeRegionId('ESTADO NVA ESPARTA')).toBe('VE-O');
  });

  it('resolves municipality names with prefixes, abbreviations, initials and truncations', async () => {
    const miranda = await loadStateMap('EDO. MIRANDA');
    expect(miranda.id).toBe('VE-M');
    expect(resolveRegionId(miranda, 'MP. BARUTA')).toBe('baruta');
    expect(resolveRegionId(miranda, 'MP. LOS SALIAS')).toBe('los-salias');
    const cases: [string, string, string][] = [
      ['VE-A', 'MP. BLVNO LIBERTADOR', 'libertador'],
      ['VE-B', 'MP.S JUAN CAPISTRANO', 'san-juan-de-capistrano'],
      ['VE-B', 'MP. BOLIVAR', 'simon-bolivar'],
      ['VE-B', 'MP. L/DIEGO BAUTISTA', 'turistico-diego-bautista-urbaneja'],
      ['VE-D', 'MP.OCUMARE D L COSTA', 'ocumare-de-la-costa-de-oro'],
      ['VE-E', 'MP. A JOSE DE SUCRE', 'antonio-jose-de-sucre'],
      ['VE-F', 'MP. ANGOSTURA DEL ORINOCO', 'heres'],
      ['VE-J', 'MP. INFANTE', 'leonardo-infante'],
      ['VE-L', 'MP.OB. RAMOS DE LORA', 'obispo-ramos-de-lora'],
      ['VE-O', 'MP.VILLALBA(I.COCHE)', 'villalba'],
      ['VE-P', 'MP. M.JOSE V DE UNDA', 'monsenor-jose-vicente-de-unda'],
      ['VE-S', 'MP. CAPACHO NUEVO', 'independencia'],
      ['VE-S', 'MP. FCO DE MIRANDA', 'francisco-de-miranda'],
      ['VE-T', 'MP. J.F.MARQUEZ C.', 'jose-felipe-marquez-canizales'],
      ['VE-U', 'MP. ARISTIDES BASTID', 'aristides-bastidas'],
      ['VE-V', 'MP. FRANCISCO J PULG', 'francisco-javier-pulgar'],
      ['VE-X', 'MP. VARGAS', 'vargas'],
    ];
    for (const [state, name, id] of cases) {
      expect(resolveRegionId(await loadStateMap(state), name), `${state} ${name}`).toBe(id);
    }
  });

  it('keeps every existing input working (acceptance 4)', async () => {
    const zulia = await loadStateMap('Zulia');
    expect(resolveRegionId(zulia, 'maracaibo')).toBe('maracaibo');
    expect(resolveRegionId(zulia, 'J. E. Lossada')).toBe('jesus-enrique-lossada');
    expect(resolveRegionId(zulia, '2313')).toBe('maracaibo');
    expect(normalizeRegionId('La Guaira')).toBe('VE-X');
    expect(normalizeRegionId('Dependencias Federales')).toBe('VE-W');
    expect(normalizeRegionId('VE-ZR')).toBe('VE-GE');
  });

  it('returns undefined on ambiguity or unknown input: it never guesses (acceptance 5)', async () => {
    // `M` is the prefix of Mérida, Miranda and Monagas, all one word long.
    expect(normalizeRegionId('EDO. M')).toBeUndefined();
    expect(normalizeRegionId('Narnia')).toBeUndefined();
    expect(normalizeRegionId('EDO.')).toBeUndefined();
    // Numbers are codes, never word prefixes: CNE 13 (Miranda) is not INE 13 (Lara).
    expect(normalizeRegionId('13')).toBeUndefined();
    const miranda = await loadStateMap('VE-M');
    // Two municipalities start with `P` (Páez, Paz Castillo, Pedro Gual, Plaza…).
    expect(resolveRegionId(miranda, 'MP. P')).toBeUndefined();
    // Parish names are not municipality names.
    expect(resolveRegionId(miranda, 'PQ. EL CAFETAL')).toBeUndefined();
  });
});

describe('regionFromCode', () => {
  it('maps CNE and INE state codes; the schemes never mix', () => {
    expect(regionFromCode('13', 'cne')).toEqual({
      level: 'state',
      stateId: 'VE-M',
      regionId: 'VE-M',
    });
    expect(regionFromCode('13', 'ine')?.stateId).toBe('VE-K');
    expect(regionFromCode(1, 'cne')?.stateId).toBe('VE-A');
    expect(regionFromCode('24', 'cne')?.stateId).toBe('VE-X');
    expect(Object.keys(CNE_STATE_CODES)).toHaveLength(24);
  });

  it('maps CNE municipality codes to their state map, state taken from the code', () => {
    expect(regionFromCode('1316', 'cne')).toEqual({
      level: 'municipality',
      stateId: 'VE-M',
      regionId: 'baruta',
    });
    // Catalogs sometimes hang Vargas under Distrito Capital: the code (24) decides.
    expect(regionFromCode('2401', 'cne')).toEqual({
      level: 'municipality',
      stateId: 'VE-X',
      regionId: 'vargas',
    });
    expect(regionFromCode(101, 'cne')?.regionId).toBe('libertador');
    expect(regionFromCode('2313', 'ine')?.regionId).toBe('maracaibo');
    expect(regionFromCode('1399', 'cne')).toBeUndefined();
    expect(regionFromCode('131601', 'cne')).toBeUndefined(); // parishes: not yet
    expect(regionFromCode('M-13', 'cne')).toBeUndefined();
  });

  it('covers every municipality of every state map with one CNE and one INE code (acceptance 2)', async () => {
    for (const info of STATE_MAPS) {
      const map = await loadStateMap(info.id);
      for (const table of [CNE_MUNICIPALITY_CODES, INE_MUNICIPALITY_CODES]) {
        const scheme = table === CNE_MUNICIPALITY_CODES ? 'cne' : 'ine';
        const ids = Object.keys(table)
          .map((code) => regionFromCode(code, scheme))
          .filter((match) => match?.stateId === info.id)
          .map((match) => match!.regionId);
        // Guayana Esequiba and Dependencias Federales have no municipal division nor code.
        if (info.id === 'VE-GE' || info.id === 'VE-W') continue;
        expect(new Set(ids).size, `${scheme} ${info.id}`).toBe(map.regions.length);
        for (const id of ids) expect(map.regions.some((r) => r.id === id)).toBe(true);
      }
    }
  });

  it('no CNE code resolves to another municipality through resolveRegionId (acceptance 3)', async () => {
    for (const [code, id] of Object.entries(CNE_MUNICIPALITY_CODES)) {
      const map = await loadStateMap(CNE_STATE_CODES[code.slice(0, 2)]);
      const byInput = resolveRegionId(map, code);
      expect(byInput === undefined || byInput === id, code).toBe(true);
    }
  });
});

describe('cleanRegionName', () => {
  it('drops prefixes, regime words and parentheses, expands abbreviations, title case', async () => {
    expect(cleanRegionName('EDO. MIRANDA')).toBe('Miranda');
    expect(cleanRegionName('EDO.NVA.ESPARTA')).toBe('Nueva Esparta');
    expect(cleanRegionName('EDO. DELTA AMAC')).toBe('Delta Amacuro');
    expect(cleanRegionName('DTTO. FEDERAL')).toBe('Distrito Capital');
    expect(cleanRegionName('EDO. VARGAS')).toBe('La Guaira');
    expect(cleanRegionName('EDO. MERIDA')).toBe('Mérida');
    expect(cleanRegionName('MP. BARUTA')).toBe('Baruta');
    expect(cleanRegionName('MP. BLVNO LIBERTADOR')).toBe('Libertador');
    expect(cleanRegionName('MP.VILLALBA(I.COCHE)')).toBe('Villalba');
    expect(cleanRegionName('MP. SAN GERONIMO DE G')).toBe('San Geronimo de G');
    expect(cleanRegionName('PQ. STA ROSALIA', 'parish')).toBe('Santa Rosalia');
    expect(cleanRegionName('C.M. MATURIN', 'parish')).toBe('Maturin');
    expect(cleanRegionName('MP. MIRANDA', 'municipality')).toBe('Miranda');
  });

  it('returns the official name when the state map is given', async () => {
    const barinas = await loadStateMap('EDO. BARINAS');
    expect(cleanRegionName('MP. A JOSE DE SUCRE', 'municipality', barinas)).toBe(
      'Antonio José de Sucre',
    );
  });
});
