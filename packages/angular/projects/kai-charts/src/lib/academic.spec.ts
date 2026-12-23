import { Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { KcBarChart } from './bar-chart/bar-chart';
import { KC_THEME_PAIR, provideKaiCharts } from './core/config';
import { KcFunnelChart } from './funnel-chart/funnel-chart';
import { KcGaugeChart } from './gauge-chart/gauge-chart';
import { KcHeatmap } from './heatmap/heatmap';
import { KcFooter, KcIcon, KcKpiCard } from './kpi-card/kpi-card';
import { KcLineChart } from './line-chart/line-chart';
import { KcScatterChart } from './scatter-chart/scatter-chart';

// SCA (UNEFA academic dashboard) requests R1–R11, 0.27 (docs/contract.md «Academic extensions»).
// One `describe` per R; every default keeps the 0.26 DOM, so each case compares against it.

const CAREERS = [
  'Ingeniería de Sistemas (Diurno)',
  'Ingeniería de Sistemas (Nocturno)',
  'Ingeniería Civil',
  'Contaduría Pública',
];
const COHORTS = Array.from({ length: 17 }, (_, i) => `${2010 + i}-1`);
const PERIODS = ['1-2024', '2-2024', '1-2025', '2-2025', '1-2026', '2-2026'];
const BLOCKS = ['07:00–07:45', '07:00–08:30', '07:45–08:30', '08:30–09:15', '09:15–10:00'];

async function mount<T>(host: new () => T, providers: unknown[] = []) {
  await TestBed.configureTestingModule({
    imports: [host],
    providers: providers as never[],
  }).compileComponents();
  const fixture = TestBed.createComponent(host);
  fixture.detectChanges();
  await fixture.whenStable();
  fixture.detectChanges();
  return fixture;
}

const ticks = (root: Element) =>
  Array.from(root.querySelectorAll<SVGTextElement>('text.kc-tick')).filter((t) =>
    t.querySelector('title'),
  );
/** Visible text of a tick (its `<title>` left out). */
const tickText = (t: Element) =>
  Array.from(t.childNodes)
    .filter((n) => n.nodeType === Node.TEXT_NODE || n.nodeName.toLowerCase() === 'tspan')
    .map((n) => n.textContent)
    .join('')
    .replace(/\s+/g, ' ')
    .trim();

// --- R1 -------------------------------------------------------------------------------------------

@Component({
  imports: [KcBarChart],
  template: `
    <div style="width: 400px">
      <kc-bar-chart
        id="default"
        orientation="horizontal"
        [height]="120"
        [categories]="careers"
        [series]="series"
      />
      <kc-bar-chart
        id="wide"
        orientation="horizontal"
        [height]="120"
        [categoryLabelWidth]="240"
        [categories]="careers"
        [series]="series"
      />
      <kc-bar-chart
        id="lines"
        orientation="horizontal"
        [height]="240"
        [categoryLabelLines]="2"
        [categories]="careers"
        [series]="series"
      />
      <kc-bar-chart
        id="one"
        orientation="horizontal"
        [height]="240"
        categoryLabelLines="1"
        [categories]="careers"
        [series]="series"
      />
    </div>
  `,
})
class R1Host {
  careers = CAREERS;
  series = [{ name: 'Inscritos', data: [320, 210, 150, 98] }];
}

describe('R1 · horizontal bar labels: categoryLabelWidth / categoryLabelLines', () => {
  it('by default two long names cut to the same text; a px column lets both read whole', async () => {
    const fixture = await mount(R1Host);
    const root = fixture.nativeElement as HTMLElement;
    const byDefault = ticks(root.querySelector('#default')!);
    // (The unit tests measure no width, so the chart keeps its 600 px fallback.)
    expect(tickText(byDefault[0])).toContain('…');
    expect(tickText(byDefault[1])).toContain('…');
    expect(byDefault[0].querySelector('title')?.textContent).toBe(CAREERS[0]);
    const wide = ticks(root.querySelector('#wide')!);
    expect(tickText(wide[0])).toBe(CAREERS[0]);
    expect(tickText(wide[1])).toBe(CAREERS[1]);
  });

  it('categoryLabelLines: 2 splits at a word into <tspan>s, 1 never wraps', async () => {
    const fixture = await mount(R1Host);
    const root = fixture.nativeElement as HTMLElement;
    const split = ticks(root.querySelector('#lines')!)[0];
    const lines = Array.from(split.querySelectorAll('tspan')).map((s) => s.textContent?.trim());
    expect(lines).toEqual(['Ingeniería de Sistemas', '(Diurno)']);
    expect(split.querySelector('title')?.textContent).toBe(CAREERS[0]);
    expect(split.querySelectorAll('tspan')[1].getAttribute('dy')).toBe('1.2em');
    const one = ticks(root.querySelector('#one')!);
    expect(one.every((t) => t.querySelector('tspan') === null)).toBe(true);
  });
});

// --- R2 -------------------------------------------------------------------------------------------

@Component({
  imports: [KcBarChart, KcLineChart],
  template: `
    <div style="width: 420px">
      <kc-line-chart id="auto" [height]="220" [categories]="cohorts" [series]="series" />
      <kc-line-chart
        id="zero"
        [height]="220"
        [labelRotation]="0"
        [categories]="cohorts"
        [series]="series"
      />
      <kc-line-chart
        id="at45"
        [height]="220"
        labelRotation="45"
        [categories]="cohorts"
        [series]="series"
      />
    </div>
    <div style="width: 260px">
      <kc-bar-chart
        id="bars"
        [height]="200"
        [labelRotation]="0"
        [categories]="periods"
        [series]="[{ name: 'x', data: [1, 2, 3, 4, 5, 6, 7, 8] }]"
      />
    </div>
  `,
})
class R2Host {
  cohorts = COHORTS;
  periods = ['Primer', 'Segundo', 'Tercer', 'Cuarto', 'Quinto', 'Sexto', 'Séptimo', 'Octavo'].map(
    (n) => `${n} período`,
  );
  series = [{ name: 'Promedio', data: COHORTS.map((_, i) => 12 + i) }];
}

describe('R2 · labelRotation', () => {
  it("'auto' rotates by -35 as today; 0 never rotates and thins out; 45 rotates by -45", async () => {
    const fixture = await mount(R2Host);
    const root = fixture.nativeElement as HTMLElement;
    const auto = ticks(root.querySelector('#auto')!);
    expect(auto[0].getAttribute('transform')).toMatch(/^rotate\(-35 /);
    const zero = ticks(root.querySelector('#zero')!);
    expect(zero.length).toBeLessThan(COHORTS.length);
    expect(zero.every((t) => t.getAttribute('transform') === null)).toBe(true);
    const at45 = ticks(root.querySelector('#at45')!);
    expect(at45[0].getAttribute('transform')).toMatch(/^rotate\(-45 /);
  });

  it('0 with two-word labels draws two straight <tspan> lines centred under the band', async () => {
    const fixture = await mount(R2Host);
    const bars = ticks((fixture.nativeElement as HTMLElement).querySelector('#bars')!);
    expect(bars).toHaveLength(8);
    expect(bars[0].getAttribute('transform')).toBeNull();
    expect(bars[0].getAttribute('text-anchor')).toBe('middle');
    const lines = Array.from(bars[0].querySelectorAll('tspan')).map((s) => s.textContent?.trim());
    expect(lines).toEqual(['Primer', 'período']);
    expect(bars[0].querySelectorAll('tspan')[0].getAttribute('dy')).toBe('-0.6em');
  });
});

// --- R3 -------------------------------------------------------------------------------------------

@Component({
  imports: [KcBarChart, KcKpiCard],
  template: `
    <kc-bar-chart [categories]="['a', 'b']" [series]="[{ name: 'S', data: [1, 2] }]" />
    <kc-kpi-card label="Inscritos" [value]="12" />
  `,
})
class R3Host {}

describe('R3 · dark theme: provideKaiCharts({ theme: { light, dark } })', () => {
  const pair = {
    light: { tooltipBg: '#1f2937', surface: '#fff' },
    dark: { tooltipBg: '#f9fafb', surface: '#111' },
  };

  afterEach(() => {
    document.head.querySelectorAll('style[data-kc-theme]').forEach((s) => s.remove());
  });

  it('emits one <style data-kc-theme> with the :root and .dark rules and no inline tokens', async () => {
    const fixture = await mount(R3Host, [provideKaiCharts({ theme: pair })]);
    const sheets = document.head.querySelectorAll('style[data-kc-theme]');
    expect(sheets).toHaveLength(1);
    const css = sheets[0].textContent ?? '';
    expect(css).toMatch(
      /^:root \{ [^}]*--kc-tooltip-bg: #1f2937;[^}]*\}\n\.dark \{ [^}]*--kc-tooltip-bg: #f9fafb;[^}]*\}$/,
    );
    expect(css).toContain('--kc-surface: #fff');
    expect(css).toContain('--kc-surface: #111');
    const root = fixture.nativeElement as HTMLElement;
    for (const selector of ['kc-bar-chart', 'kc-kpi-card']) {
      const el = root.querySelector<HTMLElement>(selector)!;
      expect(el.style.getPropertyValue('--kc-tooltip-bg')).toBe('');
      expect(el.style.getPropertyValue('--kc-surface')).toBe('');
    }
    expect(TestBed.inject(KC_THEME_PAIR)).toBe(pair);
  });

  it('is idempotent across hosts and honours darkSelector, the plain theme stays inline', async () => {
    await mount(R3Host, [provideKaiCharts({ theme: { ...pair, darkSelector: 'media' } })]);
    const css = document.head.querySelector('style[data-kc-theme]')?.textContent ?? '';
    expect(css).toContain('@media (prefers-color-scheme: dark) { :root {');
    expect(document.head.querySelectorAll('style[data-kc-theme]')).toHaveLength(1);
    TestBed.resetTestingModule();
    document.head.querySelectorAll('style[data-kc-theme]').forEach((s) => s.remove());
    const fixture = await mount(R3Host, [provideKaiCharts({ theme: { surface: '#eee' } })]);
    expect(document.head.querySelector('style[data-kc-theme]')).toBeNull();
    const bar = (fixture.nativeElement as HTMLElement).querySelector<HTMLElement>('kc-bar-chart')!;
    expect(bar.style.getPropertyValue('--kc-surface')).toBe('#eee');
  });
});

// --- R4 · R10 · R11 (KpiCard) --------------------------------------------------------------------

@Component({
  imports: [KcKpiCard, KcIcon, KcFooter],
  template: `
    <kc-kpi-card id="plain" label="Inscritos" [value]="12" />
    <kc-kpi-card id="card" label="Inscritos" [value]="12" variant="card" />
    <kc-kpi-card
      id="empty"
      label="Asistencia registrada"
      [value]="0"
      [emptyText]="empty()"
      [loading]="loading()"
      [spark]="[1, 2, 3]"
      [target]="0.8"
      [trend]="0.1"
      subtext="del período"
      reserveSlots
    >
      <svg kcIcon viewBox="0 0 10 10"><circle cx="5" cy="5" r="4" /></svg>
    </kc-kpi-card>
    <kc-kpi-card id="footer" label="Sin foto" [value]="7">
      <a kcFooter href="#/estudiantes">Ver detalle</a>
    </kc-kpi-card>
    <kc-kpi-card id="reserved" label="Sin foto" [value]="7" reserveSlots />
  `,
})
class KpiHost {
  empty = signal<string | undefined>('Sin clases cerradas en este período');
  loading = signal(false);
}

describe('R4 · KpiCard variant="plain"', () => {
  it('marks the root with .kc-kpi--plain by default and .kc-kpi--card with variant="card"', async () => {
    const root = (await mount(KpiHost)).nativeElement as HTMLElement;
    const plain = root.querySelector('#plain')!;
    expect(plain.classList).toContain('kc-kpi--plain');
    expect(plain.classList).not.toContain('kc-kpi--card');
    const card = root.querySelector('#card')!;
    expect(card.classList).toContain('kc-kpi--card');
    expect(card.classList).not.toContain('kc-kpi--plain');
  });
});

describe('R10 · KpiCard emptyText', () => {
  it('prints the text where the value goes, keeps icon, label and slots; drops spark, target and trend', async () => {
    const fixture = await mount(KpiHost);
    const card = (fixture.nativeElement as HTMLElement).querySelector('#empty')!;
    const empty = card.querySelector('[data-kc-part="empty"]')!;
    expect(empty.classList).toContain('kc-kpi__empty');
    expect(empty.textContent?.trim()).toBe('Sin clases cerradas en este período');
    expect(card.querySelector('[data-kc-part="value"]')).toBeNull();
    expect(card.querySelector('[data-kc-part="spark"]')).toBeNull();
    expect(card.querySelector('[data-kc-part="target"]')).toBeNull();
    expect(card.querySelector('.kc-trend')).toBeNull();
    expect(card.querySelector('[data-kc-part="icon"] svg')).not.toBeNull();
    expect(card.querySelector('[data-kc-part="label"]')?.textContent?.trim()).toBe(
      'Asistencia registrada',
    );
    expect(card.querySelectorAll('[data-kc-part="slot"]')).toHaveLength(2);
    expect(card.querySelector('[data-kc-part="caption"]')?.textContent?.trim()).toBe('del período');
    expect(card.getAttribute('aria-label')).toContain('Asistencia registrada');
  });

  it('loading wins over emptyText; without the text the value is back', async () => {
    const fixture = await mount(KpiHost);
    const host = fixture.componentInstance;
    const card = (fixture.nativeElement as HTMLElement).querySelector('#empty')!;
    host.loading.set(true);
    fixture.detectChanges();
    expect(card.classList).toContain('kc-kpi--loading');
    expect(card.querySelector('[data-kc-part="empty"]')).toBeNull();
    host.loading.set(false);
    host.empty.set(undefined);
    fixture.detectChanges();
    expect(card.querySelector('[data-kc-part="empty"]')).toBeNull();
    expect(card.querySelector('[data-kc-part="value"]')?.textContent?.trim()).toBe('0');
    expect(card.querySelector('[data-kc-part="spark"]')).not.toBeNull();
  });
});

describe('R11 · KpiCard footer slot', () => {
  it('projects [kcFooter] into .kc-kpi__footer; reserveSlots keeps the line; default has none', async () => {
    const root = (await mount(KpiHost)).nativeElement as HTMLElement;
    const footer = root.querySelector('#footer [data-kc-part="footer"]')!;
    expect(footer.classList).toContain('kc-kpi__footer');
    expect(footer.querySelector('a')?.textContent).toBe('Ver detalle');
    expect(footer.classList).not.toContain('kc-kpi__footer--reserved');
    const reserved = root.querySelector('#reserved [data-kc-part="footer"]')!;
    expect(reserved.classList).toContain('kc-kpi__footer--reserved');
    expect(reserved.textContent?.trim()).toBe('');
    expect(root.querySelector('#plain [data-kc-part="footer"]')).toBeNull();
  });
});

// --- R5 -------------------------------------------------------------------------------------------

@Component({
  imports: [KcFunnelChart, KcGaugeChart],
  template: `
    <kc-funnel-chart id="funnel" [steps]="steps" [printable]="printable()" />
    <kc-gauge-chart
      id="gauge"
      [value]="72.5"
      [bands]="bands"
      [target]="{ value: 80 }"
      caption="del semestre"
      [printable]="printable()"
    />
  `,
})
class R5Host {
  printable = signal(false);
  steps = [
    { label: 'Inscritos', value: 100 },
    { label: 'Cursando', value: 80 },
    { label: 'Aprobados', value: 60 },
  ];
  bands = [
    { from: 0, to: 50, label: 'Bajo', tone: 'danger' as const },
    { from: 50, to: 80, label: 'Aceptable', tone: 'warning' as const },
    { from: 80, to: 100, label: 'Bueno', tone: 'success' as const },
  ];
}

describe('R5 · printable (FunnelChart, GaugeChart)', () => {
  it('by default the gauge texts are HTML only and the funnel labels carry no halo class', async () => {
    const root = (await mount(R5Host)).nativeElement as HTMLElement;
    expect(root.querySelectorAll('#gauge svg text')).toHaveLength(0);
    expect(root.querySelectorAll('#gauge .kc-print-hidden')).toHaveLength(0);
    expect(root.querySelectorAll('#funnel .kc-funnel__label--svg')).toHaveLength(0);
  });

  it('draws value, band, caption and target as <text> in the svg and hides the HTML copies', async () => {
    const fixture = await mount(R5Host);
    fixture.componentInstance.printable.set(true);
    fixture.detectChanges();
    const root = fixture.nativeElement as HTMLElement;
    const value = root.querySelector('#gauge svg text.kc-gauge__value--svg')!;
    expect(value.textContent?.trim()).toContain('72,5');
    const captions = Array.from(root.querySelectorAll('#gauge svg text.kc-gauge__caption--svg'));
    expect(captions.map((c) => c.textContent?.trim())).toEqual(['Aceptable', 'del semestre']);
    expect(root.querySelector('#gauge svg text.kc-gauge__target--svg')?.textContent).toContain(
      '80',
    );
    for (const selector of ['.kc-gauge__center', '.kc-gauge__caption', '.kc-gauge__target-label']) {
      const el = root.querySelector(`#gauge ${selector}`)!;
      expect(el.classList).toContain('kc-print-hidden');
      expect(el.getAttribute('aria-hidden')).toBe('true');
    }
    // Still a meter for assistive tech.
    expect(root.querySelector('#gauge [role="meter"]')?.getAttribute('aria-valuetext')).toContain(
      '72,5',
    );
    const labels = root.querySelectorAll('#funnel text.kc-funnel__text.kc-funnel__label--svg');
    expect(labels).toHaveLength(3);
    // No → glyph in any SVG text.
    root.querySelectorAll('text').forEach((t) => expect(t.textContent).not.toContain('→'));
  });
});

// --- R6 · R7 (LineChart) --------------------------------------------------------------------------

@Component({
  imports: [KcLineChart],
  template: `
    <div style="width: 640px">
      <kc-line-chart
        id="band"
        [categories]="periods"
        [series]="rates"
        [partialFrom]="5"
        [showCategoryAxis]="false"
        [partialLegend]="partialLegend()"
      />
      <kc-line-chart id="noband" [categories]="periods" [series]="rates" />
      <kc-line-chart
        id="ref"
        [categories]="periods"
        [series]="cohorts"
        [referenceLines]="refs()"
        [referenceLabelAnchor]="anchor()"
        [showEndValues]="endValues()"
        endLabel="name"
        [valueFormat]="{ minimumFractionDigits: 2, maximumFractionDigits: 2 }"
      />
    </div>
  `,
})
class LineHost {
  periods = PERIODS;
  rates = [{ name: 'Aprobación', data: [0.7, 0.72, 0.68, 0.75, 0.74, 0.5] }];
  cohorts = [15, 10.4, 9.8, 10.1].map((last, i) => ({
    name: `Cohorte ${2018 + i}`,
    data: [14, 13.5, 13, 12.5, 12, last],
  }));
  partialLegend = signal(true);
  refs = signal<{ value: number; label: string; labelAnchor?: 'start' | 'end' }[]>([
    { value: 10, label: 'Mínimo aprobatorio' },
  ]);
  anchor = signal<'start' | 'end'>('end');
  endValues = signal(false);
}

describe('R6 · partial band without a category axis, partialLegend', () => {
  const PARTIAL = 'Parcial';
  it('draws .kc-partial-band with its hatch even with showCategoryAxis=false; none without partialFrom', async () => {
    const fixture = await mount(LineHost);
    const root = fixture.nativeElement as HTMLElement;
    const band = root.querySelector<SVGRectElement>('#band rect.kc-partial-band')!;
    expect(band).not.toBeNull();
    expect(band.getAttribute('fill')).toMatch(/^url\(#kc-line-partial-\d+\)$/);
    expect(root.querySelector('#band pattern rect.kc-partial-band__stripe')).not.toBeNull();
    expect(ticks(root.querySelector('#band')!)).toHaveLength(0);
    expect(Number(band.getAttribute('width'))).toBeGreaterThan(0);
    expect(root.querySelector('#noband rect.kc-partial-band')).toBeNull();
    expect(root.querySelector('#noband defs')).toBeNull();
  });

  it('partialLegend=false hides the «Parcial» entry', async () => {
    const fixture = await mount(LineHost);
    const root = fixture.nativeElement as HTMLElement;
    const legendTexts = () =>
      Array.from(root.querySelectorAll('#band [data-kc-part="legend-item"]')).map((li) =>
        li.textContent?.trim(),
      );
    expect(legendTexts()).toEqual(['Aprobación', PARTIAL]);
    fixture.componentInstance.partialLegend.set(false);
    fixture.detectChanges();
    expect(root.querySelector('#band [data-kc-part="legend"]')).toBeNull();
    expect(root.querySelector('#band rect.kc-partial-band')).not.toBeNull();
  });
});

describe('R7 · reference label vs. end labels', () => {
  const refLabel = (root: HTMLElement) =>
    root.querySelector<SVGTextElement>('#ref [data-kc-part="reference-label"]')!;

  it('sits at the right end by default and moves to the start when an end label covers it', async () => {
    const fixture = await mount(LineHost);
    const root = fixture.nativeElement as HTMLElement;
    expect(refLabel(root).getAttribute('text-anchor')).toBe('end');
    const endX = Number(refLabel(root).getAttribute('x'));
    fixture.componentInstance.endValues.set(true);
    fixture.detectChanges();
    expect(root.querySelectorAll('#ref [data-kc-part="value-label"]').length).toBeGreaterThan(0);
    expect(refLabel(root).getAttribute('text-anchor')).toBe('start');
    expect(Number(refLabel(root).getAttribute('x'))).toBeLessThan(endX);
  });

  it('honours referenceLabelAnchor and a per-line labelAnchor', async () => {
    const fixture = await mount(LineHost);
    const root = fixture.nativeElement as HTMLElement;
    fixture.componentInstance.anchor.set('start');
    fixture.detectChanges();
    expect(refLabel(root).getAttribute('text-anchor')).toBe('start');
    fixture.componentInstance.refs.set([
      { value: 10, label: 'Mínimo aprobatorio', labelAnchor: 'end' },
    ]);
    fixture.componentInstance.endValues.set(true);
    fixture.detectChanges();
    expect(refLabel(root).getAttribute('text-anchor')).toBe('end');
  });
});

// --- R8 -------------------------------------------------------------------------------------------

@Component({
  imports: [KcHeatmap],
  template: `
    <kc-heatmap
      [rows]="['Lun', 'Mar']"
      [columns]="blocks"
      [data]="data"
      [columnGroups]="groups()"
      rowTotals
      columnTotals
    />
  `,
})
class R8Host {
  blocks = BLOCKS;
  data = [
    [3, 1, 2, 4, 0],
    [1, 2, 0, 3, 5],
  ];
  groups = signal<{ label: string; columns: number }[] | undefined>(undefined);
}

describe('R8 · Heatmap columnGroups', () => {
  it('renders no header band by default and a <th colspan> per group with dividers', async () => {
    const fixture = await mount(R8Host);
    const root = fixture.nativeElement as HTMLElement;
    expect(root.querySelectorAll('thead tr')).toHaveLength(1);
    expect(root.querySelector('[data-kc-part="column-group"]')).toBeNull();
    fixture.componentInstance.groups.set([
      { label: '07:00', columns: 2 },
      { label: '07:45', columns: 1 },
      { label: '08:30', columns: 1 },
    ]);
    fixture.detectChanges();
    expect(root.querySelectorAll('thead tr')).toHaveLength(2);
    const groups = Array.from(root.querySelectorAll('[data-kc-part="column-group"]'));
    expect(groups.map((g) => g.textContent?.trim())).toEqual(['07:00', '07:45', '08:30']);
    expect(groups.map((g) => g.getAttribute('colspan'))).toEqual(['2', '1', '1']);
    expect(groups.every((g) => g.classList.contains('kc-heatmap__col-group'))).toBe(true);
    // The first row of the band: label column + groups + the ungrouped column + the totals column.
    const bandCells = root.querySelectorAll('thead tr:first-child th');
    expect(bandCells).toHaveLength(1 + 3 + 1 + 1);
    expect(bandCells[4].getAttribute('colspan')).toBe('1');
    // Dividers at the first column of every group but the first (header, cells and totals).
    const headers = Array.from(root.querySelectorAll('[data-kc-part="column-header"]'));
    expect(headers.map((h) => h.classList.contains('kc-heatmap__col-divider'))).toEqual([
      false,
      false,
      true,
      true,
      false,
    ]);
    const firstRow = Array.from(
      root.querySelectorAll('tbody tr:first-child [data-kc-part="cell"]'),
    );
    expect(firstRow.map((c) => c.classList.contains('kc-heatmap__col-divider'))).toEqual([
      false,
      false,
      true,
      true,
      false,
    ]);
    const totals = Array.from(root.querySelectorAll('[data-kc-part="column-total"]'));
    expect(totals.filter((t) => t.classList.contains('kc-heatmap__col-divider'))).toHaveLength(2);
  });
});

// --- R9 -------------------------------------------------------------------------------------------

@Component({
  imports: [KcScatterChart],
  template: `
    <div style="width: 600px">
      <kc-scatter-chart id="auto" [height]="300" [series]="series" />
      <kc-scatter-chart id="zero" [height]="300" [series]="series" includeZero />
      <kc-scatter-chart id="fit" [height]="300" [series]="series" [includeZero]="false" />
    </div>
  `,
})
class R9Host {
  series = [
    {
      name: 'Índice',
      points: Array.from({ length: 50 }, (_, i) => ({ x: i + 1, y: 10 + (i % 11) })),
    },
  ];
}

describe('R9 · ScatterChart includeZero', () => {
  const yTicks = (root: HTMLElement, id: string) =>
    Array.from(root.querySelectorAll(`#${id} [data-kc-part="axis-y"] text.kc-scatter__tick`))
      .map((t) => t.textContent?.trim())
      .filter((t) => t && /^\d+$/.test(t));

  it('omitted keeps the 0.26 domain; true forces zero; false fits the data with padding', async () => {
    const root = (await mount(R9Host)).nativeElement as HTMLElement;
    const auto = yTicks(root, 'auto');
    expect(auto).toContain('10');
    expect(auto).toContain('20');
    expect(yTicks(root, 'zero')).toContain('0');
    const fit = yTicks(root, 'fit');
    expect(fit).toContain('8');
    expect(fit).toContain('22');
    expect(fit).not.toContain('0');
  });
});
