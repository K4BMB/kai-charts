// Rings: `node examples/rings.mjs`.
import { computeRingLayout, createValueFormatter } from '../dist/index.js';

const layout = computeRingLayout({
  size: 200,
  items: [
    { name: 'Civil', value: 60 },
    { name: 'Penal', value: 40 },
  ],
  format: createValueFormatter('es-VE'),
});
console.log(layout.rings.map((r) => [r.name, r.r, r.dash, r.valueText]));
if (layout.rings.length !== 2) throw new Error('expected 2 rings');
