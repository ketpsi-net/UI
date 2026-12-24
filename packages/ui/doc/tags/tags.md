# tags.ts / tags.css
[Source](../../src/tags/tags.ts) · [Styles](../../src/tags/tags.css) · Package: @ketpsi/ui

## Purpose
`kp-tags` is a tag input: a `<select multiple>` shown as a field box of chips with a text box to type new ones. It replaces PrimeNG's `p-chips`, for values such as codes, labels or rule values.

```html
<div kp-field>
  <label>کلاس‌های نرخی</label>
  <select multiple kp-tags name="fareClasses" separator="," transform="upper" pattern="[A-Z]" placeholder="بنویسید و Enter بزنید">
    <option value="Y" selected>Y</option>
  </select>
</div>
```

Each tag is a selected option of the select, so everything a `<select multiple>` does still works: `name` and `FormData` (one entry per tag), `getFormValue` (an array, [form-value](../../../core/doc/forms/form-value.md)), `required`, form reset and `kp-field`'s label, hint and error. In Angular, `KpTagsValueAccessor` (part of `KpForms`) binds it to a `string[]` ([kp-tags-value-accessor](../../../angular/projects/ui-angular/doc/lib/kp-tags-value-accessor.md)).

## Markup and attributes
- **Host:** a `<select>`; `multiple` is set if missing.
- **Options in the markup:** a selected option is a tag from the start. An unselected one is taken back (selected again) when its value is typed, so it can give a tag a different text than its value.

| Attribute | Meaning |
|---|---|
| `separator` | Characters that end a tag as they are typed or pasted, e.g. `","` (a `,` also accepts the Persian `،`) |
| `add-on-blur="false"` | Typed text is not made a tag when focus leaves the box (it is by default) |
| `duplicates` | Allow the same tag more than once |
| `transform` | `upper` or `lower`: the tag's case |
| `pattern` | A regular expression the whole tag must match, as on an input |
| `max` | How many tags at most |
| `placeholder` | The text box's placeholder |
| `suggestions` | The id of a `<datalist>` whose values the text box offers |
| `required`, `disabled`, `name` | As on any select |

## How it works
`KpTags` (`hosts`: `select`; observes `placeholder`, `suggestions`):
- **The select** gets `data-kp-enhanced`, `aria-hidden` and `tabindex="-1"` and is hidden like an enhanced lookup's: out of sight, but still in the form and focusable. Focusing it (a click on the field's label, a form focusing its first invalid control) focuses the text box.
- **The box** (`[kp-tags-box]`) right after the select holds a chip (`[kp-tag]`, text plus a remove button) for each tag and the text box (`input[kp-tags-input][data-kp-bare]`). `data-kp-bare` keeps the field's and themes' input styles off it and its digits as typed. A click anywhere in the box focuses the text box. The field's error bubble points at the box.
- **Adding:** Enter adds the typed text (an empty box leaves Enter to the form); leaving the box does too, unless `add-on-blur="false"`. Typing or pasting a separator adds everything before it and keeps the rest. Pasted lines become tags (a text box would drop the line breaks, so they are split on `paste`).
- **Each new tag** is trimmed, its inner spaces collapsed, its digits made Latin, then `transform` applies. `kp-tag-add` (cancelable, `detail: { value }`) fires on the select; a handler can change `detail.value` (normalized again) or cancel to refuse it.
- **Refused tags:**
  - A duplicate (without `duplicates`) is not added; the text box is cleared and the existing chip flashes.
  - A tag that doesn't match `pattern`, or one past `max`, stays in the text box, and the field shows `tagInvalid` or `tagLimit` as its error (a custom error on the select, cleared as soon as the text changes).
- **Removing:** a chip's remove button, or Backspace in an empty text box: the first press marks the last chip, the second removes it (Escape or typing unmarks it). A typed tag's option is removed; a markup option is unselected.
- **Events:** adding and removing fire `input` and `change` on the select, as a native select would.
- **Keeping up:** chips are drawn again on a change, a locale change, a form reset (typed tags go; the markup's selection comes back), when options are added, removed or renamed, when `disabled` or `required` changes, and when code sets an option's `selected` or the select's `value` ([observe-property](../../../core/doc/dom/observe-property.md)).
- **Accessibility:** the text box is what a screen reader reaches: its `aria-label` is the field's label followed by the tags (separated by `, `, or `، ` in languages written with the Arabic script), and it carries the select's `aria-describedby`, `aria-invalid` and `aria-required`. Remove buttons are named with `removeTag` and are out of the tab order (Backspace removes from the keyboard).
- **`disabled`:** the box is dimmed, the text box is disabled and the remove buttons hide.
- **Removal:** `disconnected()` removes the box and puts the select back.
- **API:** `tags` (get and set, no event), `add(text)` (as if typed; returns whether it was added), `remove(value)`.

## Styles
In `@layer kp.components`:
- **The box** looks like a field's text control: `--kp-control-height` at least, `--kp-color-outline` border, `--kp-radius-control`, hover, a focus ring while the text box has focus, and the danger border with the field's error. The themes style it with the file box (Material's outline and floating label included).
- **The text box** has no box of its own and takes the rest of the line (at least 6rem); chips wrap.
- **Chips** are pills on `--kp-color-surface-variant`, like a multiple lookup's. A marked chip has the `--kp-color-primary-container` background; a flashing one turns `--kp-color-warning-container` for a moment (an outline instead with reduced motion).

## Decisions and why
- **A native `<select multiple>` underneath.** The tags are a list of values, so the select gives submission, validation, reset and `kp-field` support with no extra code, like a multiple lookup or a pick list.
- **Adding on blur by default.** Text typed but not confirmed would otherwise be silently lost when the form is saved.
- **Refused text stays.** A tag that fails `pattern` or `max` is kept in the text box with the reason, so the user can fix it instead of retyping it.
- **Two Backspaces to remove.** One press marks the chip, so holding Backspace to clear the text doesn't also eat tags.

## Pitfalls
- Values are text. Use `kp-tag-add` to normalize them (e.g. strip dashes from a PNR).
- With `duplicates`, `tags = [...]` still keeps each value once.
- Angular's own multiple-select binding doesn't know typed tags: import `KpForms` (or `KpTagsValueAccessor`).

## Related
[field](../field/field.md) · [lookup](../lookup/lookup.md) · [pick-list](../pick-list/pick-list.md) · [index](../index.md)
