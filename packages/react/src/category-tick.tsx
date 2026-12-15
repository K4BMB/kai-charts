import type { AxisTick } from 'kai-charts-core';

/**
 * A category label of an axis: straight, rotated (`tick.rotate`, labels that do not fit their
 * band) or split in lines (`tick.lines`, long names of horizontal bar charts). The full name is
 * always the native tooltip (`<title>`).
 */
export function CategoryTick({ tick }: { tick: AxisTick }) {
  const lines = tick.lines;
  return (
    <text
      data-kc-part="axis-label"
      className="kc-tick"
      x={tick.x}
      y={tick.y}
      textAnchor={tick.anchor}
      transform={tick.rotate ? `rotate(${tick.rotate} ${tick.x} ${tick.y})` : undefined}
    >
      <title>{tick.title}</title>
      {lines
        ? lines.map((line, i) => (
            <tspan key={i} x={tick.x} dy={i === 0 ? `${-0.6 * (lines.length - 1)}em` : '1.2em'}>
              {line}
            </tspan>
          ))
        : tick.label}
    </text>
  );
}
