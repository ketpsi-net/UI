import { ChangeDetectionStrategy, Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { FormControl, FormGroup, ReactiveFormsModule } from '@angular/forms';
import { flushBehaviors } from '@ketpsi-net/ui-core';
import { KpForms } from './kp-forms';
import { provideKetPsiUi } from './provide-ketpsi-ui';

@Component({
  selector: 'section[kp-test-tristate-form]',
  imports: [ReactiveFormsModule, KpForms],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <form [formGroup]="form">
      <label><input type="checkbox" kp-checkbox kp-tristate formControlName="hasChange"> Has changes</label>
    </form>
  `,
})
class TriStateForm {
  readonly form = new FormGroup({ hasChange: new FormControl<boolean | null>(false) });
}

describe('kp-tristate with Angular forms', () => {
  beforeEach(() => TestBed.configureTestingModule({ providers: [provideKetPsiUi()] }));

  it('shows the control value and gives Angular true, false or null', async () => {
    const fixture = TestBed.createComponent(TriStateForm);
    document.body.append(fixture.nativeElement);
    await fixture.whenStable();
    flushBehaviors();
    const box = (fixture.nativeElement as HTMLElement).querySelector('input')!;
    const control = fixture.componentInstance.form.controls.hasChange;
    expect([box.checked, box.indeterminate]).toEqual([false, false]);

    box.click();
    expect(control.value).toBeNull();
    expect(box.indeterminate).toBe(true);
    box.click();
    expect(control.value).toBe(true);

    control.setValue(null);
    expect(box.indeterminate).toBe(true);
    box.dispatchEvent(new FocusEvent('blur'));
    expect(control.touched).toBe(true);
    control.disable();
    expect(box.disabled).toBe(true);
    fixture.nativeElement.remove();
  });
});
