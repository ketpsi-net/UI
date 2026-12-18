import { ensureId, KpBehavior, nextRovingIndex } from '@ketpsi-net/ui-core';

/**
 * `<div kp-tabs>`: tabs over panels, with the ARIA tabs roles, roving focus and arrow keys (RTL-aware).
 *
 * - Tabs are `[kp-tab]` elements (buttons), panels are `[kp-tab-panel]` elements, paired by order. The tabs'
 *   container is `[kp-tab-list]`, or the first tab's parent.
 * - The tab with `aria-selected="true"` or `selected` starts selected; otherwise the first.
 * - `activation="manual"`: arrows only move focus, Enter or Space selects. `orientation="vertical"`: up/down keys and
 *   a side layout.
 * - A disabled tab is skipped. Selecting fires a cancelable `kp-tab-change` event (`detail: { index, tab, panel }`).
 *
 * ```html
 * <div kp-tabs>
 *   <div kp-tab-list><button kp-tab>General</button><button kp-tab>Accounts</button></div>
 *   <section kp-tab-panel>…</section>
 *   <section kp-tab-panel>…</section>
 * </div>
 * ```
 */
export class KpTabs extends KpBehavior<HTMLElement> {
  static readonly attribute = 'kp-tabs';
  static readonly observedAttributes = ['orientation'];

  #selected = 0;
  #observer: MutationObserver | undefined;

  /** The tab elements, in order. Tabs of nested `kp-tabs` are not included. */
  get tabs(): HTMLElement[] {
    return this.#own('[kp-tab]');
  }

  get panels(): HTMLElement[] {
    return this.#own('[kp-tab-panel]');
  }

  get selectedIndex(): number {
    return this.#selected;
  }

  set selectedIndex(index: number) {
    this.select(index);
  }

  /** Selects a tab. Returns `false` when the index is invalid, the tab is disabled, or `kp-tab-change` was canceled. */
  select(index: number, focus = false): boolean {
    const tab = this.tabs[index];
    if (!tab || isDisabled(tab)) return false;
    if (index !== this.#selected) {
      const detail = { index, tab, panel: this.panels[index] };
      if (!this.host.dispatchEvent(new CustomEvent('kp-tab-change', { bubbles: true, cancelable: true, detail }))) return false;
      this.#selected = index;
    }
    this.#sync();
    if (focus) tab.focus();
    return true;
  }

  override connected(): void {
    const tabs = this.tabs;
    const initial = tabs.findIndex(tab => tab.getAttribute('aria-selected') === 'true' || tab.hasAttribute('selected'));
    this.#selected = initial >= 0 ? initial : Math.max(0, tabs.findIndex(tab => !isDisabled(tab)));

    const options = { signal: this.signal };
    this.host.addEventListener(
      'click',
      event => {
        const tab = (event.target as Element).closest<HTMLElement>('[kp-tab]');
        const index = tab ? this.tabs.indexOf(tab) : -1;
        if (index >= 0) this.select(index, true);
      },
      options,
    );
    this.host.addEventListener('keydown', event => this.#onKey(event), options);

    // Tabs added or removed later (e.g. by a framework) get their roles and links.
    this.#observer = new MutationObserver(() => this.#sync());
    this.#observer.observe(this.host, { childList: true, subtree: true });
    this.#sync();
  }

  override attributeChanged(): void {
    if (this.#observer) this.#sync();
  }

  override disconnected(): void {
    this.#observer?.disconnect();
  }

  #own(selector: string): HTMLElement[] {
    return [...this.host.querySelectorAll<HTMLElement>(selector)].filter(element => element.closest('[kp-tabs]') === this.host);
  }

  #onKey(event: KeyboardEvent): void {
    const tabs = this.tabs;
    const current = tabs.indexOf(event.target as HTMLElement);
    if (current < 0) return;
    const vertical = this.host.getAttribute('orientation') === 'vertical';
    const rtl = getComputedStyle(this.host).direction === 'rtl';
    const next = nextRovingIndex(event.key, current, tabs.length, { orientation: vertical ? 'vertical' : 'horizontal', rtl }, index =>
      isDisabled(tabs[index]!),
    );
    if (next === null) return;
    event.preventDefault();
    if (this.host.getAttribute('activation') === 'manual') tabs[next]!.focus();
    else this.select(next, true);
  }

  #sync(): void {
    this.#observer?.disconnect();
    const tabs = this.tabs;
    const panels = this.panels;
    if (this.#selected >= tabs.length) this.#selected = Math.max(0, tabs.length - 1);
    const list = this.host.querySelector<HTMLElement>('[kp-tab-list]') ?? tabs[0]?.parentElement;
    if (list) {
      list.setAttribute('role', 'tablist');
      list.setAttribute('aria-orientation', this.host.getAttribute('orientation') === 'vertical' ? 'vertical' : 'horizontal');
    }
    tabs.forEach((tab, index) => {
      const selected = index === this.#selected;
      const panel = panels[index];
      tab.setAttribute('role', 'tab');
      tab.setAttribute('aria-selected', String(selected));
      tab.tabIndex = selected ? 0 : -1;
      if (tab instanceof HTMLButtonElement && !tab.hasAttribute('type')) tab.type = 'button';
      if (panel) {
        tab.setAttribute('aria-controls', ensureId(panel, 'kp-tab-panel'));
        panel.setAttribute('aria-labelledby', ensureId(tab, 'kp-tab'));
      }
    });
    panels.forEach((panel, index) => {
      panel.setAttribute('role', 'tabpanel');
      panel.hidden = index !== this.#selected;
      if (!panel.hasAttribute('tabindex')) panel.tabIndex = 0;
    });
    this.#observer?.observe(this.host, { childList: true, subtree: true });
  }
}

function isDisabled(element: HTMLElement): boolean {
  return element.hasAttribute('disabled') || element.getAttribute('aria-disabled') === 'true';
}
