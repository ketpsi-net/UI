# column-chooser.ts
[Source](../../src/data-table/column-chooser.ts) · Package: @ketpsi-net/ui

## Purpose
`ColumnChooser<T>`: the popup of a [data table](data-table.md) where the user shows or hides columns and restores the default layout. Opened by `chooseColumns()` or the `columns` command. Internal to the package.

## How it works
- The constructor takes `layout()` (a getter of the table's current [`ColumnLayout`](layout.md)) and `changed()` (called after each change so the table renders again). It creates `div[kp-data-table-columns]` with `role="dialog"`, `popover="manual"` and `hidden`, appended to `<body>`: a list of labels with `kp-checkbox` boxes and a text button (`kp-button`, `variant="text"`, `size="sm"`) that resets the layout.
- `open(anchor, opener = anchor)`: sets the popup's `dir` from the anchor's computed direction, renders the list, shows it as a popover and places it below the anchor ([floating](../../../core/doc/dom/floating.md)), and focuses the first enabled box. While open it closes on a `pointerdown` outside the popup and the opener, and when focus moves to something outside the popup.
- `close(returnFocus = true)`: hides the popup and focuses the opener. Escape closes it and stops the event.
- A checkbox per column in the user's order: checked when visible, disabled for `locked` columns. A change calls `layout.setVisible`, `changed()` and renders the list again. The reset button calls `layout.reset()`, `changed()` and renders again.
- Texts come from the locale (`columns` as the accessible name, `resetColumns` on the button) and are set on each render ([locale](../../../core/doc/locale/locale.md)).
- `isOpen`, `destroy()` (closes and removes the popup; the table calls it when it disconnects).

## Decisions and why
- **A manual popover placed with `placeFloating`.** The popup is drawn in the top layer, like the menu and the date popup ([floating](../../../core/doc/dom/floating.md)). While open it follows its button on scroll and closes once the button is scrolled out of sight (`isAnchorInView`).
- **Changes apply at once.** The class comment says so; there is no OK button.
- **Locked columns are shown checked and disabled**, not left out (class comment: "locked columns are shown checked and disabled"). The code gives no further reason.
- **The popup copies the anchor's direction.** It is in `<body>`, outside the table, so it would otherwise take the page's direction; the reason is not stated in the code.

## Pitfalls
- The popup is not inside the table; CSS scoped to the table does not reach it (its own rules are `[kp-data-table-columns]`).
- The last visible column cannot be unchecked ([layout](layout.md)): the box stays checked.

## Related
[data-table](data-table.md) · [layout](layout.md) · [floating](../../../core/doc/dom/floating.md) · [index](../index.md)
