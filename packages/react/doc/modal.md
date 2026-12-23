# modal.ts
[Source](../src/modal.ts) · Package: @ketpsi/ui-react

## Purpose
Opens React content in a modal `<dialog kp-dialog>`, the React version of `KpModal.open` in `@ketpsi/ui-angular`.

```tsx
const ref = openModal<CashBox>(<CashEdit id={5} />, { title: 'Edit cash box' });
const saved = await ref.closed; // undefined when dismissed

function CashEdit({ id }: { id: number }) {
  const dialog = useDialogRef<CashBox>();
  return <button kp-button="" onClick={() => dialog.close(box)}>Save</button>;
}
```

## How it works
- `openModal(content, options)`:
  1. Opens a dialog with `openDialog` ([dialog](../../ui/doc/dialog/dialog.md)). The options are `openDialog`'s, except `content`: title, buttons, size and the rest.
  2. Adds `<div kp-modal-content>` to the dialog's body.
  3. Renders `content` there in a React root of its own, inside a context that holds the dialog's ref.
  4. Unmounts the root after the dialog closes.
- `options.wrap(content)`: wraps the content in the providers it needs, such as a router, a query client or a theme context. The content's root is separate, so it does not see the caller's providers.
- `useDialogRef<R>()` returns the dialog of the content it is in, to `close(result)` it. It throws outside content opened with `openModal`.
