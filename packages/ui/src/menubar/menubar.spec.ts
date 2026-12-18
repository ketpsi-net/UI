import { defineBehavior, flushBehaviors, getBehavior } from '@ketpsi-net/ui-core';
import { KpMenubar } from './menubar';

beforeAll(() => defineBehavior(KpMenubar));
afterEach(() => {
  document.body.replaceChildren();
  document.documentElement.removeAttribute('dir');
  flushBehaviors();
});

const $ = <T extends HTMLElement = HTMLElement>(selector: string) => document.querySelector<T>(selector)!;
const button = (text: string) => [...document.querySelectorAll<HTMLElement>('button')].find(b => b.textContent === text)!;
const key = (element: Element, name: string) => element.dispatchEvent(new KeyboardEvent('keydown', { key: name, bubbles: true, cancelable: true }));
const subOf = (text: string) => button(text).nextElementSibling as HTMLElement;

function render(): { bar: KpMenubar; host: HTMLElement } {
  document.body.innerHTML = `
    <menu kp-menubar>
      <li><button>File</button>
        <menu>
          <li><button>New</button></li>
          <li><button>Export</button>
            <menu><li><button>Excel</button></li></menu>
          </li>
        </menu>
      </li>
      <li><button>Edit</button>
        <menu><li><button>Copy</button></li></menu>
      </li>
      <li><button>Help</button></li>
    </menu>`;
  flushBehaviors();
  const host = $('[kp-menubar]');
  return { host, bar: getBehavior(host, KpMenubar)! };
}

describe('kp-menubar', () => {
  it('sets menubar semantics and a roving tabindex', () => {
    const { host } = render();
    expect(host.getAttribute('role')).toBe('menubar');
    expect(button('File').getAttribute('role')).toBe('menuitem');
    expect(button('File').getAttribute('aria-haspopup')).toBe('menu');
    expect(button('Help').hasAttribute('aria-haspopup')).toBe(false);
    expect([button('File').tabIndex, button('Edit').tabIndex, button('Help').tabIndex]).toEqual([0, -1, -1]);
    button('Edit').focus();
    expect([button('File').tabIndex, button('Edit').tabIndex]).toEqual([-1, 0]);
  });

  it('moves between top items with Left/Right, wrapping, mirrored in RTL', () => {
    render();
    button('File').focus();
    key(button('File'), 'ArrowRight');
    expect(document.activeElement).toBe(button('Edit'));
    key(button('Edit'), 'End');
    expect(document.activeElement).toBe(button('Help'));
    key(button('Help'), 'ArrowRight');
    expect(document.activeElement).toBe(button('File'));
    document.documentElement.setAttribute('dir', 'rtl');
    key(button('File'), 'ArrowRight');
    expect(document.activeElement).toBe(button('Help'));
  });

  it('opens with ArrowDown, Enter and Space, and ArrowUp opens on the last item', () => {
    render();
    button('File').focus();
    key(button('File'), 'ArrowDown');
    expect(subOf('File').hidden).toBe(false);
    expect(document.activeElement).toBe(button('New'));
    key(button('New'), 'Escape');
    expect(subOf('File').hidden).toBe(true);
    expect(document.activeElement).toBe(button('File'));
    key(button('File'), 'Enter');
    expect(document.activeElement).toBe(button('New'));
    key(button('New'), 'Escape');
    key(button('File'), 'ArrowUp');
    expect(document.activeElement).toBe(button('Export'));
  });

  it('switches menus with the arrows once one is open', () => {
    render();
    button('File').focus();
    key(button('File'), 'ArrowDown');
    key(button('New'), 'ArrowRight');
    expect(subOf('File').hidden).toBe(true);
    expect(subOf('Edit').hidden).toBe(false);
    expect(document.activeElement).toBe(button('Copy'));
    key(button('Copy'), 'ArrowLeft');
    expect(subOf('File').hidden).toBe(false);
    expect(document.activeElement).toBe(button('New'));
    // Wrapping to an item without a menu closes the open one.
    key(button('New'), 'ArrowLeft');
    expect(document.activeElement).toBe(button('Help'));
    expect(subOf('File').hidden).toBe(true);
  });

  it('opens nested menus with ArrowRight and closes them with ArrowLeft', () => {
    render();
    button('File').focus();
    key(button('File'), 'ArrowDown');
    key(button('New'), 'ArrowDown');
    key(button('Export'), 'ArrowRight');
    expect(document.activeElement).toBe(button('Excel'));
    key(button('Excel'), 'ArrowLeft');
    expect(document.activeElement).toBe(button('Export'));
    expect(subOf('File').hidden).toBe(false);
  });

  it('switches on hover once a menu is open, but does not open one by hover alone', () => {
    render();
    button('Edit').dispatchEvent(new MouseEvent('pointerover', { bubbles: true }));
    expect(subOf('Edit').hidden).toBe(true);
    button('File').click();
    expect(subOf('File').hidden).toBe(false);
    button('Edit').dispatchEvent(new MouseEvent('pointerover', { bubbles: true }));
    expect(subOf('File').hidden).toBe(true);
    expect(subOf('Edit').hidden).toBe(false);
  });

  it('a click toggles the menu; choosing fires kp-menu-select and closes', () => {
    const { host, bar } = render();
    const onSelect = vi.fn();
    host.addEventListener('kp-menu-select', onSelect);
    const click = (element: HTMLElement) => element.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, detail: 1 }));
    click(button('File'));
    expect(bar.isOpen).toBe(true);
    click(button('File'));
    expect(bar.isOpen).toBe(false);

    click(button('File'));
    click(button('Export'));
    click(button('Excel'));
    expect((onSelect.mock.calls[0]![0] as CustomEvent).detail).toEqual({ item: button('Excel'), target: button('File') });
    expect(bar.isOpen).toBe(false);
    click(button('Help'));
    expect((onSelect.mock.calls[1]![0] as CustomEvent).detail).toEqual({ item: button('Help'), target: null });
  });

  it('closes on a pointerdown outside', () => {
    const { bar } = render();
    button('File').click();
    expect(bar.isOpen).toBe(true);
    document.body.dispatchEvent(new MouseEvent('pointerdown', { bubbles: true }));
    expect(bar.isOpen).toBe(false);
  });
});
