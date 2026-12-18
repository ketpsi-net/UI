# confirm-popup.ts
[Source](../../src/confirm-popup/confirm-popup.ts) · Styles in [message-box.css](../../src/message-box/message-box.css) · Package: @ketpsi-net/ui

## Purpose
`confirmPopup(anchor, message, options?)` asks a yes/no question in a small panel next to a button (PrimeNG's `p-confirmPopup`) and returns a `Promise<boolean>`, `true` for Yes. It is not a component of its own: it builds a message and two `kp-button`s inside a [kp-overlay](../overlay/overlay.md) panel, so placement, following the anchor while scrolling, and closing all come from that panel. Use it instead of [messageBox.confirm](../message-box/message-box.md) when the question belongs to one button on the page, such as delete on a table row.

```ts
async function remove(button: HTMLButtonElement, gateway: Gateway) {
  if (await confirmPopup(button, `درگاه ${gateway.name} حذف شود؟`, { type: 'danger' })) await api.delete(gateway.id);
}
```

## How it works
`KpConfirmPopupOptions`: `type` (a `KpMessageType`, default `question`), `yes` and `no` (button labels, default the locale's `yes` and `no`), `defaultButton` (`yes` or `no`, default `yes`).

1. Answers No to a popup that is already open, so only one is open at a time.
2. Builds `div[kp-overlay][kp-confirm-popup="<type>"][role=alertdialog]` with `p[kp-confirm-popup-message]` and `div[kp-confirm-popup-actions]` holding No (outlined neutral) and Yes (filled; red for `danger`), both `size="sm"`. The panel is labelled and described by the message.
3. Appends it to `body`, attaches its behaviors with `upgrade`, opens the `KpOverlay` at `anchor` and focuses the default button.
4. Resolves `true` on Yes, `false` on No. Any other way the panel closes counts as No: Escape (focus goes back to the anchor), a click outside, focus leaving the panel, or the anchor scrolling out of sight. It notices these by watching the panel's `hidden` attribute, which `kp-overlay` sets whenever it closes.
5. Removes the panel once answered. If `KpOverlay` isn't registered it resolves `false` at once.

The CSS shows the type's sign (`?`, `!`, `i` or a check mark) before the message in the type's color, and puts the buttons at the inline end.

In Angular, `KpMessageBox` exposes it as `confirmPopup`.

## Pitfalls
- Pass the button the user clicked as `anchor`; the panel opens under it and focus returns to it on Escape.
- Every way of closing resolves, so an `await` never stays pending. Opening a second popup resolves the first with `false`.
