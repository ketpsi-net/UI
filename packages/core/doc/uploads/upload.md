# upload.ts
[Source](../../src/uploads/upload.ts) · Package: @ketpsi-net/ui-core

## Purpose
The uploader registry. An uploader describes where the files of a file field go and how an uploaded file is deleted. An app registers it once under a name, and every `<input type="file" kp-file upload="name">` uses it ([file component](../../../ui/doc/file/file.md)). The field's value is then the reference the server returned for each file, not the file.

```ts
KetPsiUI.uploader('documents', defineUploader({
  async upload(file, { signal, progress }) {
    const saved = await send('/api/files', file, { signal, onProgress: progress }); // an XHR wrapper: fetch has no upload progress
    return { id: saved.id, name: saved.fileName, size: saved.length };
  },
  remove: (reference, { signal }) => fetch(`/api/files/${reference}`, { method: 'DELETE', signal }).then(() => {}),
}));
```

## How it works
- `KpUploaderDefinition`:
  - `upload(file, { signal, progress })`: sends one file; resolves with its reference (a string) or a `KpUploadedFile` `{ id, name?, size? }`. `signal` aborts when the user cancels or removes the file during the upload, on a form reset, and when the field goes away. `progress(fraction)` takes 0 to 1 (values outside are clamped); without calls the chip shows an indeterminate bar. A rejection (or a synchronous throw) is a failed upload; its `message` is shown on the chip. An answer that arrives after an abort is ignored.
  - `remove?(reference, { signal })`: deletes an uploaded file on the server when the user removes its chip. Optional: without it a removed file is only forgotten. The signal aborts when the field goes away before the call finishes. A rejection is logged with `console.warn`; the chip is already gone.
- `defineUploader(definition)`: identity helper for typing.
- `registerUploader(name, definition)` stores it in a module `Map`; a name registered again replaces the definition (uploads already running keep the one they started with). `getUploader(name)` reads it. `KetPsiUI.uploader(name, definition)` ([ketpsi-ui](../plugins/ketpsi-ui.md)) and Angular's `provideKetPsiUi({ uploaders })` call `registerUploader`.
- `onUploaderRegistered(name, listener, signal)`: calls `listener` every time an uploader is registered under `name`, until `signal` aborts (a private `EventTarget`, as for lookups and masks). Files chosen before the uploader was registered start then.
- `KpUploadedFile`, `KpUploadContext`, `KpUploadRemoveContext`: the types of the objects above.

## Pitfalls
- `remove` is called only when the user removes an uploaded file (the chip's button, or `remove(reference)` on the behavior). Replacing the file of a single field, `clear()`, `setFiles()`, a form reset and `setValue()` do not call it: they may be showing a saved record's reference, and deleting it before the record is saved would lose data.
- `fetch` reports no upload progress. Use `XMLHttpRequest` (`xhr.upload.onprogress`) when a determinate bar is wanted.

## Related
- [file](../../../ui/doc/file/file.md): the component that uses it.
- [lookup](../lookups/lookup.md), [mask](../masks/mask.md): registries of the same shape.
