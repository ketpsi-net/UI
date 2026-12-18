# choice.css
[Source (css)](../../src/choice/choice.css) · Package: @ketpsi-net/ui

## Purpose
CSS-only components on native inputs: `kp-checkbox`, `kp-switch`, `kp-radio`, and the groups `kp-radio-group` and `kp-checkbox-group`. There is no behavior class, so nothing is registered; the styles come with [styles](../styles.md). The native input keeps its checked state, keyboard use, form value and framework binding.

```html
<label><input type="checkbox" kp-checkbox name="active"> Active</label>
<label><input type="checkbox" kp-switch name="notify"> Notify me</label>

<fieldset kp-radio-group orientation="horizontal">
  <legend>Kind</legend>
  <label><input type="radio" kp-radio name="kind" value="cash"> Cash</label>
  <label><input type="radio" kp-radio name="kind" value="bank"> Bank</label>
</fieldset>
```

## How it works
All selectors are in `@layer kp.components` and wrapped in `:where()`.
- **Label:** a `<label>` that directly contains one of the inputs is an inline block with a minimum height of `--kp-control-height-sm`, its line centered in that height (`align-content: center`). The input is `vertical-align: middle` with `--kp-space-2` after it, so the box is centered on the middle of the text's x-height, where the letters are; dimmed with `--kp-state-disabled-opacity` when the input is disabled.
- **Common input:** `appearance: none`, 2px border in `--kp-color-on-surface-variant`, focus ring from the `--kp-focus-ring-*` tokens, danger border on `:user-invalid`.
- **Checkbox:** 1.125rem box; a `::before` check mark (a `clip-path`) scales in when `:checked`; `:indeterminate` shows a bar.
- **Radio:** round; the `::before` dot scales in when checked.
- **Switch:** 2.25rem by 1.25rem pill. The thumb is a `::before` positioned with `inset-inline-start`; checked moves it to the inline end and uses the primary color.
- **Groups:** `fieldset[kp-radio-group]` and `fieldset[kp-checkbox-group]` are flex columns with no border or padding; `orientation="horizontal"` makes a wrapping row. The `legend` is styled like a field label, and in a horizontal group the legend, `[kp-hint]` and `[kp-error]` take a full row.

A group can also carry `kp-field` for the legend, hint and error ([field](../field/field.md)).

## Decisions and why
- **CSS only, no behavior.** A native checkbox or radio already does everything; styling `appearance: none` inputs avoids any JavaScript and keeps framework bindings unchanged.
- **The switch thumb moves with `inset-inline-start`.** Logical properties make the thumb follow RTL without extra rules ([roadmap](../../../../docs/roadmap.md)).
- **Inline layout, not flex.** A flex row centers the box on the line box, which most fonts fill unevenly (Persian fonts sit low in it), so the box looked about 2 px off the text. `vertical-align: middle` uses the font's own x-height. A label that wraps continues under the box.
- **Arabic-script text gets the box `0.05em` lower.** Persian, Arabic and Urdu letters (`:lang(fa)`, `ar`, `ur`, `ps`, `ckb`, `ku`) sit on the baseline with little above the x-height, so they are lower than the x-height middle; `translate` moves the box to them without changing the layout. Each language is its own `:lang()` because Chrome rejects a list inside one `:lang()`.
- **Inputs are wrapped in a `<label>`.** The label is the click target and the accessible name; no `for`/`id` pairing is needed.
- **Groups are `<fieldset>` elements.** The native fieldset/legend gives assistive technology the group name.

## Pitfalls
- The label rule uses `:has()` and needs a browser that supports it.
- The selectors match a label whose **direct child** is the input; an input nested deeper in the label loses the row layout.
- `kp-field` on a group manages the first control for the error state ([field](../field/field.md)).
- Nothing registers `kp-checkbox`, `kp-switch` or `kp-radio` attributes, so `hosts` is not checked: they work on any `input`, though only checkbox and radio types are designed for them.

For a few options shown as joined buttons (a view switch, a filter, a toggle button), use [kp-segmented](../segmented/segmented.md) on the same native inputs.

## Related
[field](../field/field.md) · [styles](../styles.md) · [index](../index.md)
