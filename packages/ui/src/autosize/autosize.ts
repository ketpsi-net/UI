import { KpBehavior, observeProperty, onFormReset } from '@ketpsi-net/ui-core';

/**
 * `<textarea kp-autosize>`: the textarea's height follows its text.
 *
 * - `rows` is the minimum height; `max-rows` is the maximum, after which the textarea scrolls.
 * - Where the browser supports `field-sizing: content` the CSS does everything and this behavior only passes
 *   `max-rows` on. Elsewhere the height is set from the script on input, when code assigns `value`, on form reset and
 *   when the width changes (the text wraps differently).
 * - Manual resizing is off while autosizing (`resize: none`).
 */
export class KpAutosize extends KpBehavior<HTMLTextAreaElement> {
  static readonly attribute = 'kp-autosize';
  static readonly hosts = ['textarea'];

  /** Whether the browser sizes the textarea by itself. */
  static get native(): boolean {
    return typeof CSS !== 'undefined' && typeof CSS.supports === 'function' && CSS.supports('field-sizing', 'content');
  }

  override connected(): void {
    const textarea = this.host;
    const observer = new MutationObserver(() => this.#applyMaxRows());
    observer.observe(textarea, { attributes: true, attributeFilter: ['max-rows', 'rows'] });
    this.signal.addEventListener('abort', () => observer.disconnect(), { once: true });
    if (KpAutosize.native) {
      this.#applyMaxRows();
      return;
    }

    textarea.setAttribute('data-kp-autosize-script', '');
    textarea.addEventListener('input', () => this.resize(), { signal: this.signal });
    observeProperty(textarea, 'value', () => this.resize(), this.signal);
    onFormReset(textarea, () => this.resize(), this.signal);
    // The height depends on the width (wrapping); only the width is watched, so setting the height doesn't loop.
    if (typeof ResizeObserver === 'function') {
      let width = -1;
      const resizer = new ResizeObserver(entries => {
        const next = entries[0]?.contentRect.width ?? width;
        if (next === width) return;
        width = next;
        this.resize();
      });
      resizer.observe(textarea);
      this.signal.addEventListener('abort', () => resizer.disconnect(), { once: true });
    }
    this.#applyMaxRows();
  }

  override disconnected(): void {
    const textarea = this.host;
    textarea.style.removeProperty('--_max-rows');
    textarea.removeAttribute('data-kp-autosize-script');
    textarea.style.blockSize = '';
    textarea.style.overflowY = '';
  }

  /** Fits the height to the text now (script mode; the browser does it itself otherwise). */
  resize(): void {
    if (KpAutosize.native) return;
    const textarea = this.host;
    textarea.style.blockSize = 'auto';
    textarea.style.overflowY = 'hidden';
    const style = getComputedStyle(textarea);
    const borders = (parseFloat(style.borderBlockStartWidth) || 0) + (parseFloat(style.borderBlockEndWidth) || 0);
    const wanted = textarea.scrollHeight + borders;
    textarea.style.blockSize = `${wanted}px`;
    // Past the maximum (the CSS max-block-size) the box is shorter than the text: let it scroll.
    if (textarea.offsetHeight > 0 && textarea.offsetHeight < wanted - 1) textarea.style.overflowY = 'auto';
  }

  #applyMaxRows(): void {
    const rows = Number(this.host.getAttribute('max-rows'));
    if (rows > 0) this.host.style.setProperty('--_max-rows', String(rows));
    else this.host.style.removeProperty('--_max-rows');
    this.resize();
  }
}
