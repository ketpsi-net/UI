let counter = 0;

/** Returns a document-unique id such as `kp-field-3`. */
export function uniqueId(prefix = 'kp'): string {
  counter += 1;
  return `${prefix}-${counter}`;
}

/** Returns the element's id, giving it a unique one first when it has none. */
export function ensureId(element: Element, prefix = 'kp'): string {
  if (!element.id) element.id = uniqueId(prefix);
  return element.id;
}

/** Adds an id to a space-separated id-list attribute such as `aria-describedby`, without duplicates. */
export function addIdReference(element: Element, attribute: string, id: string): void {
  const ids = new Set((element.getAttribute(attribute) ?? '').split(/\s+/).filter(Boolean));
  ids.add(id);
  element.setAttribute(attribute, [...ids].join(' '));
}
