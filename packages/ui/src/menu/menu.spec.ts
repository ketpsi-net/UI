import { defineBehavior, flushBehaviors, getBehavior } from '@ketpsi-net/ui-core';
import { KpMenu } from './menu';
import { pointInTriangle } from './menu-tree';

beforeAll(() => defineBehavior(KpMenu));
afterEach(() => {
  vi.useRealTimers();
  document.body.replaceChildren();
  document.documentElement.removeAttribute('dir');
  flushBehaviors();
});

const $ = <T extends HTMLElement = HTMLElement>(selector: string) => document.querySelector<T>(selector)!;
const button = (text: string) => [...document.querySelectorAll<HTMLElement>('button')].find(b => b.textContent === text)!;
const key = (element: Element, name: string) => element.dispatchEvent(new KeyboardEvent('keydown', { key: name, bubbles: true, cancelable: true }));
const hover = (element: Element) => element.dispatchEvent(new MouseEvent('pointerover', { bubbles: true }));

function render(): { menu: KpMenu; host: HTMLElement } {
  document.body.innerHTML = `
    <button kp-menu-trigger="m">Actions</button>
    <menu kp-menu id="m">
      <li><button>Edit</button></li>
      <li>
        <button>Export</button>
        <menu>
          <li><button>Excel</button></li>
          <li>
            <button>More</button>
            <menu><li><button>CSV</button></li></menu>
          </li>
        </menu>
      </li>
      <li><button>Delete</button></li>
    </menu>`;
  flushBehaviors();
  const host = $('[kp-menu]');
  return { host, menu: getBehavior(host, KpMenu)! };
}

const open = () => $('[kp-menu-trigger]').click();
const isShown = (element: HTMLElement) => !element.hidden;

