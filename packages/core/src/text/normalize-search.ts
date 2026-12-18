import { getLocale, type KpLocale } from '../locale/locale';
import { toLatinDigits } from './digits';

/**
 * Normalizes text for search matching: digits of any numbering system become Latin, the active locale's own rules
 * apply (`KpLocale.normalizeSearch`, such as treating Arabic ي and Persian ی alike), runs of spaces become one, and the
 * result is trimmed and lower-cased.
 */
export function normalizeSearch(text: string, locale: KpLocale = getLocale()): string {
  const local = locale.normalizeSearch ? locale.normalizeSearch(toLatinDigits(text)) : toLatinDigits(text);
  return local.replace(/\s+/g, ' ').trim().toLocaleLowerCase();
}

/** True when `text` contains `query` after both are normalized. An empty query matches everything. */
export function matchesSearch(text: string, query: string, locale: KpLocale = getLocale()): boolean {
  const normalizedQuery = normalizeSearch(query, locale);
  return normalizedQuery === '' || normalizeSearch(text, locale).includes(normalizedQuery);
}
