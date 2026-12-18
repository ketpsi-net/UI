import { addIdReference, ensureId } from '@ketpsi-net/ui-core';

type Side = 'prefix' | 'suffix';
const SIDES: readonly Side[] = ['prefix', 'suffix'];
const CONTROLS = 'input, select, textarea';
const GENERATED = 'data-kp-generated';

/**
 * Text and buttons shown inside a field's box, before or after the value:
 *
 * - **On the control**: `<input kp-suffix="ریال">` shows that text. It is added to the control's description, so
 *   it is read with the field. Changing or removing the attribute updates it.
 * - **As elements**: any direct child of the field with `kp-prefix` or `kp-suffix`, for example a button that opens
 *   a search dialog: `<button kp-suffix type="button" aria-label="Search">…</button>`.
 *
 * The field marks itself `data-adorned` (its CSS then places the pieces on the control's row) and keeps the
 * control's padding in step with their width through `--_kp-prefix-size` and `--_kp-suffix-size`.
 */
export class FieldAdornments {
  readonly #host: HTMLElement;
  readonly #control: HTMLElement;
  readonly #generated: Record<Side, HTMLElement | null> = { prefix: null, suffix: null };
  readonly #resize: ResizeObserver | undefined;
  readonly #mutations: MutationObserver;

  constructor(host: HTMLElement, control: HTMLElement) {
    this.#host = host;
    this.#control = control;
    this.#resize = typeof ResizeObserver === 'undefined' ? undefined : new ResizeObserver(() => this.#measure());
    // The control's kp-prefix/kp-suffix, and pieces added or removed later (a framework's @if).
    this.#mutations = new MutationObserver(records => {
      if (records.some(record => record.type === 'attributes')) this.#syncGenerated();
      this.#scan();
    });
    this.#mutations.observe(control, { attributes: true, attributeFilter: ['kp-prefix', 'kp-suffix'] });
    this.#mutations.observe(host, { childList: true });
    this.#syncGenerated();
    this.#scan();
  }

  destroy(): void {
    this.#mutations.disconnect();
    this.#resize?.disconnect();
    for (const side of SIDES) {
      const element = this.#generated[side];
      if (!element) continue;
      this.#removeDescription(element);
      element.remove();
    }
    this.#host.removeAttribute('data-adorned');
    this.#host.style.removeProperty('--_kp-prefix-size');
    this.#host.style.removeProperty('--_kp-suffix-size');
  }

  /** The adornments of one side: elements in the field, not the control itself. */
  #pieces(side: Side): HTMLElement[] {
    return [...this.#host.querySelectorAll<HTMLElement>(`:scope > [kp-${side}]`)].filter(element => !element.matches(CONTROLS));
  }

  /** Creates, updates or removes the text shown for the control's own `kp-prefix` / `kp-suffix`. */
  #syncGenerated(): void {
    for (const side of SIDES) {
      const text = this.#control.getAttribute(`kp-${side}`);
      let element = this.#generated[side];
      if (text === null || text === '') {
        if (element) this.#removeDescription(element);
        element?.remove();
        this.#generated[side] = null;
        continue;
      }
      if (!element) {
        element = document.createElement('span');
        element.setAttribute(`kp-${side}`, '');
        element.setAttribute(GENERATED, '');
        this.#generated[side] = element;
        if (side === 'prefix') this.#control.before(element);
        else this.#control.after(element);
        addIdReference(this.#control, 'aria-describedby', ensureId(element, `kp-${side}`));
      }
      element.textContent = text;
    }
  }

  #removeDescription(element: HTMLElement): void {
    const ids = (this.#control.getAttribute('aria-describedby') ?? '').split(/\s+/).filter(id => id !== '' && id !== element.id);
    if (ids.length > 0) this.#control.setAttribute('aria-describedby', ids.join(' '));
    else this.#control.removeAttribute('aria-describedby');
  }

  #scan(): void {
    const pieces = SIDES.flatMap(side => this.#pieces(side));
    this.#host.toggleAttribute('data-adorned', pieces.length > 0);
    if (this.#resize) {
      this.#resize.disconnect();
      pieces.forEach(piece => this.#resize!.observe(piece));
    }
    this.#measure();
  }

  /** Room for each side: the widths of its pieces with their margins. */
  #measure(): void {
    for (const side of SIDES) {
      const size = this.#pieces(side).reduce((total, piece) => {
        const style = getComputedStyle(piece);
        return total + piece.getBoundingClientRect().width + (parseFloat(style.marginInlineStart) || 0) + (parseFloat(style.marginInlineEnd) || 0);
      }, 0);
      if (size > 0) this.#host.style.setProperty(`--_kp-${side}-size`, `${size}px`);
      else this.#host.style.removeProperty(`--_kp-${side}-size`);
    }
  }
}
