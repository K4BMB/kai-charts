import { useMemo, useState } from 'react';
import {
  BarChart,
  PERIOD_PRESETS,
  PERIOD_PRESET_LABELS,
  PeriodPicker,
  type PeriodChange,
  type PeriodPreset,
  type PeriodShortcut,
  type PeriodValue,
} from 'kai-charts-react';
import { DEMO_TODAY, JORNADA_SHORTCUT, REPORT_PERIOD_START, kmByPeriod } from '../../sample-data';
import { Check, DateField, NumberField, SelectField } from '../fields';
import { SandboxLayout, type LastEvent } from '../sandbox-layout';
import { DEFAULT_LOCALE, LOCALES, constLine, jsx, literal, snippet } from '../shared';

const WEEK_STARTS = [
  { value: '1', label: 'Lunes' },
  { value: '0', label: 'Domingo' },
] as const;
const LOCALE_OPTIONS = LOCALES.map((locale) => ({ value: locale, label: locale }));

/** Fortnight days stay between 1 and 28 so every month has them. */
const fortnightDay = (value: number | null, fallback: number) =>
  value !== null && value >= 1 && value <= 28 ? Math.round(value) : fallback;

const KM = new Intl.NumberFormat('es-VE');

/**
 * Every preset the picker knows: «Hoy», «Ayer», «Últimos 7 días», the default chips and the
 * rolling ones. Only the default chips start checked.
 */
const ALL_PRESETS: PeriodPreset[] = [
  'today',
  'yesterday',
  'last7',
  ...PERIOD_PRESETS.filter((p) => p !== 'custom'),
  'last30',
  'last90',
  'custom',
];
/** The shortcut of the Vitrina card, as a chip of the app (`customPresets`). */
const JORNADA: PeriodShortcut[] = [JORNADA_SHORTCUT];
const JORNADA_CODE = `const jornada: PeriodShortcut = {
  id: 'jornada',
  label: 'Toda la jornada',
  range: () => ({ from: '2026-11-09', to: '2026-11-18' }),
};`;
const isDefaultPresets = (presets: readonly PeriodPreset[]) =>
  presets.length === PERIOD_PRESETS.length && presets.every((p) => PERIOD_PRESETS.includes(p));

/**
 * Sandbox of `PeriodPicker`: which presets show, the longest range, the first day of the week
 * and of each fortnight, locale; a bar chart of what the period filters (km of the demo trips),
 * the applied value as JSON and `onValueChange`. "Today" is fixed inside the demo data
 * (`DEMO_TODAY`) so every preset lands on days with trips.
 */
