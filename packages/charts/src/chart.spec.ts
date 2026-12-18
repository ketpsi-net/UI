import { defineBehavior, en, flushBehaviors, getBehavior, setLocale } from '@ketpsi-net/ui-core';
import { fa } from '@ketpsi-net/ui-locale-fa';
import { defineChart, KpChart, registerChart } from './chart';
import { niceTicks } from './format';
import { KpSparkline } from './sparkline';

beforeAll(() => {
  defineBehavior(KpChart);
  defineBehavior(KpSparkline);
});
beforeEach(() => setLocale(en));
afterEach(() => {
  document.body.replaceChildren();
  flushBehaviors();
  setLocale(en);
});

const flow = defineChart({
  type: 'column',
  label: 'Receipts and payments',
  labels: ['Mon', 'Tue', 'Wed'],
  series: [
    { name: 'Receipts', values: [120, 80, null] },
    { name: 'Payments', values: [60, 100, 40] },
  ],
});

function mount(html: string) {
  document.body.innerHTML = html;
  flushBehaviors();
  const host = document.querySelector<HTMLElement>('[kp-chart], [kp-sparkline]')!;
  return host;
}

describe('niceTicks', () => {
  it('steps up from 0 in round numbers past the maximum', () => {
    expect(niceTicks(130)).toEqual([0, 50, 100, 150]);
    expect(niceTicks(9)).toEqual([0, 2.5, 5, 7.5, 10]);
    expect(niceTicks(0)).toEqual([0, 1]);
  });
});

describe('kp-chart', () => {
  it('draws a registered chart: columns, a legend for two series and the table twin', () => {
    registerChart('test-flow', flow);
    const host = mount('<figure kp-chart="test-flow"><figcaption>Flow</figcaption></figure>');
    const svg = host.querySelector('svg')!;
    expect(svg.getAttribute('aria-label')).toBe('Receipts and payments');
    // Five columns: the null value has none.
    expect(host.querySelectorAll('[kp-chart-marks] path')).toHaveLength(5);
    expect([...host.querySelectorAll('[kp-chart-legend] li')].map(item => item.textContent)).toEqual(['Receipts', 'Payments']);
    const rows = [...host.querySelectorAll<HTMLTableRowElement>('[kp-chart-table] tbody tr')].map(row => [...row.cells].map(cell => cell.textContent));
    expect(rows).toEqual([
      ['Mon', '120', '60'],
      ['Tue', '80', '100'],
      ['Wed', '–', '40'],
    ]);
    expect(host.querySelector<HTMLElement>('[kp-chart-table]')!.hidden).toBe(true);
    expect(host.firstElementChild!.localName).toBe('figcaption');
  });

  it('switches to the table with view="table"', () => {
    registerChart('test-flow', flow);
    const host = mount('<figure kp-chart="test-flow"></figure>');
    host.setAttribute('view', 'table');
    flushBehaviors();
    expect(host.querySelector<HTMLElement>('[kp-chart-plot]')!.hidden).toBe(true);
    expect(host.querySelector<HTMLElement>('[kp-chart-legend]')!.hidden).toBe(true);
    expect(host.querySelector<HTMLElement>('[kp-chart-table]')!.hidden).toBe(false);
  });

  it('takes data set in code over a registered name, and redraws when the name is registered again', () => {
    const host = mount('<figure kp-chart="test-late"></figure>');
    expect(host.querySelectorAll('[kp-chart-marks] path')).toHaveLength(0);
    registerChart('test-late', { type: 'line', labels: ['a', 'b'], series: [{ name: 'Only', values: [1, 2] }] });
    expect(host.querySelectorAll('[kp-chart-line]')).toHaveLength(1);
    // One series: no legend.
    expect(host.querySelector<HTMLElement>('[kp-chart-legend]')!.hidden).toBe(true);
    getBehavior(host, KpChart)!.data = flow;
    registerChart('test-late', { type: 'line', labels: ['a'], series: [{ name: 'Ignored', values: [1] }] });
    expect(host.querySelectorAll('[kp-chart-marks] path')).toHaveLength(5);
  });

  it('draws areas with a wash and the last value at the end of the line', () => {
    const host = mount('<figure kp-chart></figure>');
    getBehavior(host, KpChart)!.data = { type: 'area', labels: ['a', 'b', 'c'], series: [{ name: 'Balance', values: [10, null, 30] }] };
    // A gap splits the line: two runs of one point each, each with its wash.
    expect(host.querySelectorAll('[kp-chart-area]')).toHaveLength(2);
    expect(host.querySelector('[kp-chart-value]')!.textContent).toBe('30');
  });

  it('stacks columns with the total on the axis', () => {
    const host = mount('<figure kp-chart></figure>');
    getBehavior(host, KpChart)!.data = {
      type: 'stacked-column',
      labels: ['a'],
      series: [
        { name: 'One', values: [40] },
        { name: 'Two', values: [70] },
      ],
    };
    expect(host.querySelectorAll('[kp-chart-marks] path')).toHaveLength(2);
    const ticks = [...host.querySelectorAll('[kp-chart-axis] text')].map(text => text.textContent);
    expect(ticks).toContain('150');
  });

  it('shows the tooltip of a slot from the keyboard', () => {
    registerChart('test-flow', flow);
    const host = mount('<figure kp-chart="test-flow"></figure>');
    const svg = host.querySelector('svg')!;
    svg.dispatchEvent(new FocusEvent('focus'));
    svg.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true }));
    const tip = host.querySelector<HTMLElement>('[kp-chart-tooltip]')!;
    expect(tip.hidden).toBe(false);
    expect(tip.textContent).toContain('Tue');
    expect(tip.textContent).toContain('100');
    svg.dispatchEvent(new FocusEvent('blur'));
    expect(tip.hidden).toBe(true);
  });

  it('writes numbers and dates in the locale, and redraws when it changes', () => {
    const host = mount('<figure kp-chart></figure>');
    getBehavior(host, KpChart)!.data = { type: 'column', labels: [new Date(2024, 7, 2)], series: [{ name: 'Amount', values: [1250] }] };
    expect(host.querySelector('[kp-chart-table] tbody td')!.textContent).toBe('1,250');
    setLocale(fa);
    expect(host.querySelector('[kp-chart-table] tbody td')!.textContent).toBe('۱٬۲۵۰');
    expect(host.querySelector('[kp-chart-table] tbody th')!.textContent).toMatch(/[۰-۹]/);
  });

  it('follows a new name in the attribute', () => {
    registerChart('test-flow', flow);
    registerChart('test-other', { type: 'line', labels: ['a', 'b'], series: [{ name: 'Other', values: [1, 2] }] });
    const host = mount('<figure kp-chart="test-flow"></figure>');
    host.setAttribute('kp-chart', 'test-other');
    flushBehaviors();
    expect(host.querySelectorAll('[kp-chart-line]')).toHaveLength(1);
    registerChart('test-flow', flow);
    expect(host.querySelectorAll('[kp-chart-line]')).toHaveLength(1);
  });

  it('removes what it added when the attribute goes away', () => {
    registerChart('test-flow', flow);
    const host = mount('<figure kp-chart="test-flow"><figcaption>Flow</figcaption></figure>');
    host.removeAttribute('kp-chart');
    flushBehaviors();
    expect(host.children).toHaveLength(1);
  });
});

