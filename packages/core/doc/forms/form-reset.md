# form-reset.ts
[Source](../../src/forms/form-reset.ts) · Package: @ketpsi-net/ui-core

## Purpose
Lets a behavior react to a form reset once the browser has put the default values back. A reset restores each control's default (the `value` attribute, the `selected` options) without going through the `value` setter and without firing `input` or `change`. A behavior that formats or mirrors the value (`kp-date`, `kp-number`, `kp-lookup`) would otherwise keep showing, or keep holding, the old value.

## How it works
`onFormReset(control, callback, signal)`:
- Listens for `reset` on the document in the capture phase. When the event's target is the control's form (`control.form`, looked up at that moment), it schedules `callback` with `setTimeout`.
- The callback is skipped if `signal` was aborted in the meantime. The listener is removed when `signal` aborts.

```ts
onFormReset(input, () => this.setValue(input.defaultValue), this.signal);
```

Used by `KpField` ([field](../../../ui/doc/field/field.md)), `KpDate` ([date](../../../ui/doc/date/date.md)), `KpNumber` ([number](../../../ui/doc/number/number.md)), `KpLookup` ([lookup](../../../ui/doc/lookup/lookup.md)) and `KpSlider` ([slider](../../../ui/doc/slider/slider.md)).

## Decisions and why
- **A task (`setTimeout`), not a microtask.** The `reset` event fires before the values change. For a reset started by a click, the browser runs microtasks between the event's listeners and the reset itself, so a microtask would still see the old values. A task runs after the reset in every case.
- **Listening on the document, matching `control.form` at reset time.** The control may join or change forms after the behavior attaches (a framework moving nodes), and a control outside a form at attach time is still covered once it is inside one.

## Pitfalls
- The callback runs one task after the reset, so code that reads a formatted value right after `form.reset()` in the same task still sees what the browser restored (for a date, the ISO text).
- `form.reset()` on a form that is not in the document still fires `reset` on it, but the capture listener on `document` doesn't see it.

## Related
- [custom-error](custom-error.md), [form-value](form-value.md)
- [observe-property](../dom/observe-property.md): the other way values change without events
