import { digitsFor, getLocale, KpBehavior, observeProperty, onFormReset, onLocaleChange, toLocalDigits } from '@ketpsi/ui-core';
import { formatValue, fractionAt, renderTickLabels, snapValue, trackX, type KpSliderTrack } from '../slider/scale';

/** Ticks are drawn only up to this many steps; past it they would be a solid line. */
const MAX_TICKS = 50;

/**
 * `<div kp-range-slider>` (or `<fieldset>`): a from–to range with two thumbs on one track. It holds two native
 * `<input type="range">`, the low end first, so forms, `required`, keyboard use and framework bindings work as for
 * any range input; each input keeps its own `name`.
 *
 * - `min`, `max` and `step` on the host are copied to both inputs; an input without a `value` starts at its end.
 * - The thumbs never cross: moving one past the other stops it there, or `min-gap` before it.
 * - Pressing the track moves the nearer thumb there, and dragging carries on from it.
 * - `show-value`: a bubble over each thumb shows its value while the slider is hovered or a thumb is used.
 * - `ticks`: marks at every `step` (up to 50 steps).
 * - `tick-labels`: the values under the track, at every step that fits (round steps when they don't all fit).
 * - `hover-value`: a tooltip shows the value under the mouse while it moves over the slider, where a click would go.
 * - `disabled` on the host (or a disabled fieldset) disables both thumbs.
 *
 * ```html
 * <div kp-field>
 *   <label id="amount-label">مبلغ</label>
 *   <div kp-range-slider min="0" max="1000" step="50" show-value aria-labelledby="amount-label">
 *     <input type="range" name="amountFrom" value="200">
 *     <input type="range" name="amountTo" value="800">
 *   </div>
 * </div>
 * ```
 */
export class KpRangeSlider extends KpBehavior<HTMLElement> {
  static readonly attribute = 'kp-range-slider';
  static readonly hosts = ['div', 'fieldset'];
  static readonly observedAttributes = ['min', 'max', 'step', 'min-gap', 'show-value', 'ticks', 'tick-labels', 'hover-value', 'disabled'];

  #bubbles: HTMLElement[] = [];
  #scale: HTMLElement | undefined;
  #hint: HTMLElement | undefined;
  #named = new Set<HTMLInputElement>();
  #drag: { input: HTMLInputElement; pointerId: number } | undefined;
  #connected = false;

  /** The two inputs, the low end first; `undefined` until the host holds two range inputs. */
  get inputs(): readonly [HTMLInputElement, HTMLInputElement] | undefined {
    const inputs = [...this.host.querySelectorAll<HTMLInputElement>(':scope > input[type="range"]')];
    return inputs.length >= 2 ? [inputs[0]!, inputs[1]!] : undefined;
  }

  /** The two values as numbers, the low end first. */
  get values(): readonly [number, number] | undefined {
    const inputs = this.inputs;
    return inputs ? [Number(inputs[0].value), Number(inputs[1].value)] : undefined;
  }