describe('kp-chart bars', () => {
  const banks = defineChart({
    type: 'bar',
    label: 'Credit used',
    labels: ['Mellat', 'Saman', 'Pasargad'],
    series: [{ name: 'Used', values: [70, 30, null] }],
  });

  it('draws a row per label with its name and its value at the end, as tall as the rows need', () => {
    registerChart('test-banks', banks);
    const host = mount('<figure kp-chart="test-banks"></figure>');
    expect(host.querySelectorAll('[kp-chart-marks] path')).toHaveLength(2);
    expect([...host.querySelectorAll('[kp-chart-category]')].map(text => text.textContent)).toEqual(['Mellat', 'Saman', 'Pasargad']);
    expect([...host.querySelectorAll('[kp-chart-value]')].map(text => text.textContent)).toEqual(['70', '30']);
    expect(getBehavior(host, KpChart)!.height).toBe(20 + 3 * 32 + 28);
    // Longer bars for larger values: the first bar ends further from the start than the second.
    const ends = [...host.querySelectorAll('[kp-chart-value]')].map(text => Number(text.getAttribute('x')));
    expect(ends[0]).toBeGreaterThan(ends[1]!);
  });

  it('runs from the right edge in a right-to-left page', () => {
    registerChart('test-banks', banks);
    const host = mount('<figure kp-chart="test-banks" dir="rtl" style="direction: rtl"></figure>');
    const ends = [...host.querySelectorAll('[kp-chart-value]')].map(text => Number(text.getAttribute('x')));
    expect(ends[0]).toBeLessThan(ends[1]!);
    expect(host.querySelector('[kp-chart-category]')!.getAttribute('text-anchor')).toBe('start');
  });

  it('stacks with the total at the end, and moves down the rows with the arrow keys', () => {
    const host = mount('<figure kp-chart></figure>');
    getBehavior(host, KpChart)!.data = {
      type: 'stacked-bar',
      labels: ['A', 'B'],
      series: [
        { name: 'Cheque', values: [40, 10] },
        { name: 'Transfer', values: [60, 20] },
      ],
    };
    expect(host.querySelectorAll('[kp-chart-marks] path')).toHaveLength(4);
    expect([...host.querySelectorAll('[kp-chart-value]')].map(text => text.textContent)).toEqual(['100', '30']);
    const svg = host.querySelector<SVGSVGElement>('svg')!;
    svg.dispatchEvent(new FocusEvent('focus'));
    svg.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown' }));
    const tip = host.querySelector<HTMLElement>('[kp-chart-tooltip]')!;
    expect(tip.hidden).toBe(false);
    expect(tip.querySelector('[kp-chart-tooltip-label]')!.textContent).toBe('B');
    expect(host.querySelector('[kp-chart-band]')).not.toBeNull();
  });
});

