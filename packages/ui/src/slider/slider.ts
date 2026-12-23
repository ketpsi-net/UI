import { digitsFor, getLocale, KpBehavior, observeProperty, onFormReset, onLocaleChange, toLocalDigits } from '@ketpsi/ui-core';
import { formatValue, fractionAt, renderTickLabels, snapValue, trackX, type KpSliderTrack } from './scale';

/** Ticks are drawn only up to this many steps; past it they would be a solid line. */
const MAX_TICKS = 50;

/**
 * `<input type="range" kp-slider>`: a themed slider whose track fills up to the value. The input stays the native
 * control, so keyboard use, forms, `min`, `max`, `step`, `disabled` and `value` work as usual.
 *
 * - `show-value`: a bubble over the thumb shows the value while the slider is hovered, dragged or focused.
 * - `ticks`: marks at every `step` (up to 50 steps).
 * - `tick-labels`: the values under the track, at every step that fits (round steps when they don't all fit).
 * - `hover-value`: a tooltip shows the value under the mouse while it moves over the slider, where a click would go.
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
  static readonly observedAttributes = ['min', 'max', 'step', 'value', 'show-value', 'ticks', 'tick-labels', 'hover-value'];

  #bubble: HTMLElement | undefined;
  #scale: HTMLElement | undefined;
  #hint: HTMLElement | undefined;
  #madeRelative: HTMLElement | undefined;
  #connected = false;

  override connected(): void {
    const input = this.host;
    const options = { signal: this.signal };
    input.addEventListener('input', () => this.#render(), options);
    input.addEventListener('change', () => this.#render(), options);
    // A form reset changes the value without an input event.
    onFormReset(input, () => this.#render(), this.signal);
    input.addEventListener('pointermove', event => this.#onHover(event), options);
    input.addEventListener('pointerleave', () => this.#hint?.removeAttribute('data-shown'), options);
    // The slider's width settles after styles load and changes with its container.
    if (typeof ResizeObserver === 'function') {
      const observer = new ResizeObserver(() => this.#place());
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
    this.#removeParts();
    for (const name of ['--_slider-fill', '--_slider-ticks']) this.host.style.removeProperty(name);
    this.host.removeAttribute('data-ticks');
  }

  #update(): void {
    const host = this.host;
    this.#bubble = this.#part(this.#bubble, host.hasAttribute('show-value'), 'kp-slider-value');
    this.#scale = this.#part(this.#scale, host.hasAttribute('tick-labels'), 'kp-slider-scale');
    this.#hint = this.#part(this.#hint, host.hasAttribute('hover-value'), 'kp-slider-hint');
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
    if (this.#scale) {
      const track = this.#track();
      if (track) renderTickLabels(this.#scale, this.#range(), track, digitsFor(input));
    }
    if (input.id) {
      for (const output of document.querySelectorAll<HTMLOutputElement>('output[for]')) {
        if (output.htmlFor.contains(input.id)) output.value = text;
      }
    }
    this.#placeBubble();
  }

  /**
   * Adds or removes one of the marks drawn next to the input, in its parent (the input can't hold children). The
   * parent is made `position: relative` while any mark is there, when it was static.
   */
  #part(part: HTMLElement | undefined, wanted: boolean, attribute: string): HTMLElement | undefined {
    const parent = this.host.parentElement;
    if (wanted && !part && parent) {
      if (!this.#madeRelative && getComputedStyle(parent).position === 'static') {
        parent.style.position = 'relative';
        this.#madeRelative = parent;
      }
      part = document.createElement('span');
      part.setAttribute(attribute, '');
      part.setAttribute('aria-hidden', 'true'); // the input already tells its value
      // In the order bubble, hint, scale after the input.
      const before = [this.#bubble, this.#hint].filter(Boolean).at(-1) ?? this.host;
      (attribute === 'kp-slider-value' ? this.host : before).after(part);
    } else if (!wanted && part) {
      part.remove();
      part = undefined;
    }
    if (!wanted && !this.#anyPart(attribute) && this.#madeRelative) {
      this.#madeRelative.style.position = '';
      this.#madeRelative = undefined;
    }
    return part;
  }

  /** Whether a mark other than `except` is still there. */
  #anyPart(except: string): boolean {
    const parts: [string, HTMLElement | undefined][] = [['kp-slider-value', this.#bubble], ['kp-slider-scale', this.#scale], ['kp-slider-hint', this.#hint]];
    return parts.some(([attribute, part]) => attribute !== except && part !== undefined);
  }

  #removeParts(): void {
    for (const part of [this.#bubble, this.#scale, this.#hint]) part?.remove();
    this.#bubble = this.#scale = this.#hint = undefined;
    if (this.#madeRelative) this.#madeRelative.style.position = '';
    this.#madeRelative = undefined;
  }

  /** The input's track in its parent's coordinates, and where the input's top and bottom are. */
  #track(): (KpSliderTrack & { top: number; bottom: number; left: number }) | undefined {
    const parent = this.host.parentElement;
    if (!parent) return undefined;
    const input = this.host;
    const box = input.getBoundingClientRect();
    const frame = parent.getBoundingClientRect();
    const style = getComputedStyle(input);
    const thumb = toPixels(style.getPropertyValue('--_slider-thumb'), style) ?? 16;
    const x = box.left - frame.left - parent.clientLeft;
    const top = box.top - frame.top - parent.clientTop;
    return { x, width: box.width, thumb, rtl: style.direction === 'rtl', top, bottom: top + box.height, left: frame.left + parent.clientLeft };
  }

  #place(): void {
    this.#placeBubble();
    if (this.#scale) this.#render();
  }

  /** Puts the bubble over the thumb: the thumb's middle runs from half a thumb in to half a thumb before the end. */
  #placeBubble(): void {
    const bubble = this.#bubble;
    const track = this.#track();
    if (track && this.#scale) this.#scale.style.top = `${track.bottom}px`;
    if (!bubble || !track) return;
    bubble.style.left = `${trackX(track, this.#fraction())}px`;
    bubble.style.top = `${track.top}px`;
  }

  /** `hover-value`: the value a click at the pointer would give, over that spot. */
  #onHover(event: PointerEvent): void {
    const hint = this.#hint;
    const track = this.#track();
    if (!hint || !track || event.pointerType === 'touch' || this.host.disabled) return;
    const range = this.#range();
    const value = snapValue(range, fractionAt(track, event.clientX - track.left));
    const fraction = range.max === range.min ? 0 : (value - range.min) / (range.max - range.min);
    hint.textContent = formatValue(value, range, digitsFor(this.host));
    hint.style.left = `${trackX(track, fraction)}px`;
    hint.style.top = `${track.top}px`;
    hint.setAttribute('data-shown', '');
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
