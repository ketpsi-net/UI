# latin-form-data.ts
[Source](../../src/internal/latin-form-data.ts) · Package: @ketpsi-net/ui (internal)

## Purpose
`submitLatinDigits(control, signal, text?)` keeps the submitted text of a control in Latin digits while the control shows local ones (Persian in a Persian page). Used by `kp-number` ([number](../number/number.md)), `kp-date` ([date](../date/date.md)), `kp-time` ([time](../time/time.md)) and the plain text controls of `kp-field` ([local-digits](../field/local-digits.md)).

## How it works
A `formdata` listener on `document` (capture) runs when a form builds its `FormData`, for a native submit or `new FormData(form)`. If the event's form is the control's form at that moment, and the control has a name and is not disabled, it sets the entry to `toLatinDigits(control.value)`, or to what `text()` returns when given (`kp-time` gives its full `HH:mm`, so a typed `930` is submitted as `09:30`). When `signal` aborts the listener is removed.

## Decisions and why
- **On `document`, with the form looked up then.** A control moved to another form, or a form created around it later (Angular), is still covered.
- **Only the digits change.** The text stays what it was before digits followed the locale (`1,250,000`, `1403/05/12`), so servers that read native submits see no difference.

## Pitfalls
- `FormData.set` keeps one entry per name: several controls with the same name lose all but the last.
- jsdom doesn't fire `formdata`, so unit tests can't cover it; browsers do.

## Related
[local-digits](../field/local-digits.md) · [digits](../../../core/doc/text/digits.md) · [index](../index.md)
