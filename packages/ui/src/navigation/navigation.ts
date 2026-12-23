import { digitsFor, formatText, getLocale, KpBehavior, onLocaleChange, toLocalDigits } from '@ketpsi/ui-core';

/**
 * `<nav kp-breadcrumb>` with an `<ol>` of links: gets a localized "Breadcrumb" label when it has none, and marks the
 * last item as the current page unless an item already has `aria-current`.
 *
 * ```html
 * <nav kp-breadcrumb><ol><li><a href="/">Home</a></li><li><a href="/cash">Cash</a></li><li>Edit</li></ol></nav>
 * ```
 */
export class KpBreadcrumb extends KpBehavior<HTMLElement> {
  static readonly attribute = 'kp-breadcrumb';
  static readonly hosts = ['nav'];

  #labelled = false;

  override connected(): void {
    if (!this.host.hasAttribute('aria-label') && !this.host.hasAttribute('aria-labelledby')) {
      this.#labelled = true;
      this.host.setAttribute('aria-label', getLocale().text.breadcrumb);
      onLocaleChange(locale => this.host.setAttribute('aria-label', locale.text.breadcrumb), this.signal);
    }
    if (!this.host.querySelector('[aria-current]')) {
      const last = this.host.querySelector(':scope > ol > li:last-child, :scope > ul > li:last-child');
      (last?.querySelector('a, span') ?? last)?.setAttribute('aria-current', 'page');
    }
  }

  override disconnected(): void {
    if (this.#labelled) this.host.removeAttribute('aria-label');
  }
}

/**
 * `<nav kp-pagination page="3" pages="12">`: page buttons with Previous/Next, the first and last page, and `…` gaps.
 *
 * - `page`: the current page (from 1); `pages`: the number of pages; `siblings`: pages shown on each side of the
 *   current one (default 1).
 * - Choosing a page fires a cancelable `kp-page-change` event (`detail: { page }`) and then sets `page`. Cancel the
 *   event to load the data first and set `page` yourself.
 * - Numbers use the digits of the page (`digitsFor`: the locale's unless a `digits` attribute says otherwise); buttons
 *   have localized labels.
 */
export class KpPagination extends KpBehavior<HTMLElement> {
  static readonly attribute = 'kp-pagination';
  static readonly hosts = ['nav'];
  static readonly observedAttributes = ['page', 'pages', 'siblings'];

  #list: HTMLUListElement | undefined;

  get page(): number {
    return clamp(Number(this.host.getAttribute('page')) || 1, 1, this.pages);
  }

  set page(page: number) {
    this.host.setAttribute('page', String(clamp(page, 1, this.pages)));
  }

  get pages(): number {
    return Math.max(1, Math.floor(Number(this.host.getAttribute('pages'))) || 1);
  }

