import { useMemo, useState } from 'react';
import { FunnelChart, type FunnelAlign, type FunnelStep } from 'kai-charts-react';
import { PROCESS_STEPS } from '../../sample-data';
import { Check, RangeField, SelectField, TextField } from '../fields';
import { RowsEditor, type RowsColumn } from '../rows-editor';
import { SandboxLayout, type LastEvent } from '../sandbox-layout';
import { constLine, jsx, randomInt, snippet } from '../shared';

type StepRow = { label: string; value: number | null };

const ALIGNS = [
  { value: 'center', label: 'Embudo (center)' },
  { value: 'start', label: 'A la izquierda (start)' },
] as const;

const COLUMNS: RowsColumn<StepRow>[] = [
  { key: 'label', label: 'Paso', type: 'text' },
  {
    key: 'value',
    label: 'Valor',
    type: 'number',
    placeholder: '—',
    random: () => randomInt(0, 100000),
  },
];

const INITIAL_ROWS: StepRow[] = PROCESS_STEPS.map((step) => ({
  label: step.label,
  value: step.value,
}));

const newRow = (rows: readonly StepRow[]): StepRow => ({
  label: `Paso ${rows.length + 1}`,
  value: randomInt(0, 50000),
});

/**
 * Sandbox of `FunnelChart`: editable steps (an empty value is `null`, read «sin dato»),
 * alignment, conversions, bar thickness and `onStepClick`.
 */
export function FunnelSandbox() {
  const [rows, setRows] = useState<StepRow[]>(INITIAL_ROWS);
  const [align, setAlign] = useState<FunnelAlign>('center');
  const [showConversion, setShowConversion] = useState(true);
  const [showTable, setShowTable] = useState(false);
  const [barHeight, setBarHeight] = useState(30);
  const [loading, setLoading] = useState(false);
  const [label, setLabel] = useState('Actas por etapa');
  const [lastEvent, setLastEvent] = useState<LastEvent | null>(null);

  const steps = useMemo<FunnelStep[]>(
    () => rows.map((row, i) => ({ label: row.label || `Paso ${i + 1}`, value: row.value ?? null })),
    [rows],
  );

  const code = useMemo(() => {
    const props = ['steps={steps}'];
    if (align !== 'center') props.push(`align="${align}"`);
    if (!showConversion) props.push('showConversion={false}');
    if (barHeight !== 30) props.push(`barHeight={${barHeight}}`);
    if (showTable) props.push('showTable');
    if (label) props.push(`label="${label}"`);
    if (loading) props.push('loading');
    props.push('onStepClick={onStepClick}');
    return snippet([constLine('steps', steps)], jsx('FunnelChart', props));
  }, [steps, align, showConversion, barHeight, showTable, label, loading]);

  const onStepClick = (step: FunnelStep, index: number) =>
    setLastEvent({
      name: 'onStepClick',
      summary: (
        <>
          <strong>{step.label}</strong> = {step.value ?? 'sin dato'} (paso {index + 1})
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
          json={steps}
          label="Pasos del embudo"
        />
      }
      options={
        <>
          <SelectField
            label="Alineación (align)"
            value={align}
            options={ALIGNS}
            onChange={setAlign}
          />
          <Check
            label="Conversión (showConversion)"
            checked={showConversion}
            onChange={setShowConversion}
          />
          <Check label="Tabla accesible" checked={showTable} onChange={setShowTable} />
          <Check label="Cargando" checked={loading} onChange={setLoading} />
          <RangeField
            label="Grosor de barra"
            value={barHeight}
            min={18}
            max={48}
            step={2}
            unit="px"
            onChange={setBarHeight}
          />
          <TextField label="Etiqueta accesible (label)" value={label} onChange={setLabel} wide />
        </>
      }
      code={code}
      chart={
        <FunnelChart
          steps={steps}
          align={align}
          showConversion={showConversion}
          barHeight={barHeight}
          showTable={showTable}
          loading={loading}
          label={label}
          onStepClick={onStepClick}
        />
      }
      lastEvent={lastEvent}
      hint={
        <>
          Sube un paso por encima del anterior para ver la subida en verde; deja un valor vacío para
          ver «sin dato». Clic en una barra para ver <code>onStepClick</code>.
        </>
      }
    />
  );
}
