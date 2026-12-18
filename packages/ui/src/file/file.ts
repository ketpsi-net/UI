import {
  digitsFor,
  formatText,
  getLocale,
  getUploader,
  KpBehavior,
  type KpDigits,
  type KpFormValueProvider,
  type KpLocale,
  type KpUploadedFile,
  observeProperty,
  onFormReset,
  onLocaleChange,
  onUploaderRegistered,
  renderTemplate,
  setCustomError,
} from '@ketpsi-net/ui-core';
import template from './file.html?raw';

const KB = 1024;
const MB = KB * 1024;
const GB = MB * 1024;

/**
 * `<input type="file" kp-file>`: a file picker in a field-style box. The native input stays the control (focus,
 * keyboard, label, `required`, form submission and `FormData` all work as usual) and is hidden; the box after it
 * shows a choose button and the chosen files as chips with a remove button, and accepts files dropped on it.
 *
 * - `accept` (native): allowed types, such as `image/*,.pdf`. Also checked for dropped files and files chosen with
 *   "All files" in the dialog: a file that doesn't match stays in the list, marked, with a localized error.
 * - `max-size`: the largest file, in bytes or with a unit (`500KB`, `5MB`, `1GB`; 1 KB = 1024 bytes).
 * - `multiple` (native): several files. Each choice adds to the list instead of replacing it. `max-files` limits
 *   how many.
 * - `preview`: images show a small thumbnail in their chip.
 * - `files`: the chosen files; `formValue` is a `File` (or `null`), or a `File[]` with `multiple`.
 * - `upload="name"`: each file that passes the checks is sent at once with the uploader registered under that name
 *   (`KetPsiUI.uploader`). The chips show progress, a failed upload with Retry, and Remove / Cancel. The field is
 *   invalid until every upload is done, and `formValue` (and `FormData`) hold the references the server returned
 *   instead of the files: a string, or with `multiple` a `string[]`; `null` when empty.
 *
 * ```html
 * <div kp-field>
 *   <label>Receipt</label>
 *   <input type="file" kp-file name="receipt" accept="image/*,.pdf" max-size="5MB" preview required>
 * </div>
 * ```
 */
export class KpFile extends KpBehavior<HTMLInputElement> implements KpFormValueProvider {
  static readonly attribute = 'kp-file';
  static readonly hosts = ['input'];
  static readonly observedAttributes = ['accept', 'max-size', 'max-files', 'multiple', 'preview', 'disabled', 'upload'];

  #files: File[] = [];
  #box: HTMLElement | undefined;
  #choose: HTMLElement | undefined;
  #placeholder: HTMLElement | undefined;
  #list: HTMLUListElement | undefined;
  /** Object URLs of the image thumbnails, revoked when their file leaves the list. */
  readonly #thumbnails = new Map<File, string>();
  /** True while this behavior writes `files` or fires its own events, so it doesn't read them back as a new choice. */
  #syncing = false;
  /** With `upload`: the chips, instead of `#files`. */
  #entries: UploadEntry[] = [];
  #nextId = 0;
  #uploadMode = false;
  #live: HTMLElement | undefined;
  #uploaderWatch: AbortController | undefined;
  #warnedNoUploader = false;

  /** The chosen files, in the order they were added. With `upload`, the files of the chips that came from a choice. */
  get files(): readonly File[] {
    return this.#localFiles();
  }

