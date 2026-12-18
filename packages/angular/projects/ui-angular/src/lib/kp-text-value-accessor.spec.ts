import { ChangeDetectionStrategy, Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { FormControl, FormGroup, ReactiveFormsModule } from '@angular/forms';
import { en, flushBehaviors, setLocale } from '@ketpsi-net/ui-core';
import { fa } from '@ketpsi-net/ui-locale-fa';
import { KpForms } from './kp-forms';
import { provideKetPsiUi } from './provide-ketpsi-ui';

@Component({
  selector: 'section[kp-test-text-form]',
  imports: [ReactiveFormsModule, KpForms],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <form [formGroup]="form">
      <div kp-field><label>Document</label><input formControlName="doc"></div>
      <div kp-field><label>Code</label><input formControlName="code" digits="latn"></div>
      <div kp-field><label>Note</label><textarea formControlName="note"></textarea></div>
      <input formControlName="plain">
    </form>
  `,
})
class TextForm {
  readonly form = new FormGroup({
    doc: new FormControl('1403-125', { nonNullable: true }),
    code: new FormControl('', { nonNullable: true }),
    note: new FormControl('', { nonNullable: true }),
    plain: new FormControl('', { nonNullable: true }),
  });
}

describe('KpTextValueAccessor', () => {
  beforeEach(() => {
    setLocale(fa);
    TestBed.configureTestingModule({ providers: [provideKetPsiUi()] });
  });
  afterEach(() => setLocale(en));

  async function render() {
    const fixture = TestBed.createComponent(TextForm);
    document.body.append(fixture.nativeElement);
    await fixture.whenStable();
    flushBehaviors();
    const element: HTMLElement = fixture.nativeElement;
    const control = (name: string) => element.querySelector<HTMLInputElement | HTMLTextAreaElement>(`[formControlName="${name}"]`)!;
    const type = (input: HTMLInputElement | HTMLTextAreaElement, text: string) => {
      input.value = text;
      input.dispatchEvent(new Event('input', { bubbles: true }));
    };
    return { fixture, form: fixture.componentInstance.form, control, type };
  }

  it('shows local digits in a kp-field and gives Angular Latin digits', async () => {
    const { fixture, form, control, type } = await render();
    expect(control('doc').value).toBe('۱۴۰۳-۱۲۵');
    expect(form.value.doc).toBe('1403-125');

    type(control('doc'), 'سند 77');
    expect(control('doc').value).toBe('سند ۷۷');
    expect(form.value.doc).toBe('سند 77');

    type(control('note'), 'ردیف ۵');
    expect(form.value.note).toBe('ردیف 5');

    form.controls.doc.setValue('12');
    await fixture.whenStable();
    expect(control('doc').value).toBe('۱۲');
  });

  it('leaves Latin digits with digits="latn", and acts like the default accessor outside a field', async () => {
    const { form, control, type } = await render();
    type(control('code'), 'AB-12');
    expect(control('code').value).toBe('AB-12');
    expect(form.value.code).toBe('AB-12');

    type(control('plain'), '۱۲');
    expect(control('plain').value).toBe('۱۲');
    expect(form.value.plain).toBe('۱۲');
  });
});
