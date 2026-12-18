import { KpBehavior, onLocaleChange } from '@ketpsi-net/ui-core';
import { dateFormat, niceTicks, numberFormat } from './format';

/**
 * `line`: lines only; `area`: lines over a light wash; `column`: grouped columns; `stacked-column`: one stack per label;
 * `bar` and `stacked-bar`: the same as horizontal bars, a row per label; `donut`: the parts of a whole, a slice per
 * label, from the first series.
 */
export type KpChartType = 'line' | 'area' | 'column' | 'stacked-column' | 'bar' | 'stacked-bar' | 'donut';

export interface KpChartSeries {
  readonly name: string;
  /** One value per label; `null` is a gap (no point, no column). */
  readonly values: readonly (number | null)[];
  /** A CSS color. Default: the next of the eight `--kp-chart-N` colors, in order. */
  readonly color?: string;
}

/** What a chart shows. */
export interface KpChartData {
  readonly type: KpChartType;
  /** One per point or group, in order (time order for time). `Date`s are shown in the locale's calendar. */
  readonly labels: readonly (string | Date)[];
  readonly series: readonly KpChartSeries[];
  /** Formats values in the tooltip, the table and the line's end label. Default: grouped digits. Ticks are compact. */
  readonly number?: Intl.NumberFormatOptions;
  /** Formats `Date` labels. Default: day and short month. */
  readonly date?: Intl.DateTimeFormatOptions;
  /** The chart's accessible name. Default: the host's `aria-label`, else its `<figcaption>`. */
  readonly label?: string;
}

/** Identity helper that checks a chart's data. */
export function defineChart(data: KpChartData): KpChartData {
  return data;
}

const registry = new Map<string, KpChartData>();
const listeners = new Map<string, Set<() => void>>();

/** Registers a chart's data under a name, for `<figure kp-chart="name">`. Registering a name again updates its charts. */
export function registerChart(name: string, data: KpChartData): void {
  registry.set(name, data);
  for (const listener of listeners.get(name) ?? []) listener();
}

export function getChart(name: string): KpChartData | undefined {
  return registry.get(name);
}

function onChartRegistered(name: string, listener: () => void, signal: AbortSignal): void {
  let set = listeners.get(name);
  if (!set) listeners.set(name, (set = new Set()));
  set.add(listener);
  signal.addEventListener('abort', () => set.delete(listener), { once: true });
}

/** Colors beyond the eighth series are gray: more hues would not stay apart, for color-blind readers above all. */
const SLOTS = 8;
const seriesColor = (series: KpChartSeries, index: number) => series.color ?? (index < SLOTS ? `var(--kp-chart-${index + 1})` : 'var(--kp-chart-other)');

const SVG = 'http://www.w3.org/2000/svg';

function svg<K extends keyof SVGElementTagNameMap>(name: K, attributes: Record<string, string | number> = {}): SVGElementTagNameMap[K] {
  const element = document.createElementNS(SVG, name);
  for (const [key, value] of Object.entries(attributes)) element.setAttribute(key, String(value));
  return element;
}

/** A column path: a 4px rounded data end, square at the baseline. Grows up from `bottom` to `top`. */
function columnPath(x: number, top: number, width: number, bottom: number, rounded = true): string {
  const height = bottom - top;
  if (height <= 0.5 || width <= 0) return '';
  const r = rounded ? Math.min(4, width / 2, height) : 0;
  return `M${x},${bottom}V${top + r}Q${x},${top} ${x + r},${top}H${x + width - r}Q${x + width},${top} ${x + width},${top + r}V${bottom}Z`;
}

const isBar = (type: KpChartType) => type === 'bar' || type === 'stacked-bar';
/** A donut's parts take the series colors in label order. */
const partColor = (index: number) => (index < SLOTS ? `var(--kp-chart-${index + 1})` : 'var(--kp-chart-other)');

/** A bar path: a 4px rounded data end, square at the baseline. Grows from `from` to `to`, leftwards when `to < from`. */
function barPath(from: number, to: number, top: number, thickness: number, rounded = true): string {
  const length = Math.abs(to - from);
  if (length <= 0.5 || thickness <= 0) return '';
  const r = rounded ? Math.min(4, thickness / 2, length) : 0;
  const d = to > from ? 1 : -1;
  const bottom = top + thickness;
  return `M${from},${top}H${to - d * r}Q${to},${top} ${to},${top + r}V${bottom - r}Q${to},${bottom} ${to - d * r},${bottom}H${from}Z`;
}

const TURN = Math.PI * 2;

