import { DestroyRef, Directive, ElementRef, forwardRef, inject } from '@angular/core';
import { NG_VALIDATORS, NG_VALUE_ACCESSOR, type ControlValueAccessor, type ValidationErrors, type Validator } from '@angular/forms';
import { KpFile } from '@ketpsi-net/ui';
import { getBehavior, getLocale, upgrade, type KpUploadedFile } from '@ketpsi-net/ui-core';

/**
 * Binds `formControl`, `formControlName` and `ngModel` to a `kp-file` input that uploads (`upload="name"`). The
 * control holds the references the server returned: a `string` (or `null`), and a `string[]` with `multiple`; never
 * the `File` objects. Writing a reference list shows it as uploaded chips, so a saved record can be edited. The
 * control is invalid while a file is uploading or after an upload failed (`{ upload: 'message' }`), so a form
 * cannot be submitted half-done. A form control reset or `setValue(null)` cancels running uploads.
 *
 * ```html
 * <input type="file" kp-file upload="documents" formControlName="attachments" multiple>
 * ```
 */
@Directive({
  selector: `
    input[kp-file][upload][formControlName], input[kp-file][upload][formControl], input[kp-file][upload][ngModel]`,
  providers: [
    { provide: NG_VALUE_ACCESSOR, useExisting: forwardRef(() => KpFileValueAccessor), multi: true },
    { provide: NG_VALIDATORS, useExisting: forwardRef(() => KpFileValueAccessor), multi: true },
  ],
  host: {
    '(change)': 'notifyChange()',
    '(input)': 'onValidatorChange()',
  },
})
export class KpFileValueAccessor implements ControlValueAccessor, Validator {
  readonly #element: HTMLInputElement = inject(ElementRef).nativeElement;
  #onChange: (value: string | string[] | null) => void = () => {};
  #onTouched: () => void = () => {};
  protected onValidatorChange: () => void = () => {};
  #listening = false;
  readonly #destroyed = new AbortController();

  constructor() {
    inject(DestroyRef).onDestroy(() => this.#destroyed.abort());
  }

  writeValue(value: unknown): void {
    const file = this.#file();
    if (!file) return;
    const items = value === null || value === undefined ? [] : Array.isArray(value) ? value : [value];
    file.setValue(items.map(item => (typeof item === 'object' && item !== null ? (item as KpUploadedFile) : String(item))));
  }

  registerOnChange(fn: (value: string | string[] | null) => void): void {
    this.#onChange = fn;
  }

  registerOnTouched(fn: () => void): void {
    this.#onTouched = fn;
    if (this.#listening) return;
    this.#listening = true;
    // Focus moves from the hidden input to the buttons inside the box that follows it: the field is left when it goes elsewhere.
    this.#element.parentElement?.addEventListener(
      'focusout',
      event => {
        const box = this.#element.nextElementSibling;
        const inside = (node: EventTarget | null) => node === this.#element || (node instanceof Node && !!box?.contains(node));
        if (inside(event.target) && !inside(event.relatedTarget)) this.#onTouched();
      },
      { signal: this.#destroyed.signal },
    );
  }

  registerOnValidatorChange(fn: () => void): void {
    this.onValidatorChange = fn;
  }

  setDisabledState(disabled: boolean): void {
    this.#element.disabled = disabled;
  }

  validate(): ValidationErrors | null {
    const file = this.#file();
    const { text } = getLocale();
    if (file?.failed) return { upload: text.uploadFailed };
    if (file?.uploading) return { upload: text.uploadWaiting };
    return null;
  }

  protected notifyChange(): void {
    const file = this.#file();
    if (file) this.#onChange(file.formValue as string | string[] | null);
  }

  /** Attaches the behavior right away: Angular writes the first value before the DOM observer would run. */
  #file(): KpFile | undefined {
    upgrade(this.#element);
    return getBehavior(this.#element, KpFile);
  }
}