  /**
   * The chosen `File` or `null`; with `multiple`, the array of files. With `upload`, the references of the files
   * that are uploaded: a string or `null`, or with `multiple` a `string[]`.
   */
  get formValue(): File | File[] | string | string[] | null {
    if (this.#upload !== null) {
      const references = this.#references();
      return this.host.multiple ? references : (references[0] ?? null);
    }
    return this.host.multiple ? [...this.#files] : (this.#files[0] ?? null);
  }

  /** The name of the uploader, from `upload`, or `null` when the files are not uploaded here. */
  get uploader(): string | null {
    return this.#upload;
  }

  /** True while a file is being uploaded (with `upload`). */
  get uploading(): boolean {
    return this.#entries.some(entry => entry.status === 'uploading');
  }

  /** True when an upload failed and is still in the list (with `upload`). */
  get failed(): boolean {
    return this.#entries.some(entry => entry.status === 'failed');
  }

  /** The largest allowed file in bytes, from `max-size`, or `null`. */
  get maxSize(): number | null {
    return parseSize(this.host.getAttribute('max-size'));
  }

  /** Replaces the chosen files. Fires `input` and `change`, like a choice by the user. */
  setFiles(files: Iterable<File>): void {
    const list = [...files];
    if (this.#upload !== null) {
      this.#dropEntries(this.#entries);
      this.#entries = [];
      this.#addFiles(list, 'value');
      return;
    }
    this.#set(this.host.multiple ? list : list.slice(0, 1), true);
  }

  /**
   * Removes one file. Fires `input` and `change`. With `upload`, `target` can also be a reference; a file that is
   * uploading is cancelled, and an uploaded one is deleted on the server by the uploader's `remove`, if it has one.
   */
  remove(target: File | string): void {
    if (this.#upload !== null) {
      const entry = this.#entries.find(item => (typeof target === 'string' ? item.reference === target : item.file === target));
      if (entry) this.#removeEntry(entry, true);
      return;
    }
    if (typeof target === 'string') return;
    this.#set(
      this.#files.filter(item => item !== target),
      true,
    );
  }

  /** Removes every file. Fires `input` and `change`. With `upload`, running uploads are cancelled; `remove` is not called. */
  clear(): void {
    if (this.#upload !== null) {
      this.#dropEntries(this.#entries);
      this.#entries = [];
      this.#commit('value');
      return;
    }
    this.#set([], true);
  }

