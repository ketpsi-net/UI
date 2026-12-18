# kp-modal.ts
[Source](../../src/lib/kp-modal.ts) · Package: @ketpsi-net/ui-angular

## Purpose
`KpModal.open<C, R>(Component, options)` opens a standalone Angular component in a modal `<dialog kp-dialog>` and returns the dialog reference. It replaces the old app's `ModalService.open()`. The component can close the dialog with a result through `injectDialogRef<R>()`.

```ts
const ref = inject(KpModal).open<CashEdit, CashBox>(CashEdit, { title: 'Edit cash box', inputs: { id: 5 } });
const saved = await ref.closed; // undefined when dismissed
```

```ts
// inside CashEdit
readonly #dialog = injectDialogRef<CashBox>();
save() { this.#dialog.close(this.form.getRawValue()); }
```

## How it works
Exports: `KpModal` (injectable, `providedIn: 'root'`), `KP_DIALOG_REF` (injection token), `injectDialogRef<R>()`, `KpModalOptions<R>` (the `KpDialogOptions<R>` of [dialog](../../../../../ui/doc/dialog/dialog.md) without `content`, plus `inputs?: Record<string, unknown>` and `injector?: Injector`, the parent injector of the component).

`open(component, options)`:
1. Splits `inputs` and `injector` from the dialog options and calls `openDialog<R>` ([dialog](../../../../../ui/doc/dialog/dialog.md)).
2. Puts a `<div kp-modal-content>` in the dialog body as the component's host element.
3. Creates an element injector with `KP_DIALOG_REF` provided as the dialog ref, whose parent is the caller's `Injector`.
4. Creates the component with `createComponent` (the root `EnvironmentInjector`, that element injector, the host element), sets each input with `setInput`, attaches the view to `ApplicationRef` and runs `detectChanges()` once.
5. When `ref.closed` settles, detaches the view and destroys the component.
6. Returns the `KpDialogRef<R>`.

`injectDialogRef<R>()` is `inject(KP_DIALOG_REF)` typed as `KpDialogRef<R>`; it works only inside a component opened by `KpModal`.

## Decisions and why
- **Named `KpModal`, not `KpDialog`.** `KpDialog` is already the behavior class of the dialog in `@ketpsi-net/ui`.
- **The component's parent injector is `options.injector`, or the root injector by default, plus `KP_DIALOG_REF`.** `KpModal` is a root service, so it cannot see the caller's providers by itself; a caller that has component- or route-level providers passes `inject(Injector)`.
- **Attached to `ApplicationRef` and destroyed on close.** The component lives inside DOM the dialog service created outside Angular's tree, so Angular must be told to check it and to dispose of it.
- **A result goes through `injectDialogRef().close(value)`.** The same `closed` promise and typed value as `openDialog`; no Angular-specific result channel.
- **It replaces `ModalService.open()`.**
- **`content` is not an option.** The component is the content.

## Pitfalls
- `inputs` are set once before the first change detection; later changes are not pushed. They are matched by input name, and an unknown name makes Angular throw.
- Without `injector`, providers of the component or route that calls `open` are not visible to the opened component, because the default parent is the root injector. Pass `injector: inject(Injector)` from the caller (captured in a field, since `inject` only works in an injection context).
- The returned ref's `body` already holds the component; adding content to it adds to the same body.
- `injectDialogRef` outside a component opened this way throws a missing-provider error.

## Related
[feedback](feedback.md) · [dialog](../../../../../ui/doc/dialog/dialog.md) · [public-api](../public-api.md) · [Package README](../README.md)
