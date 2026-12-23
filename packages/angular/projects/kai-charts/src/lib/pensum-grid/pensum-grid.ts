import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  ViewEncapsulation,
  afterNextRender,
  booleanAttribute,
  computed,
  inject,
  input,
  linkedSignal,
  output,
  signal,
} from '@angular/core';
import {
  PensumLayout,
  PensumStatus,
  PensumStatusStyle,
  PensumSubject,
  PensumTileView,
  ValueFormat,
  computePensum,
  pensumChain,
  pensumCsv,
} from 'kai-charts-core';
import { optionalNumberAttribute } from '../core/attributes';
import { KC_CONFIG } from '../core/config';
import { KcThemed } from '../core/themed';

/** `subjectClick` event of `kc-pensum-grid`: the original subject and its position in `subjects`. */
export interface PensumSubjectClick {
  datum: PensumSubject;
  index: number;
}

/** Partial override of the status labels, tokens and hatches. */
export type PensumStatusStylesInput = Partial<Record<PensumStatus, Partial<PensumStatusStyle>>>;

/** `currentSemester` / `highlightPath`: `''`, `undefined` and `null` mean «none». */
function nullableNumberAttribute(value: unknown): number | null {
  return optionalNumberAttribute(value) ?? null;
}

function nullableTextAttribute(value: unknown): string | null {
  return value === null || value === undefined || value === '' ? null : String(value);
}

/** Membership of a tile in the highlighted chain. */
interface ChainRoles {
  active: string | null;
  upstream: Set<string>;
  downstream: Set<string>;
  /** Every code in the chain (active + upstream + downstream). */
  all: Set<string>;
}

const NO_CHAIN: ChainRoles = {
  active: null,
  upstream: new Set(),
  downstream: new Set(),
  all: new Set(),
};

/**
 * Curriculum status map (SCA roadmap §3): semesters as columns, subjects as tiles coloured by
 * status; the prerequisite chain of a tile lights up on hover and on click. Columns, tiles, legend
 * and totals come from `computePensum` in `kai-charts-core`; the chain from `pensumChain`.
 *
 * Tiles are buttons: click, Enter or Space emit `subjectClick` with `{ datum, index }` and toggle
 * the highlighted code (`highlightPath`, controlled; `highlightPathChange` reports the toggle).
 * Hovering highlights the chain locally without emitting. `currentSemester` marks a column
 * (`--current`) and scrolls it into view after the first render. `csv` adds a «Descargar CSV»
 * button with every subject (`code,name,semester,credits,status,grade,attempts,prerequisites`).
 *
 * ```html
 * <kc-pensum-grid
 *   [semesters]="semesters"
 *   [subjects]="subjects"
 *   [currentSemester]="3"
 *   csv
 *   (subjectClick)="open($event.datum)"
 * />
 * ```
 */
@Component({
  selector: 'kc-pensum-grid',
  hostDirectives: [KcThemed],
  templateUrl: './pensum-grid.html',
  styles: `
    @import 'kai-charts-core/styles/pensum-grid.css';
    kc-pensum-grid {
      display: block;
    }
  `,
  encapsulation: ViewEncapsulation.None,
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    class: 'kc-chart kc-pensum',
  },
})
export class KcPensumGrid {
  private readonly config = inject(KC_CONFIG);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;

  /** Column headers (`['1.er', '2.º', …]`); empty → one column per semester found in `subjects`. */
  readonly semesters = input<readonly string[]>([]);
  /** Subjects of the curriculum; `semester` is the 0-based column index. */
  readonly subjects = input<readonly PensumSubject[]>([]);
  /** Partial override of the status labels, tokens and hatches. */
  readonly statusStyles = input<PensumStatusStylesInput | null | undefined>(undefined);
  /** «4 UC» on the tiles and the «aprobadas / del semestre» column footers. */
  readonly showCredits = input(true, { transform: booleanAttribute });
  /** Code whose chain is highlighted (controlled; `highlightPathChange` reports the toggle on click). */
  readonly highlightPath = input<string | null, unknown>(null, {
    transform: nullableTextAttribute,
  });
  /** Legend with one swatch + label + count per status present. */
  readonly showLegend = input(true, { transform: booleanAttribute });
  /** Empty-state text (defaults to `texts.pensumEmpty`, «Sin materias»). */
  readonly emptyText = input<string | undefined>(undefined);
  /** Accessible name of the grid. */
  readonly label = input('');
  readonly loading = input(false, { transform: booleanAttribute });
  /** «Descargar CSV» button with every subject. */
  readonly csv = input(false, { transform: booleanAttribute });
  /** File name of the CSV download (`.csv` is added). */
  readonly csvFileName = input('pensum');
  /** 0-based column marked `--current` and scrolled into view after the first render. */
  readonly currentSemester = input<number | null, unknown>(null, {
    transform: nullableNumberAttribute,
  });
  /** `Intl.NumberFormat` options or a custom `(value) => string` for the grade. */
  readonly valueFormat = input<ValueFormat | undefined>(undefined);
  /** Locale for `Intl` formatting (defaults to the global config, `es-VE`). */
  readonly locale = input<string | undefined>(undefined);

