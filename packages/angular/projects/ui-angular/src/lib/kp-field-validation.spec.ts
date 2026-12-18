import { ChangeDetectionStrategy, Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { FormControl, FormGroup, ReactiveFormsModule, Validators, type AbstractControl } from '@angular/forms';
import { flushBehaviors, formatText, getLocale } from '@ketpsi-net/ui-core';
import { KpForms } from './kp-forms';
import { provideKetPsiUi } from './provide-ketpsi-ui';

const notTaken = (control: AbstractControl) => (control.value === 'taken' ? { taken: 'This code is already used' } : null);

@Component({
  selector: 'section[kp-test-validation-form]',
  imports: [ReactiveFormsModule, KpForms],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <form [formGroup]="form">
      <div kp-field id="name-field">
        <label>Name</label>
        <input formControlName="name">
      </div>
      <div kp-field id="amount-field">
        <label>Amount</label>
        <input kp-number max="100" formControlName="amount">
      </div>
      <div kp-field id="code-field">
        <label>Code</label>
        <input formControlName="code">
      </div>
      <div kp-field id="branches-field">
        <label>Branches</label>
        <ul kp-list multiple formControlName="branches">
          <li data-value="10">Central</li><li data-value="20">Vanak</li>
        </ul>
      </div>
    </form>
  `,
})
class ValidationForm {
  readonly form = new FormGroup({
    name: new FormControl('', Validators.required),
    amount: new FormControl<number | null>(null, Validators.min(10)),
    code: new FormControl('', notTaken),
    branches: new FormControl<string[]>([], { nonNullable: true, validators: Validators.required }),
  });
}

describe('KpFieldValidation', () => {
  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [provideKetPsiUi()] });
  });

  async function render() {
    const fixture = TestBed.createComponent(ValidationForm);
    document.body.append(fixture.nativeElement);
    await fixture.whenStable();
    flushBehaviors();
    const element: HTMLElement = fixture.nativeElement;
    const field = (id: string) => {
      const host = element.querySelector<HTMLElement>(`#${id}`)!;
      return {
        host,
        input: host.querySelector('input')!,
        error: () => host.querySelector('[kp-error]')?.textContent ?? '',
      };
    };
    const type = (input: HTMLInputElement, value: string) => {
      input.value = value;
      input.dispatchEvent(new Event('input', { bubbles: true }));
    };
    return { fixture, form: fixture.componentInstance.form, field, type };
  }

  it('shows a validator set in code once Angular marks the control touched, and hides it on reset', async () => {
    const { form, field, type } = await render();
    const name = field('name-field');
    // Invalid at once (kp-form would refuse to submit), but not shown before the user or the app touches it.
    expect(name.input.validity.valid).toBe(false);
    expect(name.host.hasAttribute('data-invalid')).toBe(false);

    form.markAllAsTouched();
    expect(name.host.hasAttribute('data-invalid')).toBe(true);
    expect(name.error()).toBe(getLocale().text.required);

    type(name.input, 'Central');
    expect(form.controls.name.valid).toBe(true);
    expect(name.host.hasAttribute('data-invalid')).toBe(false);

    type(name.input, '');
    expect(name.host.hasAttribute('data-invalid')).toBe(true);
    form.reset();
    expect(name.host.hasAttribute('data-invalid')).toBe(false);
  });

  it('keeps the Angular error when kp-number clears its own range error, and shows kp-number errors too', async () => {
    const { form, field, type } = await render();
    const amount = field('amount-field');
    form.controls.amount.markAsTouched();

    // kp-number finds 5 within its max and clears its own error; Angular's min(10) must stay.
    type(amount.input, '5');
    expect(form.controls.amount.value).toBe(5);
    expect(amount.error()).toBe(formatText(getLocale().text.rangeUnderflow, { min: 10 }));

    type(amount.input, '500');
    expect(form.controls.amount.valid).toBe(true);
    expect(amount.error()).toBe(formatText(getLocale().text.rangeOverflow, { max: 100 }));

    type(amount.input, '50');
    expect(amount.input.validity.valid).toBe(true);
    expect(amount.error()).toBe('');
  });

  it('shows a validator of a kp-list on the list, which the field label names', async () => {
    const { fixture, form } = await render();
    const host = fixture.nativeElement.querySelector('#branches-field') as HTMLElement;
    const list = host.querySelector<HTMLElement>('[kp-list]')!;
    form.controls.branches.markAsTouched();
    await fixture.whenStable();
    await Promise.resolve();
    expect(host.querySelector('[kp-error]')!.textContent).toBe(getLocale().text.required);
    expect(list.getAttribute('aria-invalid')).toBe('true');
    expect(list.getAttribute('aria-labelledby')).toBe(host.querySelector('label')!.id);

    form.controls.branches.setValue(['20']);
    await fixture.whenStable();
    await Promise.resolve();
    expect(host.querySelector('[kp-error]')!.textContent).toBe('');
    expect(list.hasAttribute('aria-invalid')).toBe(false);
  });

  it("shows a custom validator's message", async () => {
    const { form, field, type } = await render();
    const code = field('code-field');
    form.controls.code.markAsTouched();
    type(code.input, 'taken');
    expect(code.error()).toBe('This code is already used');
  });
});