  /**
   * With `upload`: shows references the server already holds (a record being edited) as uploaded chips, replacing
   * the list and cancelling running uploads. An item is a reference, or an object with the reference and the `name`
   * and `size` to show. Fires no events, like the other `setValue` methods.
   */
  setValue(value: string | KpUploadedFile | readonly (string | KpUploadedFile)[] | null | undefined): void {
    if (this.#upload === null) {
      console.warn('KetPsi.UI: [kp-file] setValue needs the upload attribute.', this.host);
      return;
    }
    const list: (string | KpUploadedFile)[] =
      value === null || value === undefined ? [] : typeof value === 'string' || !Array.isArray(value) ? [value as string | KpUploadedFile] : [...(value as readonly (string | KpUploadedFile)[])];
    this.#dropEntries(this.#entries);
    this.#entries = list.slice(0, this.host.multiple ? undefined : 1).map(item => {
      const details = typeof item === 'string' ? { id: item } : item;
      const entry = this.#newEntry(undefined, details.name ?? details.id, details.size);
      entry.status = 'done';
      entry.reference = details.id;
      return entry;
    });
    this.#commit('none');
  }

  /** With `upload`: tries the failed uploads again. */
  retry(): void {
    const failed = this.#entries.filter(entry => entry.status === 'failed');
    if (failed.length === 0) return;
    for (const entry of failed) {
      entry.status = 'uploading';
      entry.error = '';
      entry.fraction = null;
    }
    this.#commit('state');
    for (const entry of failed) this.#start(entry);
  }

  /** Opens the browser's file dialog (needs a user gesture, as for the native input). */
  open(): void {
    if (this.host.disabled) return;
    const host = this.host as HTMLInputElement & { showPicker?: () => void };
    try {
      if (host.showPicker) host.showPicker();
      else host.click();
    } catch {
      host.click(); // showPicker refuses without a user gesture in some browsers; click() is the older way
    }
  }

  override connected(): void {
    const host = this.host;
    if (host.type !== 'file') console.warn('KetPsi.UI: [kp-file] needs <input type="file">.', host);

    const fragment = renderTemplate(template);
    const find = <T extends Element>(selector: string) => fragment.querySelector(selector) as T;
    this.#box = find<HTMLElement>('[kp-file-box]');
    this.#choose = find<HTMLElement>('[kp-file-choose]');
    this.#placeholder = find<HTMLElement>('[kp-file-placeholder]');
    this.#list = find<HTMLUListElement>('[kp-file-list]');
    this.#live = find<HTMLElement>('[kp-file-live]');
    host.after(fragment);
    host.setAttribute('data-kp-enhanced', '');

    const options = { signal: this.signal };
    // Capture: the merged list is in `files` before other listeners (kp-field, a framework binding) read it.
    host.addEventListener('input', () => this.#readChoice(), { ...options, capture: true });
    host.addEventListener('change', () => this.#readChoice(), { ...options, capture: true });
    const box = this.#box;
    box.addEventListener(
      'click',
      event => {
        if (event.target instanceof Element && event.target.closest('[kp-file-remove]')) return;
        this.open();
      },
      options,
    );
    box.addEventListener('dragenter', event => this.#onDragOver(event), options);
    box.addEventListener('dragover', event => this.#onDragOver(event), options);
    box.addEventListener(
      'dragleave',
      event => {
        if (event.relatedTarget instanceof Node && box.contains(event.relatedTarget)) return;
        box.removeAttribute('data-dragover');
      },
      options,
    );
    box.addEventListener('drop', event => this.#onDrop(event), options);

    // `input.value = ''` (the only value code may set) and a form reset empty the native list without an event.
    // With `upload` they empty the chips too, and cancel what is uploading.
    observeProperty(
      host,
      'value',
      assigned => {
        if (this.#upload === null) this.#set([...(host.files ?? [])], false);
        else if (assigned === '') this.#resetUploads();
      },
      this.signal,
    );
    onFormReset(host, () => (this.#upload === null ? this.#set([...(host.files ?? [])], false) : this.#resetUploads()), this.signal);
    onLocaleChange(() => this.#render(), this.signal);
    // The form gets the references instead of the files (the input keeps its name, so `getFormValue` still finds it).
    document.addEventListener(
      'formdata',
      event => {
        if (this.#upload === null || host.disabled || host.name === '' || event.target !== host.form) return;
        (event as FormDataEvent).formData.delete(host.name);
        for (const reference of this.#references()) (event as FormDataEvent).formData.append(host.name, reference);
      },
      options,
    );

    this.#uploadMode = this.#upload !== null;
    this.#watchUploader();
    this.#files = this.#uploadMode ? [] : [...(host.files ?? [])];
    this.#render();
  }

  override attributeChanged(): void {
    if (!this.#box) return;
    const upload = this.#upload !== null;
    if (upload !== this.#uploadMode) {
      // Switching between the two modes starts from an empty list.
      this.#uploadMode = upload;
      this.#dropEntries(this.#entries);
      this.#entries = [];
      this.#files = [];
      writeFiles(this.host, []);
    }
    this.#watchUploader();
    if (upload) {
      if (!this.host.multiple && this.#entries.length > 1) {
        this.#dropEntries(this.#entries.slice(1));
        this.#entries = this.#entries.slice(0, 1);
        this.#commit('value');
      } else this.#render();
    } else if (!this.host.multiple && this.#files.length > 1) this.#set(this.#files.slice(0, 1), true);
    else this.#render();
  }

  override disconnected(): void {
    this.#dropEntries(this.#entries);
    this.#entries = [];
    this.#uploaderWatch?.abort();
    this.#box?.remove();
    this.#box = this.#choose = this.#placeholder = this.#list = this.#live = undefined;
    for (const url of this.#thumbnails.values()) URL.revokeObjectURL(url);
    this.#thumbnails.clear();
    this.host.removeAttribute('data-kp-enhanced');
    setCustomError(this.host, 'kp-file', '');
  }

  /** The user chose files in the dialog: replace the file, or with `multiple` add to the list. */
  #readChoice(): void {
    if (this.#syncing) return;
    const chosen = [...(this.host.files ?? [])];
    if (this.#upload !== null) {
      // After a choice the input holds the files we wrote back; only files we don't know yet are a new choice.
      const fresh = chosen.filter(file => !this.#entries.some(entry => entry.file === file || entry.placeholder === file));
      if (fresh.length > 0) this.#addFiles(fresh, 'none');
      return;
    }
    if (sameFiles(chosen, this.#files)) return; // `input` and `change` both come for one choice
    this.#set(this.host.multiple ? merge(this.#files, chosen) : chosen.slice(0, 1), false);
  }

  #onDragOver(event: DragEvent): void {
    if (this.host.disabled || !event.dataTransfer?.types.includes('Files')) return;
    event.preventDefault(); // allows the drop
    event.dataTransfer.dropEffect = 'copy';
    this.#box?.setAttribute('data-dragover', '');
  }

  #onDrop(event: DragEvent): void {
    this.#box?.removeAttribute('data-dragover');
    if (this.host.disabled || !event.dataTransfer?.files.length) return;
    event.preventDefault(); // the browser would open the file
    const dropped = [...event.dataTransfer.files];
    if (this.#upload !== null) {
      this.#addFiles(dropped, 'value');
      return;
    }
    this.#set(this.host.multiple ? merge(this.#files, dropped) : dropped.slice(0, 1), true);
  }

  /** Makes `files` the list: writes it to the native input, redraws, checks, and with `notify` fires the events. */
  #set(files: File[], notify: boolean): void {
    this.#files = files;
    this.#syncing = true;
    try {
      writeFiles(this.host, files);
      this.#render();
      if (notify) {
        this.host.dispatchEvent(new Event('input', { bubbles: true }));
        this.host.dispatchEvent(new Event('change', { bubbles: true }));
      }
    } finally {
      this.#syncing = false;
    }
  }

  #render(): void {
    const box = this.#box;
    const list = this.#list;
    if (!box || !list || !this.#choose || !this.#placeholder) return;
    const locale = getLocale();
    const { text } = locale;
    const multiple = this.host.multiple;
    this.#choose.textContent = multiple ? text.chooseFiles : text.chooseFile;
    this.#placeholder.textContent = multiple ? text.dropFiles : text.dropFile;
    const count = this.#count();
    this.#placeholder.hidden = count > 0;
    box.toggleAttribute('data-disabled', this.host.disabled);
    box.toggleAttribute('data-has-files', count > 0);

    const preview = this.host.hasAttribute('preview');
    const local = this.#localFiles();
    for (const [file, url] of this.#thumbnails) {
      if (preview && local.includes(file)) continue;
      URL.revokeObjectURL(url);
      this.#thumbnails.delete(file);
    }
    if (this.#upload !== null) {
      this.#renderUploads(locale);
      return;
    }

    const problems = this.#problems(locale);
    list.replaceChildren(
      ...this.#files.map(file => {
        const item = document.createElement('li');
        item.setAttribute('kp-file-item', '');
        item.toggleAttribute('data-invalid', problems.has(file));
        const thumbnail = preview ? this.#thumbnail(file) : undefined;
        if (thumbnail) {
          const image = document.createElement('img');
          image.setAttribute('kp-file-thumbnail', '');
          image.src = thumbnail;
          image.alt = '';
          item.append(image);
        }
        const name = document.createElement('span');
        name.setAttribute('kp-file-name', '');
        name.textContent = file.name;
        name.title = file.name;
        const size = document.createElement('span');
        size.setAttribute('kp-file-size', '');
        size.textContent = formatFileSize(file.size, locale, digitsFor(this.host));
        const remove = document.createElement('button');
        remove.type = 'button';
        remove.setAttribute('kp-file-remove', '');
        remove.setAttribute('aria-label', formatText(text.removeFile, { name: file.name }));
        remove.disabled = this.host.disabled;
        remove.addEventListener('click', () => this.remove(file));
        item.append(name, size, remove);
        return item;
      }),
    );

    setCustomError(this.host, 'kp-file', [...problems.values()][0] ?? this.#countProblem(locale));
  }

  /** The files that break `accept` or `max-size`, each with its message. */
  #problems(locale: KpLocale, files: readonly File[] = this.#localFiles()): Map<File, string> {
    const accept = this.host.accept;
    const maxSize = this.maxSize;
    const problems = new Map<File, string>();
    for (const file of files) {
      if (!accepts(accept, file)) problems.set(file, formatText(locale.text.fileTypeNotAllowed, { name: file.name }));
      else if (maxSize !== null && file.size > maxSize) {
        problems.set(file, formatText(locale.text.fileTooLarge, { name: file.name, max: formatFileSize(maxSize, locale, digitsFor(this.host)) }));
      }
    }
    return problems;
  }

  #countProblem(locale: KpLocale): string {
    const maxFiles = Number(this.host.getAttribute('max-files'));
    if (!this.host.multiple || !Number.isInteger(maxFiles) || maxFiles < 1 || this.#count() <= maxFiles) return '';
    return formatText(locale.text.tooManyFiles, { max: maxFiles });
  }

  // ---- Upload mode (`upload="name"`) ----

  /** The name of the uploader, or `null`. An empty `upload` attribute does not turn the mode on. */
  get #upload(): string | null {
    return this.host.getAttribute('upload') || null;
  }

  /** The files that came from a choice: `#files`, or with `upload` the files of the chips. */
  #localFiles(): File[] {
    return this.#upload !== null ? this.#entries.flatMap(entry => (entry.file ? [entry.file] : [])) : this.#files;
  }

  #count(): number {
    return this.#upload !== null ? this.#entries.length : this.#files.length;
  }

  #references(): string[] {
    return this.#entries.flatMap(entry => (entry.status === 'done' && entry.reference !== undefined ? [entry.reference] : []));
  }

  #newEntry(file: File | undefined, name: string, size: number | undefined): UploadEntry {
    return { id: this.#nextId++, file, placeholder: undefined, name, size, status: 'uploading', fraction: null, reference: undefined, error: '', controller: undefined, bar: undefined };
  }

  /** Listens for the uploader's registration, so files chosen before `.uploader(...)` ran start then. */
  #watchUploader(): void {
    this.#uploaderWatch?.abort();
    const name = this.#upload;
    if (name === null) return;
    const watch = (this.#uploaderWatch = new AbortController());
    onUploaderRegistered(
      name,
      () => {
        for (const entry of this.#entries) if (entry.status === 'uploading' && !entry.controller) this.#start(entry);
      },
      AbortSignal.any([this.signal, watch.signal]),
    );
  }

  /** New files from a choice or a drop: with `multiple` they join the list, otherwise they replace it. They start uploading at once. */
  #addFiles(files: readonly File[], events: UploadEvents): void {
    const multiple = this.host.multiple;
    let fresh: File[];
    if (multiple) {
      const key = (file: File) => `${file.name}\u0000${file.size}\u0000${file.lastModified}`;
      const seen = new Set(this.#entries.flatMap(entry => (entry.file ? [key(entry.file)] : [])));
      fresh = files.filter(file => !seen.has(key(file)) && seen.add(key(file)));
    } else {
      fresh = files.slice(0, 1);
      if (fresh.length > 0) {
        this.#dropEntries(this.#entries);
        this.#entries = [];
      }
    }
    if (fresh.length === 0) return;
    const locale = getLocale();
    const problems = this.#problems(locale, fresh);
    const maxFiles = Number(this.host.getAttribute('max-files'));
    const limit = multiple && Number.isInteger(maxFiles) && maxFiles >= 1 ? maxFiles : Infinity;
    const started: UploadEntry[] = [];
    for (const file of fresh) {
      const entry = this.#newEntry(file, file.name, file.size);
      if (problems.has(file) || this.#entries.length >= limit) entry.status = 'invalid';
      else started.push(entry);
      this.#entries.push(entry);
    }
    this.#commit(events);
    for (const entry of started) this.#start(entry);
  }

  /** Sends one file with the named uploader. Waits (shown as uploading) when that uploader isn't registered yet. */
  #start(entry: UploadEntry): void {
    const file = entry.file;
    const name = this.#upload;
    if (!file || name === null || entry.controller) return;
    const uploader = getUploader(name);
    if (!uploader) {
      if (!this.#warnedNoUploader) {
        this.#warnedNoUploader = true;
        console.warn(`KetPsi.UI: [kp-file] no uploader registered as "${name}"; files wait until it is.`, this.host);
      }
      return;
    }
    const controller = (entry.controller = new AbortController());
    const current = () => entry.controller === controller && !controller.signal.aborted;
    const progress = (fraction: number): void => {
      if (!current() || Number.isNaN(fraction)) return;
      entry.fraction = Math.min(1, Math.max(0, fraction));
      this.#updateBar(entry);
    };
    new Promise<string | KpUploadedFile>(resolve => resolve(uploader.upload(file, { signal: controller.signal, progress }))).then(
      result => {
        if (!current()) return;
        const details = typeof result === 'string' ? { id: result } : result;
        entry.controller = undefined;
        entry.status = 'done';
        entry.reference = details.id;
        if (details.name) entry.name = details.name;
        if (details.size !== undefined) entry.size = details.size;
        this.#commit('value');
        this.#announce(formatText(getLocale().text.fileUploaded, { name: entry.name }));
      },
      (error: unknown) => {
        if (!current()) return;
        entry.controller = undefined;
        entry.status = 'failed';
        entry.error = error instanceof Error ? error.message : typeof error === 'string' ? error : '';
        this.#commit('state');
        this.#announce(`${entry.name}: ${entry.error || getLocale().text.uploadFailed}`);
      },
    );
  }

  /** Cancels the uploads of entries that leave the list. Nothing is deleted on the server. */
  #dropEntries(entries: readonly UploadEntry[]): void {
    for (const entry of entries) {
      entry.controller?.abort();
      entry.controller = undefined;
    }
  }

  /** The user removes a chip: an upload in progress is cancelled, an uploaded file is deleted through the uploader. */
  #removeEntry(entry: UploadEntry, callRemove: boolean): void {
    const hadFocus = entry.item?.contains(document.activeElement) ?? false;
    this.#dropEntries([entry]);
    this.#entries = this.#entries.filter(item => item !== entry);
    if (callRemove && entry.status === 'done' && entry.reference !== undefined) {
      const name = this.#upload;
      const uploader = name === null ? undefined : getUploader(name);
      try {
        Promise.resolve(uploader?.remove?.(entry.reference, { signal: this.signal })).catch(error => console.warn('KetPsi.UI: [kp-file] remove failed.', error));
      } catch (error) {
        console.warn('KetPsi.UI: [kp-file] remove failed.', error);
      }
    }
    this.#commit('value');
    if (hadFocus) this.host.focus();
  }

  /** A form reset or `input.value = ''`: back to empty, running uploads cancelled, nothing deleted, no events. */
  #resetUploads(): void {
    this.#dropEntries(this.#entries);
    this.#entries = [];
    this.#commit('none');
  }

  /**
   * Puts the chips into the native input (so `required` sees them; a reference with no file gets an empty file of its
   * name), redraws, and fires events: `state` is `input` only (validity changed), `value` is `input` and `change`.
   */
  #commit(events: UploadEvents): void {
    this.#syncing = true;
    try {
      writeFiles(
        this.host,
        this.#entries.map(entry => entry.file ?? (entry.placeholder ??= new File([], entry.name))),
      );
      this.#render();
      if (events !== 'none') this.host.dispatchEvent(new Event('input', { bubbles: true }));
      if (events === 'value') this.host.dispatchEvent(new Event('change', { bubbles: true }));
    } finally {
      this.#syncing = false;
    }
  }

  #updateBar(entry: UploadEntry): void {
    if (!entry.bar) return;
    if (entry.fraction === null) entry.bar.removeAttribute('value');
    else entry.bar.value = entry.fraction;
  }

  /** Text for the polite live region, so a screen reader hears a finished or failed upload. */
  #announce(message: string): void {
    if (this.#live) this.#live.textContent = message;
  }

  #renderUploads(locale: KpLocale): void {
    const list = this.#list!;
    const { text } = locale;
    const preview = this.host.hasAttribute('preview');
    const active = document.activeElement;
    const focused = active instanceof Element && list.contains(active) ? this.#entries.find(entry => entry.item?.contains(active)) : undefined;
    const focusedWas = focused?.id;

    const problems = this.#problems(locale, this.#localFiles());
    list.replaceChildren(
      ...this.#entries.map(entry => {
        const item = document.createElement('li');
        entry.item = item;
        item.setAttribute('kp-file-item', '');
        item.dataset['status'] = entry.status;
        item.toggleAttribute('data-invalid', entry.status === 'failed' || entry.status === 'invalid' || (entry.file !== undefined && problems.has(entry.file)));
        const thumbnail = preview && entry.file ? this.#thumbnail(entry.file) : undefined;
        if (thumbnail) {
          const image = document.createElement('img');
          image.setAttribute('kp-file-thumbnail', '');
          image.src = thumbnail;
          image.alt = '';
          item.append(image);
        }
        const name = document.createElement('span');
        name.setAttribute('kp-file-name', '');
        name.textContent = entry.name;
        name.title = entry.name;
        item.append(name);

        entry.bar = undefined;
        if (entry.status === 'uploading') {
          const bar = document.createElement('progress');
          bar.setAttribute('kp-progress', '');
          bar.setAttribute('kp-file-progress', '');
          bar.max = 1;
          bar.setAttribute('aria-label', entry.name);
          entry.bar = bar;
          this.#updateBar(entry);
          item.append(bar);
        } else if (entry.size !== undefined) {
          const size = document.createElement('span');
          size.setAttribute('kp-file-size', '');
          size.textContent = formatFileSize(entry.size, locale, digitsFor(this.host));
          item.append(size);
        }
        if (entry.status === 'failed') {
          const error = document.createElement('span');
          error.setAttribute('kp-file-error', '');
          error.textContent = entry.error || text.uploadFailed;
          const retry = document.createElement('button');
          retry.type = 'button';
          retry.setAttribute('kp-file-retry', '');
          retry.setAttribute('aria-label', formatText(text.retryUpload, { name: entry.name }));
          retry.disabled = this.host.disabled;
          retry.addEventListener('click', () => {
            entry.status = 'uploading';
            entry.error = '';
            entry.fraction = null;
            this.#commit('state');
            this.#start(entry);
          });
          item.append(error, retry);
        }
        const remove = document.createElement('button');
        remove.type = 'button';
        remove.setAttribute('kp-file-remove', '');
        remove.setAttribute('aria-label', formatText(entry.status === 'uploading' ? text.cancelUpload : text.removeFile, { name: entry.name }));
        remove.disabled = this.host.disabled;
        remove.addEventListener('click', () => this.#removeEntry(entry, true));
        item.append(remove);
        return item;
      }),
    );

    if (focusedWas !== undefined) {
      const entry = this.#entries.find(item => item.id === focusedWas);
      const target = entry?.item?.querySelector<HTMLElement>('[kp-file-retry], [kp-file-remove]');
      (target ?? this.host).focus();
    }

    const message =
      [...problems.values()][0] ||
      this.#countProblem(locale) ||
      (this.failed ? text.uploadFailed : this.uploading ? text.uploadWaiting : '');
    setCustomError(this.host, 'kp-file', message);
  }

  #thumbnail(file: File): string | undefined {
    if (!file.type.startsWith('image/') || typeof URL.createObjectURL !== 'function') return undefined;
    let url = this.#thumbnails.get(file);
    if (!url) {
      url = URL.createObjectURL(file);
      this.#thumbnails.set(file, url);
    }
    return url;
  }
}