  override connected(): void {
    this.#list = document.createElement('ul');
    this.#list.setAttribute('kp-pagination-list', '');
    this.host.append(this.#list);
    this.#list.addEventListener(
      'click',
      event => {
        const button = (event.target as Element).closest<HTMLButtonElement>('button[data-page]');
        if (button && !button.disabled) this.#go(Number(button.dataset['page']));
      },
      { signal: this.signal },
    );
    onLocaleChange(() => this.#render(), this.signal);
    this.#render();
  }

  override attributeChanged(): void {
    if (this.#list) this.#render();
  }

  override disconnected(): void {
    this.#list?.remove();
    this.#list = undefined;
  }

  #go(page: number): void {
    if (page === this.page) return;
    const event = new CustomEvent('kp-page-change', { bubbles: true, cancelable: true, detail: { page } });
    if (!this.host.dispatchEvent(event)) return;
    this.page = page; // re-renders, keeping focus (see #render)
  }

  #render(): void {
    const list = this.#list;
    if (!list) return;
    const { text } = getLocale();
    const digits = digitsFor(this.host);
    if (!this.host.hasAttribute('aria-label')) this.host.setAttribute('aria-label', text.pagination);
    const page = this.page;
    const pages = this.pages;
    const siblings = Math.max(0, Number(this.host.getAttribute('siblings') ?? 1) || 0);

    const items: HTMLLIElement[] = [];
    const button = (target: number, label: string, content: string, step?: 'previous' | 'next') => {
      const element = document.createElement('button');
      element.type = 'button';
      element.dataset['page'] = String(target);
      element.textContent = content;
      element.setAttribute('aria-label', label);
      if (step) {
        element.setAttribute('kp-page-step', step);
        element.disabled = step === 'previous' ? page <= 1 : page >= pages;
      } else if (target === page) element.setAttribute('aria-current', 'page');
      const item = document.createElement('li');
      item.append(element);
      items.push(item);
    };
    const gap = () => {
      const item = document.createElement('li');
      item.setAttribute('kp-pagination-gap', '');
      item.setAttribute('aria-hidden', 'true');
      item.textContent = '…';
      items.push(item);
    };

    button(page - 1, text.previousPage, '', 'previous');
    for (const entry of pageList(page, pages, siblings)) {
      if (entry === 'gap') gap();
      else button(entry, formatText(text.page, { page: entry }), toLocalDigits(String(entry), digits));
    }
    button(page + 1, text.nextPage, '', 'next');
    // Rebuilding drops focus from the old buttons. Keep it on the same control: the previous or next button, else the
    // current page (also when the app sets the page later, after canceling kp-page-change), whenever it was inside.
    const active = document.activeElement instanceof HTMLElement && list.contains(document.activeElement) ? document.activeElement : null;
    const step = active?.getAttribute('kp-page-step');
    list.replaceChildren(...items);
    if (!active) return;
    const candidates = [
      step ? list.querySelector<HTMLButtonElement>(`[kp-page-step="${step}"]`) : null,
      list.querySelector<HTMLButtonElement>('[aria-current="page"]'),
    ];
    candidates.find(candidate => candidate && !candidate.disabled)?.focus();
  }
}

/** Pages to show: always the first and last, the current with `siblings` around it, and `gap` where pages are left out. */
export function pageList(page: number, pages: number, siblings: number): (number | 'gap')[] {
  const start = Math.max(2, page - siblings);
  const end = Math.min(pages - 1, page + siblings);
  const result: (number | 'gap')[] = [1];
  if (start > 2) result.push(start === 3 ? 2 : 'gap');
  for (let current = start; current <= end; current += 1) result.push(current);
  if (end < pages - 1) result.push(end === pages - 2 ? pages - 1 : 'gap');
  if (pages > 1) result.push(pages);
  return result;
}

/**
 * `<ol kp-stepper current="2">` with an `<li>` per step: marks steps before `current` as complete, `current` (from 1)
 * with `aria-current="step"`, and the rest as upcoming (`data-state`). `orientation="vertical"` stacks them.
 */
export class KpStepper extends KpBehavior<HTMLOListElement> {
  static readonly attribute = 'kp-stepper';
  static readonly hosts = ['ol'];
  static readonly observedAttributes = ['current'];

  #observer: MutationObserver | undefined;

  get current(): number {
    return Math.max(1, Number(this.host.getAttribute('current')) || 1);
  }

  set current(step: number) {
    this.host.setAttribute('current', String(step));
  }

  override connected(): void {
    this.#observer = new MutationObserver(() => this.#sync());
    this.#observer.observe(this.host, { childList: true });
    this.#sync();
  }

  override attributeChanged(): void {
    if (this.#observer) this.#sync();
  }

  override disconnected(): void {
    this.#observer?.disconnect();
  }

  #sync(): void {
    const current = this.current;
    [...this.host.children].forEach((step, index) => {
      const number = index + 1;
      step.setAttribute('data-state', number < current ? 'complete' : number === current ? 'current' : 'upcoming');
      if (number === current) step.setAttribute('aria-current', 'step');
      else step.removeAttribute('aria-current');
    });
  }
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(Math.max(value, min), max);
}
