import { ChangeDetectionStrategy, Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { FormControl, FormGroup, ReactiveFormsModule } from '@angular/forms';
import { flushBehaviors } from '@ketpsi/ui-core';
import { KpListValueAccessor } from './kp-list-value-accessor';
import { provideKetPsiUi } from './provide-ketpsi-ui';

@Component({
  selector: 'section[kp-test-branch-form]',
  imports: [ReactiveFormsModule, KpListValueAccessor],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <form [formGroup]="form">
      <ul kp-list formControlName="main" aria-label="Main">
        <li data-value="10">Central</li>
        <li data-value="20">Vanak</li>
      </ul>
      <ul kp-list multiple formControlName="branches" aria-label="Branches">
        @for (branch of branches; track branch.id) {
          <li [attr.data-value]="branch.id">{{ branch.name }}</li>
        }
      </ul>
    </form>
  `,
})
class BranchForm {
  readonly branches = [
    { id: '10', name: 'Central' },
    { id: '20', name: 'Vanak' },
    { id: '30', name: 'Karaj' },
  ];
  readonly form = new FormGroup({
    main: new FormControl<string | null>('20'),
    branches: new FormControl<string[]>(['10', '30'], { nonNullable: true }),
  });
}

@Component({
  selector: 'section[kp-test-role-form]',
  imports: [ReactiveFormsModule, KpListValueAccessor],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <ul kp-tree checkboxes [formControl]="permissions" aria-label="Permissions">
      @for (group of groups; track group.id) {
        <li [attr.data-value]="group.id"><span>{{ group.id }}</span>
          <ul>
            @for (item of group.items; track item) {
              <li [attr.data-value]="item">{{ item }}</li>
            }
          </ul>
        </li>
      }
    </ul>
  `,
})
class RoleForm {
  readonly groups = [{ id: 'users', items: ['view', 'edit'] }, { id: 'sales', items: ['refund'] }];
  readonly permissions = new FormControl<string[]>(['edit'], { nonNullable: true });
}

describe('KpListValueAccessor', () => {
  beforeEach(() => TestBed.configureTestingModule({ providers: [provideKetPsiUi()] }));

  it('writes and reads a single value and a list of values, and follows disabled', async () => {
    const fixture = TestBed.createComponent(BranchForm);
    document.body.append(fixture.nativeElement);
    await fixture.whenStable();
    flushBehaviors();
    const element: HTMLElement = fixture.nativeElement;
    const [main, branches] = [...element.querySelectorAll<HTMLUListElement>('[kp-list]')];
    const selected = (list: HTMLElement) => [...list.querySelectorAll('[aria-selected="true"]')].map(item => item.getAttribute('data-value'));
    expect(selected(main!)).toEqual(['20']);
    expect(selected(branches!)).toEqual(['10', '30']);

    main!.querySelector<HTMLElement>('li')!.click();
    branches!.querySelectorAll<HTMLElement>('li')[1]!.dispatchEvent(new MouseEvent('click', { bubbles: true, ctrlKey: true }));
    const form = fixture.componentInstance.form;
    expect(form.value).toEqual({ main: '10', branches: ['10', '20', '30'] });

    form.controls.main.disable();
    expect(main!.getAttribute('aria-disabled')).toBe('true');
    main!.querySelectorAll<HTMLElement>('li')[1]!.click();
    expect(form.getRawValue().main).toBe('10');
    fixture.destroy();
  });

  it('binds the checked leaves of a tree with checkboxes', async () => {
    const fixture = TestBed.createComponent(RoleForm);
    document.body.append(fixture.nativeElement);
    await fixture.whenStable();
    flushBehaviors();
    const tree = (fixture.nativeElement as HTMLElement).querySelector('ul')!;
    const users = tree.querySelector<HTMLElement>('[data-value="users"]')!;
    const { permissions } = fixture.componentInstance;
    expect(users.getAttribute('aria-checked')).toBe('mixed');
    users.querySelector('span')!.click();
    expect(permissions.value).toEqual(['view', 'edit']);
    permissions.disable();
    users.querySelector('span')!.click();
    expect(permissions.value).toEqual(['view', 'edit']);
    fixture.destroy();
  });
});