/** A ring slice from angle `start` to `end`: radians, 0 at the top, clockwise. */
function slicePath(cx: number, cy: number, outer: number, inner: number, start: number, end: number): string {
  const at = (r: number, a: number) => `${cx + r * Math.sin(a)},${cy - r * Math.cos(a)}`;
  if (end - start >= TURN - 1e-6) {
    // A whole ring: two halves each way, since one arc cannot start and end at the same point.
    const half = start + Math.PI;
    return (
      `M${at(outer, start)}A${outer},${outer} 0 1 1 ${at(outer, half)}A${outer},${outer} 0 1 1 ${at(outer, start)}Z` +
      `M${at(inner, start)}A${inner},${inner} 0 1 0 ${at(inner, half)}A${inner},${inner} 0 1 0 ${at(inner, start)}Z`
    );
  }
  const large = end - start > Math.PI ? 1 : 0;
  return `M${at(outer, start)}A${outer},${outer} 0 ${large} 1 ${at(outer, end)}L${at(inner, end)}A${inner},${inner} 0 ${large} 0 ${at(inner, start)}Z`;
}

const MARGIN = { top: 20, bottom: 28, start: 64, end: 16 };
/** Used when the host has no width yet (not in the page's layout, or in tests). */
const FALLBACK_WIDTH = 600;

/**
 * `<figure kp-chart>`: a line, area, column, bar or donut chart, drawn in SVG from `data` (or the data registered
 * under the attribute's value). It follows the theme's colors, light and dark, the reading direction (time runs right
 * to left in a right-to-left page) and the page's digits. It has a legend for two or more series, a tooltip on hover
 * and focus (the arrow keys move it), and the same numbers as a table: `view="table"` shows it instead of the chart.
 */
export class KpChart extends KpBehavior {
  static readonly attribute = 'kp-chart';
  static readonly observedAttributes = ['height', 'view'];

  #data: KpChartData | undefined;
  #assigned = false;
  #legend!: HTMLUListElement;
  #plot!: HTMLDivElement;
  #svg!: SVGSVGElement;
  #tip!: HTMLDivElement;
  #table!: HTMLTableElement;
  #active = -1;
  #width = 0;
  /** Where the last drawing put the rows of a bar chart, and the slices of a donut: for the tooltip and the pointer. */
  #bars: { band: number; plotStart: number; ends: number[] } | undefined;
  #donut: { cx: number; cy: number; outer: number; inner: number; angles: [number, number][]; values: number[]; total: number } | undefined;

  /** What the chart shows. Setting it wins over a registered name. */
  get data(): KpChartData | undefined {
    return this.#data;
  }

  set data(data: KpChartData | undefined) {
    this.#assigned = data !== undefined;
    this.#data = data;
    this.#render();
  }

  /** The `height` attribute; else 240, or for bars as tall as their rows need. */
  get height(): number {
    const value = Number(this.host.getAttribute('height'));
    if (value > 0) return value;
    const data = this.#data;
    if (data && isBar(data.type)) {
      const n = data.type === 'bar' ? data.series.length : 1;
      return MARGIN.top + data.labels.length * Math.max(32, n * 16 + (n - 1) * 2 + 16) + MARGIN.bottom;
    }
    return 240;
  }

