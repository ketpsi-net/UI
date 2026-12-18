# custom-error.ts
[Source](../../src/forms/custom-error.ts) · Package: @ketpsi-net/ui-core

## Purpose
Lets several parts set custom validity on one control without erasing each other. A control has a single custom validity message: `kp-number` and `kp-date` check their range, the Angular adapter shows validator errors, and an app may set a server error. With plain `setCustomValidity`, the next part that finds no error writes `''` and removes everyone else's.

## How it works
- `KpValidatable`: anything with `setCustomValidity(message)`.
- `setCustomError(control, source, message)`: stores the message under `source` in a `WeakMap` keyed by the control, then calls `setCustomValidity` with the first non-empty message, in the order the sources first wrote. `''` clears that source only; it keeps its place in the order.
- A control no source has written to yet: `setCustomError(control, source, '')` just calls `setCustomValidity('')`, like before.
- `getCustomError(control, source)`: the message a source set, or `''`.

| Source | Set by |
|---|---|
| `kp-number` | `KpNumber` range check ([number](../../../ui/doc/number/number.md)) |
| `kp-date` | `KpDate` date and range check ([date](../../../ui/doc/date/date.md)) |
| `angular` | `KpFieldValidation` in `@ketpsi-net/ui-angular` |

```ts
setCustomError(input, 'server', 'This code already exists');
setCustomError(input, 'server', ''); // cleared; a kp-number range error, if any, still shows
```

## Decisions and why
- **First source wins, not the last.** A component's own check (bad date, out of range) writes first, at connect, so its message comes before a framework's general one.
- **A `WeakMap`, not attributes.** Nothing is added to the element, and a removed control frees its messages.

## Pitfalls
- A direct `setCustomValidity(...)` call bypasses the sources: the next `setCustomError` overwrites it. Use `setCustomError` with a source of your own.
- Like `setCustomValidity`, it doesn't re-validate `kp-field`; call its `validate()` or wait for the next user event.

## Related
[form-value](form-value.md) · [field](../../../ui/doc/field/field.md) · Back to the [core docs](../README.md)
