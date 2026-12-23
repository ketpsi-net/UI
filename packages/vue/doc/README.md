# @ketpsi/ui-vue

Vue support for KetPsi.UI. The components need no wrappers in Vue: they are `kp-*` attributes on native elements, and Vue writes them, and listens to their events (`@kp-page-change`), like any others. This package adds:
- typed values for your refs (`useKpValue`)
- a data table that Vue can render next to other nodes (`DataTable`)
- modals holding Vue components (`useModal`, `openModal`, `useDialogRef`)
- template types for the components' attributes

It has peer dependencies on Vue 3.5, `@ketpsi/ui` and `@ketpsi/ui-core`, and no runtime dependencies.

```bash
npm install @ketpsi/ui-core @ketpsi/ui @ketpsi/ui-theme-base @ketpsi/ui-vue
```

## Set-up
Set up the library once, before mounting the app, as without Vue:

```ts
import { KetPsiUI } from '@ketpsi/ui-core';
import { basicIcons, kpComponents } from '@ketpsi/ui';
import { baseTheme } from '@ketpsi/ui-theme-base';
import '@ketpsi/ui/styles.css';

KetPsiUI.use(baseTheme).use(kpComponents).icons(basicIcons);
createApp(App).mount('#app');
```

## Writing kp-* attributes in templates
- **Attributes and events work as written.** `<button kp-button variant="outlined">`, `<nav kp-pagination pages="12" @kp-page-change="load">`. Vue sets attributes it doesn't know as attributes, and listens to any event name.
- **Turn a flag off with `null`, not `false`.** Vue writes `false` on an attribute it doesn't know as `collapsed="false"`, and the attribute is then present: `:collapsed="open ? '' : null"`. `multiple`, `required`, `disabled`, `readonly` and `selected` are boolean attributes to Vue, so `false` removes them.
- **Use `useKpValue`, not `v-model`, on a `kp-*` control.** The component formats the text it shows (`1,200`, Persian digits, a Jalali date), and `v-model` would put that text in the ref. `v-model` stays right on plain inputs.
- **Use `DataTable` for `kp-data-table`.** The table moves its `<table>` into a frame, and Vue can't insert a node before an element that isn't where Vue put it.

## Example
```vue
<script setup lang="ts">
import { ref } from 'vue';
import { DataTable, useKpValue, useModal } from '@ketpsi/ui-vue';
import CashEdit from './CashEdit.vue';

const amount = ref<number | null>(1200);
const currency = ref<number | null>(1);
const amountRef = useKpValue(amount);
const currencyRef = useKpValue(currency);
const openModal = useModal();

async function edit() {
  const saved = await openModal(CashEdit, { title: 'Edit cash box', props: { id: 5 } }).closed;
}
</script>

<template>
  <form kp-form>
    <div kp-field>
      <label>Amount</label>
      <input type="text" kp-number group-separator="," :ref="amountRef">
    </div>
    <div kp-field>
      <label>Currency</label>
      <select kp-lookup="currency" :ref="currencyRef"></select>
    </div>
    <DataTable table="payments" aria-label="Payments" />
    <nav kp-pagination pages="12" @kp-page-change="load($event.detail.page)"></nav>
    <button kp-button type="button" @click="edit">Edit</button>
  </form>
</template>
```

## Files
| Doc | Summary |
|---|---|
| [index](index.md) | Public exports |
| [value](value.md) | `useKpValue(ref)`: typed values for Vue refs |
| [data-table](data-table.md) | `<DataTable table="name" />`: `kp-data-table` inside a wrapper Vue owns |
| [modal](modal.md) | `useModal()`, `openModal(Component, options)` and `useDialogRef<R>()` |
| [attributes](attributes.md) | `KpTemplateAttributes`: the components' attributes in Vue's template types |

## Decisions and why
- **A composable and one component, not a component per control.** The controls are native elements with attributes, and Vue renders them as they are. Events need nothing: Vue listens to any event name on any element.
- **`useKpValue` returns a function ref, not a directive.** A directive can't write to the ref it was given in a template (templates unwrap refs). A function ref receives the element and keeps the ref itself, so it reads and writes the model.
- **Vue is installed in `packages/vue`, not in the root workspace,** like React in `packages/react`. Run `npm --prefix packages/vue ci` before the root's `typecheck` and `test`, which include its source and specs.
- **Checked the same way as React.** A probe mounted the components with Vue:
  - Removing a data table worked: Vue removes an element from its actual parent, and the table clears its frame.
  - Inserting a sibling before the table failed. That's why `DataTable` exists.
  - Custom events, `multiple` and flags behaved as described above.

## Commands
From the repository root:
```bash
npm --prefix packages/vue ci          # Vue
npm --prefix packages/vue run build   # dist/index.js, the .d.ts files, and the template attribute check
npx vitest run packages/vue           # its specs, with the other packages' source
```

Back to the [root README](../../../README.MD).
