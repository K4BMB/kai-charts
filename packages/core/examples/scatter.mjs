// Scatter with a log axis: `node examples/scatter.mjs`.
import { computeScatterLayout, createValueFormatter } from '../dist/index.js';

const format = createValueFormatter('es-VE');
const layout = computeScatterLayout({
  width: 600,
  height: 300,
  series: [
    {
      name: 'Masivo',
      points: [
        { x: 1, y: 200, size: 100 },
        { x: 2, y: 240, size: 400 },
      ],
    },
    {
      name: 'Ciudadano',
      points: [
        { x: 1, y: 0.8, size: 3 },
        { x: 2, y: 0 },
      ],
    },
  ],
  yScale: 'log',
  showMedian: true,
  xFormat: format,
  yFormat: (v) => `${format(v)} h`,
});
console.log(layout.points.map((p) => [p.series, p.x, p.y, p.r, p.d ?? 'circle']));
console.log(layout.medians.map((m) => m.text));
console.log(layout.excludedNote);
if (layout.points.length !== 3 || layout.excluded.length !== 1)
  throw new Error('unexpected scatter');
