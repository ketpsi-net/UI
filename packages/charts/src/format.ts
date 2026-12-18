import { digitsFor, getLocale } from '@ketpsi-net/ui-core';

/**
 * A number format in the locale's language and the digits of the element's place (the locale's, unless a `digits`
 * attribute on the element or above says otherwise). Falls back to the locale's own digits where the browser doesn't
 * know the numbering system.
 */
export function numberFormat(element: Element, options: Intl.NumberFormatOptions = {}): Intl.NumberFormat {
  const locale = getLocale().code;
  try {
    return new Intl.NumberFormat(locale, { numberingSystem: digitsFor(element), ...options });
  } catch {
    return new Intl.NumberFormat(locale, options);
  }
}

/** A date format in the locale's language, calendar and the element's digits. */
export function dateFormat(element: Element, options: Intl.DateTimeFormatOptions = {}): Intl.DateTimeFormat {
  const locale = getLocale().code;
  try {
    return new Intl.DateTimeFormat(locale, { numberingSystem: digitsFor(element), ...options });
  } catch {
    return new Intl.DateTimeFormat(locale, options);
  }
}

/**
 * Round axis steps from 0 up to at least `max`: 0, then about `count` steps of 1, 2, 2.5 or 5 times a power of ten
 * (0 / 5K / 10K / 15K). A max of 0 or less gives `[0, 1]`.
 */
export function niceTicks(max: number, count = 4): number[] {
  if (!(max > 0)) return [0, 1];
  const raw = max / count;
  const power = 10 ** Math.floor(Math.log10(raw));
  const step = [1, 2, 2.5, 5, 10].map(factor => factor * power).find(candidate => candidate >= raw) ?? 10 * power;
  const ticks: number[] = [];
  for (let index = 0; ; index += 1) {
    const value = Math.round(index * step * 1e9) / 1e9;
    ticks.push(value);
    if (value >= max) break;
  }
  return ticks;
}