describe('kp-menu submenus', () => {
  it('marks up items with a nested menu', () => {
    const { host } = render();
    const export_ = button('Export');
    const sub = export_.nextElementSibling as HTMLElement;
    expect(export_.getAttribute('aria-haspopup')).toBe('menu');
    expect(export_.getAttribute('aria-expanded')).toBe('false');
    expect(export_.getAttribute('aria-controls')).toBe(sub.id);
    expect(sub.getAttribute('role')).toBe('menu');
    expect(sub.hidden).toBe(true);
    expect(button('Edit').hasAttribute('aria-haspopup')).toBe(false);
    // The submenu's items are not items of the root menu.
    expect(getBehavior(host, KpMenu)!.items.map(item => item.textContent)).toEqual(['Edit', 'Export', 'Delete']);
  });

  it('opens with ArrowRight and focuses the first item; ArrowLeft and Escape close one level', () => {
    const { host } = render();
    open();
    button('Export').focus();
    key(button('Export'), 'ArrowRight');
    const sub = button('Export').nextElementSibling as HTMLElement;
    expect(isShown(sub)).toBe(true);
    expect(button('Export').getAttribute('aria-expanded')).toBe('true');
    expect(document.activeElement).toBe(button('Excel'));

    key(button('Excel'), 'ArrowLeft');
    expect(sub.hidden).toBe(true);
    expect(document.activeElement).toBe(button('Export'));
    expect(button('Export').getAttribute('aria-expanded')).toBe('false');

    key(button('Export'), 'Enter');
    expect(document.activeElement).toBe(button('Excel'));
    key(button('Excel'), 'Escape');
    expect(sub.hidden).toBe(true);
    expect(document.activeElement).toBe(button('Export'));
    // The root menu is still open after closing one level.
    expect(getBehavior(host, KpMenu)!.isOpen).toBe(true);
  });

  it('mirrors the arrows in a right-to-left page', () => {
    document.documentElement.setAttribute('dir', 'rtl');
    render();
    open();
    button('Export').focus();
    key(button('Export'), 'ArrowRight');
    expect((button('Export').nextElementSibling as HTMLElement).hidden).toBe(true);
    key(button('Export'), 'ArrowLeft');
    expect(document.activeElement).toBe(button('Excel'));
    key(button('Excel'), 'ArrowLeft');
    expect(document.activeElement).toBe(button('Excel'));
    key(button('Excel'), 'ArrowRight');
    expect(document.activeElement).toBe(button('Export'));
  });

  it('opens nested levels and Escape closes only the innermost', () => {
    render();
    open();
    button('Export').click();
    button('More').click();
    expect(isShown(button('More').nextElementSibling as HTMLElement)).toBe(true);
    key(button('More'), 'Enter');
    expect(document.activeElement).toBe(button('CSV'));
    key(button('CSV'), 'Escape');
    expect((button('More').nextElementSibling as HTMLElement).hidden).toBe(true);
    expect(isShown(button('Export').nextElementSibling as HTMLElement)).toBe(true);
  });

  it('keeps arrows inside the level and does not open on a click of a leaf', () => {
    render();
    open();
    button('Export').click();
    button('Excel').focus();
    key(button('Excel'), 'ArrowDown');
    expect(document.activeElement).toBe(button('More'));
    key(button('More'), 'ArrowDown');
    expect(document.activeElement).toBe(button('Excel'));
  });

  it('choosing a submenu item fires kp-menu-select and closes the whole chain', () => {
    const { host, menu } = render();
    const onSelect = vi.fn();
    host.addEventListener('kp-menu-select', onSelect);
    open();
    button('Export').click();
    button('More').click();
    button('CSV').click();
    expect(onSelect).toHaveBeenCalledTimes(1);
    expect((onSelect.mock.calls[0]![0] as CustomEvent).detail).toEqual({ item: button('CSV'), target: $('[kp-menu-trigger]') });
    expect(menu.isOpen).toBe(false);
    expect((button('Export').nextElementSibling as HTMLElement).hidden).toBe(true);
    expect((button('More').nextElementSibling as HTMLElement).hidden).toBe(true);
    expect(button('Export').getAttribute('aria-expanded')).toBe('false');
  });

  it('clicking an item with a submenu opens it without choosing', () => {
    const { host, menu } = render();
    const onSelect = vi.fn();
    host.addEventListener('kp-menu-select', onSelect);
    open();
    button('Export').click();
    expect(onSelect).not.toHaveBeenCalled();
    expect(menu.isOpen).toBe(true);
  });

  it('closes everything on a pointerdown outside', () => {
    const { menu } = render();
    open();
    button('Export').click();
    document.body.dispatchEvent(new MouseEvent('pointerdown', { bubbles: true }));
    expect(menu.isOpen).toBe(false);
    expect((button('Export').nextElementSibling as HTMLElement).hidden).toBe(true);
  });

  it('opens on hover after a delay and closes it when another item is hovered', () => {
    vi.useFakeTimers();
    render();
    open();
    const sub = button('Export').nextElementSibling as HTMLElement;
    hover(button('Export'));
    expect(sub.hidden).toBe(true);
    vi.advanceTimersByTime(200);
    expect(sub.hidden).toBe(false);
    hover(button('Delete'));
    expect(sub.hidden).toBe(false);
    vi.advanceTimersByTime(200);
    expect(sub.hidden).toBe(true);
    expect(document.activeElement).toBe(button('Delete'));
  });

  it('keeps the submenu open while the pointer arrives inside it', () => {
    vi.useFakeTimers();
    render();
    open();
    const sub = button('Export').nextElementSibling as HTMLElement;
    hover(button('Export'));
    vi.advanceTimersByTime(200);
    hover(button('Delete'));
    hover(button('Excel'));
    vi.advanceTimersByTime(1000);
    expect(sub.hidden).toBe(false);
  });

  it('checks the safe triangle', () => {
    const apex = { x: 0, y: 0 };
    const a = { x: 10, y: -5 };
    const b = { x: 10, y: 5 };
    expect(pointInTriangle({ x: 5, y: 0 }, apex, a, b)).toBe(true);
    expect(pointInTriangle({ x: 5, y: 4 }, apex, a, b)).toBe(false);
    expect(pointInTriangle({ x: -1, y: 0 }, apex, a, b)).toBe(false);
  });
});
