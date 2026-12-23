import { useEffect, useRef, type RefObject } from 'react';

/**
 * Listens to an event of the element in `ref`, such as `kp-page-change`, `kp-filter-change` or `kp-cell-change`.
 * React 19 attaches `on*` props only to custom elements, so `onkp-page-change` on a `<nav kp-pagination>` would be
 * ignored. The handler can change on every render; the listener is added once per element and event type.
 *
 * ```ts
 * const nav = useRef<HTMLElement>(null);
 * useKpEvent<CustomEvent<{ page: number }>>(nav, 'kp-page-change', event => {
 *   event.preventDefault();
 *   void load(event.detail.page);
 * });
 * ```
 */
export function useKpEvent<E extends Event = CustomEvent>(
  ref: RefObject<Element | null>,
  type: string,
  handler: (event: E) => void,
  options?: { readonly capture?: boolean },
): void {
  const latest = useRef(handler);
  latest.current = handler;
  const capture = options?.capture ?? false;
  useEffect(() => {
    const element = ref.current;
    if (!element) return;
    const listener = (event: Event) => latest.current(event as E);
    element.addEventListener(type, listener, { capture });
    return () => element.removeEventListener(type, listener, { capture });
  }, [ref, type, capture]);
}
