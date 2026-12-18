/** Properties whose programmatic assignment can be observed. */
export type ObservableProperty = 'value' | 'checked' | 'selected';

/** Receives the value that was assigned (before the element normalized it). */
type Listener = (assigned: unknown) => void;

const listeners = new WeakMap<Element, Map<ObservableProperty, Set<Listener>>>();

/**
 * Calls `onSet` after code assigns `element[property]` (e.g. `input.value = '12'` from a framework), which fires
 * no DOM event. User edits still arrive through `input`/`change` events. Stops when `signal` aborts.
 *
 * It installs one instance-level accessor per element and property that delegates to the native prototype
 * accessor, so several behaviors can observe the same element; it is removed when the last observer stops.
 */
export function observeProperty(
  element: HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement | HTMLOptionElement,
  property: ObservableProperty,
  onSet: Listener,
  signal: AbortSignal,
): void {
  if (signal.aborted) return;
  let byProperty = listeners.get(element);
  if (!byProperty) {
    byProperty = new Map();
    listeners.set(element, byProperty);
  }

  let set = byProperty.get(property);
  if (!set) {
    const native = findNativeDescriptor(element, property);
    if (!native?.get || !native.set) return;
    const { get, set: nativeSet } = native;
    const current = new Set<Listener>();
    set = current;
    byProperty.set(property, current);
    Object.defineProperty(element, property, {
      configurable: true,
      enumerable: native.enumerable ?? true,
      get() {
        return get.call(this);
      },
      set(value: unknown) {
        nativeSet.call(this, value);
        current.forEach(listener => listener(value));
      },
    });
  }

  const listenerSet = set;
  listenerSet.add(onSet);
  signal.addEventListener(
    'abort',
    () => {
      listenerSet.delete(onSet);
      if (listenerSet.size > 0) return;
      byProperty.delete(property);
      Reflect.deleteProperty(element, property);
    },
    { once: true },
  );
}

/** Sets `element[property]` through the native accessor, without notifying observers. */
export function setPropertySilently(
  element: HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement | HTMLOptionElement,
  property: ObservableProperty,
  value: string | boolean,
): void {
  const native = findNativeDescriptor(element, property);
  if (native?.set) native.set.call(element, value);
  else Reflect.set(element, property, value);
}

function findNativeDescriptor(element: Element, property: ObservableProperty): PropertyDescriptor | undefined {
  let prototype: object | null = Object.getPrototypeOf(element);
  while (prototype) {
    const descriptor = Object.getOwnPropertyDescriptor(prototype, property);
    if (descriptor) return descriptor;
    prototype = Object.getPrototypeOf(prototype);
  }
  return undefined;
}
