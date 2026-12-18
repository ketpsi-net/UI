import { KpVirtualWindow, parseVirtual, shouldVirtualize } from './virtual-window';

function setup(count: number, extra: { keep?: () => number | undefined } = {}) {
  const scroller = document.createElement('div');
  const container = document.createElement('ul');
  scroller.append(container);
  document.body.append(scroller);
  Object.defineProperty(scroller, 'clientHeight', { value: 100, configurable: true });
  // jsdom does not scroll: keep what was assigned.
  let top = 0;
  Object.defineProperty(scroller, 'scrollTop', { get: () => top, set: (value: number) => void (top = value), configurable: true });
  const rendered: number[] = [];
  const window = new KpVirtualWindow({
    scroller,
    container,
    count: () => count,
    rowHeight: 20,
    overscan: 2,
    ...extra,
    render: index => {
      rendered.push(index);
      const li = document.createElement('li');
      li.tabIndex = -1;
      li.textContent = `Row ${index}`;
      return li;
    },
  });
  const rows = () => [...container.children].filter(child => !child.hasAttribute('data-kp-virtual-spacer')) as HTMLElement[];
  return { scroller, container, window, rendered, rows };
}

describe('KpVirtualWindow', () => {
  beforeEach(() => {
    // jsdom has no layout: the top spacer moves up by the scroll position, as in a browser.
    const original = Element.prototype.getBoundingClientRect;
    vi.spyOn(Element.prototype, 'getBoundingClientRect').mockImplementation(function (this: Element) {
      const rect = original.call(this);
      if (!this.hasAttribute('data-kp-virtual-spacer')) return rect;
      const scroller = this.parentElement?.parentElement;
      return { ...rect, top: -(scroller?.scrollTop ?? 0) } as DOMRect;
    });
  });

  afterEach(() => {
    vi.restoreAllMocks();
    document.body.replaceChildren();
  });

  it('renders only the rows in view plus the overscan, and spacers give the full height', () => {
    const { container, window, rows } = setup(10_000);
    expect(rows().length).toBeLessThan(20);
    expect(rows()[0]!.textContent).toBe('Row 0');
    const [top, bottom] = [container.firstElementChild as HTMLElement, container.lastElementChild as HTMLElement];
    expect(top.hasAttribute('data-kp-virtual-spacer')).toBe(true);
    const total = parseFloat(top.style.blockSize) + rows().length * window.rowHeight + parseFloat(bottom.style.blockSize);
    expect(total).toBe(10_000 * 20);
  });

  it('renders the rows for the scroll position', () => {
    const { scroller, rows } = setup(10_000);
    scroller.scrollTop = 20 * 5000;
    scroller.dispatchEvent(new Event('scroll'));
    const texts = rows().map(row => row.textContent);
    expect(texts).toContain('Row 5000');
    expect(texts).not.toContain('Row 0');
    expect(rows().length).toBeLessThan(20);
  });

  it('reuses rows that stay in the window', () => {
    const { scroller, window, rendered } = setup(1000);
    const first = window.elementAt(1);
    scroller.scrollTop = 20;
    scroller.dispatchEvent(new Event('scroll'));
    expect(window.elementAt(1)).toBe(first);
    expect(rendered.filter(index => index === 1)).toHaveLength(1);
  });

  it('scrollToIndex renders the row, also the last one', () => {
    const { window, rows, scroller } = setup(10_000);
    window.scrollToIndex(9999);
    expect(window.elementAt(9999)?.textContent).toBe('Row 9999');
    expect(rows().length).toBeLessThan(20);
    expect(scroller.scrollTop).toBeGreaterThan(0);
    window.scrollToIndex(0);
    expect(window.elementAt(0)).toBeDefined();
    expect(window.elementAt(9999)).toBeUndefined();
  });

  it('keeps the focused row rendered, in order, when it scrolls out', () => {
    const { scroller, window, container } = setup(1000);
    const focused = window.elementAt(2)!;
    focused.focus();
    expect(document.activeElement).toBe(focused);
    scroller.scrollTop = 20 * 500;
    scroller.dispatchEvent(new Event('scroll'));
    expect(focused.isConnected).toBe(true);
    expect(document.activeElement).toBe(focused);
    const children = [...container.children];
    expect(children.indexOf(focused)).toBe(1); // right after the top spacer
  });

  it('keeps the row named by keep()', () => {
    let kept: number | undefined = 3;
    const { scroller, window } = setup(1000, { keep: () => kept });
    scroller.scrollTop = 20 * 500;
    scroller.dispatchEvent(new Event('scroll'));
    expect(window.elementAt(3)?.isConnected).toBe(true);
    kept = undefined;
    window.update();
    expect(window.elementAt(3)).toBeUndefined();
  });

  it('refresh renders again and follows a changed count', () => {
    let count = 1000;
    const scroller = document.createElement('div');
    const container = document.createElement('ul');
    scroller.append(container);
    document.body.append(scroller);
    const window = new KpVirtualWindow({ scroller, container, count: () => count, render: index => Object.assign(document.createElement('li'), { textContent: `#${index}` }) });
    count = 3;
    window.refresh();
    expect(container.querySelectorAll('li:not([data-kp-virtual-spacer])')).toHaveLength(3);
    count = 0;
    window.refresh();
    expect(container.querySelectorAll('li:not([data-kp-virtual-spacer])')).toHaveLength(0);
  });

  it('uses table spacers in a tbody and removes everything on destroy', () => {
    const scroller = document.createElement('div');
    const table = document.createElement('table');
    const body = document.createElement('tbody');
    table.append(body);
    scroller.append(table);
    document.body.append(scroller);
    const window = new KpVirtualWindow({ scroller, container: body, count: () => 500, render: () => document.createElement('tr') });
    expect(body.firstElementChild?.tagName).toBe('TR');
    expect(body.firstElementChild?.getAttribute('aria-hidden')).toBe('true');
    window.destroy();
    expect(body.children).toHaveLength(0);
  });
});

describe('parseVirtual and shouldVirtualize', () => {
  it('reads the attribute', () => {
    expect(parseVirtual(null)).toBeUndefined();
    expect(parseVirtual('auto')).toBeUndefined();
    expect(parseVirtual('')).toBe(true);
    expect(parseVirtual('true')).toBe(true);
    expect(parseVirtual('off')).toBe(false);
    expect(parseVirtual('false')).toBe(false);
  });

  it('decides by the setting, else the threshold', () => {
    expect(shouldVirtualize(undefined, 200)).toBe(false);
    expect(shouldVirtualize(undefined, 201)).toBe(true);
    expect(shouldVirtualize(true, 3)).toBe(true);
    expect(shouldVirtualize(false, 10_000)).toBe(false);
    expect(shouldVirtualize(undefined, 11, 10)).toBe(true);
  });
});
