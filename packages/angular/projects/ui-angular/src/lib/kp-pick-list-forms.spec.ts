import { ChangeDetectionStrategy, Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { FormControl, FormGroup, ReactiveFormsModule } from '@angular/forms';
import { flushBehaviors } from '@ketpsi-net/ui-core';
import { KpForms } from './kp-forms';
import { provideKetPsiUi } from './provide-ketpsi-ui';

@Component({
  selector: 'section[kp-test-pick-list-form]',
  imports: [ReactiveFormsModule, KpForms],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <form [formGroup]="form">
      <select multiple kp-pick-list formControlName="roles" ordered>
        @for (role of roles; track role.id) {
          <option [ngValue]="role.id">{{ role.name }}</option>
        }
      </select>
    </form>
  `,
})
class PickListForm {
  readonly roles = [
    { id: 1, name: 'Admin' },
    { id: 2, name: 'Analyst' },
    { id: 3, name: 'Agent' },
  ];
  readonly form = new FormGroup({ roles: new FormControl<number[]>([2], { nonNullable: true }) });
}

describe('kp-pick-list with Angular forms', () => {
  beforeEach(() => TestBed.configureTestingModule({ providers: [provideKetPsiUi()] }));

  it('shows the control value as chosen items and gives Angular the typed values back', async () => {
    const fixture = TestBed.createComponent(PickListForm);
    document.body.append(fixture.nativeElement);
    await fixture.whenStable();
    flushBehaviors();
    await new Promise(resolve => setTimeout(resolve));
    const element: HTMLElement = fixture.nativeElement;
    const texts = (side: string) => [...element.querySelectorAll(`[kp-pick-list-pane="${side}"] li[role="option"] [kp-pick-list-text]`)].map(span => span.textContent!.trim());
    expect(texts('target')).toEqual(['Analyst']);

    element.querySelector<HTMLButtonElement>('[kp-pick-list-command="all-to-target"]')!.click();
    expect(fixture.componentInstance.form.value.roles).toEqual([2, 1, 3]);

    fixture.componentInstance.form.controls.roles.setValue([3]);
    await new Promise(resolve => setTimeout(resolve));
    expect(texts('target')).toEqual(['Agent']);
  });
});
