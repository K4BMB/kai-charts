// Lines with a projection: `node examples/lines.mjs`.
import { computeLineLayout, createValueFormatter, resolveSeries } from '../dist/index.js';

const format = createValueFormatter('es-VE');
const layout = computeLineLayout({
  width: 600,
  height: 300,
  categories: ['D1', 'D2', 'D3', 'D4'],
  series: resolveSeries([{ name: 'Acumulado', data: [260, 590, 940, 1290], forecastFrom: 3 }]),
  format,
  showEndValues: true,
});
console.log(layout.series[0].d.slice(0, 40) + '…');
console.log(layout.series[0].forecastD);
console.log(layout.endLabels[0].text);
if (layout.endLabels[0].text !== '1.290 (proyectado)') throw new Error('unexpected end label');
