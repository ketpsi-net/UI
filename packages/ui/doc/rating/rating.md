# rating.ts / rating.css
[Source](../../src/rating/rating.ts) · [Styles](../../src/rating/rating.css) · Package: @ketpsi-net/ui

## Purpose
`kp-rating` shows a row of stars over a native radio group: the chosen star and every star before it are filled, and hovering previews another value. It is for a score of 1 to `max`, in a form or as a read-only display.

```html
<!-- Short markup: the radios are generated -->
<fieldset kp-field kp-rating name="score" max="5" value="3" required>
  <legend>Score</legend>
</fieldset>

<!-- Read-only display, smaller -->
<div kp-rating name="avg" value="4" readonly size="sm" aria-label="Average score"></div>

<!-- Your own radios: nothing is generated -->
<fieldset kp-rating>
  <legend>Quality</legend>
  <label><input type="radio" name="quality" value="1"></label>
  <label><input type="radio" name="quality" value="2"></label>
  <label><input type="radio" name="quality" value="3"></label>
</fieldset>
```

## Markup and attributes
The host is a `<fieldset>` (its `<legend>` names the group) or a `<div>` (it gets `role="radiogroup"`; name it with `aria-label`).

| Attribute | Meaning |
|---|---|
| `max` | Number of stars, default 5 (1 to 20). Rebuilds generated radios when it changes |
| `name` | The radios' `name` (and so the form key). A unique one is made up when missing, so the arrow keys still work |
| `value` | The star chosen at first (and the value a form reset goes back to). Changing it later chooses that star |
| `required` | A rating is needed: the localized `required` message goes on the first radio, and clicking the chosen star no longer clears it |
| `readonly` | Shows the value and changes nothing: no hover preview, click or keyboard choice |
| `disabled` | On a fieldset, disables every star natively; on a `div`, the behavior disables the radios |
| `size="sm"` | Smaller stars |

**Generated or written by you.** If the host has no radio inside, the behavior generates `max` labels, each holding one radio with the values `1..max` and the name `name`. If you write radios yourself (one `<label><input type="radio"></label>` per star, in order), nothing is generated and `max` is ignored; the star count is the number of radios. Generated radios are rebuilt on `max` only, so to change your own, change the markup.

**Accessible names.** A star radio with no text, no `aria-label` and no `aria-labelledby` gets the localized `ratingStar` text, such as "3 of 5", with the locale's digits (`formatText`). It follows locale changes.

## How it works
The group stays native: radios share a `name`, arrow keys move and choose, forms submit the value, `getFormValue` reads it as text (`{ score: '3' }`), and form reset goes back to the initial value.

`KpRating` (`hosts`: `fieldset`, `div`; observes `max`, `value`, `required`, `readonly`, `disabled`, `name`):
- `value`: the chosen star as a number, or `null`. Assigning sets the radios (compared as text; `null` or a value no star has clears). It fires no events, like assigning `checked`.
- `max`: the star count from the attribute, default 5.
- `inputs`: the star radios.
- **Clearing.** The radio that was checked before the current click is remembered (`#last`, kept up to date on `change`, from code via `observeProperty`, and after a reset). A click on it unchecks it and fires `input` and `change`. Delete or Backspace on a star does the same. Not when `required`.
- **Readonly.** The capture-phase `click` is cancelled, which makes the browser put the radio's previous state back; arrow keys, Space, Home and End are cancelled.
- **Validation:** `required` is checked on `input`, `change` (capture phase, so a `kp-field` on the same fieldset reads the right validity), on code-set `checked`, after a reset, when radios are added (a `MutationObserver`) and when the locale changes. The message is a custom error under the source `kp-rating` ([custom-error](../../../core/doc/forms/custom-error.md)).
- `disconnected()` clears the message and removes the `role` and `aria-label` it added.

## Styles
In `@layer kp.components`:
- **Layout:** the host is an inline flex row (also on a `kp-field` fieldset), with `--kp-space-1` between stars and its own height at the bottom of a grid cell.
- **Star:** each label is a square of `--kp-control-height * 0.6` (`--kp-control-height-sm` for `size="sm"`). Its `::before` is a star-shaped mask, so the color comes from a token.
- **Fill:** a star is filled (`--kp-color-warning`) when it is checked or a later star is (`:has(~ label > input:checked)`); an empty star is `--kp-color-outline`. A private `--_on` property (0 or 1) carries the state, and the color is mixed from it.
- **Preview:** while a star is hovered, the stars up to it are filled and the others are empty. Not on `readonly` or disabled ratings.
- **Inputs:** each radio covers its star but is invisible; its focus ring is drawn on the star.
- **States:** disabled is dimmed; with `:user-invalid` the empty stars turn `--kp-color-danger`; transitions are off with reduced motion.
- **RTL:** stars follow the document order, so the first star is on the right in right-to-left text and the fill runs the right way.

## Decisions and why
- **Native radios under the stars.** Keyboard, forms, `disabled` and screen readers come for free, like `kp-segmented`.
- **Short markup generates the radios**, because a rating is always the same `1..max` row; writing your own is possible for custom values or labels.
- **No new tokens.** The star uses `--kp-color-warning`, `--kp-color-outline` and the control heights, so every theme already supports it.
- **Clicking the chosen star clears it** (not when required), because radios cannot be unchecked by the user, and a rating is often optional.
- **No half stars.** One radio per whole value.

## Pitfalls
- Put the radios directly inside labels and the labels directly inside the host.
- Values are text in a form (`'3'`); `KpRating.value` and the Angular accessor give a number.
- Clearing fires `change` on the radio that was cleared; a browser may add its own `change` for the same click, so handlers should read the value, not count events.

## Related
[segmented](../segmented/segmented.md) · [choice](../choice/choice.md) · [field](../field/field.md) · Angular: [kp-rating-value-accessor](../../../angular/projects/ui-angular/doc/lib/kp-rating-value-accessor.md) · [index](../index.md)
