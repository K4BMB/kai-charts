import { useMemo, useState } from 'react';
import {
  WaterfallChart,
  type WaterfallColors,
  type WaterfallOrientation,
  type WaterfallStepEvent,
} from 'kai-charts-react';
import { BALANCE_DATA, BALANCE_STEPS, WATERFALL_PENDING } from '../../sample-data';
import { Check, ColorField, RangeField, SelectField, TextField } from '../fields';
import { RowsEditor, type RowsColumn } from '../rows-editor';
import { SandboxLayout, type LastEvent } from '../sandbox-layout';
import { constLine, defaultColor, jsx, literal, randomInt, snippet } from '../shared';

const ORIENTATIONS: readonly { value: WaterfallOrientation; label: string }[] = [
  { value: 'vertical', label: 'Vertical' },
  { value: 'horizontal', label: 'Horizontal' },
];

type StepRow = { step: string; value: number | null };
type CurrencyKey = 'none' | 'USD' | 'VES';

const CURRENCIES = [
  { value: 'none', label: 'Ninguna' },
  { value: 'USD', label: 'USD' },
  { value: 'VES', label: 'VES' },
] as const;

const COLUMNS: RowsColumn<StepRow>[] = [
  { key: 'step', label: 'Paso', type: 'text' },
  {
    key: 'value',
    label: 'Valor',
    type: 'number',
    placeholder: '—',
    random: () => randomInt(-400, 1200),
  },
];

const INITIAL_ROWS: StepRow[] = WATERFALL_PENDING.categories.map((step, i) => ({
  step,
  value: WATERFALL_PENDING.data[i] ?? null,
}));

const newRow = (rows: readonly StepRow[]): StepRow => ({
  step: `Paso ${rows.length + 1}`,
  value: randomInt(-400, 400),
});

/** `0,4` → `[0, 4]`; blank → undefined (the first and the last step). */
function parseIndexes(text: string): number[] | undefined {
  if (!text.trim()) return undefined;
  return text
    .split(/[\s,;]+/)
    .map(Number)
    .filter((n) => Number.isInteger(n) && n >= 0);
}

/**
 * Sandbox of `WaterfallChart`: editable steps (an empty value is `null`, drawn as «sin dato»),
 * total indexes, currency, colors per kind and `onStepClick`.
 */