export function PeriodSandbox() {
  const [value, setValue] = useState<PeriodValue>(REPORT_PERIOD_START);
  const [preset, setPreset] = useState<PeriodPreset>('month');
  const [shortcut, setShortcut] = useState<string | undefined>(undefined);
  const [jornada, setJornada] = useState(false);
  const [min, setMin] = useState('');
  const [max, setMax] = useState('');
  const [enabled, setEnabled] = useState<ReadonlySet<PeriodPreset>>(() => new Set(PERIOD_PRESETS));
  const [maxRangeDays, setMaxRangeDays] = useState<number | null>(366);
  const [weekStartsOn, setWeekStartsOn] = useState<'1' | '0'>('1');
  const [fortnightStart, setFortnightStart] = useState(1);
  const [fortnightMiddle, setFortnightMiddle] = useState(16);
  const [locale, setLocale] = useState(DEFAULT_LOCALE);
  const [lastEvent, setLastEvent] = useState<LastEvent | null>(null);

  const presets = useMemo(() => ALL_PRESETS.filter((p) => enabled.has(p)), [enabled]);
  const fortnightStartDays = useMemo<[number, number]>(
    () => [fortnightStart, fortnightMiddle],
    [fortnightStart, fortnightMiddle],
  );
  const limit = maxRangeDays !== null && maxRangeDays > 0 ? maxRangeDays : null;
  // What the period filters: km of the demo trips per day, week or month.
  const preview = useMemo(() => kmByPeriod(value), [value]);

  const toggle = (p: PeriodPreset) =>
    setEnabled((current) => {
      const next = new Set(current);
      if (next.has(p)) next.delete(p);
      else next.add(p);
      return next;
    });

  const code = useMemo(() => {
    const props = ['value={period}'];
    if (!isDefaultPresets(presets)) props.push(`presets={${literal(presets)}}`);
    if (limit !== 366) props.push(`maxRangeDays={${limit ?? 'null'}}`);
    if (weekStartsOn !== '1') props.push(`weekStartsOn={${weekStartsOn}}`);
    if (fortnightStart !== 1 || fortnightMiddle !== 16)
      props.push(`fortnightStartDays={${literal(fortnightStartDays)}}`);
    if (locale !== DEFAULT_LOCALE) props.push(`locale="${locale}"`);
    if (jornada) props.push('customPresets={[jornada]}');
    if (min) props.push(`min="${min}"`);
    if (max) props.push(`max="${max}"`);
    props.push('onValueChange={({ from, to }) => setPeriod({ from, to })}');
    return snippet(
      [
        constLine('period', value),
        ...(jornada ? [JORNADA_CODE] : []),
        '// Filtra tus datos con el rango emitido (fechas ISO: se comparan como texto):\n' +
          '// trips.filter((t) => t.date >= period.from && t.date <= period.to)',
      ],
      jsx('PeriodPicker', props),
    );
  }, [
    value,
    presets,
    limit,
    weekStartsOn,
    fortnightStart,
    fortnightMiddle,
    fortnightStartDays,
    locale,
    jornada,
    min,
    max,
  ]);

  const onValueChange = (change: PeriodChange) => {
    setValue({ from: change.from, to: change.to });
    setPreset(change.preset);
    setShortcut(change.shortcut);
    setLastEvent({
      name: 'onValueChange',
      summary: (
        <>
          <strong>
            {change.from} → {change.to}
          </strong>{' '}
          ({change.preset}
          {change.shortcut ? ` · ${change.shortcut}` : ''})
        </>
      ),
    });
  };

  return (
    <SandboxLayout
      data={
        <p className="hint">
          El selector no recibe filas: su dato es el período aplicado, <code>{'{ from, to }'}</code>{' '}
          en ISO, que se muestra debajo del selector.
        </p>
      }
      options={
        <>
          {ALL_PRESETS.map((p) => (
            <Check
              key={p}
              label={PERIOD_PRESET_LABELS[p]}
              checked={enabled.has(p)}
              onChange={() => toggle(p)}
            />
          ))}
          <Check label="Atajo “Toda la jornada”" checked={jornada} onChange={setJornada} />
          <DateField label="Primer día (min)" value={min} onChange={setMin} />
          <DateField label="Último día (max)" value={max} onChange={setMax} />
          <NumberField
            label="Rango máximo (maxRangeDays)"
            value={maxRangeDays}
            placeholder="Sin límite"
            step={1}
            min={1}
            onChange={setMaxRangeDays}
          />
          <SelectField
            label="Inicio de semana (weekStartsOn)"
            value={weekStartsOn}
            options={WEEK_STARTS}
            onChange={setWeekStartsOn}
          />
          <NumberField
            label="1.ª quincena desde el día"
            value={fortnightStart}
            step={1}
            min={1}
            max={28}
            onChange={(v) => setFortnightStart(fortnightDay(v, fortnightStart))}
          />
          <NumberField
            label="2.ª quincena desde el día"
            value={fortnightMiddle}
            step={1}
            min={1}
            max={28}
            onChange={(v) => setFortnightMiddle(fortnightDay(v, fortnightMiddle))}
          />
          <SelectField
            label="Idioma (locale)"
            value={locale}
            options={LOCALE_OPTIONS}
            onChange={setLocale}
          />
        </>
      }
      code={code}
      chart={
        <>
          <PeriodPicker
            value={value}
            presets={presets}
            customPresets={jornada ? JORNADA : undefined}
            min={min || undefined}
            max={max || undefined}
            maxRangeDays={limit}
            weekStartsOn={Number(weekStartsOn)}
            fortnightStartDays={fortnightStartDays}
            locale={locale}
            today={DEMO_TODAY}
            onValueChange={onValueChange}
          />
          <div className="period-preview">
            <p className="period-preview__title">
              Lo que filtra el período:{' '}
              <strong>
                {preview.trips} {preview.trips === 1 ? 'viaje' : 'viajes'}
              </strong>{' '}
              · <strong>{KM.format(preview.km)} km</strong> (km por {preview.bucket})
            </p>
            <BarChart
              categories={preview.categories}
              series={preview.series}
              height={220}
              showValues={preview.categories.length <= 12}
              label="Km recorridos en el período"
            />
          </div>
          <pre className="period-json">
            {JSON.stringify({ ...value, preset, ...(shortcut ? { shortcut } : {}) }, null, 2)}
          </pre>
        </>
      }
      lastEvent={lastEvent}
      hint={
        <>
          Elige un período, muévete con ‹ › o pulsa «Personalizado» y marca «Desde» y «Hasta»: el
          gráfico muestra lo que filtra cada rango (en la demo, «hoy» es el 18-nov-2026) y aquí
          verás <code>onValueChange</code>.
        </>
      }
    />
  );
}
