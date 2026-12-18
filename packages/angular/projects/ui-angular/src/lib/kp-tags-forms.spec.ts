import { ChangeDetectionStrategy, Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { FormControl, FormGroup, ReactiveFormsModule } from '@angular/forms';
import { flushBehaviors } from '@ketpsi-net/ui-core';
import { KpForms } from './kp-forms';
import { provideKetPsiUi } from './provide-ketpsi-ui';

@Component({
  selector: 'section[kp-test-tags-form]',
  imports: [ReactiveFormsModule, KpForms],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <form [formGroup]="form">
      <select multiple kp-tags formControlName="pnrs" transform="upper"></select>
    </form>
  `,
})
class TagsForm {
  readonly form = new FormGroup({ pnrs: new FormControl<string[]>(['AB12CD'], { nonNullable: true }) });
}

describe('kp-tags with Angular forms', () => {
  beforeEach(() => TestBed.configureTestingModule({ providers: [provideKetPsiUi()] }));

  it('shows the control value as chips and gives Angular the tags back', async () => {
    const fixture = TestBed.createComponent(TagsForm);
    document.body.append(fixture.nativeElement);
    await fixture.whenStable();
    flushBehaviors();
    const element: HTMLElement = fixture.nativeElement;
    const chips = () => [...element.querySelectorAll('[kp-tag-text]')].map(chip => chip.textContent);
    expect(chips()).toEqual(['AB12CD']);

    const input = element.querySelector<HTMLInputElement>('[kp-tags-input]')!;
    input.value = 'xy99zz';
    input.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true }));
    expect(fixture.componentInstance.form.value.pnrs).toEqual(['AB12CD', 'XY99ZZ']);

    const control = fixture.componentInstance.form.controls.pnrs;
    expect(control.touched).toBe(false);
    input.dispatchEvent(new FocusEvent('focusout', { bubbles: true }));
    expect(control.touched).toBe(true);

    control.setValue(['QQ11']);
    expect(chips()).toEqual(['QQ11']);
    control.disable();
    await new Promise(resolve => setTimeout(resolve));
    expect(input.disabled).toBe(true);
  });
});