export function WaterfallSandbox() {
  const [rows, setRows] = useState<StepRow[]>(INITIAL_ROWS);
  const [totalIndexesText, setTotalIndexesText] = useState('');
  const [currency, setCurrency] = useState<CurrencyKey>('USD');
  /** Loads the balance example: long step names and a step that arrives as `-0`. */
  const loadBalance = () => {
    setRows(BALANCE_STEPS.map((step, i) => ({ step, value: BALANCE_DATA[i] ?? null })));
    setTotalIndexesText('0,4');
    setCurrency('none');
  };
  const [showValues, setShowValues] = useState(true);
  /** Compact value axis (`axisFormat`), keeping the currency symbol. */
  const [compactAxis, setCompactAxis] = useState(false);
  const [showTable, setShowTable] = useState(false);
  const [height, setHeight] = useState(280);
  const [orientation, setOrientation] = useState<WaterfallOrientation>('vertical');
  const [up, setUp] = useState('');
  const [down, setDown] = useState('');
  const [total, setTotal] = useState('');
  const [loading, setLoading] = useState(false);
  const [label, setLabel] = useState('Resultado del viaje');
  const [lastEvent, setLastEvent] = useState<LastEvent | null>(null);

  const categories = useMemo(() => rows.map((row, i) => row.step || `Paso ${i + 1}`), [rows]);
  const data = useMemo(() => rows.map((row) => row.value ?? null), [rows]);
  const totalIndexes = useMemo(() => parseIndexes(totalIndexesText), [totalIndexesText]);
  const colors = useMemo<WaterfallColors | undefined>(() => {
    const custom: WaterfallColors = {};
    if (up) custom.up = up;
    if (down) custom.down = down;
    if (total) custom.total = total;
    return Object.keys(custom).length ? custom : undefined;
  }, [up, down, total]);
  const currencyCode = currency === 'none' ? null : currency;
  const axisFormat = useMemo<Intl.NumberFormatOptions | undefined>(
    () =>
      compactAxis
        ? {
            ...(currencyCode ? { style: 'currency' as const, currency: currencyCode } : {}),
            notation: 'compact',
            maximumFractionDigits: 1,
          }
        : undefined,
    [compactAxis, currencyCode],
  );

  const code = useMemo(() => {
    const props = ['categories={categories}', 'data={data}'];
    if (totalIndexes) props.push(`totalIndexes={${literal(totalIndexes)}}`);
    if (currencyCode) props.push(`currency="${currencyCode}"`);
    if (!showValues) props.push('showValues={false}');
    if (axisFormat) props.push(`axisFormat={${literal(axisFormat)}}`);
    if (showTable) props.push('showTable');
    if (orientation === 'horizontal') props.push('orientation="horizontal"');
    if (height !== 280) props.push(`height={${height}}`);
    if (colors) props.push(`colors={${literal(colors)}}`);
    if (label) props.push(`label="${label}"`);
    if (loading) props.push('loading');
    props.push('onStepClick={onStepClick}');
    return snippet(
      [constLine('categories', categories), constLine('data', data)],
      jsx('WaterfallChart', props),
    );
  }, [
    categories,
    data,
    totalIndexes,
    currencyCode,
    showValues,
    axisFormat,
    showTable,
    orientation,
    height,
    colors,
    label,
    loading,
  ]);

  const onStepClick = (step: WaterfallStepEvent) =>
    setLastEvent({
      name: 'onStepClick',
      summary: (
        <>
          <strong>{step.category}</strong> = {step.value ?? 'sin dato'} ({step.kind})
          {step.cumulative !== null && <> · acumulado {step.cumulative}</>}
        </>
      ),
    });

  return (
    <SandboxLayout
      data={
        <RowsEditor
          columns={COLUMNS}
          rows={rows}
          onChange={setRows}
          newRow={newRow}
          json={data}
          label="Pasos de la cascada"
        />
      }
      options={
        <>
          <button type="button" className="secondary" onClick={loadBalance}>
            Ejemplo: cuadre con un paso en 0 y nombres largos
          </button>
          <TextField
            label="Totales (totalIndexes)"
            value={totalIndexesText}
            placeholder="Primero y último"
            onChange={setTotalIndexesText}
          />
          <SelectField
            label="Moneda (currency)"
            value={currency}
            options={CURRENCIES}
            onChange={setCurrency}
          />
          <SelectField
            label="Orientación"
            value={orientation}
            options={ORIENTATIONS}
            onChange={setOrientation}
          />
          <Check label="Valores" checked={showValues} onChange={setShowValues} />
          <Check
            label="Eje compacto (axisFormat)"
            checked={compactAxis}
            onChange={setCompactAxis}
          />
          <Check label="Tabla accesible" checked={showTable} onChange={setShowTable} />
          <Check label="Cargando" checked={loading} onChange={setLoading} />
          <RangeField
            label="Alto"
            value={height}
            min={180}
            max={400}
            step={10}
            unit="px"
            onChange={setHeight}
          />
          <ColorField label="Sube (up)" value={up} onChange={setUp} fallback="#16a34a" />
          <ColorField label="Baja (down)" value={down} onChange={setDown} fallback="#dc2626" />
          <ColorField
            label="Total (total)"
            value={total}
            onChange={setTotal}
            fallback={defaultColor(0)}
          />
          <TextField label="Etiqueta accesible (label)" value={label} onChange={setLabel} wide />
        </>
      }
      code={code}
      chart={
        <WaterfallChart
          categories={categories}
          data={data}
          totalIndexes={totalIndexes}
          currency={currencyCode}
          showValues={showValues}
          axisFormat={axisFormat}
          showTable={showTable}
          orientation={orientation}
          height={height}
          colors={colors}
          loading={loading}
          label={label}
          onStepClick={onStepClick}
        />
      }
      lastEvent={lastEvent}
      hint={
        <>
          Deja un valor vacío para ver «sin dato» (nunca se dibuja como 0). Clic en una barra para
          ver <code>onStepClick</code>.
        </>
      }
    />
  );
}
