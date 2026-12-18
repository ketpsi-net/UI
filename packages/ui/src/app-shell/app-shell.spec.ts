import { defineBehavior, en, flushBehaviors, getBehavior, setLocale } from '@ketpsi-net/ui-core';
import { fa } from '@ketpsi-net/ui-locale-fa';
import { KpAppShell, type KpAppNavCollapsedDetail, type KpAppNavDrawerDetail } from './app-shell';

type Listener = () => void;
let wide = false;
const listeners = new Set<Listener>();

/** jsdom has no matchMedia: a controllable one for the `(min-width: 48rem)` query. */
function stubMatchMedia(): void {
  window.matchMedia = ((query: string) => ({
    media: query,
    get matches() {
      return wide;
    },
    addEventListener: (_type: string, listener: Listener) => listeners.add(listener),
    removeEventListener: (_type: string, listener: Listener) => listeners.delete(listener),
  })) as unknown as typeof window.matchMedia;
}

function setWide(value: boolean): void {
  wide = value;
  for (const listener of [...listeners]) listener();
}

beforeAll(() => defineBehavior(KpAppShell));
beforeEach(() => {
  wide = false;
  listeners.clear();
  stubMatchMedia();
});
afterEach(() => {
  setLocale(en);
  document.body.replaceChildren();
  localStorage.clear();
  flushBehaviors();
});

function render(attributes = '') {
  document.body.innerHTML = `
    <div kp-app-shell ${attributes}>
      <header kp-app-header><button kp-app-nav-toggle></button><h1>Inbox</h1></header>
      <nav kp-app-nav aria-label="Main">
        <a href="/inbox" aria-current="page"><span kp-app-nav-label>Inbox</span></a>
        <a href="/done"><span kp-app-nav-label>Done</span></a>
        <button kp-app-nav-collapse></button>
      </nav>
      <main kp-app-main><button id="inside">Action</button></main>
    </div>`;
  flushBehaviors();
  const host = document.querySelector<HTMLElement>('[kp-app-shell]')!;
  return {
    host,
    behavior: getBehavior(host, KpAppShell)!,
    toggle: host.querySelector<HTMLButtonElement>('[kp-app-nav-toggle]')!,
    nav: host.querySelector<HTMLElement>('[kp-app-nav]')!,
    header: host.querySelector<HTMLElement>('[kp-app-header]')!,
    main: host.querySelector<HTMLElement>('[kp-app-main]')!,
    collapse: host.querySelector<HTMLButtonElement>('[kp-app-nav-collapse]')!,
  };
}

