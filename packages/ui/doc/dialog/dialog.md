# dialog.ts / dialog.html / dialog.css
[Source (ts)](../../src/dialog/dialog.ts) · [Source (html)](../../src/dialog/dialog.html) · [Source (css)](../../src/dialog/dialog.css) · Package: @ketpsi/ui

## Purpose
`<dialog kp-dialog>` styles and completes the native modal dialog (`KpDialog`), and `openDialog<T>(options)` builds one from code and returns a promise-based reference. It replaces the old app's `ModalService.open()`. [messageBox](../message-box/message-box.md) and the Angular [KpModal](../../../angular/projects/ui-angular/doc/lib/kp-modal.md) are built on `openDialog`.

```html
<dialog kp-dialog id="edit">
  <header kp-dialog-header><h2 kp-dialog-title>Edit</h2><button type="button" kp-dialog-close></button></header>
  <div kp-dialog-body>…</div>
  <footer kp-dialog-footer><button kp-button kp-dialog-close="ok">OK</button></footer>
</dialog>
```

```ts
const ref = openDialog({
  title: 'Delete cash box',
  content: 'The cash box and its history will be deleted.',
  buttons: [
    { label: 'Cancel', value: false, variant: 'outlined', color: 'neutral' },
    { label: 'Delete', value: true, color: 'danger', autofocus: true },
  ],
});
if (await ref.closed) await deleteCashBox();
```

## How it works
### Behavior (`KpDialog`)
`attribute = 'kp-dialog'`, `hosts = ['dialog']`. Open it with the native `dialog.showModal()`.

| Attribute | Meaning |
|---|---|
| `size` (or `kp-size`) | `sm` (24rem), `md` (32rem, default), `lg` (48rem), `full` (100vw and full height). Width is also capped to the viewport minus `--kp-space-4` on each side |
| `close-on-backdrop="false"` | A click outside does not close |
| `persistent` | Neither a click outside nor Escape closes; only buttons and `close()` |
| `drawer` | `start` or `end`: a full-height panel at that side of the window instead of a centered box (follows RTL: `start` is on the right in RTL) |
| `[kp-dialog-close="value"]` (on a button inside) | Closes the dialog with that value as `returnValue` |

Parts, all optional: `[kp-dialog-header]`, `[kp-dialog-title]`, `[kp-dialog-body]` (scrolls), `[kp-dialog-footer]`.

`connected()`:
1. One `click` listener on the dialog. A click inside a `[kp-dialog-close]` calls `host.close(value)`. A click whose target is the dialog itself with coordinates outside its box (that is how a backdrop click is reported) closes it through `requestClose()` when the browser has it, otherwise `close()`, unless `persistent` or `close-on-backdrop="false"`. A click made with the keyboard (`event.detail === 0`) is ignored, so Enter or Space on the dialog never counts as a backdrop click.
2. A `cancel` listener (fired by Escape) calls `preventDefault()` when `persistent`.
3. If a `[kp-dialog-title]` exists and the dialog has no `aria-labelledby` or `aria-label`, the dialog gets `aria-labelledby` pointing at the title (`ensureId`).
4. Close buttons with no text, no `aria-labelledby` and no `aria-label` get `aria-label` = the localized `close` text, and are relabelled on locale change. An empty close button is drawn as a ×.

### `openDialog<T>(options)`
`KpDialogOptions<T>`: `title`, `content` (`string | Node`), `buttons` (`KpDialogButton<T>[]`: `label`, `value`, `color`, `variant`, `autofocus`), `size`, `drawer` (`start` | `end`), `closeButton` (default `true`), `closeOnBackdrop` (default `true`), `persistent`, `role` (`dialog` or `alertdialog`), `label`. `KpColor` is the color type.
1. `ensureDefined(KpDialog)` ([ensure-defined](../internal/ensure-defined.md)), then the dialog is cloned from `dialog.html` (header with title and close button, body, footer).
2. Without a title the title element is removed; with `closeButton: false` the × is removed; an empty header is removed; no buttons removes the footer.
3. `label`, `role`, `size`, `drawer`, `persistent` and `close-on-backdrop` are set as attributes.
4. A string `content` is put in with `textContent` (never HTML); a `Node` is appended.
5. Each button becomes `<button type="button" kp-button>`; `color` (other than primary) and `variant` (other than filled) are written as attributes and `autofocus` sets `button.autofocus`. Choosing it closes with its `value`.
6. The dialog is appended to `<body>`, upgraded, and `showModal()` is called.
7. When `close` fires, the element is removed and `closed` resolves.

