# modal.ts
[Source](../src/modal.ts) · Package: @ketpsi/ui-vue

## Purpose
Opens a Vue component in a modal `<dialog kp-dialog>`, the Vue version of `KpModal.open` in `@ketpsi/ui-angular`.

```ts
// In a component's setup:
const openModal = useModal();
async function edit() {
  const saved = await openModal<CashBox>(CashEdit, { title: 'Edit cash box', props: { id: 5 } }).closed; // undefined when dismissed
}

// In CashEdit:
const dialog = useDialogRef<CashBox>();
const save = () => dialog.close(box.value);
```

## How it works
- `openModal(component, options)`:
  1. Opens a dialog with `openDialog` ([dialog](../../ui/doc/dialog/dialog.md)). The options are `openDialog`'s, except `content`: title, buttons, size and the rest.
  2. Adds `<div kp-modal-content>` to the dialog's body.
  3. Renders the component there with `options.props`, inside a scope that provides the dialog's ref.
  4. Unmounts it after the dialog closes.
- `options.appContext`: the app whose plugins, global components and provides the component sees (router, store, i18n). Without it the component runs without them.
- `useModal()` returns `openModal` with the calling component's app context. Call it in `setup`, and call the returned function when a dialog should open.
- `useDialogRef<R>()` injects the dialog of the component it is in, to `close(result)` it. It throws outside a component opened with `openModal`.
