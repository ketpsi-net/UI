import { defineBehavior, en, flushBehaviors, getBehavior, setLocale } from '@ketpsi/ui-core';
import { fa } from '@ketpsi/ui-locale-fa';
import { KpMenu } from './menu/menu';
import { KpBreadcrumb, KpPagination, KpStepper, pageList } from './navigation/navigation';
import { KpTabs } from './tabs/tabs';
import { KpToolbar } from './toolbar/toolbar';

beforeAll(() => [KpTabs, KpToolbar, KpMenu, KpBreadcrumb, KpPagination, KpStepper].forEach(defineBehavior));
afterEach(() => {
  setLocale(en);
  document.dir = '';
  document.body.replaceChildren();
  flushBehaviors();
});

function render(html: string) {
  document.body.innerHTML = html;
  flushBehaviors();
}

const key = (target: Element, name: string) =>
  target.dispatchEvent(new KeyboardEvent('keydown', { key: name, bubbles: true, cancelable: true }));
const $ = <T extends HTMLElement = HTMLElement>(selector: string) => document.querySelector<T>(selector)!;
const $$ = <T extends HTMLElement = HTMLElement>(selector: string) => [...document.querySelectorAll<T>(selector)];

describe('kp-tabs', () => {
  const html = `
    <div kp-tabs>
      <div kp-tab-list><button kp-tab>A</button><button kp-tab disabled>B</button><button kp-tab>C</button></div>
      <section kp-tab-panel>a</section><section kp-tab-panel>b</section><section kp-tab-panel>c</section>
    </div>`;

  it('links tabs and panels with roles and shows the first panel', () => {
    render(html);
    const [a, , c] = $$('[kp-tab]');
    const panels = $$('[kp-tab-panel]');
    expect($('[kp-tab-list]').getAttribute('role')).toBe('tablist');
    expect(a!.getAttribute('aria-selected')).toBe('true');
    expect(a!.getAttribute('aria-controls')).toBe(panels[0]!.id);
    expect(panels[0]!.getAttribute('aria-labelledby')).toBe(a!.id);
    expect(panels.map(panel => panel.hidden)).toEqual([false, true, true]);
    expect(c!.tabIndex).toBe(-1);
  });

  it('selects with arrows (skipping disabled tabs), clicks and the property, and lets kp-tab-change cancel', () => {
    render(html);
    const tabs = getBehavior($('[kp-tabs]'), KpTabs)!;
    const [a, , c] = $$('[kp-tab]');
    key(a!, 'ArrowRight');
    expect(tabs.selectedIndex).toBe(2);
    expect(document.activeElement).toBe(c);

    a!.click();
    expect(tabs.selectedIndex).toBe(0);

    $('[kp-tabs]').addEventListener('kp-tab-change', event => event.preventDefault(), { once: true });
    tabs.selectedIndex = 2;
    expect(tabs.selectedIndex).toBe(0);
    expect(tabs.select(1)).toBe(false); // disabled
  });

  it('only moves focus in manual activation', () => {
    render(html.replace('<div kp-tabs>', '<div kp-tabs activation="manual">'));
    const [a, , c] = $$('[kp-tab]');
    key(a!, 'End');
    expect(document.activeElement).toBe(c);
    expect(getBehavior($('[kp-tabs]'), KpTabs)!.selectedIndex).toBe(0);
  });
});

describe('kp-toolbar', () => {
  it('is one tab stop moved with arrows, following RTL', () => {
    document.dir = 'rtl';
    render('<div kp-toolbar dir="rtl"><button>1</button><button disabled>2</button><button>3</button></div>');
    const buttons = $$('button');
    expect($('[kp-toolbar]').getAttribute('role')).toBe('toolbar');
    expect(buttons.map(button => button.tabIndex)).toEqual([0, -1, -1]);
    buttons[0]!.focus();
    key(buttons[0]!, 'ArrowLeft'); // RTL: forward
    expect(document.activeElement).toBe(buttons[2]);
    expect(buttons.map(button => button.tabIndex)).toEqual([-1, -1, 0]);
  });
});

