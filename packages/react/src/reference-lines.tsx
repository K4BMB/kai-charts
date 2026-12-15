import type { ReferenceLineView } from 'kai-charts-core';

/** Reference lines of a chart (goals, limits): a dashed line and its `Label: value`. */
export function ReferenceLines({ lines }: { lines: readonly ReferenceLineView[] }) {
  return (
    <>
      {lines.map((r) => (
        <g key={r.key}>
          <line
            data-kc-part="reference-line"
            className="kc-reference"
            x1={r.x1}
            y1={r.y1}
            x2={r.x2}
            y2={r.y2}
            style={{ stroke: r.color }}
          />
          <text
            data-kc-part="reference-label"
            className="kc-reference__label"
            x={r.textX}
            y={r.textY}
            textAnchor={r.anchor}
            style={{ fill: r.color }}
          >
            {r.text}
          </text>
        </g>
      ))}
    </>
  );
}
