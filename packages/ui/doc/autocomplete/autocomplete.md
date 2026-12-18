# autocomplete.ts / autocomplete.css
[Source (ts)](../../src/autocomplete/autocomplete.ts) · [Source (css)](../../src/autocomplete/autocomplete.css) · Package: @ketpsi-net/ui

## Purpose
`kp-autocomplete` is a text input that suggests items of a registered lookup ([lookup registry](../../../core/doc/lookups/lookup.md)) while the user types. Unlike [kp-lookup](../lookup/lookup.md), any text is allowed: choosing a suggestion only fills the text in. The input stays a native `<input>`, so forms and framework bindings see its text value.

```html
<div kp-field>
  <label>Payee bank</label>
  <input kp-autocomplete="bank" name="payeeBank">
</div>
<input kp-autocomplete="bank" min-length="2" server-search lookup-params='{"country":"IR"}'>
```

## How it works
`KpAutocomplete`: `attribute = 'kp-autocomplete'`, `hosts = ['input']`, observed attributes `lookup-params` and `server-search`.

| Attribute | Meaning |
|---|---|
| `kp-autocomplete="name"` | The registered lookup that supplies the suggestions |
| `min-length` | Characters typed before suggestions show; default `1`; `0` also shows them on focus. An invalid value falls back to `1` |
| `lookup-params` | JSON passed to `load` (a non-JSON value is passed as a string); the `params` property is the alternative for other values |
| `loading` | Set by the app: the [kp-busy](../busy/busy.md) ring runs around the input while it is there (`markBusy`, counted with the server searches' own ring) |
| `server-search` | Ask `load` again after each pause in typing, with the text in `context.query`, instead of loading all items once |

Suggestions show their text with its digits in the digits of the input's place (`digitsFor`); the text written into the input on choosing is the item's own, which a `kp-field` then shows in local digits ([local-digits](../field/local-digits.md)).

Public API: `selectedItem` (the item of the last chosen suggestion, `null` once the text is edited), `params` (get/set; setting it discards the loaded items), `isOpen`, `open()`, `close()`.

Connecting:
- Creates, right after the input, a popup `<div kp-lookup-popup data-kp-autocomplete popover="manual" hidden>` holding a `<ul kp-lookup-list role="listbox">` and a status `<p kp-lookup-status role="status">`. It reuses the markup and CSS of the lookup popup, without the search box.
- ARIA on the input (only when the author did not set them; the ones added are removed on disconnect): `role="combobox"`, `aria-autocomplete="list"`, `aria-controls` the list, `autocomplete="off"`; `aria-expanded` is always managed, and `aria-activedescendant` points at the highlighted option. The list is `aria-labelledby` the input's first label.

Searching (`#refresh`, `#search`):
1. The text is trimmed. Shorter than `min-length`, or the input disabled or read-only: close.
2. With `server-search`, typing waits 250 ms (a new keystroke restarts the wait; `open()` and focus search at once). Without it, the lookup is loaded once with `definition.load(params, { signal })` and kept.
3. With `server-search`, each search aborts the previous request and calls `load(params, { signal, query })` while the input shows the [kp-busy](../busy/busy.md) ring (`markBusy(host)`, released when the call ends or fails); the server is expected to return just the matching items. Without it, items are filtered here: `normalizeSearch` ([normalize-search](../../../core/doc/text/normalize-search.md)) over the definition's `search` fields (joined), or over the display text when there are none.
4. At most 50 suggestions are shown. A result is shown only if the popup is still open and the text still equals the searched text.
5. Status line: "loading", "load failed" or "no results", from the locale. A lookup that is not registered logs a warning and shows nothing.

Choosing (click, or Enter on a highlighted suggestion): closes the popup, sets `selectedItem`, sets `input.value` to `definition.display(item)`, dispatches `input` (marked so it does not reopen the list) and `change`, then `kp-autocomplete-select` (bubbles) with `detail: { item, value }` where `value` is `definition.value(item)`.

Keyboard: ArrowDown and ArrowUp open the list when closed, otherwise move through the suggestions (wrapping; ArrowUp from nothing goes to the last). Enter chooses only when a suggestion is highlighted; otherwise the event is left alone, so [kp-form](../form/form.md) can move to the next field. Escape closes only when open. Blur closes. A press inside the popup does not take focus from the input.

The popup is placed with `placeFloating(input, popup, { placement: 'bottom', matchWidth: true })` on open, render and resize, and on scroll (any scrolling element, in the capture phase) it follows its input while some of it can be seen and closes once it is scrolled out of sight (`isAnchorInView`, [floating](../../../core/doc/dom/floating.md)), instead of staying pinned to the window's edge, and is shown with `showPopover` ([floating](../../../core/doc/dom/floating.md)). A locale change re-renders an open list.

### CSS
`@layer kp.components`, in `:where()`. Small padding on the popup; the list has no top margin and is hidden when empty so the status line shows alone.

## Decisions and why
- **Free text; a suggestion only fills the text in.** The component is for fields where the user may type a value that is not in the list. `selectedItem` and `kp-autocomplete-select` tell code which item was picked, and `selectedItem` is cleared when the text is edited so it never describes text that no longer matches.
- **It reuses the lookup registry.** The same `defineLookup` definitions feed `kp-lookup` and `kp-autocomplete`; `KpLookupContext.query` was added for the server search case ([lookup registry](../../../core/doc/lookups/lookup.md)).
- **`server-search` is opt-in and debounced.** For long lists loading everything is not practical (code comment: "Use it for long lists"); the 250 ms pause avoids a request per keystroke and an earlier request is aborted.
- **Enter acts only on a highlighted suggestion.** Otherwise Enter does what it does in the form (`kp-form` moves on) (code comment).
- **`input` is dispatched on choice but must not reopen the list.** Frameworks listen for `input` and `change`; the event carries an internal flag the component's own `input` listener ignores.
- **The popup is reused from the lookup and uses `popover="manual"`.** The same top-layer and positioning helpers as the other floating components. `manual` because focus stays in the input: the component closes the list itself (blur, Escape, choosing), and an `auto` popover would also close other open popovers.
- **ARIA attributes are added only when absent.** An author's own `role` or `autocomplete` wins, and only what was added is removed.

## Pitfalls
- A lookup definition used with `server-search` must honor `context.query`; otherwise it returns every item (capped at 50 shown) and nothing is filtered, because with `server-search` the local filter is skipped.
- Without `server-search` the items are loaded once and kept; changing `lookup-params` or `params` discards them, but registering another definition under the same name does not.
- The text is trimmed for searching only; the input's value is left as typed.
- Only items from `definition.display` become text; `value` (the typed id) is available only in the event detail and not in `input.value`.
- It does not set `aria-invalid` or validation by itself; use it inside [field](../field/field.md).

## Related
[lookup](../lookup/lookup.md) · [lookup registry](../../../core/doc/lookups/lookup.md) · [field](../field/field.md) · [form](../form/form.md) · [floating](../../../core/doc/dom/floating.md) · [index](../index.md)
