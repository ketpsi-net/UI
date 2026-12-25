import { hasLateKpItems, readKpValue, sameKpValue, writeKpValue } from '@ketpsi/ui';
import { onScopeDispose, watch, type Ref } from 'vue';

/** A template ref function: Vue calls it with the element on mount and with `null` on unmount. */
export type KpValueRef = (element: Element | object | null) => void;

/**
 * Binds a `kp-*` control to a Vue ref with typed values, as `v-model` does for native inputs. Put the returned function
 * on the control as its `ref`; the model gets the typed value (see `readKpValue` in `@ketpsi/ui`) whenever the user
 * changes it, and a changed model is written into the control (see `writeKpValue`). A model holding `undefined` is
 * not written: the control keeps its own value until the user changes it.
 *
 * ```vue
 * <script setup lang="ts">
 * const amount = ref<number | null>(1200);
 * const amountRef = useKpValue(amount);
 * </script>
 * <template>
 *   <input type="text" kp-number="" group-separator="," :ref="amountRef">
 * </template>
 * ```
 *
 * Call it in `setup` (or `<script setup>`). A `defineModel()` ref works too. Don't put `v-model` on the same control:
 * the component formats the text it shows (`1,200`, Persian digits, a Jalali date), and `v-model` would write the text
 * into the model.
 */
export function useKpValue<T>(model: Ref<T>): KpValueRef {
  let element: Element | null = null;
  let last: unknown;
  let stop: (() => void) | undefined;

  const attach = (target: Element) => {
    element = target;
    if (model.value !== undefined) writeKpValue(target, model.value);
    last = readKpValue(target);

    const notify = () => {
      const next = readKpValue(target);
      if (sameKpValue(next, last)) return;
      last = next;
      model.value = next as T;
    };
    const types = ['input', 'change', 'kp-list-change', 'kp-tree-select'];
    for (const type of types) target.addEventListener(type, notify);

    let observer: MutationObserver | undefined;
    if (hasLateKpItems(target)) {
      observer = new MutationObserver(() => {
        const wanted = model.value;
        if (wanted !== undefined && !sameKpValue(readKpValue(target), wanted)) writeKpValue(target, wanted);
        last = readKpValue(target);
      });
      observer.observe(target, { childList: true, subtree: true });
    }
    stop = () => {
      for (const type of types) target.removeEventListener(type, notify);
      observer?.disconnect();
    };
  };

  watch(model, value => {
    if (!element || value === undefined) return;
    // While the user types, the model already holds what the control shows: leave the text and the caret alone.
    if (sameKpValue(readKpValue(element), value)) return;
    writeKpValue(element, value);
    last = readKpValue(element);
  }, { flush: 'post' });

  const detach = () => {
    stop?.();
    stop = undefined;
    element = null;
  };
  onScopeDispose(detach);

  return target => {
    if (target === element) return;
    detach();
    if (target instanceof Element) attach(target);
  };
}
