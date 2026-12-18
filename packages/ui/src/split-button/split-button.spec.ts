import { defineBehavior, en, flushBehaviors, getBehavior, setLocale } from '@ketpsi-net/ui-core';
import { fa } from '@ketpsi-net/ui-locale-fa';
import { KpButton } from '../button/button';
import { KpMenu } from '../menu/menu';
import { KpSplitButton } from './split-button';

beforeAll(() => {
  defineBehavior(KpButton);
  defineBehavior(KpMenu);
  defineBehavior(KpSplitButton);
});
beforeEach(() => setLocale(en));
afterEach(() => {
  setLocale(en);
  document.body.replaceChildren();
  flushBehaviors();
});

const settle = () => new Promise(resolve => setTimeout(resolve));

function render(html: string) {
  document.body.innerHTML = `${html}
    <menu kp-menu id="export-menu">
      <li><button>All pages</button></li>
      <li><button>This page</button></li>
    </menu>`;
  flushBehaviors();
  const host = document.querySelector<HTMLElement>('[kp-split-button]')!;
  const menu = document.querySelector<HTMLElement>('[kp-menu]')!;
  return { host, menu, split: getBehavior(host, KpSplitButton)! };
}

describe('kp-split-button', () => {
  it('adds a named menu button that copies the main button and opens the menu', async () => {
    const { host, menu, split } = render(`<div kp-split-button menu="export-menu"><button kp-button color="success" size="sm" type="button">Export</button></div>`);
    const toggle = split.toggle!;
    expect(host.getAttribute('role')).toBe('group');
    expect(toggle.parentElement).toBe(host);
    expect(toggle.getAttribute('kp-menu-trigger')).toBe('export-menu');
    expect(toggle.getAttribute('aria-label')).toBe('More actions');
    expect([toggle.getAttribute('color'), toggle.getAttribute('size')]).toEqual(['success', 'sm']);

    let exported = 0;
    split.main!.addEventListener('click', () => (exported += 1));
    split.main!.click();
    expect(exported).toBe(1);
    expect(getBehavior(menu, KpMenu)!.isOpen).toBe(false);

    toggle.click();
    expect(getBehavior(menu, KpMenu)!.isOpen).toBe(true);
    expect(toggle.getAttribute('aria-expanded')).toBe('true');

    split.main!.setAttribute('variant', 'outlined');
    await settle();
    expect(toggle.getAttribute('variant')).toBe('outlined');
  });

  it('opens the menu with ArrowDown on the main button', () => {
    const { menu, split } = render(`<div kp-split-button menu="export-menu"><button kp-button type="button">Export</button></div>`);
    split.main!.focus();
    split.main!.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true, cancelable: true }));
    expect(getBehavior(menu, KpMenu)!.isOpen).toBe(true);
    expect(document.activeElement!.textContent).toBe('All pages');
  });

  it('disables both buttons with disabled on the group, and only what it disabled itself', async () => {
    const { host, split } = render(`<div kp-split-button menu="export-menu" disabled><button kp-button type="button">Export</button></div>`);
    expect([split.main!, split.toggle!].map(button => (button as HTMLButtonElement).disabled)).toEqual([true, true]);
    host.removeAttribute('disabled');
    await settle();
    expect([split.main!, split.toggle!].map(button => (button as HTMLButtonElement).disabled)).toEqual([false, false]);
  });

  it('keeps an own menu button, names it in the locale, and removes what it added', () => {
    setLocale(fa);
    const { host, split } = render(`<div kp-split-button><button kp-button type="button">Export</button><button kp-button kp-menu-trigger="export-menu" type="button"></button></div>`);
    expect(host.querySelectorAll('button')).toHaveLength(2);
    expect(split.toggle!.getAttribute('aria-label')).toBe('گزینه‌های بیشتر');
    setLocale(en);
    expect(split.toggle!.getAttribute('aria-label')).toBe('More actions');

    const other = render(`<div kp-split-button menu="export-menu"><button kp-button type="button">Export</button></div>`);
    other.host.removeAttribute('kp-split-button');
    flushBehaviors();
    expect(other.host.querySelectorAll('button')).toHaveLength(1);
    expect(other.host.hasAttribute('role')).toBe(false);
  });
});
