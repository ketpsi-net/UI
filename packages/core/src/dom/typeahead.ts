import { normalizeSearch } from '../text/normalize-search';

const RESET_AFTER = 500;

/**
 * Type-ahead for lists, menus and trees: letters typed within half a second are joined, and the next item (after the
 * current one, wrapping) whose text starts with them is found. Persian and Arabic letters match each other.
 *
 * ```ts
 * const typeahead = createTypeahead();
 * const index = typeahead(event, items.map(item => item.textContent ?? ''), current, index => isDisabled(items[index]));
 * if (index !== null) items[index].focus();
 * ```
 */
export function createTypeahead(): (event: KeyboardEvent, labels: readonly string[], current: number, skip?: (index: number) => boolean) => number | null {
  let typed = '';
  let typedAt = 0;
  return (event, labels, current, skip = () => false) => {
    if (event.key.length !== 1 || event.ctrlKey || event.metaKey || event.altKey || (event.key === ' ' && typed === '')) return null;
    const now = Date.now();
    typed = now - typedAt > RESET_AFTER ? event.key : typed + event.key;
    typedAt = now;
    const wanted = normalizeSearch(typed);
    // Repeating one letter cycles through the items that start with it.
    const repeated = typed.length > 1 && [...typed].every(char => char === typed[0]) ? normalizeSearch(typed[0]!) : null;
    for (let offset = repeated ? 1 : typed.length > 1 ? 0 : 1; offset <= labels.length; offset += 1) {
      const index = (current + offset + labels.length) % labels.length;
      if (skip(index)) continue;
      const label = normalizeSearch(labels[index]!.trim());
      if (label.startsWith(wanted) || (repeated !== null && label.startsWith(repeated))) return index;
    }
    return null;
  };
}
