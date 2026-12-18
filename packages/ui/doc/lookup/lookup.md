# lookup.ts / lookup-picker.ts / lookup.html / lookup.css
[Source (ts)](../../src/lookup/lookup.ts) · [Source (picker)](../../src/lookup/lookup-picker.ts) · [Source (html)](../../src/lookup/lookup.html) · [Source (css)](../../src/lookup/lookup.css) · Package: @ketpsi-net/ui

## Purpose
`kp-lookup` fills a native `<select>` from a lookup registered by name ([lookup registry](../../../core/doc/lookups/lookup.md)) and, when the lookup has search fields, replaces the native list with a searchable popup. It is the replacement for the old app's dropdown helpers. The select stays the source of truth for forms, validation and framework bindings; `formValue` returns the typed value (for example the number `5`, not the string `"5"`).

```html
<div kp-field>
  <label>Currency</label>
  <select kp-lookup="currency" name="currency" required></select>
</div>
<select kp-lookup="branch" all-value="-1" lookup-params='{"city":"Tehran"}'></select>
```

```ts
KetPsiUI.use(kpComponents).lookup('currency', defineLookup({ load, value: c => c.code, display: c => c.name, search: [c => c.code, c => c.name] }));
```

## How it works
### Behavior (`KpLookup`)
`attribute = 'kp-lookup'`, `hosts = ['select']`, observed attributes `lookup-params`, `all-value`, `no-empty`, `searchable`, `multiple`, `loading`, `selectable`, `show-path`, `expand-all`, `server-search`. Implements `KpFormValueProvider`.

