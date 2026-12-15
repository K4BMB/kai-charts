import { Directive, TemplateRef, inject, input } from '@angular/core';
import type { LegendItem, TooltipState } from 'kai-charts-core';

/**
 * Template directives (R13.3): the consumer puts its own content in defined places; the
 * component keeps the position, size, focus, keyboard, roles and the mirror table. Each context
 * is typed and guarded, so `let-` variables are checked by the compiler.
 *
 * ```html
 * <kc-data-table [columns]="cols" [rows]="rows">
 *   <ng-template kcCell="office" let-value let-row="row">
 *     <a [routerLink]="['/oficina', row.id]">{{ value }}</a>
 *   </ng-template>
 * </kc-data-table>
 * ```
 */

/** `kcCell="key"`: a cell of `kc-data-table` / `kc-ranking-table`. `$implicit` is the raw value. */
// The row and column types cannot be inferred from an `ng-template`, so they default to `any`:
// the consumer narrows them with `let-row` in a typed host or with a generic directive subclass.
/* eslint-disable @typescript-eslint/no-explicit-any */
export interface KcCellContext<T = any, C = any> {
  $implicit: unknown;
  /** The consumer's original row (the input object). */
  row: T;
  column: C;
  /** Index of the row in the input `rows`. */
  index: number;
}

@Directive({ selector: 'ng-template[kcCell]' })
export class KcCellTpl<T = any, C = any> {
  readonly template = inject<TemplateRef<KcCellContext<T, C>>>(TemplateRef);
  /** Column key the template replaces. */
  readonly kcCell = input.required<string>();
  static ngTemplateContextGuard<T, C>(
    _dir: KcCellTpl<T, C>,
    ctx: unknown,
  ): ctx is KcCellContext<T, C> {
    return true;
  }
}

/** `kcHeader="key"`: a header cell. `$implicit` is the header text. */
export interface KcHeaderContext<C = any> {
  $implicit: string;
  column: C;
  index: number;
}

@Directive({ selector: 'ng-template[kcHeader]' })
export class KcHeaderTpl<C = any> {
  readonly template = inject<TemplateRef<KcHeaderContext<C>>>(TemplateRef);
  readonly kcHeader = input.required<string>();
  static ngTemplateContextGuard<C>(_dir: KcHeaderTpl<C>, ctx: unknown): ctx is KcHeaderContext<C> {
    return true;
  }
}

/* eslint-enable @typescript-eslint/no-explicit-any */

/** `kcToolbar`: content inside the toolbar of `kc-data-table`, after the search and the export button. */
@Directive({ selector: 'ng-template[kcToolbar]' })
export class KcToolbarTpl {
  readonly template = inject<TemplateRef<Record<string, never>>>(TemplateRef);
}

/** `kcEmpty`: replaces the empty placeholder. `$implicit` is the text the component would show. */
export interface KcEmptyContext {
  $implicit: string;
}

@Directive({ selector: 'ng-template[kcEmpty]' })
export class KcEmptyTpl {
  readonly template = inject<TemplateRef<KcEmptyContext>>(TemplateRef);
  static ngTemplateContextGuard(_dir: KcEmptyTpl, ctx: unknown): ctx is KcEmptyContext {
    return true;
  }
}

/**
 * `kcTooltip`: the body of the tooltip. The box, position, edge flip, max width and `aria-hidden`
 * stay with the library. `$implicit` is the `TooltipState` (title and rows).
 */
export interface KcTooltipContext {
  $implicit: TooltipState;
}

@Directive({ selector: 'ng-template[kcTooltip]' })
export class KcTooltipTpl {
  readonly template = inject<TemplateRef<KcTooltipContext>>(TemplateRef);
  static ngTemplateContextGuard(_dir: KcTooltipTpl, ctx: unknown): ctx is KcTooltipContext {
    return true;
  }
}

/** `kcLegendItem`: the content of each legend button (swatch and toggle stay). */
export interface KcLegendItemContext {
  $implicit: LegendItem;
  index: number;
}

@Directive({ selector: 'ng-template[kcLegendItem]' })
export class KcLegendItemTpl {
  readonly template = inject<TemplateRef<KcLegendItemContext>>(TemplateRef);
  static ngTemplateContextGuard(_dir: KcLegendItemTpl, ctx: unknown): ctx is KcLegendItemContext {
    return true;
  }
}

/** `kcCenter`: the center of `kc-ring-chart` / `kc-gauge-chart`. `$implicit` is the value text. */
export interface KcCenterContext {
  $implicit: string;
  label: string;
  value: number | null;
}

@Directive({ selector: 'ng-template[kcCenter]' })
export class KcCenterTpl {
  readonly template = inject<TemplateRef<KcCenterContext>>(TemplateRef);
  static ngTemplateContextGuard(_dir: KcCenterTpl, ctx: unknown): ctx is KcCenterContext {
    return true;
  }
}

/**
 * True when the event started on an interactive element strictly inside the row that handles
 * it (`event.currentTarget`): a button or link of a consumer template keeps its own click.
 */
export function fromInteractiveTemplate(event: Event): boolean {
  const target = event.target as Element | null;
  const row = event.currentTarget as Element | null;
  if (!target || !row || target === row) return false;
  const interactive = target.closest('a, button, input, select, textarea, [tabindex]');
  return !!interactive && interactive !== row && row.contains(interactive);
}
