import type { RenderEmpty } from './templates';
export interface ChartStateProps {
  kind: 'loading' | 'empty';
  /** Height in px, so the placeholder occupies the same space as the chart it replaces. */
  height?: number;
  /** Visible text (empty state) or screen-reader text (loading state). */
  text?: string;
  /** `renderEmpty` of the host chart (replaces the text, keeps the box and role). */
  renderEmpty?: RenderEmpty;
}

/** Loading skeleton or empty placeholder, sized like the chart it replaces. */
export function ChartState({ kind, height = 240, text = '', renderEmpty }: ChartStateProps) {
  if (kind === 'loading') {
    return (
      <div
        className="kc-state kc-state--loading"
        data-kc-part="loading"
        role="status"
        aria-busy="true"
        style={{ height: `${height}px` }}
      >
        <span className="kc-state__shimmer" />
        <span className="kc-sr-only">{text}</span>
      </div>
    );
  }
  return (
    <div
      className="kc-state kc-state--empty"
      data-kc-part="empty"
      role="status"
      style={{ height: `${height}px` }}
    >
      {renderEmpty ? renderEmpty(text) : text}
    </div>
  );
}
