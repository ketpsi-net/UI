/**
 * Gives `element` a boolean property that mirrors an attribute, as `select.multiple` mirrors `multiple`: reading it
 * says whether the attribute is there, and assigning it adds or removes the attribute (and so reaches the behavior's
 * `attributeChanged`). A value assigned before the call (a framework that sets properties, such as React with
 * `multiple` on a `<ul>`) is turned into the attribute first. Stops when `signal` aborts; the attribute stays.
 */
export function reflectBooleanAttribute(element: Element, name: string, signal: AbortSignal): void {
  if (signal.aborted || name in Object.getPrototypeOf(element)) return;
  const own = Object.getOwnPropertyDescriptor(element, name);
  if (own && 'value' in own) {
    Reflect.deleteProperty(element, name);
    element.toggleAttribute(name, own.value === true || own.value === '' || own.value === name);
  }
  Object.defineProperty(element, name, {
    configurable: true,
    enumerable: true,
    get: () => element.hasAttribute(name),
    set: (value: unknown) => element.toggleAttribute(name, !!value),
  });
  signal.addEventListener('abort', () => Reflect.deleteProperty(element, name), { once: true });
}
