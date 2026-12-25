import { Directive, ElementRef, forwardRef, inject } from '@angular/core';
import { NG_VALUE_ACCESSOR, type ControlValueAccessor } from '@angular/forms';
import { KpList, KpTree } from '@ketpsi/ui';
import { getBehavior, upgrade } from '@ketpsi/ui-core';

/**
 * Binds `formControl`, `formControlName` and `ngModel` to `<ul kp-list>`. A single-choice list gives the selected
 * value (`string | null`); a `multiple` list, or a `<ul kp-tree checkboxes>` (its checked leaves), gives a `string[]`. Values are the items' `data-value`, else their text.
 *
 * ```html
 * <ul kp-list multiple formControlName="branches" aria-label="Branches">
 *   <li data-value="10">Central</li><li data-value="20">Vanak</li>
 * </ul>
 * ```
 */
@Directive({
  selector: `ul[kp-list][formControlName], ul[kp-list][formControl], ul[kp-list][ngModel],
    ul[kp-tree][checkboxes][formControlName], ul[kp-tree][checkboxes][formControl], ul[kp-tree][checkboxes][ngModel]`,
  providers: [{ provide: NG_VALUE_ACCESSOR, useExisting: forwardRef(() => KpListValueAccessor), multi: true }],
  host: {
    '(kp-list-change)': 'notifyChange()',
    '(kp-tree-select)': 'notifyChange()',
    '(focusout)': 'onFocusOut($event)',
  },
})
export class KpListValueAccessor implements ControlValueAccessor {
  readonly #element: HTMLElement = inject(ElementRef).nativeElement;
  #onChange: (value: unknown) => void = () => {};
  #onTouched: () => void = () => {};
  /** The value Angular last wrote, applied again when items are added later (e.g. by `@for`). */
  #written: string[] = [];
  #observer: MutationObserver | undefined;

  writeValue(value: unknown): void {
    this.#written = value === null || value === undefined ? [] : (Array.isArray(value) ? value : [value]).map(String);
    this.#apply();
    if (!this.#observer) {
      this.#observer = new MutationObserver(() => this.#apply());
      this.#observer.observe(this.#element, { childList: true, subtree: true });
    }
  }

  registerOnChange(fn: (value: unknown) => void): void {
    this.#onChange = fn;
  }

  registerOnTouched(fn: () => void): void {
    this.#onTouched = fn;
  }

  setDisabledState(disabled: boolean): void {
    if (disabled) this.#element.setAttribute('aria-disabled', 'true');
    else this.#element.removeAttribute('aria-disabled');
  }

  ngOnDestroy(): void {
    this.#observer?.disconnect();
  }

  protected notifyChange(): void {
    const list = this.#list();
    if (!list) return;
    this.#written = list.values;
    this.#onChange(list instanceof KpTree || list.multiple ? list.values : list.value);
  }

  protected onFocusOut(event: FocusEvent): void {
    if (!this.#element.contains(event.relatedTarget as Node | null)) this.#onTouched();
  }

  #apply(): void {
    const list = this.#list();
    if (list) list.values = this.#written;
  }

  /** Attaches the behavior right away: Angular writes the first value before the DOM observer would run. */
  #list(): KpList | KpTree | undefined {
    upgrade(this.#element);
    return getBehavior(this.#element, KpList) ?? getBehavior(this.#element, KpTree);
  }
}
