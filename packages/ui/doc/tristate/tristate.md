# tristate.ts
[Source](../../src/tristate/tristate.ts) · Package: @ketpsi/ui

## Purpose
`kp-tristate`: a checkbox with a third state, for yes / no / either filters (PrimeNG's `p-triStateCheckbox`). Search forms use it for filters such as "has changes" or "has attachments".

```html
<label><input type="checkbox" kp-checkbox kp-tristate name="hasChange"> آیتم ایجاد کرده</label>
```

## How it works
- `KpTriStateCheckbox`, `attribute = 'kp-tristate'`, `hosts = ['input']` (a checkbox), `observedAttributes = ['state']`. Exported with the type `KpTriState` (`boolean | null`).
- **States are the checkbox's own:** checked is `true`, unchecked is `false`, mixed (`indeterminate`, drawn as a dash by `kp-checkbox`) is `null`, "either".
- **Click or Space** goes either → yes → no → either. The browser flips `checked` before `click` handlers run; the behavior then sets `checked` and `indeterminate` for the next state, before the browser fires `input` and `change`, so `change` handlers read the new state.
- **`state`** property: reads and sets the state (no events). The **`state` attribute** (`true`, `false`, anything else for either) sets it from markup or a binding and is the starting state; without it, a `checked` box starts at `true` and others at either.
- **Form value:** a box with no `value` attribute gets the value `true`, so a checked box submits `name=true`. For `false`, a `formdata` listener (capture, on the document) adds `name=false` to its form's data; either submits nothing. A disabled box or one with no `name` adds nothing. `formValue` is the state, so `getFormValue` and the filter bar read `true`, `false` or `null` (either).
- **Form reset** goes back to the starting state ([form-reset](../../../core/doc/forms/form-reset.md)).
- `disconnected()` clears `indeterminate` and removes the `value` it set.

## Decisions and why
- **A native checkbox, not a custom widget.** Keyboard, focus, labels, `disabled` and screen readers work as for any checkbox, and the three states are announced as checked, not checked and mixed.
- **"Either" is the mixed state.** It is the state screen readers already have for "neither yes nor no", and an unchecked box keeps its usual meaning, "no".
- **`false` is submitted.** A filter has to tell "no" from "either"; a native unchecked box submits nothing, which would make them the same.

## Pitfalls
- The `formdata` event fires for a native submit and for `new FormData(form)` in browsers, but not in jsdom: tests fire it themselves.
- In Angular, bind it through `KpTriStateValueAccessor` ([kp-tristate-value-accessor](../../../angular/projects/ui-angular/doc/lib/kp-tristate-value-accessor.md)); Angular's own checkbox binding only knows `true` and `false`.

## Related
[choice](../choice/choice.md) · [form-reset](../../../core/doc/forms/form-reset.md) · [index](../index.md)
