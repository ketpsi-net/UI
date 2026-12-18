import { ensureId } from '@ketpsi-net/ui-core';

const HEADING = 'h1, h2, h3, h4, h5, h6, [kp-data-table-header-title]';
const FOCUSABLE = 'input:not([type="hidden"]):not([disabled]), select:not([disabled]), textarea:not([disabled]), button:not([disabled]), [tabindex]:not([tabindex="-1"])';

/**
 * The author's `[kp-data-table-header]` at the top of a table's frame: a title, actions and an optional search panel.
 * Names the table after the header's title (when the table has no name of its own) and opens and closes the panel
 * from a `[kp-data-table-header-toggle]` button.
 */
export class DataTableHeader {
  readonly #table: HTMLTableElement;
  #labelledBy: string | undefined;

  constructor(
    readonly header: HTMLElement,
    table: HTMLTableElement,
    signal: AbortSignal,
  ) {
    this.#table = table;
    this.#label();
    for (const toggle of this.#toggles()) this.#sync(toggle);
    header.addEventListener('click', event => this.#onClick(event), { signal });
  }

  /** The header's title text, e.g. for the Excel file name. */
  get title(): string {
    return this.header.querySelector(HEADING)?.textContent?.trim() ?? '';
  }

  /** Opens or closes the search panel; returns whether it is open. */
  toggle(open?: boolean): boolean {
    const panel = this.#panel();
    if (!panel) return false;
    const show = open ?? panel.hidden !== false;
    panel.hidden = !show;
    for (const toggle of this.#toggles()) this.#sync(toggle);
    if (show) panel.querySelector<HTMLElement>(FOCUSABLE)?.focus();
    return show;
  }

  destroy(): void {
    if (this.#labelledBy && this.#table.getAttribute('aria-labelledby') === this.#labelledBy) {
      this.#table.removeAttribute('aria-labelledby');
    }
    this.#labelledBy = undefined;
  }

  #label(): void {
    const table = this.#table;
    if (table.caption || table.hasAttribute('aria-label') || table.hasAttribute('aria-labelledby')) return;
    const heading = this.header.querySelector<HTMLElement>(HEADING);
    if (!heading) return;
    this.#labelledBy = ensureId(heading, 'kp-table-title');
    table.setAttribute('aria-labelledby', this.#labelledBy);
  }

  #panel(): HTMLElement | null {
    return this.header.querySelector<HTMLElement>('[kp-data-table-header-panel]');
  }

  #toggles(): HTMLElement[] {
    return [...this.header.querySelectorAll<HTMLElement>('[kp-data-table-header-toggle]')];
  }

  #sync(toggle: HTMLElement): void {
    const panel = this.#panel();
    if (!panel) return;
    toggle.setAttribute('aria-controls', ensureId(panel, 'kp-table-panel'));
    toggle.setAttribute('aria-expanded', String(!panel.hidden));
  }

  #onClick(event: Event): void {
    const toggle = (event.target as Element | null)?.closest?.('[kp-data-table-header-toggle]');
    if (!toggle || !this.header.contains(toggle) || (toggle as HTMLButtonElement).disabled) return;
    this.toggle();
  }
}
