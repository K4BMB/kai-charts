import type { KeyboardEvent } from 'react';
import { annotationListItems, type AnnotationFlag, type TooltipState } from 'kai-charts-core';

/** Tooltip of a flag: the category as title, one row per note (`label = detail`). */
export function annotationTooltip(flag: AnnotationFlag): TooltipState {
  return {
    x: flag.x,
    y: flag.y - flag.r,
    placement: 'top',
    title: flag.category,
    rows: flag.items.map((a) => ({ name: a.label, value: a.detail ?? '', active: false })),
    index: flag.index,
  };
}

export interface AnnotationsProps {
  flags: readonly AnnotationFlag[];
  clickable?: boolean;
  onEnter: (flag: AnnotationFlag) => void;
  onLeave: () => void;
  onFlagClick?: (flag: AnnotationFlag) => void;
}

/**
 * Numbered flags above the plot with a thin line on their category (C3), rendered inside the
 * chart svg. Same DOM as the Angular `g[kcAnnotations]`.
 */
export function Annotations({
  flags,
  clickable = false,
  onEnter,
  onLeave,
  onFlagClick,
}: AnnotationsProps) {
  if (flags.length === 0) return null;
  const activate = (flag: AnnotationFlag, event?: KeyboardEvent) => {
    event?.preventDefault();
    onFlagClick?.(flag);
  };
  return (
    <g>
      {flags.map((f) => (
        <line
          key={f.key}
          data-kc-part="annotation-line"
          className="kc-annotation__line"
          x1={f.line.x1}
          y1={f.line.y1}
          x2={f.line.x2}
          y2={f.line.y2}
        />
      ))}
      {flags.map((f) => (
        <g
          key={f.key}
          data-kc-part="annotation"
          className={clickable ? 'kc-annotation kc-annotation--clickable' : 'kc-annotation'}
          style={{ '--kc-annotation-color': f.color } as React.CSSProperties}
          role="img"
          tabIndex={0}
          aria-label={f.ariaLabel}
          data-category={f.index}
          onMouseEnter={() => onEnter(f)}
          onMouseLeave={onLeave}
          onFocus={() => onEnter(f)}
          onBlur={onLeave}
          onClick={() => activate(f)}
          onKeyDown={(event) => {
            if (event.key === 'Enter' || event.key === ' ') activate(f, event);
          }}
        >
          <circle className="kc-annotation__hit" cx={f.x} cy={f.y} r={12} fill="transparent" />
          <circle className="kc-annotation__flag" cx={f.x} cy={f.y} r={f.r} />
          <text className="kc-annotation__number" x={f.x} y={f.y}>
            {f.text}
          </text>
          {f.items.length > 1 && (
            <text className="kc-annotation__count" x={f.x + f.r + 2} y={f.y}>
              ×{f.items.length}
            </text>
          )}
        </g>
      ))}
    </g>
  );
}

/** The notes under a chart (`showAnnotationList`): `① 9 dic · Falla del lector…`. */
export function AnnotationList({ flags }: { flags: readonly AnnotationFlag[] }) {
  const items = annotationListItems(flags);
  if (items.length === 0) return null;
  return (
    <ul data-kc-part="annotation-list" className="kc-annotation-list">
      {items.map((item) => (
        <li
          key={item.key}
          className="kc-annotation-list__item"
          style={{ '--kc-annotation-color': item.color } as React.CSSProperties}
        >
          <span className="kc-annotation-list__number">{item.number}</span>
          <span>
            <span className="kc-annotation-list__category">{item.category}</span> · {item.label}
            {item.detail && <span className="kc-annotation-list__detail"> — {item.detail}</span>}
          </span>
        </li>
      ))}
    </ul>
  );
}
