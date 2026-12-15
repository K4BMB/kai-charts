// Funnel, waterfall and gauge: `node examples/funnel-waterfall-gauge.mjs`.
import {
  computeFunnelLayout,
  computeGaugeLayout,
  computeWaterfallLayout,
  createValueFormatter,
} from '../dist/index.js';

const format = createValueFormatter('es-VE');
const percent = createValueFormatter('es-VE', { style: 'percent' });
const funnel = computeFunnelLayout({
  width: 600,
  steps: [
    { label: 'Solicitudes', value: 1000 },
    { label: 'Actas', value: 561 },
  ],
  format,
  percentFormat: percent,
});
const waterfall = computeWaterfallLayout({
  width: 600,
  height: 300,
  categories: ['Inicio', 'Altas', 'Bajas'],
  data: [100, 30, -12],
  format,
});
const gauge = computeGaugeLayout({
  width: 300,
  value: 56.1,
  max: 100,
  format: (v) => `${format(v)}%`,
});
console.log(funnel.steps.length, waterfall.steps.length, gauge.valueText);
if (gauge.valueText !== '56,1%') throw new Error('unexpected gauge text: ' + gauge.valueText);