describe('kp-menu', () => {
  const html = `
    <button kp-menu-trigger="m">Actions</button>
    <div kp-context-menu="m" id="row">Row</div>
    <menu kp-menu id="m">
      <li><button>Edit</button></li>
      <li><button disabled>Copy</button></li>
      <li><hr></li>
      <li><button>Delete</button></li>
    </menu>`;

  it('opens from its trigger, moves with arrows and typing, and closes on Escape', () => {
    render(html);
    const trigger = $('[kp-menu-trigger]');
    const menu = getBehavior($('[kp-menu]'), KpMenu)!;
    const [edit, , remove] = $$('[kp-menu] button');
    expect(trigger.getAttribute('aria-haspopup')).toBe('menu');
    expect($('[kp-menu]').getAttribute('role')).toBe('menu');
    expect(edit!.getAttribute('role')).toBe('menuitem');
    expect($('hr').getAttribute('role')).toBe('separator');

    trigger.click();
    expect(menu.isOpen).toBe(true);
    expect(trigger.getAttribute('aria-expanded')).toBe('true');
    expect(document.activeElement).toBe(edit);

    key(edit!, 'ArrowDown'); // skips the disabled Copy
    expect(document.activeElement).toBe(remove);
    key(remove!, 'e');
    expect(document.activeElement).toBe(edit);

    key(edit!, 'Escape');
    expect(menu.isOpen).toBe(false);
    expect(document.activeElement).toBe(trigger);
  });

  it('fires kp-menu-select with the item and the opener, then closes', () => {
    render(html);
    const onSelect = vi.fn((event: Event) => (event as CustomEvent).detail);
    $('[kp-menu]').addEventListener('kp-menu-select', onSelect);
    key($('[kp-menu-trigger]'), 'ArrowUp');
    const [, , remove] = $$('[kp-menu] button');
    expect(document.activeElement).toBe(remove);
    remove!.click();
    expect(onSelect.mock.results[0]!.value).toEqual({ item: remove, target: $('[kp-menu-trigger]') });
    expect(getBehavior($('[kp-menu]'), KpMenu)!.isOpen).toBe(false);
  });

  it('opens as a context menu at the pointer', () => {
    render(html);
    const event = new MouseEvent('contextmenu', { bubbles: true, cancelable: true, button: 2, clientX: 40, clientY: 60 });
    $('#row').dispatchEvent(event);
    expect(event.defaultPrevented).toBe(true);
    expect(getBehavior($('[kp-menu]'), KpMenu)!.isOpen).toBe(true);
    expect($('[kp-menu]').style.top).toBe('60px');
  });
});

describe('kp-breadcrumb', () => {
  it('labels itself and marks the current page', () => {
    setLocale(fa);
    render('<nav kp-breadcrumb><ol><li><a href="/">Home</a></li><li><span>Edit</span></li></ol></nav>');
    expect($('nav').getAttribute('aria-label')).toBe(fa.text.breadcrumb);
    expect($('span').getAttribute('aria-current')).toBe('page');
  });
});

describe('kp-pagination', () => {
  it('lists pages with gaps', () => {
    expect(pageList(1, 1, 1)).toEqual([1]);
    expect(pageList(1, 5, 1)).toEqual([1, 2, 'gap', 5]);
    expect(pageList(6, 12, 1)).toEqual([1, 'gap', 5, 6, 7, 'gap', 12]);
    expect(pageList(3, 12, 1)).toEqual([1, 2, 3, 4, 'gap', 12]);
    expect(pageList(4, 7, 1)).toEqual([1, 2, 3, 4, 5, 6, 7]);
  });

  it('renders localized buttons and changes page unless the event is canceled', () => {
    setLocale(fa);
    render('<nav kp-pagination page="6" pages="12"></nav>');
    const nav = $('nav');
    expect(nav.getAttribute('aria-label')).toBe(fa.text.pagination);
    const current = $('[aria-current="page"]');
    expect(current.textContent).toBe('۶');
    expect(current.getAttribute('aria-label')).toBe('صفحه ۶');

    $('[kp-page-step="next"]').click();
    expect(nav.getAttribute('page')).toBe('7');

    nav.addEventListener('kp-page-change', event => event.preventDefault(), { once: true });
    $('[data-page="12"]').click();
    expect(nav.getAttribute('page')).toBe('7');

    nav.setAttribute('page', '1');
    flushBehaviors();
    expect($<HTMLButtonElement>('[kp-page-step="previous"]').disabled).toBe(true);
  });
});

describe('kp-pagination focus', () => {
  it('keeps focus on the page when the app cancels kp-page-change and sets the page later', () => {
    render('<nav kp-pagination page="1" pages="5"></nav>');
    const nav = document.querySelector<HTMLElement>('nav')!;
    const pagination = getBehavior(nav, KpPagination)!;
    nav.addEventListener('kp-page-change', event => event.preventDefault());
    const two = nav.querySelector<HTMLButtonElement>('button[data-page="2"]')!;
    two.focus();
    two.click();
    flushBehaviors();
    expect(pagination.page).toBe(1);
    pagination.page = 2; // after loading
    flushBehaviors();
    expect(document.activeElement).toBe(nav.querySelector('[aria-current="page"]'));
    expect(document.activeElement!.getAttribute('data-page')).toBe('2');
  });

  it('keeps focus on Next, and moves it to the current page when Next becomes disabled', () => {
    render('<nav kp-pagination page="3" pages="5"></nav>');
    const nav = document.querySelector<HTMLElement>('nav')!;
    const next = () => nav.querySelector<HTMLButtonElement>('[kp-page-step="next"]')!;
    next().focus();
    next().click();
    flushBehaviors();
    expect(document.activeElement).toBe(next());
    next().click();
    flushBehaviors();
    expect(next().disabled).toBe(true);
    expect(document.activeElement!.getAttribute('data-page')).toBe('5');
  });
});

describe('kp-stepper', () => {
  it('marks complete, current and upcoming steps', () => {
    render('<ol kp-stepper current="2"><li>Info</li><li>Accounts</li><li>Review</li></ol>');
    const steps = $$('li');
    expect(steps.map(step => step.dataset['state'])).toEqual(['complete', 'current', 'upcoming']);
    expect(steps[1]!.getAttribute('aria-current')).toBe('step');

    getBehavior($('ol'), KpStepper)!.current = 3;
    flushBehaviors();
    expect(steps.map(step => step.dataset['state'])).toEqual(['complete', 'complete', 'current']);
    expect(steps[1]!.hasAttribute('aria-current')).toBe(false);
  });
});
