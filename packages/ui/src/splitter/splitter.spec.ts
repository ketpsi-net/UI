import { defineBehavior, en, flushBehaviors, getBehavior, setLocale } from '@ketpsi-net/ui-core';
import { fa } from '@ketpsi-net/ui-locale-fa';
import { KpSplitter, type KpSplitterResizeDetail } from './splitter';

beforeAll(() => defineBehavior(KpSplitter));
afterEach(() => {
  setLocale(en);
  document.body.replaceChildren();
  localStorage.clear();
  flushBehaviors();
});

/** Makes the splitter 1000px wide (handles 0px), as jsdom has no layout. */
function layout(host: HTMLElement, width = 1000): void {
  host.getBoundingClientRect = () => ({ width, height: width, top: 0, left: 0, right: width, bottom: width, x: 0, y: 0, toJSON: () => ({}) });
}

function render(attributes = '', panes = '<section></section><section></section>', wrapper = '') {
  document.body.innerHTML = `<div ${wrapper}><div kp-splitter ${attributes}>${panes}</div></div>`;
  const host = document.querySelector<HTMLElement>('[kp-splitter]')!;
  layout(host);
  flushBehaviors();
  const behavior = getBehavior(host, KpSplitter)!;
  const handles = () => [...host.querySelectorAll<HTMLElement>(':scope > [kp-splitter-handle]')];
  const key = (handle: HTMLElement, name: string, init: KeyboardEventInit = {}) =>
    handle.dispatchEvent(new KeyboardEvent('keydown', { key: name, bubbles: true, cancelable: true, ...init }));
  return { host, behavior, handles, key };
}

function pointer(target: Element, type: string, x: number, y = 0) {
  target.dispatchEvent(new MouseEvent(type, { clientX: x, clientY: y, button: 0, bubbles: true, cancelable: true }));
}