Returns `KpDialogRef<T>`: `element`, `body` (the `[kp-dialog-body]`, for adding content later), `closed: Promise<T | undefined>` and `close(value?)`. `closed` resolves to the button's value or the value given to `close`, and to `undefined` for Escape, the ×, a backdrop click, or `close()` with no value.

### CSS
`@layer kp.components`, in `:where()`. Surface: `--kp-color-surface`, `--kp-radius-surface`, `--kp-shadow-3`. When `[open]` it is a flex column (so the body scrolls while header and footer stay) with a short fade-in; the backdrop is 45% black. Header and footer use logical padding; the footer is `justify-content: flex-end`, so the last button is at the inline end. The animation is off under `prefers-reduced-motion`.

Drawer (`dialog[kp-dialog][drawer]`): `inset-block: 0`, `block-size: 100dvh`, no margin, no radius, attached to the start side (`inset-inline: 0 auto`) or, for `drawer="end"`, to the end side. Its width is `--_size` of 22rem (`size="sm"` 16rem, `size="lg"` 32rem; `md` stays 22rem) through the same `inline-size` rule as other dialogs. It slides in from its side (`kp-drawer-in-start` / `kp-drawer-in-end`); under `:dir(rtl)` the two animations are swapped so it comes from the edge it sits on. The slide is off under `prefers-reduced-motion`.

## Decisions and why
- **Built on the native `showModal`, not a custom overlay.** The browser already provides the focus trap, the inert page behind, Escape, and returning focus to the opener; reimplementing them would be less accessible and more code.
- **Content is text or a `Node`, never an HTML string.** No injection through messages; callers who need markup build the node.
- **Buttons carry typed values and `closed` is a promise of that value.** `if (await ref.closed)` replaces callback-style modals, and `undefined` means "dismissed".
- **The dialog element is removed after it closes.** Dialogs made from code leave nothing in the DOM.
- **A backdrop click uses `requestClose()` where available.** It goes through the same cancelable `cancel` event as Escape, so a handler can veto both; the fallback is `close()`.
- **`persistent` stops Escape (through `cancel`) and the backdrop.** Blocking only the backdrop would leave Escape as a hidden exit.
- **The title names the dialog, only when the author gave no name.** An explicit `aria-label` or `aria-labelledby` is never overridden.
- **The empty close button gets a localized label and a CSS ×.** A × glyph is not an accessible name; the label comes from the locale (components hold no text).
- **A drawer is a modal dialog with other CSS, not a new component.** It keeps `showModal`, Escape, focus trap and `openDialog`. The roadmap listed `kp-drawer` as its own item; the code implements it as the `drawer` attribute.
- **`start` / `end` instead of left / right.** Logical, so the drawer follows the page direction; the slide animation is swapped in RTL for the same reason.
- **Buttons are listed with the main action last.** It then sits at the inline end in both LTR and RTL.
- **`openDialog` calls `ensureDefined`.** The service works without `kpComponents` ([ensure-defined](../internal/ensure-defined.md)).

## Pitfalls
- A backdrop click is detected by coordinates on the dialog itself; clicks made with the keyboard (`detail` 0) never count.
- Without `requestClose()` (older browsers) a backdrop click calls `close()` and skips the `cancel` event.
- `closed` resolves on the `close` event; a dialog removed from the DOM by other code never resolves it.
- In tests jsdom has no `showModal`; the root `vitest.setup.ts` supplies a stand-in for `showModal`, `close` and `cancel` on Escape ([architecture](../../../../docs/architecture.md)).
- Only the header × is a `[kp-dialog-close]` button; footer buttons made by `openDialog` close through their own click handler.

## Related
[message-box](../message-box/message-box.md) · [toast](../toast/toast.md) · [button](../button/button.md) · [ensure-defined](../internal/ensure-defined.md) · [KpModal](../../../angular/projects/ui-angular/doc/lib/kp-modal.md) · [index](../index.md)
