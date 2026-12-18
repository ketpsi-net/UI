# file.ts / file.css / file.html

## Purpose
`kp-file` on `<input type="file">` turns the browser's file input into a field-style box: a choose button, a placeholder, and the chosen files as chips with their size and a remove button. Files can also be dropped on the box. It checks the files against `accept`, `max-size` and `max-files` and reports a localized error through the field, like any other validation message. The native input stays the control, so the label, focus, keyboard, `required`, form submission and `FormData` work as usual. By default the app sends the files itself; with `upload="name"` the component uploads each file at once through a registered uploader ([upload](../../../core/doc/uploads/upload.md)) and the field's value is the references the server returned (see [Upload](#upload)).

```html
<div kp-field>
  <label>Receipt</label>
  <input type="file" kp-file name="receipt" accept="image/*,.pdf" max-size="5MB" preview required>
</div>

<div kp-field>
  <label>Attachments</label>
  <input type="file" kp-file name="attachments" multiple max-files="5" accept=".pdf,.xlsx">
</div>
```

```ts
const input = form.elements.namedItem('receipt') as HTMLInputElement;
const file = getBehavior(input, KpFile)!.formValue; // File | null; File[] with multiple
const data = new FormData(form);                    // the files are in it, as for a plain file input
```

```html
<div kp-field>
  <label>Attachments</label>
  <input type="file" kp-file upload="documents" name="attachments" multiple max-files="5">
</div>
```

```ts
KetPsiUI.uploader('documents', defineUploader({ upload: (file, { signal, progress }) => send(file, signal, progress), remove: ref => deleteFile(ref) }));
getBehavior(input, KpFile)!.setValue(['ref-1', { id: 'ref-2', name: 'Invoice.pdf', size: 1536 }]); // a saved record
```

## How it works
Behavior (`KpFile`): `attribute = 'kp-file'`, `hosts = ['input']`, `observedAttributes = ['accept', 'max-size', 'max-files', 'multiple', 'preview', 'disabled', 'upload']`. It implements `KpFormValueProvider` ([form-value](../../../core/doc/forms/form-value.md)).

1. `connected()` warns when the input isn't `type="file"`, inserts the template (`file.html`) after the input and sets `data-kp-enhanced` on the input. The CSS then hides the input the way an enhanced lookup's select is hidden: out of sight, still focusable and in the form.
   - The template is `<div kp-file-box>` holding `<span kp-file-choose>` (the choose button's look, `aria-hidden`), `<span kp-file-placeholder>` (`aria-hidden`) and `<ul kp-file-list>`.
2. A click on the box, except on a remove button, calls `open()`: `showPicker()` where the browser has it, otherwise `click()`. A click on the field's label opens the dialog natively (`for`).
3. A choice in the dialog: listeners for `input` and `change` on the input (capture, so the list is final before kp-field or a framework reads it) read `input.files`.
   - Without `multiple` the choice replaces the file.
   - With `multiple` it is added to the list; a file already there (same name, size and modification time) is not added twice.
   - The two events of one choice are handled once: the second sees the same files.
4. Dropping files on the box:
   - `dragenter`/`dragover` with `Files` in `dataTransfer.types`: `preventDefault()` (which allows the drop), `dropEffect = 'copy'`, and `data-dragover` on the box.
   - `dragleave` to outside the box removes `data-dragover`.
   - `drop`: `preventDefault()` (the browser would open the file), then the files are taken like a choice: the first one only without `multiple`.
   - Nothing happens while the input is disabled.
5. Every change of the list goes through `#set(files, notify)`:
   - It writes the list into `input.files` through a `DataTransfer`, so the form submits exactly the files shown and `required` sees them. Where `DataTransfer` is missing (jsdom) the input keeps its own list.
   - It renders the box.
   - With `notify` (drop, remove, `setFiles`, `clear`), it fires `input` and `change` on the input, as a choice in the dialog would.
6. `#render()`:
   - Sets the localized texts: `chooseFile` or `chooseFiles`, `dropFile` or `dropFiles`.
   - Hides the placeholder once there are files, and sets `data-has-files` and `data-disabled` on the box.
   - Draws one `<li kp-file-item>` per file:
     - an `<img kp-file-thumbnail>` for an image when `preview` is set (an object URL, revoked when the file leaves the list or the behavior disconnects);
     - `<span kp-file-name>` (with a `title` for long names) and `<span kp-file-size>` (`formatFileSize`);
     - `<button kp-file-remove>` with the `aria-label` `removeFile`, disabled while the input is.
7. Checks, after each render, through `setCustomError(input, 'kp-file', …)` ([custom-error](../../../core/doc/forms/custom-error.md)), the first problem found:
   - a file that doesn't match `accept` (`fileTypeNotAllowed`);
   - a file larger than `max-size` (`fileTooLarge`, with the limit written by `formatFileSize`);
   - more than `max-files` files with `multiple` (`tooManyFiles`).
   A file with a type or size problem stays in the list with `data-invalid`, so the user sees which one to remove. [kp-field](../field/field.md) shows the message once the field is touched (after a choice, a `change`).
8. `input.value = ''` (the only value code may set) and a form reset empty the native list without an event: `observeProperty` and `onFormReset` ([form-reset](../../../core/doc/forms/form-reset.md)) read the input's list again. A locale change renders again.
9. `attributeChanged()`: when `multiple` is removed and there are several files, only the first stays (and `change` fires); otherwise it renders again.
10. `disconnected()` removes the box and the object URLs, removes `data-kp-enhanced` and clears its custom error.

Public API:
- `files`: the chosen files, in the order they were added. With `upload`, the files of the chips that came from a choice.
- `formValue`: the `File` or `null`; with `multiple`, a copy of the array. With `upload`: the reference string or `null`; with `multiple`, a `string[]` (only uploaded files).
- `uploader`: the `upload` name, or `null`. `uploading`, `failed`: whether an upload is running / failed (with `upload`).
- `setValue(value)`: with `upload`, shows references as uploaded chips (see [Upload](#upload)); fires no events, like the other `setValue` methods.
- `retry()`: with `upload`, tries the failed uploads again.
- `maxSize`: `max-size` in bytes, or `null`.
- `setFiles(files)`, `remove(file)`, `clear()`: change the list and fire `input` and `change`. Without `multiple`, `setFiles` keeps the first file. With `upload`, `remove` also takes a reference string.
- `open()`: opens the file dialog. Browsers allow it only during a user gesture, as for the native input.

Helpers, also exported:
- `parseSize(text)`: bytes, or a number with `B`, `KB`, `MB` or `GB` (case and spaces ignored; 1 KB = 1024 bytes). `null` if absent or unreadable.
- `formatFileSize(bytes, locale?, digits?)`: bytes, kB, MB or GB with at most one decimal, through `Intl.NumberFormat` with the locale's code and `digits` as its numbering system (default the locale's; the file input passes `digitsFor(input)`), so `۱٫۵ مگابایت` in Persian.
- `accepts(accept, file)`: whether a file matches an `accept` list. `.ext` compares the end of the name, `type/*` the start of the MIME type, anything else the whole MIME type; case is ignored and an empty list accepts anything.

## Attributes and states
| Attribute | On | Effect |
|---|---|---|
| `kp-file` | `<input type="file">` | Activates the behavior |
| `accept` | input | Native: filters the dialog. Also checked here, for dropped files and files chosen with "All files" |
| `max-size` | input | Largest file: bytes, or with `KB`, `MB`, `GB` |
| `multiple` | input | Native: several files. Choices and drops add to the list |
| `max-files` | input | With `multiple`: the most files allowed |
| `preview` | input | Images show a thumbnail in their chip |
| `upload` | input | The name of the uploader ([upload](../../../core/doc/uploads/upload.md)): files are sent at once and the value is their references |
| `disabled`, `required` | input | Native. Disabled: no dialog, no drop, no remove buttons |
| `data-kp-enhanced` | input | Set while the box is shown; the input is hidden by CSS |
| `data-has-files`, `data-disabled`, `data-dragover` | `[kp-file-box]` | Files chosen; input disabled; files dragged over the box |
| `data-invalid` | `[kp-file-item]` | The file breaks `accept` or `max-size`, or (with `upload`) its upload failed |
| `data-status` | `[kp-file-item]` | With `upload`: `uploading`, `done`, `failed`, or `invalid` (not sent: breaks a check) |

Texts used: `chooseFile`, `chooseFiles`, `dropFile`, `dropFiles`, `removeFile` (`{name}`), `fileTypeNotAllowed` (`{name}`), `fileTooLarge` (`{name}`, `{max}`), `tooManyFiles` (`{max}`); with `upload` also `uploadWaiting`, `uploadFailed`, `retryUpload` (`{name}`), `cancelUpload` (`{name}`), `fileUploaded` (`{name}`) ([locale](../../../core/doc/locale/locale.md)).

## Upload
`upload="name"` makes the field send its files. Without the attribute nothing below applies and the field works as described above.

1. **Start.** A chosen or dropped file is checked against `accept`, `max-size` and `max-files` as before. A file that passes starts uploading at once with `getUploader(name)` ([upload](../../../core/doc/uploads/upload.md)). A file that fails a check stays as a marked chip (`data-status="invalid"`, the same error as before) and is never sent; so is every file past `max-files`. Without `multiple`, a new choice replaces the file and aborts its upload. If the uploader isn't registered yet the chips show as uploading and start when it is (one `console.warn`).
2. **Chip states** (`data-status` on `<li kp-file-item>`):
   - `uploading`: a `<progress kp-progress kp-file-progress>` named by the file name: determinate after `progress(fraction)` calls (updated in place, without redrawing the list), otherwise indeterminate. The button is named `cancelUpload` and aborts the upload and removes the chip.
   - `done`: a check, then the name and size (`name` / `size` from the uploader's result, else the file's own). The button removes the chip and calls the uploader's `remove(reference)` if it has one.
   - `failed`: the danger look, `<span kp-file-error>` with the rejection's message (or `uploadFailed`), a `<button kp-file-retry>` (`retryUpload`) and the remove button. Retry starts the same file again.
   - `invalid`: as above, not sent.
3. **Validity.** The input's custom validity (source `kp-file`) is, in order: a type or size problem, the `max-files` problem, `uploadFailed` while a chip failed, `uploadWaiting` while one uploads. So the form can't be submitted half-done (`kp-form`, native validation), and kp-field shows it like any error. `input` fires when the state changes and `input` + `change` when the value changes (a file finished, was removed, was added by a drop), so listeners and kp-field re-check.
4. **Value.** `formValue` and `getFormValue` give the references of the uploaded files only: a string / `null`, or a `string[]` with `multiple`. `FormData` gets the same: the field's `formdata` listener (the browser fires `formdata` at the form while it builds the data, for a submit, `new FormData(form)` and `fetch`) deletes the input's own entry, the raw files, and appends one entry per reference under the input's `name`. The input keeps its name and stays the focusable control for the label and the keyboard. A disabled or unnamed input adds nothing, as natively. The native input still holds the chosen files (`required` works and counts references with an empty stand-in file); they are never submitted.
5. **From code.** `setValue(value)` takes a reference, an array of references, or objects `{ id, name?, size? }` (what the uploader returned, saved with the record) and shows them as `done` chips, replacing the list and aborting running uploads. `null` empties. It fires no events and never calls `remove`. Without `multiple` only the first is kept.
6. **Reset and teardown.** A form reset and `input.value = ''` abort running uploads and empty the list (no events, `remove` is not called). Disconnecting aborts running uploads. `clear()` and `setFiles()` abort without calling `remove`; only a user's remove (the button, `remove(file | reference)`) does.
7. **Announcements.** A visually hidden `<span kp-file-live aria-live="polite">` says `fileUploaded` when a file is done and "name: error" when one fails; the progress bars are native progressbars. After a state change redraws the chips, focus stays on the same chip's button (or goes to the input when its chip is gone).

## CSS
- The hidden input: absolutely positioned, 1px, `clip-path: inset(50%)`, `opacity: 0`, `pointer-events: none` (the same rules as an enhanced lookup's select).
- `[kp-file-box]`: a flex row that wraps, at least `--kp-control-height` high, with the field's border, radius and surface colors and a pointer cursor. Hover darkens the border, like the other boxes. Focus on the input (`input[kp-file]:focus-visible + [kp-file-box]`) or on a remove button inside (`:has(:focus-visible)`) shows the focus border and ring. A field with an error (`[kp-field][data-invalid] > [kp-file-box]`) gets the danger border. `data-dragover` makes the border dashed in the primary color on the primary container. Disabled: dimmed, `not-allowed` cursor.
- `[kp-file-choose]`: a small tonal button at the start of the box (primary container colors, small medium-weight text) with an upload arrow drawn by a mask.
- `[kp-file-placeholder]`: the rest of the line, muted and cut with an ellipsis.
- `[kp-file-item]`: a pill like a lookup's chip (surface variant, small text). With a thumbnail its start padding shrinks around the round 1.375rem image. An invalid file uses the danger container colors.
- `[kp-file-name]` is cut at 16rem with an ellipsis; `[kp-file-size]` is extra small and muted; `[kp-file-remove]` is a round × button with a hover tint and a focus ring.
- Upload: `[kp-file-progress]` is a 4.5rem bar inside the chip; a `done` chip gets a success-colored check before its content; `[kp-file-error]` is extra small and cut with an ellipsis; `[kp-file-retry]` is a round button like the remove button with a retry arrow; `[kp-file-live]` is visually hidden. All use logical properties and `--kp-*` tokens.
- The themes style the box with the same rules as a lookup's button (border colors, hover, focus, invalid). The Material theme always floats the label above it, because the box shows its own button and placeholder.

## Accessibility
- The native input is the control: it is labelled by the field's label, described by the hint and error (`aria-describedby`, set by kp-field), focusable, and opened with Enter or Space. Screen readers announce it as a file upload button.
- The choose button and the placeholder are only decoration (`aria-hidden`), so they aren't read twice.
- Each chosen file is a list item with its name and size, and a remove button named "Remove (file name)". The remove buttons are in the tab order after the input.
- An error appears like any field error: on the input (`aria-invalid`, its description) and in the field's bubble.

## Decisions and why
- **The native input stays the control.** It already does what a file picker must: the dialog with the `accept` filter, keyboard and screen reader support, `required`, and taking part in form submission and `FormData`. A button that only looks like one would have to copy all of that.
- **The box looks like the other field boxes.** A file input next to text boxes and lookups in a form has the same height, border, focus and error look, in every theme.
- **`files` is written back into the input.** After a drop, a remove or a second choice with `multiple`, the input holds exactly the files the box shows, so a plain `<form>` post, `new FormData(form)` and `required` all see the same list.
- **Choices add up with `multiple`.** The browser's dialog replaces the selection each time; users who pick files from two folders expect both sets. Removing one is a click on its chip.
- **Wrong files stay in the list, marked, instead of being dropped silently.** The user sees which file is wrong and why (the field's error), and removes it; a file that disappears without a word looks like a bug. The form stays invalid until then.
- **Sizes use 1024-byte units and `Intl` for writing.** `max-size="5MB"` means what people mean by 5 MB, and the size is written in the user's language and digits without new texts.
- **Uploading is the app's job, and the component can run it.** Without `upload` the component gives the app the files and the checks. With `upload` the app supplies only how one file is sent and deleted; starting, progress, retry, cancel and "don't submit half-done" are the same in every form of the app.
- **A registry, like lookups.** One uploader (endpoint, auth, headers) is shared by every field that names it, and an Angular app builds it with `inject(HttpClient)` in `provideKetPsiUi({ uploaders })`.
- **References come through the `formdata` event.** The input keeps its `name`, so `getFormValue` and the label work, while the form data carries references instead of files without hidden inputs to keep in sync.
- **`remove` only on the user's remove.** A reference set from code may belong to a saved record; replacing, clearing or resetting must not delete it on the server.

## Pitfalls
- `accept` is checked by name and MIME type as the browser reports them. A file renamed to `.pdf` passes; the server must still check the content.
- `open()` and a click on the box work only in a user gesture; calling `open()` from a timer or after an `await` is ignored by the browser.
- In an environment without `DataTransfer` (jsdom), `input.files` isn't updated by drops and removes; `files` and `formValue` are always right.
- An Angular form control bound to the input with the default value accessor gets the fake path; read `formValue` or the input's `files` instead.

- jsdom does not fire `formdata`, so a test that wants the references in `FormData` dispatches the event itself (see `file-upload.spec.ts`); `getFormValue` needs no event.
- With `upload`, an Angular control needs `KpFileValueAccessor` (`input[kp-file][upload]`); the default accessor would give the fake path.

## Related
- [field](../field/field.md): the label, hint and error around it; the error bubble points at the box.
- [busy](../busy/busy.md): `kp-busy` on the input runs the ring around the box, for example while the app uploads.
- [lookup](../lookup/lookup.md): the same hidden-control pattern and chip look.
- [custom-error](../../../core/doc/forms/custom-error.md), [form-value](../../../core/doc/forms/form-value.md), [form-reset](../../../core/doc/forms/form-reset.md).
