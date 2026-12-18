import { ChangeDetectionStrategy, Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { FormControl, FormGroup, ReactiveFormsModule } from '@angular/forms';
import { flushBehaviors } from '@ketpsi-net/ui-core';
import { KpForms } from './kp-forms';
import { provideKetPsiUi } from './provide-ketpsi-ui';

@Component({
  selector: 'section[kp-test-mask-form]',
  imports: [ReactiveFormsModule, KpForms],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <form [formGroup]="form">
      <input type="text" kp-mask="test-card" formControlName="card" />
      <input type="text" kp-mask="aa-99" transform="upper" formControlName="code" />
    </form>
  `,
})
class MaskForm {
  readonly form = new FormGroup({
    card: new FormControl<string | null>('1234567812345678'),
    code: new FormControl<string | null>(null),
  });
}

describe('kp-mask in Angular forms', () => {
  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [provideKetPsiUi({ masks: { 'test-card': { pattern: '9999 9999 9999 9999' } } })] });
  });

  it('shows a written value through a registered mask and reads typing back without literals', async () => {
    const fixture = TestBed.createComponent(MaskForm);
    document.body.append(fixture.nativeElement);
    await fixture.whenStable();
    flushBehaviors();
    const [card, code] = [...(fixture.nativeElement as HTMLElement).querySelectorAll('input')];
    const form = fixture.componentInstance.form;
    expect(card!.value).toBe('1234 5678 1234 5678');

    code!.focus();
    code!.setRangeText('ab12', 0, 0, 'end');
    code!.dispatchEvent(new Event('input', { bubbles: true }));
    expect(code!.value).toBe('AB-12');
    expect(form.controls.code.value).toBe('AB12');

    form.controls.card.setValue(null);
    expect(card!.value).toBe('');
    fixture.nativeElement.remove();
  });
});