  override connected(): void {
    const host = this.host;
    const options = { signal: this.signal };
    if (!host.hasAttribute('role') && host.localName !== 'fieldset') host.setAttribute('role', 'group');
    host.addEventListener('input', event => this.#onInput(event), options);
    host.addEventListener('change', () => this.#render(), options);
    host.addEventListener('pointerdown', event => this.#onPointerDown(event), options);
    host.addEventListener('pointermove', event => this.#onPointerMove(event), options);
    host.addEventListener('pointermove', event => this.#onHover(event), options);
    host.addEventListener('pointerleave', () => this.#hint?.removeAttribute('data-shown'), options);
    host.addEventListener('pointerup', event => this.#endDrag(event), options);
    host.addEventListener('pointercancel', event => this.#endDrag(event), options);
    onLocaleChange(() => this.#update(), this.signal);
    if (typeof ResizeObserver === 'function') {
      const observer = new ResizeObserver(() => this.#render());
      observer.observe(host);
      this.signal.addEventListener('abort', () => observer.disconnect(), { once: true });
    }
    const inputs = this.inputs;
    if (inputs) {
      for (const input of inputs) {
        onFormReset(input, () => this.#render(), this.signal);
        observeProperty(input, 'value', () => this.#render(), this.signal);
      }
    }
    this.#connected = true;
    this.#update(true);
  }

  override attributeChanged(): void {
    if (this.#connected) this.#update();
  }

  override disconnected(): void {
    this.#removeBubbles();
    this.#scale = this.#part(this.#scale, false, 'kp-slider-scale');
    this.#hint = this.#part(this.#hint, false, 'kp-slider-hint');
    for (const input of this.#named) input.removeAttribute('aria-label');
    this.#named.clear();
    for (const name of ['--_range-from', '--_range-to', '--_range-ticks']) this.host.style.removeProperty(name);
    this.host.removeAttribute('data-ticks');
  }

  #update(first = false): void {
    const inputs = this.inputs;
    if (!inputs) return;
    const host = this.host;
    const { text } = getLocale();
    inputs.forEach((input, index) => {
      for (const name of ['min', 'max', 'step']) {
        const value = host.getAttribute(name);
        if (value !== null) input.setAttribute(name, value);
      }
      // An input without a value would start in the middle; the low one starts at min and the high one at max.
      if (!input.hasAttribute('value')) input.defaultValue = index === 0 ? input.min || '0' : input.max || '100';
      // A value written before the host's min and max reached the input was cut to the input's own 0–100.
      else if (first) input.value = input.defaultValue;
      if (host.localName !== 'fieldset') input.disabled = host.hasAttribute('disabled');
      // Each thumb is named for its end unless the app gave it an aria-label or aria-labelledby. A <label> doesn't
      // count: kp-field links its label to the first input, and that label names the whole group.
      const named = input.hasAttribute('aria-labelledby') || (input.hasAttribute('aria-label') && !this.#named.has(input));
      if (!named) {
        input.setAttribute('aria-label', index === 0 ? text.rangeStart : text.rangeEnd);
        this.#named.add(input);
      }
    });
    if (host.hasAttribute('show-value')) this.#addBubbles(inputs);
    else this.#removeBubbles();
    this.#scale = this.#part(this.#scale, host.hasAttribute('tick-labels'), 'kp-slider-scale');
    this.#hint = this.#part(this.#hint, host.hasAttribute('hover-value'), 'kp-slider-hint');
    this.#clamp(inputs, undefined);
    this.#render();
  }

  #range(): { min: number; max: number; step: number } {
    const first = this.inputs?.[0];
    const min = finite(first?.min ?? '', 0);
    const max = Math.max(min, finite(first?.max ?? '', 100));
    const step = finite(first?.step ?? '', 1);
    return { min, max, step: step > 0 ? step : 1 };
  }

  #fraction(input: HTMLInputElement): number {
    const { min, max } = this.#range();
    return max === min ? 0 : (Number(input.value) - min) / (max - min);
  }

  #onInput(event: Event): void {
    const inputs = this.inputs;
    if (!inputs || !(event.target instanceof HTMLInputElement) || !inputs.includes(event.target)) return;
    this.#clamp(inputs, event.target);
    this.#render();
  }

  /** Keeps the low value at most the high value minus `min-gap`; the thumb that moved is the one stopped. */
  #clamp(inputs: readonly [HTMLInputElement, HTMLInputElement], moved: HTMLInputElement | undefined): void {
    const [low, high] = inputs;
    const gap = Math.max(0, finite(this.host.getAttribute('min-gap') ?? '', 0));
    const from = Number(low.value);
    const to = Number(high.value);
    if (to - from >= gap) return;
    if (moved === high) high.value = String(from + gap);
    else low.value = String(to - gap);
    // The value is snapped to the step by the input; if the gap still doesn't fit, the other thumb gives way.
    if (Number(high.value) - Number(low.value) < gap) {
      if (moved === high) low.value = String(Number(high.value) - gap);
      else high.value = String(Number(low.value) + gap);
    }
  }

  #render(): void {
    const inputs = this.inputs;
    if (!inputs) return;
    const host = this.host;
    const [low, high] = inputs;
    host.style.setProperty('--_range-from', `${(this.#fraction(low) * 100).toFixed(3)}%`);
    host.style.setProperty('--_range-to', `${(this.#fraction(high) * 100).toFixed(3)}%`);
    // When the thumbs meet, the one that can still move is put on top: the low one in the upper half of the track.
    low.toggleAttribute('data-above', low.value === high.value && this.#fraction(low) > 0.5);

    const { min, max, step } = this.#range();
    const steps = (max - min) / step;
    const ticks = host.hasAttribute('ticks') && steps >= 1 && steps <= MAX_TICKS;
    host.toggleAttribute('data-ticks', ticks);
    if (ticks) host.style.setProperty('--_range-ticks', String(Math.round(steps)));
    else host.style.removeProperty('--_range-ticks');

    const digits = digitsFor(host);
    this.#bubbles.forEach((bubble, index) => (bubble.textContent = toLocalDigits(inputs[index]!.value, digits)));
    if (this.#scale) {
      renderTickLabels(this.#scale, this.#range(), this.#track(), digits);
      this.#scale.style.top = `${host.clientHeight}px`;
    }
    this.#placeBubbles();
  }

  /** Adds or removes one of the marks the host holds after its inputs. */
  #part(part: HTMLElement | undefined, wanted: boolean, attribute: string): HTMLElement | undefined {
    if (wanted && !part) {
      part = document.createElement('span');
      part.setAttribute(attribute, '');
      part.setAttribute('aria-hidden', 'true'); // the inputs already tell their values
      this.host.append(part);
    } else if (!wanted && part) {
      part.remove();
      part = undefined;
    }
    return part;
  }

  /** The track in the host's coordinates. */
  #track(): KpSliderTrack {
    const style = getComputedStyle(this.host);
    return { x: 0, width: this.host.clientWidth, thumb: this.#thumb(style), rtl: style.direction === 'rtl' };
  }

  /** `hover-value`: the value a press at the pointer would give, over that spot. */
  #onHover(event: PointerEvent): void {
    const hint = this.#hint;
    const inputs = this.inputs;
    if (!hint || !inputs || event.pointerType === 'touch' || inputs[0].disabled) return;
    const track = this.#track();
    const box = this.host.getBoundingClientRect();
    const range = this.#range();
    const value = snapValue(range, fractionAt(track, event.clientX - box.left - this.host.clientLeft));
    const fraction = range.max === range.min ? 0 : (value - range.min) / (range.max - range.min);
    hint.textContent = formatValue(value, range, digitsFor(this.host));
    hint.style.left = `${trackX(track, fraction)}px`;
    hint.setAttribute('data-shown', '');
  }

  #addBubbles(inputs: readonly [HTMLInputElement, HTMLInputElement]): void {
    if (this.#bubbles.length) return;
    this.#bubbles = inputs.map(input => {
      const bubble = document.createElement('span');
      bubble.setAttribute('kp-slider-value', '');
      bubble.setAttribute('aria-hidden', 'true'); // each input already tells its value
      input.after(bubble);
      return bubble;
    });
  }

  #removeBubbles(): void {
    for (const bubble of this.#bubbles) bubble.remove();
    this.#bubbles = [];
  }

  /** The thumb's middle runs from half a thumb in to half a thumb before the end, as in `kp-slider`. */
  #placeBubbles(): void {
    const inputs = this.inputs;
    if (!inputs || !this.#bubbles.length) return;
    const host = this.host;
    const style = getComputedStyle(host);
    const thumb = this.#thumb(style);
    const rtl = style.direction === 'rtl';
    const width = host.clientWidth;
    this.#bubbles.forEach((bubble, index) => {
      const fraction = this.#fraction(inputs[index]!);
      bubble.style.left = `${thumb / 2 + (rtl ? 1 - fraction : fraction) * (width - thumb)}px`;
    });
  }

  #thumb(style: CSSStyleDeclaration): number {
    return toPixels(style.getPropertyValue('--_range-thumb'), style) ?? 18;
  }

  /** A press on the track (not on a thumb): the nearer thumb jumps there and follows the pointer until it is let go. */
  #onPointerDown(event: PointerEvent): void {
    const inputs = this.inputs;
    if (!inputs || event.button !== 0 || event.target !== this.host || inputs[0].disabled) return;
    const fraction = this.#pointerFraction(event);
    const { min, max } = this.#range();
    const value = min + fraction * (max - min);
    const [low, high] = inputs;
    const lowDistance = Math.abs(value - Number(low.value));
    const highDistance = Math.abs(value - Number(high.value));
    // Equal distance (the thumbs on one spot): the side the press is on decides.
    const input = lowDistance < highDistance || (lowDistance === highDistance && value < Number(low.value)) ? low : high;
    event.preventDefault();
    input.focus({ focusVisible: false } as FocusOptions);
    this.host.setPointerCapture?.(event.pointerId);
    this.#drag = { input, pointerId: event.pointerId };
    this.#moveTo(input, value);
  }

  #onPointerMove(event: PointerEvent): void {
    const drag = this.#drag;
    if (!drag || event.pointerId !== drag.pointerId) return;
    const { min, max } = this.#range();
    this.#moveTo(drag.input, min + this.#pointerFraction(event) * (max - min));
  }

  #endDrag(event: PointerEvent): void {
    const drag = this.#drag;
    if (!drag || event.pointerId !== drag.pointerId) return;
    this.#drag = undefined;
    if (this.host.hasPointerCapture?.(event.pointerId)) this.host.releasePointerCapture(event.pointerId);
    drag.input.dispatchEvent(new Event('change', { bubbles: true }));
  }

  #moveTo(input: HTMLInputElement, value: number): void {
    const before = input.value;
    input.value = String(value); // the input snaps it to min, max and step
    if (input.value === before) return;
    input.dispatchEvent(new Event('input', { bubbles: true }));
  }

  #pointerFraction(event: PointerEvent): number {
    const host = this.host;
    const box = host.getBoundingClientRect();
    const style = getComputedStyle(host);
    const thumb = this.#thumb(style);
    const span = box.width - thumb;
    if (span <= 0) return 0;
    const fraction = Math.min(1, Math.max(0, (event.clientX - box.left - thumb / 2) / span));
    return style.direction === 'rtl' ? 1 - fraction : fraction;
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
