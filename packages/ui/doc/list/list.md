# list.ts
[Source](../../src/list/list.ts) · Package: @ketpsi/ui · Styles: [tree.css](../tree/tree.md) (`kp-list` is styled there)

## Purpose
`<ul kp-list>` (`KpList`): a selectable list, an ARIA listbox, with single or multiple choice. Each `li` is an option; its value is its `data-value`, else its text. For a choice among a few visible items (branches, roles), where a `<select>` would hide them.

```html
<ul kp-list multiple aria-label="Branches">
  <li data-value="10">Central</li>
  <li data-value="20">Vanak</li>
  <li data-value="30" aria-disabled="true">Tajrish (closed)</li>
</ul>
```
```ts
list.addEventListener('kp-list-change', event => {
  const { values, items } = (event as CustomEvent<{ values: string[]; items: HTMLElement[] }>).detail;
});
const behavior = getBehavior(list, KpList)!;
behavior.values = ['10', '20']; // select by value; fires no event
```

Children, in a `multiple` list: an item holding a nested list is the parent of its items. Its checkbox is checked when all of them are selected, a dash when some are, and a click on it selects or clears them all:

```html
<ul kp-list multiple aria-label="Branches">
  <li data-value="tehran">Tehran
    <ul><li data-value="10">Central</li><li data-value="20">Vanak</li></ul>
  </li>
  <li data-value="40">Karaj</li>
</ul>
```

In a form, with a title, `required` and errors:

```html
<div kp-field>
  <label>Branches</label>
  <ul kp-list multiple name="branches" required>…</ul>
</div>
```

## How it works
`attribute = 'kp-list'`, `hosts = ['ul', 'ol', 'div']`, `observedAttributes = ['multiple']`. A `multiple` property is mirrored to the attribute (`host.multiple = true` sets it), because React writes `multiple` as a property, never as an attribute ([reflect-attribute](../../../core/doc/dom/reflect-attribute.md)). The options are the direct children `li` and `[role="option"]`, and those of a nested `ul`, `ol` or `[role="group"]` inside an option, at any depth ([list-items](list-items.md)); `items` lists them all in document order. Give the list an `aria-label` or `aria-labelledby`, or put it in a `kp-field` with a `<label>`, which then names it.

- `connected()`: `role="listbox"`; each option gets `role="option"`, `aria-selected` (`false` unless it already says `true`) and a roving `tabindex` (0 on the current option, -1 on the others; the first selected option starts as current). A `MutationObserver` on the children keeps this up to date for options added later. The `multiple` attribute sets `aria-multiselectable`.
- Reading: `items`, `selectedItems`, `values` (the selected values), `value` (the first one or `null`), `multiple`. Writing `values = [...]` selects those items (only the first unless `multiple`) and fires no event. `selectedItems` and `values` hold only items without children.
- **Children:** an option that holds a nested list is a parent; the nested list gets `role="group"`. A parent's state comes from the items without children under it (its leaves): `aria-checked` is `true` when all are selected, `mixed` when some are, `false` when none are, and `aria-selected` is `true` only when all are. It is updated after every change by the user, after `values = …`, and when code writes a leaf's `aria-selected` (a `MutationObserver`, for frameworks and form resets). In a `multiple` list, a click or Space on a parent selects all its enabled leaves, or clears them when all of those were selected; Enter selects only them; Shift+click and Shift+arrows take a parent's leaves into the range; Ctrl/Cmd+A selects every enabled leaf. In a single-choice list a parent can be focused but not chosen. A disabled parent disables its children. Type-ahead reads an option's own text, not its children's.
- Keyboard (one Tab stop):
  - Arrows (vertical), Home and End move focus and skip disabled options; they do not wrap. In a **single** list the choice follows the focus, like a native list.
  - Space or Enter selects the focused option; in a `multiple` list Space toggles and Enter selects only that one.
  - `multiple`: Shift+arrows extend the selection from the anchor, Ctrl/Cmd+A selects all enabled options.
  - Typed letters jump to the next matching option ([typeahead](../../../core/doc/dom/typeahead.md)).
