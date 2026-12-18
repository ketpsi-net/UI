# adornments.ts (and the adornment part of field.css)
[Source (ts)](../../src/field/adornments.ts) · [Source (css)](../../src/field/field.css) · Package: @ketpsi-net/ui

## Purpose
Text or buttons shown inside a `kp-field`'s box, before or after the value: a currency unit after an amount, a "#" before a number, a "..." button that opens a picker. `FieldAdornments` is created by [field](field.md) for each field that is not a `<fieldset>`; it is not exported.

```html
<div kp-field>
  <label>Amount</label>
  <input kp-number kp-suffix="ریال">
</div>
<div kp-field>
  <label>Related document</label>
  <span kp-prefix>#</span>
  <input name="doc">
  <button kp-suffix type="button" aria-label="Search"><span kp-icon="search"></span></button>
</div>
```

## How it works
Two ways to add a piece, per side (`prefix`, `suffix`):
- **Text on the control:** `kp-prefix="text"` or `kp-suffix="text"` on the input, select or textarea. The behavior creates a `<span kp-prefix|kp-suffix data-kp-generated>` before (prefix) or after (suffix) the control, sets its text, and adds its id to the control's `aria-describedby` (`ensureId`, `addIdReference`), so the text is read with the field. Changing the attribute updates the text; removing it (or emptying it) removes the span and its id from `aria-describedby`.
- **Elements:** any direct child of the field with `kp-prefix` or `kp-suffix` that is not itself an input, select or textarea, for example a button. The author supplies its accessible name.

Behavior:
- A `MutationObserver` watches the control's `kp-prefix` / `kp-suffix` attributes and the field's children (so pieces added or removed later, for example by a framework's `@if`, are noticed).
- The field gets `data-adorned` while it has at least one piece.
- A `ResizeObserver` (when available) measures each side: the sum of the pieces' widths plus their inline margins is written to `--_kp-prefix-size` and `--_kp-suffix-size` on the field (removed when a side is empty). The control's inline padding on a side with pieces is that size plus `--kp-space-1`, so the value starts just past the pieces; a side without pieces keeps `--kp-space-3`.
- `destroy()` (from the field's `disconnected()`) stops the observers, removes the generated spans, `data-adorned` and the size properties. It also takes their ids out of the control's `aria-describedby`.

### CSS
`@layer kp.components`, in `:where()`. A `data-adorned` field becomes a grid with columns `auto minmax(0, 1fr) auto` and `align-content: start` (a field stretched by a taller neighbor in its row keeps its rows packed at the top, so the pieces stay level with the box); every child except the [kp-busy](../busy/busy.md) ring (`[kp-busy-ring]`, which is positioned absolutely) spans all columns, and the control (and the lookup trigger) is placed on the control row (row 1, or row 2 when the field has a label) with the extra padding. Pieces sit in column 1 (prefix) or column 3 (suffix) on the same row, centered, above the control (`z-index: 1`), in `--kp-color-on-surface-variant`. Text pieces have `calc(--kp-space-3 - --kp-space-1)` padding on their outer side only (with the margin, the text starts where a value would) and none toward the value; they use `--kp-font-size-sm` and `pointer-events: none`, so a click reaches the control. A plain button piece (not `kp-button`) is a square borderless button as tall as the control minus `--kp-space-2`, with a hover tint and a focus ring. Pieces get the disabled opacity when the control is disabled.

## Decisions and why
- **Text can be written on the control.** `<input kp-suffix="ریال">` needs no extra markup; the behavior creates the span. It is added to `aria-describedby` because the text (a unit) belongs to the value (code comment).
- **Buttons are author elements, direct children of the field.** The control stays a native element and the author owns the button's label and click handler ("..." picker example).
- **The pieces are measured, not given a fixed width.** Unit text or buttons vary in width and in language; the control's padding follows (`--_kp-prefix-size`, `--_kp-suffix-size`) so the value never runs under a piece.
- **A grid with the pieces on the control's row.** Pieces are placed over the box and aligned to the inline start and end, so they follow RTL with no physical properties.
- **Text pieces ignore the pointer.** A click on the text focuses the control under it.
- **Not for fieldsets.** A fieldset group has several controls and no single box (the code skips `HTMLFieldSetElement`).

## Pitfalls
- Only direct children of the field count as pieces; a button nested deeper is not an adornment.
- The prefix or suffix text is read as a description, after the label; it is not part of the control's name or value.
- With no `ResizeObserver` (old test environments) sizes are measured only on change of the pieces or attributes, not on later resizes.
- The generated span is created once per side; the control must exist when the field connects (the same limit as [field](field.md)).
- `select:not([data-kp-enhanced])` is padded, but an enhanced lookup is padded through its trigger button instead.

## Related
[field](field.md) · [icon](../icon/icon.md) · [lookup](../lookup/lookup.md) · [ids](../../../core/doc/dom/ids.md) · [index](../index.md)