/** Which events a change of the upload list fires: none, `input` (validity changed), or `input` and `change` (value changed). */
type UploadEvents = 'none' | 'state' | 'value';

/** One chip of a field with `upload`: a chosen file being sent, or a reference the server already holds. */
interface UploadEntry {
  readonly id: number;
  /** The chosen file; `undefined` for a reference set from code. */
  readonly file: File | undefined;
  /** An empty file of the entry's name in the native input, for a reference with no file, so `required` is satisfied. */
  placeholder: File | undefined;
  name: string;
  size: number | undefined;
  /** `invalid`: breaks `accept`, `max-size` or `max-files`, so it is not sent. */
  status: 'uploading' | 'done' | 'failed' | 'invalid';
  /** Sent so far, 0 to 1, or `null` while unknown. */
  fraction: number | null;
  reference: string | undefined;
  error: string;
  controller: AbortController | undefined;
  bar: HTMLProgressElement | undefined;
  item?: HTMLLIElement | undefined;
}

/** Reads `max-size`: bytes, or a number with `B`, `KB`, `MB` or `GB` (case and spaces ignored). `null` if absent or unreadable. */
export function parseSize(value: string | null): number | null {
  const match = value?.trim().match(/^(\d+(?:\.\d+)?)\s*(b|kb|mb|gb)?$/i);
  if (!match) return null;
  const units: Record<string, number> = { b: 1, kb: KB, mb: MB, gb: GB };
  return Math.round(Number(match[1]) * units[(match[2] ?? 'b').toLowerCase()]!);
}