| Attribute | Meaning |
|---|---|
| `kp-lookup="name"` | The registered lookup to use |
| `lookup-params` | JSON passed to `load`; a change reloads. A value that is not valid JSON is passed as a string |
| `loading` | Set by the app while it is busy with something the lookup depends on: the [kp-busy](../busy/busy.md) ring runs around the lookup (`markBusy`, counted with the lookup's own loads) and it stays `aria-busy`, also when its own load ends meanwhile. Removing it stops both |
| `all-value` | Adds an "All" option (text `text.all`, locale-aware) with this value; JSON-typed, so `-1` gives `-1` in `formValue` |
| `no-empty` | No leading empty option (by default there is one, so `required` works) |
| `searchable` | Forces the popup; it is on by default when the definition has `search` |
| `multiple` | The native attribute: several items can be chosen. Always uses the popup; see Multiple below |
| `selectable` | A tree lookup only: `any` (the default) or `leaf`. Which items can be chosen; see Tree below |
| `show-path` | A tree lookup only: the closed field and the chips show the path (`Assets › Cash`) |
| `expand-all` | A tree lookup only: the popup opens with every parent expanded |
| `server-search` | A flat lookup only: nothing is loaded up front and the server searches; see Server search below |
| `min-length` | With `server-search`: characters to type before the server is asked (default `1`; `0` searches when the popup opens) |

Loading (`#load`):
1. Reads the definition with `getLookup(name)`. When it is **not registered yet**, the select waits: it listens with `onLookupRegistered` and loads when the lookup arrives. It warns (`no lookup is registered as "name"`) only if the lookup is still missing after a `setTimeout`, that is after the startup code finished.
2. Aborts a running load, then calls `definition.load(params, { signal })`. While loading it sets `aria-busy="true"`, shows the [kp-busy](../busy/busy.md) ring (`markBusy(host)`, released in `finally`; on an enhanced lookup the ring goes around the visible trigger), removes `data-load-failed` and shows the picker status "loading".
3. On success it builds a map from the option key (`String(definition.value(item))`) to the item, renders the `<option>` elements (marked `data-kp-generated`; their text is `display(item)` with its digits in the digits of the select's place, `digitsFor`, so `۱ - ریال` in Persian, and rewritten when the locale changes; the values are untouched), the empty and "All" options, selects the wanted value, and dispatches `kp-lookup-load` (bubbles).
4. On failure it sets `data-load-failed`, shows the picker status "failed" and dispatches `kp-lookup-error` (bubbles, `detail` is the error). An aborted load does nothing.
5. `aria-busy` is removed when the newest load ends.

Public API: `items` (of a tree: every item, parents and descendants, in tree order), `tree` (the `KpLookupTree` of a hierarchical lookup, else `undefined`), `selectable` (`'any'` or `'leaf'`), `itemForKey(key)`, `selectedItem`, `selectedItems` (with `multiple`: the items of the selected options, in list order), `formValue`, `definition`, `params` (get/set; an object or any value, reloads), `setValue(value)`, `reload()`, `loaded` (a promise that resolves when the current load ends, successfully or not).

`formValue`: with `multiple`, an array (see Multiple below). Otherwise `null` for an empty selection; `definition.value(item)` for a loaded item; the parsed JSON for the `all-value` option; otherwise the option's string.

Pending value: when code assigns `select.value` and no such option exists yet (`observeProperty`, [observe-property](../../../core/doc/dom/observe-property.md)), the key is kept pending and applied after loading. `setValue(value)` is the typed way to assign.

### Multiple
With the native `multiple` attribute:
- **Value:** `formValue` is an array of the typed value (as above) of every selected option, in list order; nothing selected gives `[]`. `setValue(value)` accepts an array (a single value counts as a one-item array, `null` as empty) and selects exactly those options. Values whose items are not loaded yet are kept pending and applied after loading, like a single pending value.
- **No empty and "All" options:** nothing selected already means no value, and `all-value` is ignored. Turning `multiple` on or off at run time re-renders those options and recreates the picker.
- **Always the popup picker**, even when the definition has no `search` fields.
- **Chips:** the trigger shows a chip with the text of each selected option and a x mark (`kp-lookup-chip-remove`, `aria-hidden`). Clicking the mark removes that item without opening the list (its `pointerdown` is cancelled so focus stays). A disabled lookup hides the marks.
- **Keyboard:** Backspace on the trigger removes the last chosen item; Backspace in the search box does the same when the box is empty.
- **Popup:** the list has `aria-multiselectable="true"` and each option shows a check box drawn by CSS (`aria-selected` follows `option.selected`). Choosing an item toggles it and the list **stays open**; Escape, Tab or a click outside closes it.
- **Events:** each toggle dispatches `input` and `change` on the select.
- **Angular:** `formControlName` on a `select[multiple][kp-lookup]` reads and writes arrays of typed values ([accessor](../../../angular/projects/ui-angular/doc/lib/kp-value-accessor.md)).

### Server search
For lists too long to load whole, `server-search` makes the server do the searching (the select counterpart of `<input kp-autocomplete server-search>`, [autocomplete](../autocomplete/autocomplete.md)).

```html
<select kp-lookup="user" server-search min-length="2" name="assignee"></select>
```

```ts
KetPsiUI.lookup('user', defineLookup({
  load: (_params, { query, values, signal }) =>
    values ? fetchUsersByIds(values, signal) : fetchUsers(query ?? '', signal),
  value: u => u.gid,
  display: u => u.name,
}));
```

- **Always the popup**, like `multiple`. No `search` fields are needed: the server matched.
- **Nothing loads up front.** `load` is called with `context.query` after the user pauses typing in the popup's search box (`LookupPicker`, 250 ms, the same delay as kp-autocomplete), once at least `min-length` characters (trimmed) are typed. Below that, the list is empty and the status line says "Type to search" (`text.typeToSearch`). With `min-length="0"` opening the popup searches at once with an empty query.
- **The list is the last search's items** (and the "All" option when `all-value` is set), in the order the server returned them. The picker does not filter them again, so what you see is what the server matched. When items arrive after typing, the first one becomes active, so Enter chooses it as after a local filter.
- **Chosen items stay as options.** Each search rebuilds the options from the new results plus the items still chosen (also the ones from earlier searches), so `select.value`, `formValue`, the closed field's text, chips and `FormData` survive the next search.
- **A value whose item is not known** (set from code with `setValue` or `select.value`, a form, a saved record, before any search) calls `load` with `context.values`, the keys as strings, and `context.query` undefined. `load` should return at least those items; only the ones asked for are kept. While it runs the select is `aria-busy`, with the busy ring.
- **Search state:** `search(query)` (public; the picker calls it) asks `load` and fires `kp-lookup-load`, or `kp-lookup-error` on failure (the status shows the load-failed text and the same query can be tried again). The same query as the last successful one is not asked again. A newer search aborts the running one through `context.signal`. `searchResults` is the set of keys of the last search (`null` before any); `serverSearch` and `minLength` read the attributes.
- **Changing `server-search` or `lookup-params`** drops the last search and reloads.
- **Trees ignore it.** `serverSearch` is `false` for a hierarchical definition, which loads and filters as usual.

A locale change re-renders the "All" text. `change` on the select syncs the picker, and so does a form reset ([onFormReset](../../../core/doc/forms/form-reset.md)), which selects the default options again without a `change` event. Params changes and `reload()` calls are coalesced into one microtask.

### Tree
A definition with `parent` (flat data with the parent's value) or `children` (nested data) makes the lookup a tree ([lookup registry](../../../core/doc/lookups/lookup.md), [lookup-tree](../../../core/doc/lookups/lookup-tree.md)). It always uses the popup, even without `search` fields, because a native select cannot show a hierarchy. The underlying `<select>` is unchanged: it holds one `<option>` per item (parents and nested items too) in tree order, with the item's key as value and `display(item)` as text. So `value`, `formValue`, forms, `FormData`, reset, the pending value before load and the Angular accessor work exactly as for a flat lookup; only the popup differs.

```html
<select kp-lookup="account" name="account" show-path></select>                  <!-- any account -->
<select kp-lookup="account" name="postable" selectable="leaf"></select>         <!-- leaves only -->
<select kp-lookup="account" name="accounts" multiple expand-all></select>       <!-- check boxes -->
```

- **Rows:** `<li role="treeitem">` in a `role="tree"` list (the trigger has `aria-haspopup="tree"`), one flat row per visible node, so a window can render them. Each has `aria-level`, `aria-setsize` and `aria-posinset` (among its visible siblings) and, on a parent, `aria-expanded`. The indent comes from `--_level` (level times `--kp-space-4`) and the chevron from a `kp-lookup-toggle` span; the chevron is drawn like [kp-tree](../tree/tree.md)'s and points to the inline end, so it is mirrored in right-to-left text. Options that are not items (the "All" option of `all-value`) come first as top-level rows.
- **Opening and closing:** click the chevron, or Right / Left on the active row. By default parents are closed, except that opening the popup expands the ancestors of the chosen items (so the choice is in view); `expand-all` expands every parent on each opening. What the user opened stays open between openings.
- **Keyboard** (the focus stays in the search box, the active row is `aria-activedescendant`): Down and Up move between visible rows (wrapping); Right on a closed parent opens it, on an open parent moves to its first child; Left on an open parent closes it, otherwise moves to the parent row; Home and End jump to the first and last visible row; Enter chooses (or, on a parent that cannot be chosen, opens or closes it); Escape and Tab close. In right-to-left text (`direction: rtl`) Right and Left swap. Because the keys share the search box with the caret, Left and Right act on the tree only while the box is empty or the caret is already at the edge the key moves towards, and Home and End only while it is empty; Ctrl+Home and Ctrl+End always jump.
- **Typeahead is the search box.** Typing does not move the active row by first letter: it filters (below), which does the same job and also shows where each match sits. `createTypeahead` is not used.
- **Search:** the same fields and `normalizeSearch` as a flat lookup, but the result is a tree: the matches and all their ancestors, which are open (`aria-expanded="true"`) so the path to every match is visible. The user can close such an ancestor (its matches hide until the text changes); a match whose own children do not match is shown without them. Clearing the text goes back to the tree the user had.
- **Single, `selectable`:** with the default `any` every row, parents included, can be chosen and sets the value. With `selectable="leaf"` only items without children can: clicking or pressing Enter on a parent opens or closes it, and its row has `data-unselectable` and no `aria-selected`. *Default:* `any`, because it matches a plain lookup (every item is a value) and an account chart's parents are real accounts; `leaf` is for hierarchies where only the bottom level is postable.
- **`multiple`:** every row has a check box; `aria-checked` is `true`, `false` or `mixed`, drawn as a check, an empty box and a dash, like nested items of [kp-list](../list/list.md). Checking a row checks everything under it; checking or unchecking a descendant updates its ancestors (a dash when only some are chosen). One click is one `input` and one `change`, however many options changed.
  - `selectable="any"` (default): **the value holds the parent too.** A parent is chosen exactly when all its children are chosen, so choosing `Assets` with `Cash` and `Banks` under it gives `[Assets, Cash, Banks]`. The closed field shows one chip for the parent (not one per descendant); removing it, or Backspace, removes the parent with everything under it. Take the topmost items from the value if you only want those.
  - `selectable="leaf"`: **the value holds leaves only**, as in `kp-list`, where parents only group. A parent's check box is a shortcut for its leaves (and a dash when some are chosen), but the parent is never in the value. Chips are the leaves.
  - Both are reasonable (an account chart wants parents; a list of departments to pick people from wants leaves), which is why it is an attribute. A value set from code is not rewritten: `setValue([parentOnly])` leaves the parent chosen and its children not.
- **Closed field and chips:** the item's text, or with `show-path` the names of its ancestors and itself joined by the locale's `pathSeparator` text (` › `). Only the closed field changes: the options keep the plain text.
- **Windowing:** the window is over the flattened visible rows, so a wide open tree of thousands of rows renders only those on screen. The `virtual` and `virtual-threshold` rules apply to the number of visible rows. Opening or closing a parent renders the window again and keeps the toggled row active.

### Searchable popup (`LookupPicker`, `lookup.html`)
Created when `searchable` or `server-search` is present, the definition has `search`, the select is `multiple` or the definition is a tree. The template adds, after the select, a trigger `<button kp-lookup-trigger>` (text and arrow) and a popup `<div kp-lookup-popup popover="manual" hidden>` with a search `<input type="search" role="combobox">`, a `<ul role="listbox">` and a status line.
- **Select stays in the form:** it gets `data-kp-enhanced` (visually hidden by CSS) and `tabindex="-1"`. Focusing the select (a label click, `select.focus()`) moves focus to the trigger.
- **Trigger mirrors the select:** a `MutationObserver` copies `disabled`, `aria-invalid`, `aria-describedby` and `required` (as `aria-required`), and the trigger is `aria-labelledby` the select's first label plus its own text.
- **Opening:** click, or ArrowDown, ArrowUp, Enter or Space on the trigger. Typing a printable character opens it with that character as the search. Opening is refused when the select is disabled.
- **Search:** `normalizeSearch` ([normalize-search](../../../core/doc/text/normalize-search.md)) over the definition's `search` fields (joined), or over the option text when there is no item. Persian and Arabic letter and digit variants match. With `server-search` there is no local filtering: the list is the last server search (see Server search).
- **Keyboard in the search box:** ArrowDown and ArrowUp move (wrapping), Ctrl+Home and Ctrl+End jump to the first and last, Enter chooses, Escape closes and returns focus to the trigger, Tab closes. Plain Home and End move the caret.
- **Choosing:** the value is set without notification, then `input` and `change` are dispatched on the select when it changed.
- **Leaving:** when focus moves outside both the trigger and the popup, the popup closes and `blur` and `focusout` are dispatched on the select, so frameworks and `kp-field` mark it touched. Clicking outside also closes it.
- **Position and showing:** `placeFloating(trigger, popup, { placement: 'bottom', matchWidth: true })` ([floating](../../../core/doc/dom/floating.md)) places the popup under the trigger with at least the trigger width, flips above when there is no room below, aligns to the inline start (so it is RTL-aware) and clamps to the viewport; it is called on open and resize; on scroll (any scrolling element, in the capture phase) it follows its trigger while some of it can be seen and closes once it is scrolled out of sight (`isAnchorInView`, [floating](../../../core/doc/dom/floating.md)), instead of staying pinned to the window's edge. `showPopover` shows it in the top layer (`popover="manual"`; where the Popover API is missing the `hidden` attribute and a fixed `z-index` are the fallback) and `hidePopover` closes it.
- **Status line:** "loading", "load failed", "no results" or, with `server-search` and too short a text, "type to search", from the locale.

### CSS
`@layer kp.components`, in `:where()`. Native select: `cursor: progress` while `aria-busy`. Enhanced select: collapsed to 1px, clipped and transparent but still focusable programmatically. Trigger: looks like a text control of [field](../field/field.md) (border, radius, hover, focus ring, danger border when `aria-invalid`, disabled opacity). Popup: fixed, `--kp-shadow-2`, list up to 16rem high; active and selected rows use `--kp-color-surface-variant` and primary.

Tree rows (`[role='treeitem']`, `kp-lookup-toggle`, `kp-lookup-label`) are styled in the same file: indent from the private `--_level`, a chevron drawn with logical borders and rotated per `:dir(rtl)`, and the check box, check and dash of `multiple` with only existing `--kp-*` tokens.

The arrow uses physical `border-right` and `border-bottom` on purpose, so it points down in RTL as well. It is the one deliberate exception to the logical-properties rule.

## Many options
(A tree windows its visible rows, see Tree above.) The searchable popup windows its list ([virtual-window](../../../core/doc/dom/virtual-window.md)): with more than 200 matching options only the rows on screen are in the DOM (each with `aria-setsize` and `aria-posinset`). `virtual` on the select forces it on, `virtual="off"` forces it off, `virtual-threshold="N"` changes the 200. The options live in the select, so choosing, the search and the keyboard (arrows, PageUp / PageDown, Ctrl+Home / Ctrl+End, Enter) reach every option; the active row is scrolled in and stays rendered, so `aria-activedescendant` always points at an element. Searching renders the matches again from the top.

## Decisions and why
- **The select is the source of truth and is only hidden.** Validation, `FormData`, labels and framework bindings keep working with no special code ([roadmap](../../../../docs/roadmap.md)).
- **The trigger mirrors the select's state and is labelled by the select's label.** The button is what the user sees and tabs to, so assistive technology must read the select's name, required and error state there.
- **`popover="manual"` with a `hidden` fallback, through `showPopover` / `hidePopover`.** The popup is shown in the top layer and closed by the component's own code (Escape, outside pointer, focus leaving); where the API is missing, the `hidden` attribute and a fixed `z-index` keep it working. The show/hide logic is shared with the other floating components ([floating](../../../core/doc/dom/floating.md)). `manual` rather than `auto` because an `auto` popover light-dismisses on the press that lands on the trigger, which then reopened it, and it closes other open `auto` popovers (a lookup inside a dialog's menu, for example).
- **Positioning is done in JavaScript, by the shared `placeFloating`.** It was moved out of the picker so the tooltip uses the same flip, RTL and viewport clamping rules. CSS anchor positioning is not used because it is not yet available in every browser the library supports.
- **Focus leaving trigger and popup dispatches `blur` and `focusout` on the select.** The real focus was on the button, so the select would never report "touched" to Angular or `kp-field`.
- **Choosing dispatches `input` and `change`.** The value is written silently first, so the select's own observers do not run twice, and listeners still see a normal user edit.
- **A value assigned before the items load is kept pending.** A form often writes the saved value before the request ends; without this the option does not exist yet and the value would be lost.
- **A missing lookup is awaited, not an error.** `KetPsiUI.use(kpComponents)` attaches behaviors to the existing DOM before a chained `.lookup(...)` runs; failing at once would warn on every correct setup. The warning remains for a real typo, after a `setTimeout`.
- **`all-value` is JSON-typed and its text is localized.** The "All" option needs a typed value (`-1`, not `"-1"`), and the label follows the locale.
- **`multiple` always uses the popup, with chips and a list that stays open.** The chosen items must be visible and removable, and several items can be toggled in one visit. The native `<select multiple>` draws a tall list box that needs Ctrl+click to choose several items, which fits neither a one-row field nor the way users expect to pick, so the popup is used even without `search` fields.
- **A multiple lookup has no empty option and ignores `all-value`.** Nothing selected already means no value, and "All" does not apply to a list of values (code comment).
- **A tree is a mode of the popup, not another component, and its rows are flat.** The select, its options and so the form, validation and framework bindings stay the same, and the row window of a long list ([virtual-window](../../../core/doc/dom/virtual-window.md)) needs one flat list with a fixed row height, so depth is an `aria-level` and a padding, not nested `ul`s.
- **Searching a tree keeps the ancestors.** A bare list of matches loses where each one sits in the hierarchy, which is the reason to use a tree.
- **The tree keys belong to the combobox, not to a treeview with focus on the rows.** Focus stays in the search box (so the user can always type), and Left and Right fall back to the caret when they would do nothing for the tree.
- **By default there is an empty option; `no-empty` removes it.** A required select must start with no selection to be invalid until chosen.
- **Search fields come from the definition, not the markup.** The same fields can be reused by data-table columns later.
- **Server search keeps the chosen items as options and fetches them by value.** The select is the source of truth, so the chosen option must exist for the value and its text to survive a search that no longer returns it; a value set before any search needs its text, which `context.values` fetches without loading the list.
- **The picker waits 250 ms after typing, like kp-autocomplete.** One request per pause, not per key; a newer search aborts the older one.
- **Trees ignore `server-search`.** A tree needs all its items to show the hierarchy and the ancestors of a match.
- **The chevron uses physical borders.** It must point down in both directions; logical `inline-end` would rotate it in RTL.

## Pitfalls
- `loaded` stays pending while the select waits for a lookup that is not registered yet, and resolves once that lookup has loaded. A newer load or detaching the select resolves it early.
- Registering another definition under the same name does not change a loaded select until it reloads.
- With `multiple`, a value passed to `setValue` that no loaded item has stays pending and is not part of `formValue` until its item loads.
- Items with equal `String(value)` collapse into one option (the map keeps the last).
- Both `input` and `change` are dispatched on choice, so an Angular accessor listening to both is notified twice (harmless).
- Tree: `parent` must give the same key as the parent's `value` (compared as strings). Items whose parent is missing are roots, cycles are cut, duplicate keys keep the first item ([lookup-tree](../../../core/doc/lookups/lookup-tree.md)).
- Tree with `multiple` and `selectable="any"`: a parent set from code without its descendants is shown as checked while its children are not, until the user toggles something under it.
- Tree: an item whose children do not match the search is shown without them and cannot be opened until the search is cleared.
- With `server-search`, `load` must handle `context.values` (return the items of those values) as well as `context.query`; a definition that ignores `values` leaves a preset value without text.
- With `server-search`, a typed text shorter than `min-length` clears the list without calling `load`.
- The picker's `MIRRORED` list contains `id`, but only the other attributes are copied; the trigger has no `id` of its own.
- The popup is positioned on open, resize and scroll; a layout change without those events leaves it in place. `placeFloating` sets `position: fixed` and `margin: 0` inline on the popup.

## Related
[field](../field/field.md) · [form](../form/form.md) · [floating](../../../core/doc/dom/floating.md) · [lookup registry](../../../core/doc/lookups/lookup.md) · [lookup-tree](../../../core/doc/lookups/lookup-tree.md) · [tree](../tree/tree.md) · [list](../list/list.md) · [observe-property](../../../core/doc/dom/observe-property.md) · [normalize-search](../../../core/doc/text/normalize-search.md) · [autocomplete](../autocomplete/autocomplete.md) · [Angular accessor](../../../angular/projects/ui-angular/doc/lib/kp-value-accessor.md) · [index](../index.md)