  override connected(): void {
    const host = this.host;
    if (!host.hasAttribute('role') && host.localName !== 'figure') host.setAttribute('role', 'figure');
    this.#legend = document.createElement('ul');
    this.#legend.setAttribute('kp-chart-legend', '');
    this.#legend.setAttribute('aria-hidden', 'true'); // the table and the tooltip carry the series names
    this.#plot = document.createElement('div');
    this.#plot.setAttribute('kp-chart-plot', '');
    this.#svg = svg('svg', { role: 'img', tabindex: 0 });
    this.#tip = document.createElement('div');
    this.#tip.setAttribute('kp-chart-tooltip', '');
    this.#tip.hidden = true;
    this.#plot.append(this.#svg, this.#tip);
    this.#table = document.createElement('table');
    this.#table.setAttribute('kp-chart-table', '');
    const caption = host.querySelector(':scope > figcaption');
    // After the caption (or first), so a figcaption at the end stays there.
    if (caption && caption === host.firstElementChild) caption.after(this.#legend, this.#plot, this.#table);
    else host.prepend(this.#legend, this.#plot, this.#table);

    const signal = this.signal;
    this.#svg.addEventListener('pointermove', event => this.#point(event), { signal });
    this.#svg.addEventListener('pointerleave', () => this.#show(-1), { signal });
    this.#svg.addEventListener('blur', () => this.#show(-1), { signal });
    this.#svg.addEventListener('focus', () => this.#show(Math.max(0, this.#active)), { signal });
    this.#svg.addEventListener('keydown', event => this.#key(event), { signal });
    if (typeof ResizeObserver === 'function') {
      const observer = new ResizeObserver(() => {
        if (this.#plot.clientWidth !== this.#width) this.#draw();
      });
      observer.observe(this.#plot);
      signal.addEventListener('abort', () => observer.disconnect(), { once: true });
    }
    // The texts now; the drawing again once the page has taken the new locale's direction, which happens right after.
    onLocaleChange(() => {
      this.#render();
      queueMicrotask(() => this.#draw());
    }, signal);
    this.#follow(host.getAttribute(KpChart.attribute) ?? '');
  }

  #name = '';
  #nameWatch: AbortController | undefined;

  /** Shows the chart registered under `name` (unless data was set in code) and redraws when it is registered again. */
  #follow(name: string): void {
    this.#name = name;
    this.#nameWatch?.abort();
    this.#nameWatch = undefined;
    if (name) {
      this.#nameWatch = new AbortController();
      this.signal.addEventListener('abort', () => this.#nameWatch?.abort(), { once: true });
      onChartRegistered(
        name,
        () => {
          if (this.#assigned) return;
          this.#data = getChart(name);
          this.#render();
        },
        this.#nameWatch.signal,
      );
    }
    if (!this.#assigned) this.#data = name ? getChart(name) : undefined;
    this.#render();
  }

  override disconnected(): void {
    this.#legend.remove();
    this.#plot.remove();
    this.#table.remove();
  }

  override attributeChanged(name: string, _old: string | null, value: string | null): void {
    if (!this.#plot) return;
    if (name === KpChart.attribute) {
      if (value !== null && value !== this.#name) this.#follow(value);
    } else if (name === 'view') this.#applyView();
    else this.#draw();
  }

  get #rtl(): boolean {
    return getComputedStyle(this.host).direction === 'rtl';
  }

  #applyView(): void {
    const table = this.host.getAttribute('view') === 'table';
    this.#plot.hidden = table;
    const data = this.#data;
    const named = data?.type === 'donut' ? data.labels.length : (data?.series.length ?? 0);
    this.#legend.hidden = table || named < 2;
    this.#table.hidden = !table;
  }

  #labelText(label: string | Date): string {
    return label instanceof Date ? dateFormat(this.host, this.#data?.date ?? { day: 'numeric', month: 'short' }).format(label) : label;
  }

  #formatValue(value: number | null | undefined): string {
    return value === null || value === undefined ? '–' : numberFormat(this.host, this.#data?.number ?? {}).format(value);
  }

  #formatShare(share: number): string {
    return numberFormat(this.host, { style: 'percent', maximumFractionDigits: share > 0 && share < 0.01 ? 1 : 0 }).format(share);
  }

  /** A donut's values: the first series, a part per label; gaps and negatives count as 0. */
  #parts(): { values: number[]; total: number } {
    const data = this.#data!;
    const values = data.labels.map((_, index) => Math.max(0, data.series[0]?.values[index] ?? 0));
    return { values, total: values.reduce((sum, value) => sum + value, 0) };
  }

  #render(): void {
    if (!this.#plot) return;
    const data = this.#data;
    const name = data?.label ?? this.host.getAttribute('aria-label') ?? this.host.querySelector(':scope > figcaption')?.textContent?.trim() ?? '';
    this.#svg.setAttribute('aria-label', name);
    this.#renderLegend();
    this.#renderTable();
    this.#applyView();
    this.#active = -1;
    this.#tip.hidden = true;
    this.#draw();
  }

  #renderLegend(): void {
    const data = this.#data;
    const swatch = data?.type === 'line' ? 'line' : 'box';
    if (data?.type === 'donut') {
      // A donut names its parts, each with its share.
      const { values, total } = this.#parts();
      this.#legend.replaceChildren(
        ...data.labels.map((label, index) => {
          const item = document.createElement('li');
          const key = document.createElement('span');
          key.setAttribute('kp-chart-key', 'box');
          key.style.setProperty('--_key-color', partColor(index));
          const share = document.createElement('span');
          share.setAttribute('kp-chart-legend-value', '');
          share.textContent = total ? this.#formatShare(values[index]! / total) : '';
          item.append(key, this.#labelText(label), share);
          return item;
        }),
      );
      return;
    }
    this.#legend.replaceChildren(
      ...(data?.series ?? []).map((series, index) => {
        const item = document.createElement('li');
        const key = document.createElement('span');
        key.setAttribute('kp-chart-key', swatch);
        key.style.setProperty('--_key-color', seriesColor(series, index));
        item.append(key, series.name);
        return item;
      }),
    );
  }

  /** The same numbers as a table: a row per label, a column per series. */
  #renderTable(): void {
    const data = this.#data;
    const table = this.#table;
    table.replaceChildren();
    if (!data) return;
    const caption = table.createCaption();
    caption.textContent = data.label ?? this.host.getAttribute('aria-label') ?? '';
    caption.hidden = !caption.textContent;
    const head = table.createTHead().insertRow();
    head.append(document.createElement('td'));
    const donut = data.type === 'donut';
    const shown = donut ? data.series.slice(0, 1) : data.series;
    const { values, total } = donut ? this.#parts() : { values: [], total: 0 };
    for (const series of shown) {
      const th = document.createElement('th');
      th.scope = 'col';
      th.textContent = series.name;
      head.append(th);
    }
    const body = table.createTBody();
    data.labels.forEach((label, index) => {
      const row = body.insertRow();
      const th = document.createElement('th');
      th.scope = 'row';
      th.textContent = this.#labelText(label);
      row.append(th);
      for (const series of shown) {
        const cell = row.insertCell();
        cell.textContent = this.#formatValue(series.values[index]);
        if (donut && total) cell.textContent += ` (${this.#formatShare(values[index]! / total)})`;
      }
    });
  }

  // ---- drawing -------------------------------------------------------------------------------------------------

  #scale(): { top: number; y: (value: number) => number; bottom: number; ticks: number[] } {
    const data = this.#data!;
    const height = this.height;
    const stacked = data.type === 'stacked-column';
    const values = stacked
      ? data.labels.map((_, index) => data.series.reduce((sum, series) => sum + Math.max(0, series.values[index] ?? 0), 0))
      : data.series.flatMap(series => series.values.map(value => value ?? 0));
    const ticks = niceTicks(Math.max(0, ...values));
    const top = ticks[ticks.length - 1]!;
    const bottom = height - MARGIN.bottom;
    return { top, bottom, ticks, y: value => bottom - (Math.max(0, value) / top) * (bottom - MARGIN.top) };
  }

  /** The x of a slot's center, mirrored in a right-to-left page. */
  #x(index: number): number {
    const data = this.#data!;
    const count = data.labels.length;
    const plot = this.#width - MARGIN.start - MARGIN.end;
    const lines = data.type === 'line' || data.type === 'area';
    const along = count <= 1 ? plot / 2 : lines ? (index / (count - 1)) * plot : (index + 0.5) * (plot / count);
    return this.#rtl ? this.#width - MARGIN.start - along : MARGIN.start + along;
  }

