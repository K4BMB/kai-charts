// Bars: `node examples/bars.mjs` (after `pnpm build`). Geometry only, no DOM.
import { computeBarLayout, createValueFormatter, resolveSeries } from '../dist/index.js';

const format = createValueFormatter('es-VE');
const series = resolveSeries([{ name: 'Actas', data: [120, 340, 260] }]);
const layout = computeBarLayout({
  width: 600,
  height: 300,
  categories: ['Lun', 'Mar', 'Mié'],
  series,
  format,
});
for (const bar of layout.bars) {
  console.log(
    `<rect x="${bar.x}" y="${bar.y}" width="${bar.w}" height="${bar.h}" fill="${bar.color}"/>`,
  );
}
console.log(layout.categoryTicks.map((t) => t.label));
if (layout.bars.length !== 3) throw new Error('expected 3 bars');
