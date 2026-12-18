import { digitsFor, getLocale, KpBehavior, observeProperty, onFormReset, onLocaleChange, toLocalDigits } from '@ketpsi-net/ui-core';

/** Ticks are drawn only up to this many steps; past it they would be a solid line. */
const MAX_TICKS = 50;

/**
 * `<input type="range" kp-slider>`: a themed slider whose track fills up to the value. The input stays the native
 * control, so keyboard use, forms, `min`, `max`, `step`, `disabled` and `value` work as usual.
 *
 * - `show-value`: a bubble over the thumb shows the value while the slider is hovered, dragged or focused.
 * - `ticks`: marks at every `step` (up to 50 steps).
 * - Any `<output for="sliderId">` shows the value too, in the locale's digits.
 *
 * ```html
 * <div kp-field>
 *   <label for="share">Share</label>
 *   <input type="range" kp-slider id="share" name="share" min="0" max="100" step="10" show-value ticks>
 * </div>
 * ```
 */
export class KpSlider extends KpBehavior<HTMLInputElement> {
  static readonly attribute = 'kp-slider';
  static readonly hosts = ['input'];
  static readonly observedAttributes = ['min', 'max', 'step', 'value', 'show-value', 'ticks'];

  #bubble: HTMLElement | undefined;
  #madeRelative: HTMLElement | undefined;
  #connected = false;

  override connected(): void {
    const input = this.host;
    const options = { signal: this.signal };
    input.addEventListener('input', () => this.#render(), options);
    input.addEventListener('change', () => this.#render(), options);
    // A form reset changes the value without an input event.
    onFormReset(input, () => this.#render(), this.signal);
    // The slider's width settles after styles load and changes with its container.
    if (typeof ResizeObserver === 'function') {
      const observer = new ResizeObserver(() => this.#placeBubble());
      observer.observe(input);
      this.signal.addEventListener('abort', () => observer.disconnect(), { once: true });
    }
    onLocaleChange(() => this.#render(), this.signal);
    observeProperty(input, 'value', () => this.#render(), this.signal);
    this.#connected = true;
    this.#update();
  }

  override attributeChanged(): void {
    if (this.#connected) this.#update();
  }

  override disconnected(): void {
    this.#removeBubble();
    for (const name of ['--_slider-fill', '--_slider-ticks']) this.host.style.removeProperty(name);
    this.host.removeAttribute('data-ticks');
  }

  #update(): void {
    if (this.host.hasAttribute('show-value')) this.#addBubble();
    else this.#removeBubble();
    this.#render();
  }

  #range(): { min: number; max: number; step: number } {
    const input = this.host;
    const min = finite(input.min, 0);
    const max = Math.max(min, finite(input.max, 100));
    const step = finite(input.step, 1);
    return { min, max, step: step > 0 ? step : 1 };
  }

  #fraction(): number {
    const { min, max } = this.#range();
    return max === min ? 0 : (Number(this.host.value) - min) / (max - min);
  }

  #render(): void {
    const input = this.host;
    const fraction = this.#fraction();
    input.style.setProperty('--_slider-fill', `${(fraction * 100).toFixed(3)}%`);

    const { min, max, step } = this.#range();
    const steps = (max - min) / step;
    const ticks = input.hasAttribute('ticks') && steps >= 1 && steps <= MAX_TICKS;
    input.toggleAttribute('data-ticks', ticks);
    if (ticks) input.style.setProperty('--_slider-ticks', String(Math.round(steps)));
    else input.style.removeProperty('--_slider-ticks');

    const text = toLocalDigits(input.value, digitsFor(input));
    if (this.#bubble) this.#bubble.textContent = text;
    if (input.id) {
      for (const output of document.querySelectorAll<HTMLOutputElement>('output[for]')) {
        if (output.htmlFor.contains(input.id)) output.value = text;
      }
    }
    this.#placeBubble();
  }

  #addBubble(): void {
    const parent = this.host.parentElement;
    if (this.#bubble || !parent) return;
    if (getComputedStyle(parent).position === 'static') {
      parent.style.position = 'relative';
      this.#madeRelative = parent;
    }
    const bubble = document.createElement('span');
    bubble.setAttribute('kp-slider-value', '');
    bubble.setAttribute('aria-hidden', 'true'); // the input already tells its value
    this.host.after(bubble);
    this.#bubble = bubble;
  }

  #removeBubble(): void {
    this.#bubble?.remove();
    this.#bubble = undefined;
    if (this.#madeRelative) this.#madeRelative.style.position = '';
    this.#madeRelative = undefined;
  }

  /** Puts the bubble over the thumb: the thumb's middle runs from half a thumb in to half a thumb before the end. */
  #placeBubble(): void {
    const bubble = this.#bubble;
    const parent = bubble?.parentElement;
    if (!bubble || !parent) return;
    const input = this.host;
    const box = input.getBoundingClientRect();
    const frame = parent.getBoundingClientRect();
    const style = getComputedStyle(input);
    const thumb = toPixels(style.getPropertyValue('--_slider-thumb'), style) ?? 16;
    const rtl = style.direction === 'rtl';
    const fraction = rtl ? 1 - this.#fraction() : this.#fraction();
    const x = box.left - frame.left - parent.clientLeft + thumb / 2 + fraction * (box.width - thumb);
    bubble.style.left = `${x}px`;
    bubble.style.top = `${box.top - frame.top - parent.clientTop}px`;
  }
}

function finite(text: string, fallback: number): number {
  const value = Number(text);
  return text !== '' && Number.isFinite(value) ? value : fallback;
}

/** A custom property's length in pixels (`px`, `rem` or `em`), or `undefined` when it is something else. */
function toPixels(length: string, style: CSSStyleDeclaration): number | undefined {
  const match = /^\s*(-?[\d.]+)(px|rem|em)\s*$/.exec(length);
  if (!match) return undefined;
  const value = Number(match[1]);
  if (match[2] === 'px') return value;
  const base = match[2] === 'rem' ? getComputedStyle(document.documentElement).fontSize : style.fontSize;
  return value * (parseFloat(base) || 16);
}