describe('kp-app-shell drawer (narrow)', () => {
  it('starts closed: nav inert, toggle wired with aria-controls and aria-expanded', () => {
    const { toggle, nav, host } = render();
    expect(nav.hasAttribute('inert')).toBe(true);
    expect(nav.id).not.toBe('');
    expect(toggle.getAttribute('aria-controls')).toBe(nav.id);
    expect(toggle.getAttribute('aria-expanded')).toBe('false');
    expect(toggle.getAttribute('aria-label')).toBe('Open menu');
    expect(host.hasAttribute('data-nav-open')).toBe(false);
  });

  it('opens from the toggle: focus goes to the current page link, the page behind is inert', () => {
    const { toggle, nav, header, main, host } = render();
    const events: boolean[] = [];
    host.addEventListener('kp-app-nav-drawer', event => events.push((event as CustomEvent<KpAppNavDrawerDetail>).detail.open));
    toggle.click();
    expect(toggle.getAttribute('aria-expanded')).toBe('true');
    expect(host.hasAttribute('data-nav-open')).toBe(true);
    expect(nav.hasAttribute('inert')).toBe(false);
    expect(header.hasAttribute('inert')).toBe(true);
    expect(main.hasAttribute('inert')).toBe(true);
    expect(document.activeElement).toBe(nav.querySelector('[aria-current="page"]'));
    expect(events).toEqual([true]);
  });

  it('closes with Escape and gives focus back to the toggle', () => {
    const { toggle, nav, header, main, behavior } = render();
    toggle.click();
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }));
    expect(behavior.open).toBe(false);
    expect(toggle.getAttribute('aria-expanded')).toBe('false');
    expect(nav.hasAttribute('inert')).toBe(true);
    expect(header.hasAttribute('inert')).toBe(false);
    expect(main.hasAttribute('inert')).toBe(false);
    expect(document.activeElement).toBe(toggle);
  });

  it('ignores an Escape another component already handled', () => {
    const { toggle, behavior } = render();
    toggle.click();
    const event = new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true });
    event.preventDefault();
    document.dispatchEvent(event);
    expect(behavior.open).toBe(true);
  });

  it('closes on a click on the backdrop (the host itself)', () => {
    const { toggle, host, behavior } = render();
    toggle.click();
    host.click();
    expect(behavior.open).toBe(false);
    expect(document.activeElement).toBe(toggle);
  });

  it('closes when a link in the drawer is chosen, but not when a nav button is', () => {
    const { toggle, nav, behavior } = render();
    toggle.click();
    const done = nav.querySelector<HTMLElement>('a[href="/done"]')!;
    done.addEventListener('click', event => event.preventDefault());
    done.click();
    expect(behavior.open).toBe(false);
    toggle.click();
    expect(behavior.open).toBe(true);
    nav.querySelector<HTMLButtonElement>('button')!.click();
    expect(behavior.open).toBe(true);
  });

  it('toggles closed with the toggle button', () => {
    const { toggle, behavior } = render();
    toggle.click();
    behavior.toggleDrawer();
    expect(behavior.open).toBe(false);
  });

  it('closes when the screen becomes wide, and the drawer state is then off', () => {
    const { toggle, nav, header, behavior, host } = render();
    toggle.click();
    setWide(true);
    expect(behavior.open).toBe(false);
    expect(host.hasAttribute('data-nav-open')).toBe(false);
    expect(nav.hasAttribute('inert')).toBe(false);
    expect(header.hasAttribute('inert')).toBe(false);
  });

  it('does not open on wide screens', () => {
    wide = true;
    const { toggle, behavior, nav } = render();
    toggle.click();
    expect(behavior.open).toBe(false);
    expect(nav.hasAttribute('inert')).toBe(false);
  });

  it('names the toggle in the current locale', () => {
    const { toggle } = render();
    setLocale(fa);
    expect(toggle.getAttribute('aria-label')).toBe('باز کردن منو');
  });

  it('keeps an author-given aria-label', () => {
    document.body.innerHTML = '<div kp-app-shell><header kp-app-header><button kp-app-nav-toggle aria-label="Menu"></button></header><nav kp-app-nav></nav></div>';
    flushBehaviors();
    expect(document.querySelector('[kp-app-nav-toggle]')!.getAttribute('aria-label')).toBe('Menu');
  });

  it('removes its marks when the attribute goes away', () => {
    const { host, toggle, nav } = render();
    toggle.click();
    host.removeAttribute('kp-app-shell');
    flushBehaviors();
    expect(nav.hasAttribute('inert')).toBe(false);
    expect(host.querySelector('[kp-app-header]')!.hasAttribute('inert')).toBe(false);
    expect(toggle.hasAttribute('aria-expanded')).toBe(false);
  });
});

describe('kp-app-shell collapsed rail (wide)', () => {
  it('collapses with the button and fires kp-app-nav-collapsed', () => {
    wide = true;
    const { host, collapse, behavior } = render();
    const events: boolean[] = [];
    host.addEventListener('kp-app-nav-collapsed', event => events.push((event as CustomEvent<KpAppNavCollapsedDetail>).detail.collapsed));
    expect(collapse.getAttribute('aria-label')).toBe('Collapse menu');
    collapse.click();
    expect(host.hasAttribute('collapsed')).toBe(true);
    expect(behavior.collapsed).toBe(true);
    expect(collapse.getAttribute('aria-expanded')).toBe('false');
    expect(collapse.getAttribute('aria-label')).toBe('Expand menu');
    behavior.collapsed = false;
    expect(events).toEqual([true, false]);
  });

  it('remembers the state with storage-key', () => {
    wide = true;
    const first = render('storage-key="nav"');
    first.collapse.click();
    expect(JSON.parse(localStorage.getItem('nav')!)).toEqual({ collapsed: true });
    document.body.replaceChildren();
    flushBehaviors();
    const second = render('storage-key="nav"');
    expect(second.host.hasAttribute('collapsed')).toBe(true);
    expect(second.behavior.collapsed).toBe(true);
  });

  it('lets the stored value win over the attribute and ignores unreadable storage', () => {
    localStorage.setItem('nav', JSON.stringify({ collapsed: false }));
    expect(render('collapsed storage-key="nav"').host.hasAttribute('collapsed')).toBe(false);
    document.body.replaceChildren();
    flushBehaviors();
    localStorage.setItem('nav', '{not json');
    expect(render('collapsed storage-key="nav"').host.hasAttribute('collapsed')).toBe(true);
  });
});
