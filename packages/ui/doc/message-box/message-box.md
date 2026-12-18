# message-box.ts / message-box.css
[Source (ts)](../../src/message-box/message-box.ts) · [Source (css)](../../src/message-box/message-box.css) · Package: @ketpsi-net/ui

## Purpose
`messageBox` shows modal messages that return promises: `alert`, `confirm`, `ask` and the general `show`. It replaces the old app's `MessageBoxService`. It is a thin layer over [openDialog](../dialog/dialog.md) with an icon that follows the message type. There is no behavior class.

```ts
await messageBox.alert('Saved.', { type: 'success' });
if (await messageBox.confirm('Delete this cash box?', { type: 'danger' })) await remove();
const answer = await messageBox.ask('Save changes before closing?'); // 'yes' | 'no' | 'cancel'
```

## How it works
Types: `KpMessageType` (`info`, `success`, `warning`, `danger`, `question`), `KpMessageBoxButtons` (`ok`, `ok-cancel`, `yes-no`, `yes-no-cancel`), `KpMessageBoxResult` (`ok`, `cancel`, `yes`, `no`). `KpMessageBoxOptions`: `message` (`string | Node`), `title`, `type` (default `info`), `buttons` (default `ok`), `defaultButton`. `KpMessageOptions` is the same without `message` and `buttons`.

| Method | Buttons | Result | Default type |
|---|---|---|---|
| `show(options)` | any of the four sets | `Promise<KpMessageBoxResult>` | `info` |
| `alert(message, options?)` | OK | `Promise<void>` | `info` |
| `confirm(message, options?)` | No, Yes | `Promise<boolean>` (`true` for Yes) | `question` |
| `ask(message, options?)` | Cancel, No, Yes | `Promise<'yes' or 'no' or 'cancel'>` | `question` |

`show`:
1. Builds a `<p kp-message-box-message>` with the message (text or node).
2. Lists the buttons in display order, main one last: `ok`; `cancel, ok`; `no, yes`; `cancel, no, yes`. Labels come from the locale (`ok`, `cancel`, `yes`, `no`). The main button is filled (red when `type` is `danger`); the others are outlined neutral.
3. `autofocus` is set on `defaultButton`, or on the main button when not given.
4. Opens `openDialog` as `size: 'sm'`, `role: 'alertdialog'`, no × button, `closeOnBackdrop: false`, with the title when given.
5. Sets `kp-message-box="<type>"` on the dialog (the CSS draws the icon in the body: `i`, a check mark, `!` or `?`), `aria-describedby` to the message, and, when there is no title, `aria-labelledby` to the message.
6. Resolves with the pressed result. When the dialog closed with no value (Escape), the result is Cancel if there is a Cancel button, else No, else OK.

CSS: sets `--_tone`, `--_on-tone` and `--_glyph` per type and draws a 2rem round icon before the body text. The glyph has an empty alternative text (`content: ... / ''`), so it is not read aloud. The message keeps line breaks (`white-space: pre-line`).

## Decisions and why
- **Escape gives Cancel, otherwise No, otherwise OK.** Escape must mean the safe, non-confirming answer, and an OK-only alert has nothing else to mean.
- **The main button is last.** It then sits at the inline end, the usual place for the primary action, in LTR and RTL.
- **`alertdialog` with `aria-describedby` on the message.** The message needs an answer, so assistive technology reads it when the box opens; with no title the message is also the name.
- **A click on the backdrop does not close.** A message that asks for an answer should not be dismissed by a stray click. The code sets `closeOnBackdrop: false`; no other reason is written.
- **`defaultButton` decides the focus.** For destructive questions the caller can focus No.
- **The type picks the icon and color through the `kp-message-box` attribute and CSS.** No icon assets or HTML strings are needed.
- **It replaces `MessageBoxService`** and returns promises instead of callbacks ([roadmap](../../../../docs/roadmap.md)).

## Pitfalls
- `confirm` cannot tell "No" from "dismissed with Escape": both are `false`.
- `alert` resolves `void` whatever was pressed.
- `type: 'danger'` only colors the main button (also OK in an OK-only box).
- Message text is not HTML; pass a `Node` for markup.

## Related
[dialog](../dialog/dialog.md) · [toast](../toast/toast.md) · [KpMessageBox (Angular)](../../../angular/projects/ui-angular/doc/lib/feedback.md) · [index](../index.md)