describe('kp-splitter', () => {
  it('inserts handles between the panes and splits the room equally', () => {
    const { host, behavior, handles } = render('', '<section></section><section></section><section></section>');
    expect(handles()).toHaveLength(2);
    expect(behavior.sizes.map(Math.round)).toEqual([33, 33, 33]);
    expect(host.style.getPropertyValue('--_splitter-template')).toContain('auto');
    const [first] = handles();
    expect(first!.getAttribute('role')).toBe('separator');
    expect(first!.tabIndex).toBe(0);
    expect(first!.getAttribute('aria-orientation')).toBe('vertical');
    expect(first!.getAttribute('aria-label')).toBe('Resize panes 1');
    expect(first!.getAttribute('aria-controls')).toBe(host.children[0]!.id);
  });

  it('uses size for the given panes and shares the rest', () => {
    const { behavior, handles } = render('', '<section size="30"></section><section></section><section size="20%"></section>');
    expect(behavior.sizes).toEqual([30, 50, 20]);
    expect(handles()[0]!.getAttribute('aria-valuenow')).toBe('30');
    expect(handles()[0]!.getAttribute('aria-valuemin')).toBe('0');
    expect(handles()[0]!.getAttribute('aria-valuemax')).toBe('80');
  });

  it('uses a vertical separator name and aria-orientation for stacked panes', () => {
    const { handles } = render('orientation="vertical"');
    expect(handles()[0]!.getAttribute('aria-orientation')).toBe('horizontal');
  });

  it('moves with the arrow keys, Shift and Home/End, within min-size and max-size', () => {
    const { behavior, handles, key } = render('', '<section size="50" min-size="20"></section><section max-size="70" min-size="20"></section>');
    const handle = handles()[0]!;
    key(handle, 'ArrowRight');
    expect(behavior.sizes).toEqual([55, 45]);
    key(handle, 'ArrowLeft', { shiftKey: true });
    expect(behavior.sizes).toEqual([35, 65]);
    key(handle, 'Home');
    expect(behavior.sizes).toEqual([30, 70]);
    key(handle, 'End');
    expect(behavior.sizes).toEqual([80, 20]);
  });

  it('rejects a move that cannot happen and keeps the aria values current', () => {
    const { behavior, handles, key } = render('', '<section size="20" min-size="20"></section><section></section>');
    const resize = vi.fn();
    document.addEventListener('kp-splitter-resize', resize);
    key(handles()[0]!, 'ArrowLeft');
    expect(resize).not.toHaveBeenCalled();
    key(handles()[0]!, 'ArrowRight');
    expect(resize).toHaveBeenCalledTimes(1);
    expect(handles()[0]!.getAttribute('aria-valuenow')).toBe(String(Math.round(behavior.sizes[0]!)));
    document.removeEventListener('kp-splitter-resize', resize);
  });

  it('mirrors left and right in right-to-left text', () => {
    const { behavior, handles, key } = render('', '<section size="50"></section><section></section>', 'dir="rtl"');
    key(handles()[0]!, 'ArrowLeft');
    expect(behavior.sizes).toEqual([55, 45]);
    key(handles()[0]!, 'ArrowUp');
    expect(behavior.sizes).toEqual([55, 45]);
  });

  it('uses up and down when vertical', () => {
    const { behavior, handles, key } = render('orientation="vertical"', '<section size="50"></section><section></section>');
    key(handles()[0]!, 'ArrowDown');
    expect(behavior.sizes).toEqual([55, 45]);
    key(handles()[0]!, 'ArrowRight');
    expect(behavior.sizes).toEqual([55, 45]);
  });

  it('reads pixel limits against the splitter size', () => {
    const { behavior, handles, key } = render('', '<section size="50" min-size="400px"></section><section></section>');
    key(handles()[0]!, 'Home');
    expect(behavior.sizes[0]).toBe(40);
  });

  it('collapses a collapsible pane with Enter and expands it again', () => {
    const { behavior, handles, key, host } = render('', '<section size="30" collapsible></section><section></section>');
    const details: KpSplitterResizeDetail[] = [];
    host.addEventListener('kp-splitter-resize', event => details.push((event as CustomEvent<KpSplitterResizeDetail>).detail));
    key(handles()[0]!, 'Enter');
    expect(behavior.sizes).toEqual([0, 100]);
    expect(host.children[0]!.hasAttribute('data-collapsed')).toBe(true);
    expect(details.at(-1)).toEqual({ sizes: [0, 100], collapsed: [true, false] });
    key(handles()[0]!, 'Enter');
    expect(behavior.sizes).toEqual([30, 70]);
    expect(host.children[0]!.hasAttribute('data-collapsed')).toBe(false);
  });

  it('ignores Enter when no neighbor is collapsible', () => {
    const { behavior, handles, key } = render();
    key(handles()[0]!, 'Enter');
    expect(behavior.sizes).toEqual([50, 50]);
  });

  it('drags with the pointer, mirrored in right-to-left text', () => {
    const { behavior, handles } = render('', '<section size="50"></section><section></section>');
    const handle = handles()[0]!;
    pointer(handle, 'pointerdown', 500);
    pointer(handle, 'pointermove', 600);
    expect(behavior.sizes).toEqual([60, 40]);
    pointer(handle, 'pointerup', 600);
    pointer(handle, 'pointermove', 700);
    expect(behavior.sizes).toEqual([60, 40]);
  });

  it('drags the other way in right-to-left text and along y when vertical', () => {
    const rtl = render('', '<section size="50"></section><section></section>', 'dir="rtl"');
    pointer(rtl.handles()[0]!, 'pointerdown', 500);
    pointer(rtl.handles()[0]!, 'pointermove', 400);
    expect(rtl.behavior.sizes).toEqual([60, 40]);

    const vertical = render('orientation="vertical"', '<section size="50"></section><section></section>');
    pointer(vertical.handles()[0]!, 'pointerdown', 0, 500);
    pointer(vertical.handles()[0]!, 'pointermove', 0, 300);
    expect(vertical.behavior.sizes).toEqual([30, 70]);
  });

  it('resets to the initial sizes on double-click', () => {
    const { behavior, handles, key } = render('', '<section size="40"></section><section></section>');
    key(handles()[0]!, 'End');
    expect(behavior.sizes).toEqual([100, 0]);
    handles()[0]!.dispatchEvent(new MouseEvent('dblclick', { bubbles: true }));
    expect(behavior.sizes).toEqual([40, 60]);
  });

  it('fires kp-splitter-resize for the user but not for the sizes setter', () => {
    const { host, behavior, handles, key } = render();
    const listener = vi.fn();
    host.addEventListener('kp-splitter-resize', listener);
    behavior.sizes = [25, 75];
    expect(listener).not.toHaveBeenCalled();
    expect(behavior.sizes).toEqual([25, 75]);
    expect(handles()[0]!.getAttribute('aria-valuenow')).toBe('25');
    key(handles()[0]!, 'ArrowRight');
    expect(listener).toHaveBeenCalledTimes(1);
    expect((listener.mock.calls[0]![0] as CustomEvent<KpSplitterResizeDetail>).detail.sizes).toEqual([30, 70]);
    behavior.sizes = [1, 2, 3]; // wrong number of panes
    expect(behavior.sizes).toEqual([30, 70]);
  });

  it('remembers the sizes under storage-key and restores them', () => {
    const first = render('storage-key="test-split"');
    first.key(first.handles()[0]!, 'ArrowRight');
    expect(JSON.parse(localStorage.getItem('test-split')!).sizes).toEqual([55, 45]);

    const second = render('storage-key="test-split"');
    expect(second.behavior.sizes[0]).toBeCloseTo(55);
    expect(second.behavior.sizes[1]).toBeCloseTo(45);
  });

  it('ignores a stored value that does not fit', () => {
    localStorage.setItem('bad-split', JSON.stringify({ sizes: [1, 2, 3] }));
    expect(render('storage-key="bad-split"').behavior.sizes).toEqual([50, 50]);
    localStorage.setItem('bad-split', 'not json');
    expect(render('storage-key="bad-split"').behavior.sizes).toEqual([50, 50]);
  });

  it('rebuilds the handles when panes are added', async () => {
    const { host, behavior, handles } = render();
    host.append(document.createElement('section'));
    await new Promise(resolve => setTimeout(resolve));
    expect(handles()).toHaveLength(2);
    expect(behavior.sizes.map(Math.round)).toEqual([33, 33, 33]);
  });

  it('supports a nested splitter and leaves its handles to it', () => {
    const { host, behavior, handles } = render(
      '',
      '<section size="50"></section><section><div kp-splitter orientation="vertical"><div size="50"></div><div></div></div></section>',
    );
    const inner = host.querySelector<HTMLElement>('section [kp-splitter]')!;
    layout(inner);
    expect(handles()).toHaveLength(1);
    const innerHandle = inner.querySelector<HTMLElement>('[kp-splitter-handle]')!;
    innerHandle.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true, cancelable: true }));
    expect(getBehavior(inner, KpSplitter)!.sizes).toEqual([55, 45]);
    expect(behavior.sizes).toEqual([50, 50]);
  });

  it('names the handles in the locale', () => {
    setLocale(fa);
    const { handles } = render();
    expect(handles()[0]!.getAttribute('aria-label')).toBe('تغییر اندازهٔ پنل‌ها ۱');
    setLocale(en);
    expect(handles()[0]!.getAttribute('aria-label')).toBe('Resize panes 1');
  });

  it('removes its handles and marks on detach', () => {
    const { host } = render();
    host.removeAttribute('kp-splitter');
    flushBehaviors();
    expect(host.querySelector('[kp-splitter-handle]')).toBeNull();
    expect(host.style.getPropertyValue('--_splitter-template')).toBe('');
  });
});
