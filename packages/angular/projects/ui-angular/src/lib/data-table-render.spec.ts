import { ApplicationRef, ChangeDetectionStrategy, Component, computed, inject, signal, TemplateRef, viewChild } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { defineTable, flushBehaviors, getBehavior, type KpColumn } from '@ketpsi/ui-core';
import { KpDataTable } from '@ketpsi/ui';
import { provideKetPsiUi } from './provide-ketpsi-ui';

interface User {
  id: number;
  name: string;
}

@Component({
  selector: 'section[test-users]',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<ng-template #actions let-user><button (click)="edited.set(user.name)">{{ label() }}</button></ng-template>
    <table kp-data-table></table>`,
})
class Users {
  readonly #app = inject(ApplicationRef);
  readonly actions = viewChild.required<TemplateRef<{ $implicit: User }>>('actions');
  readonly label = signal('Edit');
  readonly edited = signal('');

  /** The pattern of the data-table doc: an `<ng-template>` as a cell. */
  readonly definition = computed(() => {
    const render: KpColumn<User>['render'] = (_value, user, { signal: stop }) => {
      const view = this.actions().createEmbeddedView({ $implicit: user });
      this.#app.attachView(view);
      view.detectChanges();
      stop.addEventListener('abort', () => view.destroy());
      const nodes = document.createDocumentFragment();
      nodes.append(...(view.rootNodes as Node[]));
      return nodes;
    };
    return defineTable<User>({ columns: [{ field: 'name', title: 'Name' }, { id: 'actions', title: 'Actions', render }], key: user => user.id, load: () => [{ id: 1, name: 'Sara' }], rowNumber: false });
  });
}

describe('kp-data-table render with an Angular template', () => {
  it('stays live in the cell and is destroyed with it', async () => {
    TestBed.configureTestingModule({ providers: [provideKetPsiUi()] });
    const fixture = TestBed.createComponent(Users);
    document.body.append(fixture.nativeElement);
    await fixture.whenStable();
    flushBehaviors();
    const table = (fixture.nativeElement as HTMLElement).querySelector('table')!;
    const grid = getBehavior(table, KpDataTable)! as unknown as KpDataTable<User>;
    grid.definition = fixture.componentInstance.definition();
    await new Promise(resolve => setTimeout(resolve));
    const app = TestBed.inject(ApplicationRef);
    const views = app.viewCount;
    const button = () => table.tBodies[0]!.querySelector('button')!;
    expect(button().textContent).toBe('Edit');
    button().click();
    expect(fixture.componentInstance.edited()).toBe('Sara');
    fixture.componentInstance.label.set('Change');
    await fixture.whenStable();
    expect(button().textContent).toBe('Change');
    grid.refreshRow(grid.rows[0]!);
    await new Promise(resolve => setTimeout(resolve));
    expect(table.tBodies[0]!.querySelectorAll('button')).toHaveLength(1);
    expect(app.viewCount).toBe(views); // the old view was destroyed
    fixture.nativeElement.remove();
    flushBehaviors();
    expect(app.viewCount).toBe(views - 1);
    fixture.destroy();
  });
});
