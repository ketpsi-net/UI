# order-list.ts
[Source](../../src/order-list/order-list.ts) · Package: @ketpsi-net/ui

## Purpose
`<ol kp-order-list>` (`KpOrderList`): a list the user puts in order, such as payment gateways by priority. It replaces PrimeNG's `p-orderList`. Items can hold any content, their own buttons included.

```html
<ol kp-order-list name="gateways" aria-label="Payment gateways">
  <li data-value="7"><b kp-order-list-label>Mellat</b> <small>terminal 12345</small> <button type="button">Edit</button></li>
  <li data-value="9"><b kp-order-list-label>Saman</b> <small>terminal 67890</small></li>
</ol>
```
```ts
list.addEventListener('kp-reorder', event => {
  const { item, from, to, values } = (event as CustomEvent<KpReorderDetail>).detail;
  savePriorities(values); // the values in the new order
});
getBehavior(list, KpOrderList)!.move(item, 0); // from code
```

## How it works
`attribute = 'kp-order-list'`, `hosts = ['ol', 'ul']`. The items are the direct `li` children.

- `connected()`: adds the up, down, top and bottom buttons (`[kp-order-list-controls]`, a named group of `kp-button`s) and a hidden `role="status"` after the list. Each item gets a roving `tabindex` and `draggable`. A `MutationObserver` keeps them up to date when items are added or removed.
- **The current item** is the one last clicked or focused (`data-current`, highlighted). The buttons move it, and are disabled when it can't move that way or there is none yet.
- **Keyboard on an item:** Up/Down, Home/End move the focus; with Alt they move the item. Keys pressed in a button or field inside an item are left to it.
- **Drag and drop:** dragging an item over another marks the drop above or below its middle with a line (`data-drop-before` / `data-drop-after`); dropping moves it there.
- **`move(item, index)`** is what every way of moving calls. It fires `kp-reorder` (bubbles, cancelable, `detail: { item, from, to, values }`) before changing the list, then moves the item, keeps its focus, and announces "label: position of count" (`text.movedTo`) in the status. It returns `false` when nothing moved: same place, the list is disabled, or the event was canceled.
- **Values:** `items` and `values` in their order. An item's value is its `data-value`, else its label: `aria-label`, else the text of a `[kp-order-list-label]` inside it, else its text without its buttons and fields.
- **Forms:** with `name`, a submitted form gets one entry per item, in order (a `formdata` listener; the list has no form control of its own).
- **Disabled:** `aria-disabled="true"` on the list stops every move, turns dragging off and disables the buttons.
- Texts: `moveUp`, `moveDown`, `moveToTop`, `moveToBottom`, `reorder` (the buttons' group) and `movedTo` from the locale; they follow a locale change.

## Decisions and why
- **`kp-reorder` is fired before the move and can be canceled.** A framework that renders the items from an array (Angular `@for`) would otherwise find its DOM changed behind its back. It cancels the event and reorders its array, and the new DOM comes from the framework; the `values` in the detail say what the new order is.
- **One current item, not a selection.** A list such as a payment gateway order moves one item at a time, and the items hold their own buttons, so a click must not toggle a selection.
- **Alt+arrows move, as in the pick list's ordered list**, so plain arrows keep moving the focus.
- **The status message is the item's label,** not its whole text, which would read out its buttons and every detail.

## Pitfalls
- In Angular with `@for`, cancel `kp-reorder` and reorder the array; letting the behavior move the DOM and then changing the array as well moves the item twice.
- Without `data-value`, the value is the label and changes when the text does.
- Only direct `li` children are items.
- The buttons go right after the list, so put the list in its own block when its parent is a flex row.

## Related
[pick-list](../pick-list/pick-list.md) · [locale](../../../core/doc/locale/locale.md) · [index](../index.md)
