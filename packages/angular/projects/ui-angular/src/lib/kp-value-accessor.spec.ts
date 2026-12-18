import { ChangeDetectionStrategy, Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { FormControl, FormGroup, ReactiveFormsModule } from '@angular/forms';
import { KpLookup } from '@ketpsi-net/ui';
import { defineLookup, en, flushBehaviors, getBehavior, setLocale } from '@ketpsi-net/ui-core';
import { fa } from '@ketpsi-net/ui-locale-fa';
import { KpValueAccessor } from './kp-value-accessor';
import { provideKetPsiUi } from './provide-ketpsi-ui';

interface Currency {
  code: number;
  name: string;
}

@Component({
  selector: 'section[kp-test-cash-form]',
  imports: [ReactiveFormsModule, KpValueAccessor],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <form [formGroup]="form">
      <input type="text" kp-number formControlName="amount" group-separator="," />
      <select kp-lookup="test-currency" formControlName="currency"></select>
      <input type="text" kp-date formControlName="issueDate" />
      <select kp-lookup="test-currency" multiple formControlName="currencies"></select>
      <input type="text" kp-time formControlName="opens" />
    </form>
  `,
})
class CashForm {
  readonly form = new FormGroup({
    amount: new FormControl<number | null>(1250000),
    currency: new FormControl<number | null>(2),
    issueDate: new FormControl<string | Date | null>('2024-08-02'),
    currencies: new FormControl<number[]>([2]),
    opens: new FormControl<string | null>('08:30'),
  });
}

describe('KpValueAccessor', () => {
  beforeEach(async () => {
    TestBed.configureTestingModule({
      providers: [
        provideKetPsiUi({
          lookups: {
            'test-currency': () =>
              defineLookup({
                load: async (): Promise<Currency[]> => [
                  { code: 1, name: 'Rial' },
                  { code: 2, name: 'Dollar' },
                ],
                value: currency => currency.code,
                display: currency => currency.name,
              }),
          },
        }),
      ],
    });
  });

  async function render() {
    const fixture = TestBed.createComponent(CashForm);
    document.body.append(fixture.nativeElement);
    await fixture.whenStable();
    flushBehaviors();
    const element: HTMLElement = fixture.nativeElement;
    const input = element.querySelector<HTMLInputElement>('input[kp-number]')!;
    const date = element.querySelector<HTMLInputElement>('input[kp-date]')!;
    const select = element.querySelector('select')!;
    await getBehavior(select, KpLookup)!.loaded;
    return { form: fixture.componentInstance.form, input, select, date };
  }

  it('writes a number to kp-number formatted, and reads typing back as a number', async () => {
    const { form, input } = await render();
    expect(input.value).toBe('1,250,000');

    input.value = '۳۵۰۰';
    input.dispatchEvent(new Event('input'));
    expect(form.controls.amount.value).toBe(3500);
    expect(input.value).toBe('3,500');

    form.controls.amount.setValue(null);
    expect(input.value).toBe('');
  });

  it('selects a lookup value written before the items loaded, and reads the choice back typed', async () => {
    const { form, select } = await render();
    expect(select.value).toBe('2');

    select.value = '1';
    select.dispatchEvent(new Event('change'));
    expect(form.controls.currency.value).toBe(1);
  });

  it('binds a multiple lookup to an array of typed values', async () => {
    const { form } = await render();
    const multiple = document.querySelector<HTMLSelectElement>('select[multiple]')!;
    await getBehavior(multiple, KpLookup)!.loaded;
    expect([...multiple.selectedOptions].map(option => option.value)).toEqual(['2']);

    form.controls.currencies.setValue([1, 2]);
    expect([...multiple.selectedOptions].map(option => option.value)).toEqual(['1', '2']);

    multiple.options[0]!.selected = false;
    multiple.dispatchEvent(new Event('change'));
    expect(form.controls.currencies.value).toEqual([2]);
  });

  it('shows an ISO date in the locale calendar and reads typing back as ISO', async () => {
    setLocale(fa);
    try {
      const { form, date } = await render();
      expect(date.value).toBe('۱۴۰۳/۰۵/۱۲'); // in the locale's digits

      date.value = '1403/01/01';
      date.dispatchEvent(new InputEvent('input', { inputType: 'insertText' }));
      expect(form.controls.issueDate.value).toBe('2024-03-20');

      form.controls.issueDate.setValue(new Date(2025, 2, 21));
      expect(date.value).toBe('۱۴۰۴/۰۱/۰۱');
      form.controls.issueDate.setValue(null);
      expect(date.value).toBe('');
    } finally {
      setLocale(en);
    }
  });

  it('shows a time in the locale digits and reads typing back as HH:mm', async () => {
    setLocale(fa);
    try {
      const { form } = await render();
      const time = document.querySelector<HTMLInputElement>('input[kp-time]')!;
      expect(time.value).toBe('۰۸:۳۰');

      time.value = '۱۴۴۵';
      time.dispatchEvent(new InputEvent('input', { inputType: 'insertText' }));
      expect(form.controls.opens.value).toBe('14:45');

      form.controls.opens.setValue(null);
      expect(time.value).toBe('');
    } finally {
      setLocale(en);
    }
  });

  it('marks the control touched on blur and follows the disabled state', async () => {
    const { form, input, select } = await render();
    input.dispatchEvent(new Event('blur'));
    expect(form.controls.amount.touched).toBe(true);

    form.controls.currency.disable();
    expect(select.disabled).toBe(true);
  });
});