- Mouse: in a single list a click selects only that option; in a `multiple` list a click toggles it, like a checkbox, and Shift+click selects a range from the anchor (disabled options are skipped).
- Marks: each option shows a radio mark in a single list and a checkbox in a `multiple` list (CSS in [tree.css](../tree/tree.md)), so the kind of choice is visible. A parent's checkbox shows a dash when it is mixed; its children sit under its row, indented by `--kp-space-4`, and only items without children get the hover and selected backgrounds.
- **Windowing (long lists):** a flat list with more than 200 items renders only the items on screen (`KpVirtualWindow`, see [virtual-window](../../../core/doc/dom/virtual-window.md)). `virtual` on the list forces it, `virtual="off"` stops it, `virtual-threshold="N"` changes the 200. The `li` elements are all kept in memory (`items`, `values`, `selectedItems`, `aria-selected` live on them, so selection never depends on what is rendered); only a window of them is in the DOM, between two spacer `li` (`data-kp-virtual-spacer`, hidden from assistive technology). Rendered items get `aria-setsize` and `aria-posinset` with the real size and position, and the host gets `data-virtual` and a height (`max-block-size: var(--_virtual-height, 20rem)`; set your own `max-block-size` to change it). The current item always stays rendered, so there is always a Tab stop. Arrows, Home, End, typeahead, Shift-range and Ctrl+A work on all items: the target is scrolled in, then focused. PageUp / PageDown move a screenful (windowed lists only). `windowed` and `renderedCount` read the state; `scrollToIndex(i)` scrolls an item in; `setItems(items)` replaces the items (the way to remove or replace items of a windowed list; items appended by code join the list). **Only flat lists are windowed:** a list with nested items (parents with checkboxes) always renders everything, even with `virtual`. A framework that renders the `li` itself (`@for`) fights the window; use `virtual="off"` there or `setItems`.
- **Disabled:** an option with `aria-disabled="true"` cannot be selected and is skipped by the keyboard. `aria-disabled="true"` on the list itself blocks every change by the user (focus still moves).
- **In a form:** with `name` or `required`, `connected()` gives the list a hidden select that stands in for it ([list-form-control](list-form-control.md)); a `kp-field` around the list does the same. The selection is then submitted under `name`, `required` makes the form invalid until something is selected, and in a `kp-field` the label names the list and the hint and error point at it. Writing `values` updates the stand-in right away; `disconnected()` removes it.
- `kp-list-change` bubbles from the list with `detail: { values, items }` when the selection changed because of the user (not for `values = …`).

## Decisions and why
- **A listbox of `li` options.** The class comment names the ARIA listbox pattern; why not a native `<select multiple>` is not stated.
- **A click toggles in a `multiple` list.** The options show checkboxes, and a checkbox toggles on click; a native list box's "a click selects only this one" made a multiple list look single-choice.
- **A single list follows focus.** The comment says "like a native list".
- **`aria-disabled` marks disabled items and a disabled list.** The class comment defines it so; the Angular accessor sets it on the list for a disabled form control ([kp-list-value-accessor](../../../angular/projects/ui-angular/doc/lib/kp-list-value-accessor.md)).
- **Form participation through a stand-in select.** A `<ul>` can't be a form control; the hidden select brings submission, `required`, validity and `kp-field` support, as for an enhanced lookup ([list-form-control](list-form-control.md)).
- **The change event fires only when the selection really changed.** The code compares the values before and after.
- **`values = …` fires no event** (setter comment: "Fires no event"), only user changes do.
- **Parents only group.** A parent's value is never in `values` or the form: it is derived from its children, so storing it too would let the two disagree. Its checkbox shows that state with the native ARIA one, `aria-checked="mixed"`.
- **A parent with a disabled child stays mixed** after selecting all: the disabled child can't be selected, and showing the parent as fully checked would hide that.
- **Type-ahead is the shared one** used by the menu and the tree ([typeahead](../../../core/doc/dom/typeahead.md)).

## Pitfalls
- Only direct children (and the children of a nested list inside an option) are options: other wrappers are not seen.
- `values = […]` while the list is not `multiple` keeps only the first value.
- The value of an option without `data-value` is its own trimmed text (without its children's), which changes when the text does (for example with a locale change).
- Styles for `kp-list` are in `tree.css` ([tree](../tree/tree.md)).

## Related
[tree](../tree/tree.md) · [typeahead](../../../core/doc/dom/typeahead.md) · [roving](../../../core/doc/dom/roving.md) · [KpListValueAccessor](../../../angular/projects/ui-angular/doc/lib/kp-list-value-accessor.md) · [index](../index.md)
