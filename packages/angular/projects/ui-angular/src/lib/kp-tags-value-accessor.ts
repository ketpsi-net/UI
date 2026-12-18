import { DestroyRef, Directive, ElementRef, forwardRef, inject } from '@angular/core';
import { NG_VALUE_ACCESSOR, type ControlValueAccessor } from '@angular/forms';
import { KpTags } from '@ketpsi-net/ui';
import { getBehavior, upgrade } from '@ketpsi-net/ui-core';

/**
 * Binds `formControl`, `formControlName` and `ngModel` to a `kp-tags` select as a `string[]`, like PrimeNG's
 * `p-chips`. Angular's own multiple-select binding only knows the options in the template, not typed tags.
 *
 * ```html
 * <select multiple kp-tags formControlName="pnrs" transform="upper" separator=","></select>
 * ```
 */
@Directive({
  selector: 'select[kp-tags][formControlName], select[kp-tags][formControl], select[kp-tags][ngModel]',
  providers: [{ provide: NG_VALUE_ACCESSOR, useExisting: forwardRef(() => KpTagsValueAccessor), multi: true }],
  host: {
    '(change)': 'notifyChange()',
  },
})
export class KpTagsValueAccessor implements ControlValueAccessor {
  readonly #element: HTMLSelectElement = inject(ElementRef).nativeElement;
  #onChange: (value: string[]) => void = () => {};
  #onTouched: () => void = () => {};
  #listening = false;
  readonly #destroyed = new AbortController();

  constructor() {
    inject(DestroyRef).onDestroy(() => this.#destroyed.abort());
  }

  writeValue(value: unknown): void {
    const tags = this.#tags();
    if (tags) tags.tags = Array.isArray(value) ? value.map(item => String(item)) : [];
  }

  registerOnChange(fn: (value: string[]) => void): void {
    this.#onChange = fn;
  }

  registerOnTouched(fn: () => void): void {
    this.#onTouched = fn;
    if (this.#listening) return;
    this.#listening = true;
    // The select itself never gets focus: the field's text box does, right after it.
    this.#element.parentElement?.addEventListener('focusout', event => {
      const box = this.#element.nextElementSibling;
      if (box?.contains(event.target as Node) && !box.contains(event.relatedTarget as Node | null)) this.#onTouched();
    }, { signal: this.#destroyed.signal });
  }

  setDisabledState(disabled: boolean): void {
    this.#element.disabled = disabled;
  }

  protected notifyChange(): void {
    const tags = this.#tags();
    if (tags) this.#onChange(tags.tags);
  }

  /** Attaches the behavior right away: Angular writes the first value before the DOM observer would run. */
  #tags(): KpTags | undefined {
    upgrade(this.#element);
    return getBehavior(this.#element, KpTags);
  }
}
