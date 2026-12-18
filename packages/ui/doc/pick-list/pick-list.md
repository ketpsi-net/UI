# pick-list.ts / pick-list.css
[Source](../../src/pick-list/pick-list.ts) · [Styles](../../src/pick-list/pick-list.css) · Package: @ketpsi-net/ui

## Purpose
`kp-pick-list` shows a `<select multiple>` as two lists, the options still to choose and the chosen ones, and lets the user move options between them. It replaces PrimeNG's `p-pickList`, for choices such as a user's roles or the currencies to display.

```html
<div kp-field>
  <label>نقش‌های کاربر</label>
  <select multiple kp-pick-list name="roles" required source-label="نقش‌های موجود" target-label="نقش‌های انتخاب‌شده">
    <option value="admin">مدیر سیستم</option>
    <option value="finance" selected>کارشناس مالی</option>
    <option value="report" data-description="فقط مشاهده">گزارش‌گیر</option>
  </select>
</div>
```

The chosen options are the select's selected options, so everything a `<select multiple>` does still works: `name` and `FormData`, `getFormValue` (an array, [form-value](../../../core/doc/forms/form-value.md)), `required`, form reset, `kp-field`'s label, hint and error, and Angular's own multiple-select binding with `formControlName` and `<option [ngValue]>` (typed values, no adapter).

## Markup and attributes
- **Host:** a `<select>`; `multiple` is set if missing.
- **Options:** each option is an item. Its text is the item's text, written in the digits of its place; `data-description` adds a second, smaller line. Disabled options are shown dimmed and never move.

| Attribute | Meaning |
|---|---|
| `source-label`, `target-label` | The lists' titles (default: the localized `pickListSource` "موجود" / `pickListTarget` "انتخاب‌شده") |
| `ordered` | The chosen list keeps the order the user gives it, and the form gets the values in that order |
| `filter="false"` | No search boxes |
| `required`, `disabled`, `name` | As on any select |
| `--kp-pick-list-height` (CSS) | The lists' height, default `16rem` |

## How it works
`KpPickList` (`hosts`: `select`; observes `source-label`, `target-label`, `ordered`, `filter`):
- **The select** gets `data-kp-enhanced`, `aria-hidden` and `tabindex="-1"`, and is hidden like an enhanced lookup's select: out of sight, but still in the form and focusable. Focusing it (a click on the field's label, a form focusing its first invalid control) focuses the first list. In a `kp-field` without `label-position`, the field gets `label-position="above"`, because the lists aren't a box a label could float in.
- **The panel** (`[kp-pick-list-panel]`) right after the select holds a body (`[kp-pick-list-body]`, the part that stacks on a narrow width; the panel is the size container) with two panes (`[kp-pick-list-pane="source|target"]`), each with a header, a search box and a `ul[role=listbox][aria-multiselectable]`. Between them is a group of move buttons; after them, a group of order buttons, shown only with `ordered`. The buttons are small outlined `kp-button`s with localized names. The field's error bubble points at the panel.
- **The two lists:** the available list shows the unselected options in the order they were first seen; the chosen list shows the selected options in the select's option order.
- **Moving** (`move(options, side)`, the buttons, double click, Enter, dragging) sets the options' `selected` and fires `input` and `change` on the select, as a native select would. "Add all" and "Remove all" move the items the search leaves showing. The moved items stay selected in the list they go to.
- **`ordered`:** the select's option order is the chosen order. Added options are appended at the end; the order buttons (up, down, to top, to bottom), Alt+Up/Down and dragging inside the chosen list move the selected items.
- **Selecting items** in a list: a click selects one, Ctrl+click adds or removes one, Shift+click selects a range. The keyboard is listed under Keyboard.
- **Search:** each search box hides the items whose text and description don't match ([normalize-search](../../../core/doc/text/normalize-search.md)); a list with nothing left shows `noResults`. Escape clears the box, Down goes into the list.
- **Drag and drop:** items are `draggable`. A drag carries the selected items of its list if the dragged item is one of them, else that item. The list that takes the drop is tinted; in an `ordered` chosen list, a line shows where the items will go.
- **Keeping up:** the lists are drawn again after a move, on search, on a locale change, after a form reset, when options are added, removed or renamed, when `disabled` or `required` changes, and when code sets an option's `selected` or the select's `value` ([observe-property](../../../core/doc/dom/observe-property.md)), which is how Angular writes a value.
- **Accessibility:** each list is named by the field's label and its header (`aria-labelledby`) and tracks its current item with `aria-activedescendant`. The chosen list carries the select's `aria-describedby`, `aria-invalid` and `aria-required`.
- **`disabled`:** the panel is dimmed, the lists leave the tab order, and the buttons and search boxes are disabled.
- **Removal:** `disconnected()` removes the panel and puts the select and the field's `label-position` back.
- **API:** `source` and `target` give the options of each list.

### Keyboard
In a list: Up/Down move the current item (Shift extends the selection), Home/End go to the first and last, Space selects or unselects the current item, Ctrl+A selects all shown, Enter moves the selected items (or the current one) to the other list. In an `ordered` chosen list, Alt+Up/Down move the selected items.

## Styles
In `@layer kp.components`:
- **Layout:** the panes share the width; the move buttons sit between them in a column. Each pane has a border, the `--kp-radius-control` corners and a tinted header. In a panel narrower than 30rem the lists stack (each at three quarters of the height) and the buttons lie in rows, the move arrows pointing down and up.
- **Items:** a selected item has the `--kp-color-primary-container` background. The current item gets an inset focus ring while its list has keyboard focus.
- **Move arrows** point from one list to the other, mirrored in RTL, where the chosen list is on the left.
- **Error:** with the field's error, the chosen list's border turns `--kp-color-danger`.
- **Search box:** its own small box. It carries `data-kp-bare`, so the field's and themes' input styles (box, error border) leave it alone.

## Decisions and why
- **A native `<select multiple>` underneath.** The chosen options are a multiple selection, so the select gives submission, validation, reset, `kp-field` support and Angular binding with no extra code, like an enhanced lookup.
- **The chosen order is the option order.** With `ordered`, moving the option elements keeps the form value, `FormData` and Angular's array in the user's order without a second store.
- **Available options keep their first order**, so removing an item puts it back where it was, not at the end.
- **Moved items stay selected** in the list they went to, so a wrong move is one click back.

## Pitfalls
- With `ordered`, chosen options are moved to the end of the select, out of any `<optgroup>`; don't combine the two.
- Values are the options' values (text), unless Angular's `[ngValue]` gives them types.
- Item content is text and a description only; a richer item (a badge, say) needs its own markup.

## Related
[field](../field/field.md) · [lookup](../lookup/lookup.md) · [list](../list/list.md) · [button](../button/button.md) · [index](../index.md)
