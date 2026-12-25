import { hasLateKpItems, readKpValue, sameKpValue, writeKpValue } from '@ketpsi/ui';
import { useCallback, useEffect, useRef, type RefCallback } from 'react';

/**
 * Binds a `kp-*` control to React state with typed values, as `formControlName` does in Angular. Put the returned ref
 * on the control; `onValue` gets the typed value (see `readKpValue`) whenever the user changes it, and a changed
 * `value` is written into the control (see `writeKpValue`). Pass `undefined` as `value` to only read.
 *
 * ```ts
 * const [amount, setAmount] = useState<number | null>(1200);
 * <input type="text" kp-number="" group-separator="," ref={useKpValue(amount, setAmount)} />
 * ```
 *
 * Don't give the control React's own `value` or `defaultValue` as well: the component formats the text it shows
 * (`1,200`, Persian digits, a Jalali date), and React would write its raw text back.
 */
export function useKpValue<T>(value: T | undefined, onValue?: (value: T) => void): RefCallback<Element> {
  const state = useRef({ value, onValue, element: null as Element | null, last: undefined as unknown });
  state.current.value = value;
  state.current.onValue = onValue;

  const ref = useCallback((element: Element | null) => {
    if (!element) return;
    const current = state.current;
    current.element = element;
    if (current.value !== undefined) writeKpValue(element, current.value);
    current.last = readKpValue(element);

    const notify = () => {
      const next = readKpValue(element);
      if (sameKpValue(next, current.last)) return;
      current.last = next;
      current.onValue?.(next as T);
    };
    const types = ['input', 'change', 'kp-list-change', 'kp-tree-select'];
    for (const type of types) element.addEventListener(type, notify);

    let observer: MutationObserver | undefined;
    if (hasLateKpItems(element)) {
      observer = new MutationObserver(() => {
        const wanted = current.value;
        if (wanted !== undefined && !sameKpValue(readKpValue(element), wanted)) writeKpValue(element, wanted);
        current.last = readKpValue(element);
      });
      observer.observe(element, { childList: true, subtree: true });
    }

    return () => {
      for (const type of types) element.removeEventListener(type, notify);
      observer?.disconnect();
      if (current.element === element) current.element = null;
    };
  }, []);

  useEffect(() => {
    const element = state.current.element;
    if (!element || value === undefined) return;
    // While the user types, the state already holds what the control shows: leave the text and the caret alone.
    if (sameKpValue(readKpValue(element), value)) return;
    writeKpValue(element, value);
    state.current.last = readKpValue(element);
  }, [value]);

  return ref;
}