/** A file size for people: bytes, KB, MB or GB with at most one decimal, in the locale's language and digits. */
export function formatFileSize(bytes: number, locale: KpLocale = getLocale(), digits: KpDigits = locale.digits): string {
  const [unit, size] =
    bytes >= GB ? (['gigabyte', bytes / GB] as const)
    : bytes >= MB ? (['megabyte', bytes / MB] as const)
    : bytes >= KB ? (['kilobyte', bytes / KB] as const)
    : (['byte', bytes] as const);
  return new Intl.NumberFormat(locale.code, {
    style: 'unit',
    unit,
    unitDisplay: 'short',
    maximumFractionDigits: 1,
    numberingSystem: digits,
  }).format(size);
}

/** Whether a file matches an `accept` list (`.pdf`, `image/png`, `image/*`); an empty list accepts anything. */
export function accepts(accept: string, file: File): boolean {
  const tokens = accept
    .split(',')
    .map(token => token.trim().toLowerCase())
    .filter(Boolean);
  if (tokens.length === 0) return true;
  const name = file.name.toLowerCase();
  const type = file.type.toLowerCase();
  return tokens.some(token => {
    if (token.startsWith('.')) return name.endsWith(token);
    if (token.endsWith('/*')) return type.startsWith(token.slice(0, -1));
    return type === token;
  });
}

function sameFiles(a: readonly File[], b: readonly File[]): boolean {
  return a.length === b.length && a.every((file, index) => file === b[index]);
}

/** The files of `current` followed by the new ones, without a file chosen twice (same name, size and date). */
function merge(current: readonly File[], added: readonly File[]): File[] {
  const key = (file: File) => `${file.name}\u0000${file.size}\u0000${file.lastModified}`;
  const seen = new Set(current.map(key));
  return [...current, ...added.filter(file => !seen.has(key(file)) && seen.add(key(file)))];
}

/**
 * Puts the list into the native input, so the form submits it and `required` sees it. Browsers build a `FileList`
 * with `DataTransfer`; where that is missing the input keeps what the user chose last.
 */
function writeFiles(input: HTMLInputElement, files: readonly File[]): void {
  if (typeof DataTransfer !== 'function') return;
  try {
    const transfer = new DataTransfer();
    for (const file of files) transfer.items.add(file);
    input.files = transfer.files;
  } catch {
    // An environment without a working DataTransfer: the input keeps its own list.
  }
}
