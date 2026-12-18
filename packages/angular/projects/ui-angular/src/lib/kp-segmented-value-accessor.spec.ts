import { ChangeDetectionStrategy, Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { FormControl, FormGroup, ReactiveFormsModule } from '@angular/forms';
import { flushBehaviors } from '@ketpsi-net/ui-core';
import { KpForms } from './kp-forms';
import { provideKetPsiUi } from './provide-ketpsi-ui';

@Component({
  selector: 'section[kp-test-segmented-form]',
  imports: [ReactiveFormsModule, KpForms],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <form [formGroup]="form">
      <fieldset kp-segmented formControlName="view" id="view">
        @for (option of views; track option.code) {
          <label><input type="radio" name="view" [value]="option.code" /> {{ option.name }}</label>
        }
      </fieldset>
      <fieldset kp-segmented formControlName="status" id="status">
        <label><input type="checkbox" name="status" value="1" /> Open</label>
        <label><input type="checkbox" name="status" value="2" /> Done</label>
      </fieldset>
      <div kp-segmented formControlName="percent" id="percent">
        <label><input type="checkbox" name="percent" /> %</label>
      </div>
    </form>
  `,
})
class SegmentedForm {
  readonly views = [
    { code: 'sheet', name: 'Sheet' },
    { code: 'calendar', name: 'Calendar' },
  ];
  readonly form = new FormGroup({
    view: new FormControl<string | null>('calendar'),
    status: new FormControl<string[]>(['2'], { nonNullable: true }),
    percent: new FormControl(true, { nonNullable: true }),
  });
}

describe('KpSegmentedValueAccessor', () => {
  beforeEach(() => TestBed.configureTestingModule({ providers: [provideKetPsiUi()] }));

  async function render() {
    const fixture = TestBed.createComponent(SegmentedForm);
    document.body.append(fixture.nativeElement);
    await fixture.whenStable();
    flushBehaviors();
    const element: HTMLElement = fixture.nativeElement;
    const inputs = (id: string) => [...element.querySelectorAll<HTMLInputElement>(`#${id} input`)];
    return { fixture, form: fixture.componentInstance.form, inputs };
  }

  it('shows the values written by Angular, also on inputs rendered by @for', async () => {
    const { inputs } = await render();
    expect(inputs('view').map(input => input.checked)).toEqual([false, true]);
    expect(inputs('status').map(input => input.checked)).toEqual([false, true]);
    expect(inputs('percent')[0]!.checked).toBe(true);
  });

  it('gives Angular a value, an array or a boolean on click, and marks the control touched on leaving', async () => {
    const { form, inputs } = await render();
    inputs('view')[0]!.click();
    expect(form.value.view).toBe('sheet');
    inputs('status')[0]!.click();
    expect(form.value.status).toEqual(['1', '2']);
    inputs('percent')[0]!.click();
    expect(form.value.percent).toBe(false);

    inputs('view')[0]!.dispatchEvent(new FocusEvent('focusout', { bubbles: true, relatedTarget: document.body }));
    expect(form.controls.view.touched).toBe(true);
  });

  it('follows setValue and disable', async () => {
    const { fixture, form, inputs } = await render();
    form.controls.status.setValue([]);
    form.controls.view.setValue(null);
    await fixture.whenStable();
    expect(inputs('status').some(input => input.checked)).toBe(false);
    expect(inputs('view').some(input => input.checked)).toBe(false);

    form.controls.view.disable();
    form.controls.percent.disable();
    await fixture.whenStable();
    expect((fixture.nativeElement as HTMLElement).querySelector<HTMLFieldSetElement>('#view')!.disabled).toBe(true);
    expect(inputs('percent')[0]!.disabled).toBe(true);
  });
});
