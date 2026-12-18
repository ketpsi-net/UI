# kp-file-value-accessor.ts
[Source](../../src/lib/kp-file-value-accessor.ts) · Package: @ketpsi-net/ui-angular

## Purpose
`KpFileValueAccessor` binds `formControlName`, `formControl` and `ngModel` to a `kp-file` input that uploads (`upload="name"`, [file](../../../../../ui/doc/file/file.md)). The control holds the file **references** the server returned: a `string` or `null`, and a `string[]` with `multiple`. It is a value accessor and a validator. It is **not** part of `KpForms` yet (add it to that array to get it with the rest).

```html
<div kp-field>
  <label>Attachments</label>
  <input type="file" kp-file upload="documents" formControlName="attachments" multiple>
</div>
```

## How it works
- **Selector:** `input[kp-file][upload]` with `formControlName`, `formControl` or `ngModel`. Angular prefers it over its default accessor.
- **`writeValue(value)`** calls the behavior's `setValue` (a reference, an array of references, or `{ id, name?, size? }` objects), so a saved record shows uploaded chips. It attaches the behavior first with `upgrade`. A reset or `setValue(null)` empties the list and aborts running uploads.
- **Changes:** on the input's `change`, which the behavior fires when a file finishes, is removed or is dropped, the control gets `formValue` (only uploaded files: while one uploads, the control still holds the others).
- **Validation (`NG_VALIDATORS`):** `{ upload: 'Wait for the upload to finish' }` while a file uploads and `{ upload: 'An upload failed' }` after a failure (localized), re-checked on the input's `input` event, so `form.valid` is false until every upload is done. With `KpFieldValidation` the message also shows in the surrounding `kp-field`.
- **Touched:** when focus leaves the hidden input and the box after it.
- **`setDisabledState`** sets the input's `disabled`.
- Uploaders are registered by name: `provideKetPsiUi({ uploaders: { documents: () => defineUploader({ … }) } })` ([provide-ketpsi-ui](provide-ketpsi-ui.md)) or `KetPsiUI.uploader(name, …)`.

## Decisions and why
- **A validator in the same directive.** The native custom validity that `kp-file` sets is invisible to Angular, so without it a reactive form would be valid while a file is still uploading.

## Related
[kp-forms](kp-forms.md) · [kp-tags-value-accessor](kp-tags-value-accessor.md) · [Package README](../README.md)
