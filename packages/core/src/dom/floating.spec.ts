import { isAnchorInView, placeFloating } from './floating';

function rect(left: number, top: number, width: number, height: number): DOMRect {
  return { left, top, width, height, right: left + width, bottom: top + height, x: left, y: top, toJSON: () => ({}) };
}

function setup(anchorRect: DOMRect, floatingSize = { width: 100, height: 40 }) {
  const anchor = document.createElement('button');
  const floating = document.createElement('div');
  document.body.append(anchor, floating);
  anchor.getBoundingClientRect = () => anchorRect;
  floating.getBoundingClientRect = () => rect(0, 0, floatingSize.width, floatingSize.height);
  return { anchor, floating };
}

describe('placeFloating', () => {
  beforeEach(() => {
    Object.defineProperty(document.documentElement, 'clientWidth', { configurable: true, value: 1000 });
    Object.defineProperty(window, 'innerHeight', { configurable: true, value: 800 });
  });
  afterEach(() => {
    document.body.replaceChildren();
    document.documentElement.dir = '';
  });

  it('places below, aligned to the start edge', () => {
    const { anchor, floating } = setup(rect(200, 100, 150, 30));
    placeFloating(anchor, floating, { matchWidth: true });
    expect(floating.style.top).toBe('134px');
    expect(floating.style.left).toBe('200px');
    expect(floating.style.minInlineSize).toBe('150px');
    expect(floating.dataset['placement']).toBe('bottom');
  });

  it('flips to the top when there is no room below', () => {
    const { anchor, floating } = setup(rect(200, 770, 150, 20));
    placeFloating(anchor, floating);
    expect(floating.style.top).toBe('726px');
    expect(floating.dataset['placement']).toBe('top');
  });

  it('aligns to the right edge in RTL and maps start/end to sides', () => {
    document.documentElement.dir = 'rtl';
    const { anchor, floating } = setup(rect(500, 100, 150, 30));
    placeFloating(anchor, floating);
    expect(floating.style.left).toBe('550px');

    placeFloating(anchor, floating, { placement: 'start', align: 'center' });
    expect(floating.dataset['placement']).toBe('right');
    expect(floating.style.left).toBe('654px');
    expect(floating.style.top).toBe('95px');
  });

  it('aligns to the end edge: the right in LTR, the left in RTL', () => {
    const { anchor, floating } = setup(rect(500, 100, 150, 30));
    placeFloating(anchor, floating, { align: 'end' });
    expect(floating.style.left).toBe('550px');
    document.documentElement.dir = 'rtl';
    placeFloating(anchor, floating, { align: 'end' });
    expect(floating.style.left).toBe('500px');
  });

  it('keeps the element inside the viewport', () => {
    const { anchor, floating } = setup(rect(950, 100, 40, 30));
    placeFloating(anchor, floating);
    expect(floating.style.left).toBe('896px');
  });
});

describe('isAnchorInView', () => {
  afterEach(() => document.body.replaceChildren());

  it('is true while some of the anchor is in the viewport and in its clipping ancestors', () => {
    const panel = document.createElement('div');
    panel.style.overflow = 'auto';
    const anchor = document.createElement('button');
    panel.append(anchor);
    document.body.append(panel);
    panel.getBoundingClientRect = () => rect(0, 100, 300, 200);

    anchor.getBoundingClientRect = () => rect(10, 150, 80, 30);
    expect(isAnchorInView(anchor)).toBe(true);
    anchor.getBoundingClientRect = () => rect(10, 290, 80, 30); // partly scrolled out of the panel
    expect(isAnchorInView(anchor)).toBe(true);
    anchor.getBoundingClientRect = () => rect(10, 40, 80, 30); // above the panel, still in the window
    expect(isAnchorInView(anchor)).toBe(false);
    anchor.getBoundingClientRect = () => rect(10, -50, 80, 30); // above the window
    panel.style.overflow = '';
    expect(isAnchorInView(anchor)).toBe(false);
    anchor.remove();
    expect(isAnchorInView(anchor)).toBe(false);
  });
});