  /** Click, Enter or Space on a tile. */
  readonly subjectClick = output<PensumSubjectClick>();
  /** The highlighted code after a click on a tile (`null` when the active tile is clicked again). */
  readonly highlightPathChange = output<string | null>();

  protected readonly texts = this.config.texts;
  protected readonly loadingText = this.config.loadingText;
  protected readonly emptyLabel = computed(() => this.emptyText() ?? this.texts.pensumEmpty);

  protected readonly layout = computed<PensumLayout>(() =>
    computePensum({
      semesters: this.semesters(),
      subjects: this.subjects(),
      statusStyles: this.statusStyles(),
      showCredits: this.showCredits(),
      locale: this.locale() ?? this.config.locale,
      format: this.valueFormat(),
      texts: this.texts,
    }),
  );
  protected readonly isEmpty = computed(() => this.layout().empty);

  /** Follows the `highlightPath` input and the clicks; the output reports every toggle. */
  protected readonly selected = linkedSignal<string | null>(() => this.highlightPath());
  /** Tile under the pointer: highlights its chain locally, without emitting. */
  protected readonly hovered = signal<string | null>(null);
  /** Code whose chain is drawn: the hovered tile wins over the selected one. */
  protected readonly active = computed(() => this.hovered() ?? this.selected());

  /** Active code, its upstream (prerequisites) and downstream (dependents) members. */
  protected readonly chain = computed<ChainRoles>(() => {
    const layout = this.layout();
    const code = this.active();
    const all = pensumChain(layout, code);
    if (code === null || all.size === 0) return NO_CHAIN;
    const byCode = new Map(layout.tiles.map((tile) => [tile.code, tile]));
    const upstream = new Set<string>();
    const stack = [code];
    while (stack.length) {
      const tile = byCode.get(stack.pop() as string);
      for (const other of tile?.prerequisites ?? []) {
        if (upstream.has(other)) continue;
        upstream.add(other);
        stack.push(other);
      }
    }
    upstream.delete(code);
    const downstream = new Set<string>();
    for (const other of all) {
      if (other !== code && !upstream.has(other)) downstream.add(other);
    }
    return { active: code, upstream, downstream, all };
  });

  constructor() {
    // Browser only (no-op on the server): bring the current column into view once.
    afterNextRender(() => this.scrollToCurrent());
  }

  /** `--dim` / `--active` / `--upstream` / `--downstream` modifiers of a tile. */
  protected tileClass(tile: PensumTileView): Record<string, boolean> {
    const chain = this.chain();
    const highlighted = chain.active !== null;
    return {
      'kc-pensum__tile--hatched': tile.hatched,
      'kc-pensum__tile--dim': highlighted && !chain.all.has(tile.code),
      'kc-pensum__tile--active': chain.active === tile.code,
      'kc-pensum__tile--upstream': chain.upstream.has(tile.code),
      'kc-pensum__tile--downstream': chain.downstream.has(tile.code),
    };
  }

  protected enter(tile: PensumTileView): void {
    this.hovered.set(tile.code);
  }

  protected leave(): void {
    this.hovered.set(null);
  }

  /** Click, Enter or Space (native button): report the subject and toggle the highlighted code. */
  protected activate(tile: PensumTileView): void {
    const next = this.selected() === tile.code ? null : tile.code;
    this.selected.set(next);
    // Drop the hover so the toggle is visible at once (the pointer is still on the tile).
    this.hovered.set(null);
    this.highlightPathChange.emit(next);
    this.subjectClick.emit({ datum: tile.subject, index: tile.index });
  }

  /** Scrolls the `--current` column into view inside the grid (never the page). */
  private scrollToCurrent(): void {
    const scroller = this.host.querySelector<HTMLElement>('[data-kc-part="scroll"]');
    const column = scroller?.querySelector<HTMLElement>('.kc-pensum__column--current');
    if (!scroller || !column) return;
    const left = column.offsetLeft - (scroller.clientWidth - column.offsetWidth) / 2;
    scroller.scrollLeft = Math.max(0, left);
  }

  /** Same download as the data table: BOM + CSV blob through a temporary link. */
  protected downloadCsv(): void {
    if (typeof document === 'undefined') return;
    const csv = pensumCsv(this.subjects(), {
      statusStyles: this.statusStyles(),
      semesters: this.semesters(),
    });
    const blob = new Blob(['\uFEFF' + csv], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    const name = this.csvFileName() || 'pensum';
    link.href = url;
    link.download = /\.csv$/i.test(name) ? name : `${name}.csv`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
  }
}
