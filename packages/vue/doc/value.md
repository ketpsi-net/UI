# value.ts
[Source](../src/value.ts) · Package: @ketpsi/ui-vue

## Purpose
Binds a `kp-*` control to a Vue ref with typed values, as `v-model` does for native inputs. `v-model` on a `kp-number` would put the text it shows in the ref: `"5,000"`, or Persian digits in Persian.

```vue
<script setup lang="ts">
const amount = ref<number | null>(1200);
const amountRef = useKpValue(amount);
</script>
<template>
  <input type="text" kp-number group-separator="," :ref="amountRef">
</template>
```

## How it works
`useKpValue(model)` takes any writable ref (a `ref`, a writable `computed`, or a `defineModel()` ref) and returns a function to use as the control's `ref`. Call it in `setup`.
- **On mount:** Vue calls the function with the element. It writes the model's value into the control (unless `undefined`), remembers the value read back, and listens to `input`, `change`, `kp-list-change` and `kp-tree-select`. On each of those it reads the control's typed value and sets the model only if the value changed. Reading and writing use `readKpValue` and `writeKpValue` from `@ketpsi/ui` ([control-value](../../ui/doc/form/control-value.md)).
- **Late items:** a `kp-list`, `kp-tree checkboxes`, `kp-rating` or `kp-segmented` also gets a `MutationObserver`. Items or radios rendered after the value are then selected when they arrive.
- **When the model changes:** a watcher (after the DOM update) writes it, unless the control already gives that value. While the user types, the model holds what the control shows, so the text and the caret are left alone.
- **On unmount:** Vue calls the function with `null`, and the listeners and the observer are removed. They are also removed when the component's scope is disposed.