  #draw(): void {
    const data = this.#data;
    const svgElement = this.#svg;
    if (!svgElement) return;
    this.#width = this.#plot.clientWidth || FALLBACK_WIDTH;
    const height = this.height;
    svgElement.setAttribute('width', String(this.#width));
    svgElement.setAttribute('height', String(height));
    svgElement.setAttribute('viewBox', `0 0 ${this.#width} ${height}`);
    this.#bars = undefined;
    this.#donut = undefined;
    if (!data || !data.labels.length) {
      svgElement.replaceChildren();
      return;
    }
    if (data.type === 'donut' || isBar(data.type)) {
      svgElement.replaceChildren();
      const groups = data.type === 'donut' ? this.#drawDonut() : this.#drawBars();
      svgElement.replaceChildren(...groups, svg('g', { 'kp-chart-hover': '' }));
      if (this.#active >= 0) this.#show(this.#active);
      return;
    }
    const rtl = this.#rtl;
    const { ticks, y } = this.#scale();
    const tickFormat = numberFormat(this.host, { notation: 'compact', maximumFractionDigits: 1 });

    // Grid and ticks: the axis at the start edge, the plot to the end margin.
    const axis = svg('g', { 'kp-chart-axis': '' });
    const [from, to] = rtl ? [MARGIN.end, this.#width - MARGIN.start] : [MARGIN.start, this.#width - MARGIN.end];
    const tickX = rtl ? this.#width - MARGIN.start + 8 : MARGIN.start - 8;
    for (const tick of ticks) {
      axis.append(svg('line', { [tick === 0 ? 'kp-chart-baseline' : 'kp-chart-grid']: '', x1: from, x2: to, y1: y(tick), y2: y(tick) }));
      // The SVG lays out left to right (charts.css), so the anchor says which way the text runs from the axis.
      const text = svg('text', { x: tickX, y: y(tick), 'dominant-baseline': 'middle', 'text-anchor': rtl ? 'start' : 'end' });
      text.textContent = tickFormat.format(tick);
      axis.append(text);
    }
    // Labels along the bottom: about one per 90px, the last one always.
    const count = data.labels.length;
    const every = Math.max(1, Math.ceil(count / Math.max(1, Math.floor((this.#width - MARGIN.start) / 90))));
    data.labels.forEach((label, index) => {
      const last = index === count - 1;
      if (!last && (index % every !== 0 || count - 1 - index < every / 2)) return;
      const text = svg('text', { x: this.#x(index), y: height - 8, 'text-anchor': 'middle' });
      text.textContent = this.#labelText(label);
      axis.append(text);
    });

    const marks = svg('g', { 'kp-chart-marks': '' });
    if (data.type === 'line' || data.type === 'area') this.#drawLines(marks);
    else this.#drawColumns(marks);
    svgElement.replaceChildren(axis, marks, svg('g', { 'kp-chart-hover': '' }));
    if (this.#active >= 0) this.#show(this.#active);
  }

  #drawLines(group: SVGGElement): void {
    const data = this.#data!;
    const { y, bottom } = this.#scale();
    const rtl = this.#rtl;
    data.series.forEach((series, s) => {
      const color = seriesColor(series, s);
      // A gap (null) breaks the line into runs.
      const runs: [number, number][][] = [[]];
      series.values.forEach((value, index) => {
        if (value === null || value === undefined) runs.push([]);
        else runs[runs.length - 1]!.push([this.#x(index), y(value)]);
      });
      for (const run of runs.filter(points => points.length)) {
        const line = run.map(([px, py], index) => `${index ? 'L' : 'M'}${px},${py}`).join('');
        if (data.type === 'area') {
          const first = run[0]!;
          const last = run[run.length - 1]!;
          group.append(svg('path', { 'kp-chart-area': '', d: `${line}L${last[0]},${bottom}L${first[0]},${bottom}Z`, fill: color }));
        }
        group.append(svg('path', { 'kp-chart-line': '', d: line, stroke: color }));
        if (run.length === 1) group.append(svg('circle', { 'kp-chart-dot': '', cx: run[0]![0], cy: run[0]![1], r: 4, fill: color }));
      }
      // The last value, at the end of the line.
      const lastIndex = series.values.findLastIndex(value => value !== null && value !== undefined);
      if (lastIndex < 0) return;
      const end: [number, number] = [this.#x(lastIndex), y(series.values[lastIndex]!)];
      group.append(svg('circle', { 'kp-chart-dot': '', cx: end[0], cy: end[1], r: 4, fill: color }));
      if (data.series.length <= 4) {
        const label = svg('text', { 'kp-chart-value': '', x: end[0], y: end[1] - 12, 'text-anchor': rtl ? 'start' : 'end' });
        label.textContent = this.#formatValue(series.values[lastIndex]);
        group.append(label);
      }
    });
  }

  /** The columns of one label: their x and width; at most 24px wide, 2px apart. Stacked: one column. */
  #columns(index: number): { x: number; width: number }[] {
    const data = this.#data!;
    const plot = this.#width - MARGIN.start - MARGIN.end;
    const band = plot / data.labels.length;
    const stacked = data.type === 'stacked-column';
    const n = stacked ? 1 : data.series.length;
    const width = Math.max(2, Math.min(24, (band * 0.7 - (n - 1) * 2) / n));
    const total = n * width + (n - 1) * 2;
    const center = this.#x(index);
    const rtl = this.#rtl;
    return Array.from({ length: n }, (_, s) => {
      const offset = -total / 2 + s * (width + 2);
      return { x: rtl ? center - offset - width : center + offset, width };
    });
  }

  #drawColumns(group: SVGGElement): void {
    const data = this.#data!;
    const { y, bottom } = this.#scale();
    data.labels.forEach((_, index) => {
      const columns = this.#columns(index);
      if (data.type === 'stacked-column') {
        // Segments from the baseline up, 2px of surface between them; only the top one is rounded.
        const { x, width } = columns[0]!;
        let base = 0;
        const segments = data.series.map((series, s) => ({ value: Math.max(0, series.values[index] ?? 0), color: seriesColor(series, s) })).filter(segment => segment.value > 0);
        segments.forEach((segment, position) => {
          const lower = y(base) - (position ? 1 : 0);
          base += segment.value;
          const upper = y(base) + (position < segments.length - 1 ? 1 : 0);
          group.append(svg('path', { d: columnPath(x, upper, width, lower, position === segments.length - 1), fill: segment.color }));
        });
        return;
      }
      columns.forEach(({ x, width }, s) => {
        const series = data.series[s]!;
        const value = series.values[index];
        if (value === null || value === undefined) return;
        group.append(svg('path', { d: columnPath(x, y(value), width, bottom), fill: seriesColor(series, s) }));
      });
    });
  }

  /** The widths of texts as drawn in the chart (an estimate where the page has no layout). */
  #measure(texts: string[], attribute: string): number[] {
    const probe = svg('g', { 'kp-chart-axis': '' });
    const nodes = texts.map(text => {
      const node = svg('text', { [attribute]: '' });
      node.textContent = text;
      return node;
    });
    probe.append(...nodes);
    this.#svg.append(probe);
    const widths = nodes.map((node, index) => {
      let width = 0;
      try {
        width = typeof node.getComputedTextLength === 'function' ? node.getComputedTextLength() : 0;
      } catch {
        width = 0;
      }
      return width || texts[index]!.length * 7;
    });
    probe.remove();
    return widths;
  }

  /** Horizontal bars: a row per label, its name at the start edge, the values growing toward the end edge. */
  #drawBars(): SVGGElement[] {
    const data = this.#data!;
    const rtl = this.#rtl;
    const width = this.#width;
    const height = this.height;
    const stacked = data.type === 'stacked-bar';
    const count = data.labels.length;
    const totals = data.labels.map((_, index) => data.series.reduce((sum, series) => sum + Math.max(0, series.values[index] ?? 0), 0));
    const values = stacked ? totals : data.series.flatMap(series => series.values.map(value => Math.max(0, value ?? 0)));
    const ticks = niceTicks(Math.max(0, ...values));
    const top = ticks[ticks.length - 1]!;
    // One series or stacks: the value (or the total) at the end of each bar.
    const ends = stacked ? totals : data.series.length === 1 ? data.series[0]!.values : undefined;
    const endTexts = ends?.map(value => (value === null || value === undefined ? '' : this.#formatValue(value))) ?? [];

    const names = data.labels.map(label => this.#labelText(label));
    const nameWidths = this.#measure(names, 'kp-chart-category');
    const plotStart = Math.min(width * 0.4, Math.max(40, Math.max(...nameWidths) + 16));
    const endWidths = ends ? this.#measure(endTexts, 'kp-chart-value') : [];
    const endSpace = ends ? Math.max(MARGIN.end, Math.max(0, ...endWidths) + 12) : 24;
    const plot = Math.max(1, width - endSpace - plotStart);
    // In reading order, then mirrored in a right-to-left page.
    const along = (value: number) => plotStart + (Math.max(0, value) / top) * plot;
    const x = (position: number) => (rtl ? width - position : position);
    const band = (height - MARGIN.top - MARGIN.bottom) / count;
    const n = stacked ? 1 : data.series.length;
    const thickness = Math.max(2, Math.min(24, (band * 0.7 - (n - 1) * 2) / n));
    // Where each row's ink ends, in reading order: the longest bar (or the stack), then its value.
    const rowEnds = data.labels.map((_, index) => {
      const longest = stacked ? totals[index]! : Math.max(0, ...data.series.map(series => series.values[index] ?? 0));
      return along(longest) + (ends ? 6 + (endWidths[index] ?? 0) : 0);
    });
    this.#bars = { band, plotStart, ends: rowEnds };

    const axis = svg('g', { 'kp-chart-axis': '' });
    const tickFormat = numberFormat(this.host, { notation: 'compact', maximumFractionDigits: 1 });
    for (const tick of ticks) {
      const tx = x(along(tick));
      axis.append(svg('line', { [tick === 0 ? 'kp-chart-baseline' : 'kp-chart-grid']: '', x1: tx, x2: tx, y1: MARGIN.top, y2: height - MARGIN.bottom }));
      const text = svg('text', { x: tx, y: height - 8, 'text-anchor': 'middle' });
      text.textContent = tickFormat.format(tick);
      axis.append(text);
    }
    names.forEach((name, index) => {
      const room = plotStart - 16;
      let shown = name;
      // A name too long for its room is cut, with the whole name in the tooltip and the table.
      if (nameWidths[index]! > room) shown = `${name.slice(0, Math.max(1, Math.floor((name.length * room) / nameWidths[index]!) - 1))}…`;
      const text = svg('text', {
        'kp-chart-category': '',
        x: x(plotStart - 8),
        y: MARGIN.top + (index + 0.5) * band,
        'dominant-baseline': 'middle',
        'text-anchor': rtl ? 'start' : 'end',
      });
      text.textContent = shown;
      axis.append(text);
    });

    const marks = svg('g', { 'kp-chart-marks': '' });
    data.labels.forEach((_, index) => {
      const center = MARGIN.top + (index + 0.5) * band;
      const first = center - (n * thickness + (n - 1) * 2) / 2;
      if (stacked) {
        // Segments from the baseline on, 2px of surface between them; only the last one is rounded.
        let base = 0;
        const segments = data.series.map((series, s) => ({ value: Math.max(0, series.values[index] ?? 0), color: seriesColor(series, s) })).filter(segment => segment.value > 0);
        segments.forEach((segment, position) => {
          const from = along(base) + (position ? 1 : 0);
          base += segment.value;
          const to = along(base) - (position < segments.length - 1 ? 1 : 0);
          marks.append(svg('path', { d: barPath(x(from), x(to), first, thickness, position === segments.length - 1), fill: segment.color }));
        });
      } else {
        data.series.forEach((series, s) => {
          const value = series.values[index];
          if (value === null || value === undefined) return;
          marks.append(svg('path', { d: barPath(x(along(0)), x(along(value)), first + s * (thickness + 2), thickness), fill: seriesColor(series, s) }));
        });
      }
      const end = ends?.[index];
      if (end !== null && end !== undefined) {
        const text = svg('text', { 'kp-chart-value': '', x: x(along(end) + 6), y: center, 'dominant-baseline': 'middle', 'text-anchor': rtl ? 'end' : 'start' });
        text.textContent = endTexts[index]!;
        marks.append(text);
      }
    });
    return [axis, marks];
  }

  /** A donut: a slice per label from the top, clockwise, 2px of surface between slices, the total in the middle. */
  #drawDonut(): SVGGElement[] {
    const data = this.#data!;
    const width = this.#width;
    const height = this.height;
    const { values, total } = this.#parts();
    const outer = Math.max(8, Math.min(width, height) / 2 - 8);
    const inner = outer * 0.62;
    const cx = width / 2;
    const cy = height / 2;
    const angles: [number, number][] = [];
    let angle = 0;
    for (const value of values) {
      const sweep = total ? (value / total) * TURN : 0;
      angles.push([angle, angle + sweep]);
      angle += sweep;
    }
    this.#donut = { cx, cy, outer, inner, angles, values, total };

    const marks = svg('g', { 'kp-chart-marks': '' });
    if (!total) marks.append(svg('path', { 'kp-chart-track': '', d: slicePath(cx, cy, outer, inner, 0, TURN) }));
    angles.forEach(([start, end], index) => {
      if (end > start) marks.append(svg('path', { 'kp-chart-slice': '', d: slicePath(cx, cy, outer, inner, start, end), fill: partColor(index) }));
    });
    const center = svg('g', { 'kp-chart-center': '' });
    if (inner >= 32) {
      const name = data.series[0]?.name ?? '';
      const totalText = svg('text', { 'kp-chart-total': '', x: cx, y: name ? cy - 8 : cy, 'dominant-baseline': 'middle', 'text-anchor': 'middle' });
      totalText.textContent = numberFormat(this.host, data.number ?? { notation: 'compact', maximumFractionDigits: 1 }).format(total);
      center.append(totalText);
      if (name) {
        const nameText = svg('text', { 'kp-chart-total-label': '', x: cx, y: cy + 14, 'dominant-baseline': 'middle', 'text-anchor': 'middle' });
        nameText.textContent = name;
        center.append(nameText);
      }
    }
    return [marks, center];
  }

  // ---- tooltip ---------------------------------------------------------------------------------------------------

  #point(event: PointerEvent): void {
    const data = this.#data;
    if (!data?.labels.length) return;
    const rect = this.#svg.getBoundingClientRect();
    const px = event.clientX - rect.left;
    const py = event.clientY - rect.top;
    if (data.type === 'donut') {
      this.#show(this.#sliceAt(px, py));
      return;
    }
    if (this.#bars) {
      this.#show(Math.min(data.labels.length - 1, Math.max(0, Math.floor((py - MARGIN.top) / this.#bars.band))));
      return;
    }
    let best = 0;
    for (let index = 1; index < data.labels.length; index += 1) if (Math.abs(this.#x(index) - px) < Math.abs(this.#x(best) - px)) best = index;
    this.#show(best);
  }

  /** The slice under a point of a donut, or -1 off the ring. */
  #sliceAt(px: number, py: number): number {
    const donut = this.#donut;
    if (!donut?.total) return -1;
    const dx = px - donut.cx;
    const dy = py - donut.cy;
    const distance = Math.hypot(dx, dy);
    if (distance < donut.inner - 4 || distance > donut.outer + 6) return -1;
    let angle = Math.atan2(dx, -dy);
    if (angle < 0) angle += TURN;
    return donut.angles.findIndex(([start, end]) => angle >= start && angle < end);
  }

  #key(event: KeyboardEvent): void {
    const data = this.#data;
    if (!data?.labels.length) return;
    const rtl = this.#rtl;
    const last = data.labels.length - 1;
    const current = Math.max(0, this.#active);
    let next: number;
    // Bars and donuts also take Down and Up: their rows run down, their slices around.
    const rows = data.type === 'donut' || isBar(data.type);
    if (event.key === (rtl ? 'ArrowLeft' : 'ArrowRight') || (rows && event.key === 'ArrowDown')) next = Math.min(last, current + 1);
    else if (event.key === (rtl ? 'ArrowRight' : 'ArrowLeft') || (rows && event.key === 'ArrowUp')) next = Math.max(0, current - 1);
    else if (event.key === 'Home') next = 0;
    else if (event.key === 'End') next = last;
    else return;
    event.preventDefault();
    this.#show(next);
  }

  #tipRow(color: string, value: string, name: string): HTMLDivElement {
    const row = document.createElement('div');
    row.setAttribute('kp-chart-tooltip-row', '');
    const key = document.createElement('span');
    key.setAttribute('kp-chart-key', 'line');
    key.style.setProperty('--_key-color', color);
    const strong = document.createElement('strong');
    strong.textContent = value;
    const label = document.createElement('span');
    label.textContent = name;
    row.append(key, strong, label);
    return row;
  }

  /** Shows the slot's tooltip (the label, then each series' value and name) beside it, or hides it with -1. */
  #show(index: number): void {
    const data = this.#data;
    const hover = this.#svg.querySelector<SVGGElement>('[kp-chart-hover]');
    this.#active = index;
    hover?.replaceChildren();
    const donut = data?.type === 'donut' ? this.#donut : undefined;
    if (!data || index < 0 || !hover || index >= data.labels.length || (data.type === 'donut' && !donut)) {
      this.#tip.hidden = true;
      return;
    }
    const bars = this.#bars;

    const heading = document.createElement('div');
    heading.setAttribute('kp-chart-tooltip-label', '');
    heading.textContent = this.#labelText(data.labels[index]!);
    const rows = donut
      ? [this.#tipRow(partColor(index), this.#formatValue(donut.values[index]), donut.total ? this.#formatShare(donut.values[index]! / donut.total) : '')]
      : data.series.map((series, s) => this.#tipRow(seriesColor(series, s), this.#formatValue(series.values[index]), series.name));
    this.#tip.replaceChildren(heading, ...rows);
    this.#tip.hidden = false;
    const width = this.#tip.offsetWidth;
    const tall = this.#tip.offsetHeight;
    const gap = 24;

    if (donut) {
      // The slice stands out a little; the tooltip goes beside the ring.
      const [start, end] = donut.angles[index]!;
      if (end > start) hover.append(svg('path', { 'kp-chart-slice': '', d: slicePath(donut.cx, donut.cy, donut.outer + 4, donut.inner, start, end), fill: partColor(index) }));
      const right = donut.cx + donut.outer + 16;
      const left = donut.cx - donut.outer - 16 - width;
      if (right + width <= this.#width || left >= 0) {
        this.#tip.style.left = `${right + width <= this.#width ? right : left}px`;
        this.#tip.style.top = `${Math.max(0, donut.cy - tall / 2)}px`;
      } else {
        // No room beside the ring: the corner across from the slice, so the slice stays in sight.
        const middle = (start + end) / 2;
        this.#tip.style.left = `${Math.sin(middle) < 0 ? Math.max(0, this.#width - width) : 0}px`;
        this.#tip.style.top = `${Math.cos(middle) < 0 ? 0 : Math.max(0, this.height - tall)}px`;
      }
      return;
    }
    if (bars) {
      // The row is marked.
      const rowTop = MARGIN.top + index * bars.band;
      hover.append(svg('rect', { 'kp-chart-band': '', x: 0, y: rowTop, width: this.#width, height: bars.band }));
      // Beside the row's end when there is room, else under the row (over it near the bottom).
      const after = bars.ends[index]! + gap;
      if (after + width <= this.#width) {
        this.#tip.style.left = `${this.#rtl ? this.#width - after - width : after}px`;
        this.#tip.style.top = `${Math.min(Math.max(0, rowTop + bars.band / 2 - tall / 2), Math.max(0, this.height - tall))}px`;
        return;
      }
      const below = rowTop + bars.band + 4;
      this.#tip.style.top = `${below + tall <= this.height ? below : Math.max(0, rowTop - 4 - tall)}px`;
      this.#tip.style.left = `${Math.max(0, this.#rtl ? this.#width - bars.plotStart - width : bars.plotStart)}px`;
      return;
    }

    const { y, bottom } = this.#scale();
    const x = this.#x(index);
    if (data.type === 'line' || data.type === 'area') {
      hover.append(svg('line', { 'kp-chart-crosshair': '', x1: x, x2: x, y1: MARGIN.top, y2: bottom }));
      data.series.forEach((series, s) => {
        const value = series.values[index];
        if (value !== null && value !== undefined) hover.append(svg('circle', { 'kp-chart-dot': '', cx: x, cy: y(value), r: 4, fill: seriesColor(series, s) }));
      });
    } else {
      const band = (this.#width - MARGIN.start - MARGIN.end) / data.labels.length;
      hover.append(svg('rect', { 'kp-chart-band': '', x: x - band / 2, y: MARGIN.top, width: band, height: bottom - MARGIN.top }));
    }
    // Beside the slot, not over it: to its right when there is room, else to its left.
    this.#tip.style.top = '';
    this.#tip.style.left = `${x + gap + width <= this.#width ? x + gap : Math.max(0, x - gap - width)}px`;
  }
}
