import { toLocalDigits, type KpDigits } from '@ketpsi/ui-core';

/**
 * The value marks shared by `kp-slider` and `kp-range-slider`: the `tick-labels` scale under the track and the
 * `hover-value` tooltip. Both are drawn by the slider behaviors in the coordinates of the element that holds them.
 */

/** A slider's numbers. `step` is positive. */
export interface KpSliderRange {
  readonly min: number;
  readonly max: number;
  readonly step: number;
}

/** Where the track is, in the coordinates of the element that holds the marks. */
export interface KpSliderTrack {
  /** The track's start edge (its left), in pixels. */
  readonly x: number;
  readonly width: number;
  /** The thumb's width: its middle runs from half a thumb in to half a thumb before the end. */
  readonly thumb: number;
  /** In a right-to-left page the minimum is on the right. */
  readonly rtl: boolean;
}

/** Labels need about this much room each, besides their text, so neighbours don't touch. */
const LABEL_GAP = 12;
/** The width of a digit at the labels' size, to tell how many labels fit before they are drawn. */
const DIGIT_WIDTH = 7;

/** The left of the thumb's middle at `fraction` (0 at the minimum, 1 at the maximum). */
export function trackX(track: KpSliderTrack, fraction: number): number {
  const along = track.rtl ? 1 - fraction : fraction;
  return track.x + track.thumb / 2 + along * (track.width - track.thumb);
}

/** The fraction of the range at `x` (in the same coordinates as the track), between 0 and 1. */
export function fractionAt(track: KpSliderTrack, x: number): number {
  const span = track.width - track.thumb;
  if (span <= 0) return 0;
  const along = Math.min(1, Math.max(0, (x - track.x - track.thumb / 2) / span));
  return track.rtl ? 1 - along : along;
}

/** The step value nearest to `fraction` of the range, as the input would take it. */
export function snapValue(range: KpSliderRange, fraction: number): number {
  const steps = Math.round((fraction * (range.max - range.min)) / range.step);
  return Math.min(range.max, range.min + steps * range.step);
}

/** A value as the slider shows it: as many decimals as the step has, in the page's digits. */
export function formatValue(value: number, range: KpSliderRange, digits: KpDigits): string {
  const decimals = Math.max(decimalsOf(range.step), decimalsOf(range.min));
  return toLocalDigits(value.toFixed(decimals), digits);
}

/**
 * Fills `scale` with a label at every step that fits: every step when there is room, otherwise every 2nd, 5th, 10th,
 * 20th, 25th, 50th … step, so the labels land on round values. The maximum gets a label too when it is not a labelled
 * step and there is room for it.
 */
export function renderTickLabels(scale: HTMLElement, range: KpSliderRange, track: KpSliderTrack, digits: KpDigits): void {
  // A range input only takes min + a whole number of steps, so a step past max is not a value (10 with a step of 3).
  const steps = Math.floor((range.max - range.min) / range.step + 1e-9);
  if (steps < 1 || track.width <= 0) {
    scale.replaceChildren();
    return;
  }
  const widest = Math.max(formatValue(range.min, range, digits).length, formatValue(range.max, range, digits).length);
  const room = widest * DIGIT_WIDTH + LABEL_GAP;
  const span = Math.max(1, track.width - track.thumb);
  const fits = Math.max(1, Math.floor(span / room));
  const every = niceMultiple(Math.ceil(steps / fits));
  const labels: HTMLElement[] = [];
  const label = (value: number) => {
    const fraction = range.max === range.min ? 0 : (value - range.min) / (range.max - range.min);
    const span = document.createElement('span');
    span.textContent = formatValue(value, range, digits);
    span.style.left = `${trackX(track, fraction)}px`;
    labels.push(span);
  };
  let last = 0;
  for (let index = 0; index <= steps; index += every) {
    label(range.min + index * range.step);
    last = index;
  }
  if (last < steps && ((steps - last) / steps) * span >= room) label(range.max);
  scale.replaceChildren(...labels);
}

/** The smallest of 1, 2, 5, 10, 20, 25, 50, 100, 200, 250, 500 … that is at least `least`. */
function niceMultiple(least: number): number {
  if (least <= 1) return 1;
  for (let power = 1; ; power *= 10) {
    for (const base of [1, 2, 2.5, 5]) {
      const candidate = base * power;
      if (Number.isInteger(candidate) && candidate >= least) return candidate;
    }
  }
}

function decimalsOf(value: number): number {
  const text = String(value);
  const dot = text.indexOf('.');
  return dot < 0 || /e/i.test(text) ? 0 : text.length - dot - 1;
}
