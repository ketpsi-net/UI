import { ChangeDetectionStrategy, Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { FormControl, FormGroup, ReactiveFormsModule } from '@angular/forms';
import { flushBehaviors } from '@ketpsi-net/ui-core';
import { KpForms } from './kp-forms';
import { provideKetPsiUi } from './provide-ketpsi-ui';

@Component({
  selector: 'section[kp-test-rating-form]',
  imports: [ReactiveFormsModule, KpForms],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <form [formGroup]="form">
      <fieldset kp-rating formControlName="score" name="score" max="5" id="score"></fieldset>
    </form>
  `,
})
class RatingForm {
  readonly form = new FormGroup({ score: new FormControl<number | null>(3) });
}

describe('KpRatingValueAccessor', () => {
  beforeEach(() => TestBed.configureTestingModule({ providers: [provideKetPsiUi()] }));

  async function render() {
    const fixture = TestBed.createComponent(RatingForm);
    document.body.append(fixture.nativeElement);
    await fixture.whenStable();
    flushBehaviors();
    const element: HTMLElement = fixture.nativeElement;
    const inputs = () => [...element.querySelectorAll<HTMLInputElement>('#score input')];
    return { fixture, form: fixture.componentInstance.form, inputs, element };
  }

  it('shows the written number, gives a number on click and null when cleared', async () => {
    const { form, inputs } = await render();
    expect(inputs().map(input => input.checked)).toEqual([false, false, true, false, false]);
    inputs()[4]!.click();
    expect(form.value.score).toBe(5);
    inputs()[4]!.click();
    expect(form.value.score).toBeNull();
  });

  it('follows setValue and disable, and marks the control touched on leaving', async () => {
    const { fixture, form, inputs, element } = await render();
    form.controls.score.setValue(1);
    await fixture.whenStable();
    expect(inputs().map(input => input.checked)).toEqual([true, false, false, false, false]);
    form.controls.score.setValue(null);
    await fixture.whenStable();
    expect(inputs().some(input => input.checked)).toBe(false);

    inputs()[0]!.dispatchEvent(new FocusEvent('focusout', { bubbles: true, relatedTarget: document.body }));
    expect(form.controls.score.touched).toBe(true);
    form.controls.score.disable();
    await fixture.whenStable();
    expect(element.querySelector<HTMLFieldSetElement>('#score')!.disabled).toBe(true);
  });
});