describe('kp-chart donut', () => {
  const methods = defineChart({
    type: 'donut',
    label: 'Payment methods',
    labels: ['Cheque', 'Transfer', 'Cash', 'None'],
    series: [{ name: 'Payments', values: [50, 30, 20, 0] }],
  });

  it('draws a slice per part, the total in the middle, and names each part with its share', () => {
    registerChart('test-methods', methods);
    const host = mount('<figure kp-chart="test-methods"></figure>');
    expect(host.querySelectorAll('[kp-chart-marks] [kp-chart-slice]')).toHaveLength(3);
    expect(host.querySelector('[kp-chart-total]')!.textContent).toBe('100');
    expect(host.querySelector('[kp-chart-total-label]')!.textContent).toBe('Payments');
    const legend = [...host.querySelectorAll('[kp-chart-legend] li')].map(item => item.textContent);
    expect(legend).toEqual(['Cheque50%', 'Transfer30%', 'Cash20%', 'None0%']);
    const rows = [...host.querySelectorAll<HTMLTableRowElement>('[kp-chart-table] tbody tr')].map(row => [...row.cells].map(cell => cell.textContent));
    expect(rows[0]).toEqual(['Cheque', '50 (50%)']);
    expect(host.querySelectorAll('[kp-chart-table] thead th')).toHaveLength(1);
  });

  it('shows a part with its share from the keyboard and enlarges its slice', () => {
    registerChart('test-methods', methods);
    const host = mount('<figure kp-chart="test-methods"></figure>');
    const svg = host.querySelector<SVGSVGElement>('svg')!;
    svg.dispatchEvent(new FocusEvent('focus'));
    svg.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown' }));
    const tip = host.querySelector<HTMLElement>('[kp-chart-tooltip]')!;
    expect(tip.querySelector('[kp-chart-tooltip-label]')!.textContent).toBe('Transfer');
    expect(tip.querySelector('strong')!.textContent).toBe('30');
    expect(tip.querySelector('[kp-chart-tooltip-row] > span:last-child')!.textContent).toBe('30%');
    expect(host.querySelector('[kp-chart-hover] [kp-chart-slice]')).not.toBeNull();
  });

  it('draws one whole ring for a single part, and an empty track when everything is 0', () => {
    const host = mount('<figure kp-chart></figure>');
    const chart = getBehavior(host, KpChart)!;
    chart.data = { type: 'donut', labels: ['All'], series: [{ name: 'S', values: [5] }] };
    expect(host.querySelector('[kp-chart-slice]')!.getAttribute('d')!.match(/A/g)).toHaveLength(4);
    chart.data = { type: 'donut', labels: ['A', 'B'], series: [{ name: 'S', values: [0, null] }] };
    expect(host.querySelector('[kp-chart-slice]')).toBeNull();
    expect(host.querySelector('[kp-chart-track]')).not.toBeNull();
  });
});

describe('kp-sparkline', () => {
  it('draws the values of its attribute and redraws when they change', () => {
    const host = mount('<span kp-sparkline values="3, 5, 4"></span>');
    expect(host.getAttribute('aria-hidden')).toBe('true');
    const path = () => host.querySelector('path')!.getAttribute('d')!;
    expect(path().match(/[ML]/g)).toHaveLength(3);
    host.setAttribute('values', '1,2,3,4');
    flushBehaviors();
    expect(path().match(/[ML]/g)).toHaveLength(4);
    getBehavior(host, KpSparkline)!.values = [1];
    expect(host.querySelector('svg')).toBeNull();
  });
});
