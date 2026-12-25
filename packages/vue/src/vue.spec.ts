import { KpDataTable, KpDialog, KpList, KpNumber, KpPagination, KpTree, KpTriStateCheckbox, readKpValue } from '@ketpsi/ui';
import { defineBehavior, defineTable, flushBehaviors, getBehavior, registerTable, setPropertySilently } from '@ketpsi/ui-core';
import { createApp, defineComponent, h, inject, nextTick, onUnmounted, ref, render as renderVNode, type App, type Component } from 'vue';
import { DataTable } from './data-table';
import { openModal, useDialogRef, useModal } from './modal';
import { useKpValue } from './value';

beforeAll(() => [KpNumber, KpTriStateCheckbox, KpList, KpDataTable, KpDialog, KpPagination].forEach(defineBehavior));

let app: App | undefined;
let host: HTMLElement;
const errors: unknown[] = [];
beforeEach(() => {
  host = document.createElement('div');
  document.body.append(host);
  errors.length = 0;
});
afterEach(() => {
  app?.unmount();
  app = undefined;
  document.body.replaceChildren();
  flushBehaviors();
});

async function mount(component: Component, setup?: (app: App) => void): Promise<void> {
  app = createApp(component);
  app.config.errorHandler = error => void errors.push(error);
  setup?.(app);
  app.mount(host);
  flushBehaviors();
  await nextTick();
}

/** Typing: the text changes without the value setter (which counts as code), then `input` fires. */
function type(input: HTMLInputElement, text: string): void {
  setPropertySilently(input, 'value', text);
  input.dispatchEvent(new InputEvent('input', { bubbles: true, inputType: 'insertText' }));
}

describe('useKpValue', () => {
  it('puts a number from kp-number in the ref and writes a number set in the ref', async () => {
    const amount = ref<number | null>(1200);
    await mount(defineComponent({ setup: () => { const bind = useKpValue(amount); return () => h('input', { type: 'text', 'kp-number': '', 'group-separator': ',', ref: bind }); } }));
    const input = host.querySelector('input')!;
    expect(input.value).toBe('1,200');
    type(input, '5000');
    expect(amount.value).toBe(5000);
    await nextTick();
    expect(input.value).toBe('5,000');
    amount.value = 2500000;
    await nextTick();
    expect(input.value).toBe('2,500,000');
    expect(getBehavior(input, KpNumber)!.formValue).toBe(2500000);
  });

  it('keeps a tri-state\'s either apart from no', async () => {
    const approved = ref<boolean | null>(false);
    await mount(defineComponent({ setup: () => { const bind = useKpValue(approved); return () => h('input', { type: 'checkbox', 'kp-tristate': '', ref: bind }); } }));
    host.querySelector('input')!.click(); // no → either
    expect(approved.value).toBeNull();
  });

  it('selects kp-list items rendered after the value, in a multiple list', async () => {
    const values = ref<string[]>(['30']);
    const items = ref(['10', '20']);
    await mount(defineComponent({
      setup: () => {
        const bind = useKpValue(values);
        return () => h('ul', { 'kp-list': '', multiple: true, 'aria-label': 'Branches', ref: bind }, items.value.map(value => h('li', { key: value, 'data-value': value }, `Branch ${value}`)));
      },
    }));
    const list = host.querySelector('ul')!;
    expect(readKpValue(list)).toEqual([]);
    items.value = [...items.value, '30'];
    await nextTick();
    await Promise.resolve();
    expect(readKpValue(list)).toEqual(['30']);
    list.querySelector<HTMLElement>('[data-value="10"]')!.click();
    expect(values.value).toEqual(['10', '30']);
  });

  it('stops listening when the control is removed', async () => {
    const amount = ref<number | null>(null);
    const shown = ref(true);
    await mount(defineComponent({ setup: () => { const bind = useKpValue(amount); return () => (shown.value ? h('input', { type: 'text', 'kp-number': '', ref: bind }) : null); } }));
    const input = host.querySelector('input')!;
    shown.value = false;
    await nextTick();
    type(input, '7');
    expect(amount.value).toBeNull();
  });
});

describe('custom events', () => {
  it('reach a Vue listener without help', async () => {
    const pages: number[] = [];
    await mount(defineComponent({ setup: () => () => h('nav', { 'kp-pagination': '', pages: '5', onKpPageChange: (event: CustomEvent<{ page: number }>) => pages.push(event.detail.page) }) }));
    host.querySelector<HTMLButtonElement>('button[aria-label="Page 2"]')!.click();
    expect(pages).toEqual([2]);
  });
});

describe('kp-tree checkboxes', () => {
  it('binds the checked leaves with useKpValue', async () => {
    defineBehavior(KpTree);
    const checked = ref(['edit']);
    await mount(defineComponent({
      setup() {
        const bind = useKpValue(checked);
        return () => h('ul', { 'kp-tree': '', checkboxes: '', ref: bind as never }, [
          h('li', { 'data-value': 'users' }, [h('span', 'Users'), h('ul', [h('li', { 'data-value': 'view' }, 'View'), h('li', { 'data-value': 'edit' }, 'Edit')])]),
        ]);
      },
    }));
    const branch = host.querySelector<HTMLElement>('[data-value="users"]')!;
    expect(branch.getAttribute('aria-checked')).toBe('mixed');
    branch.querySelector('span')!.click();
    expect(checked.value).toEqual(['view', 'edit']);
  });
});

describe('DataTable', () => {
  it('lets Vue insert a sibling before the table and remove the table', async () => {
    registerTable('vue-rows', defineTable<{ id: number; name: string }>({ load: () => [{ id: 1, name: 'One' }], columns: [{ field: 'name', title: 'Name' }] }));
    const before = ref(false);
    const shown = ref(true);
    const grid = ref<{ table: HTMLTableElement | null } | null>(null);
    await mount(defineComponent({
      setup: () => () => h('div', [before.value ? h('h2', 'Before') : null, shown.value ? h(DataTable, { table: 'vue-rows', 'aria-label': 'Rows', ref: grid }) : null, h('p', 'After')]),
    }));
    const table = grid.value!.table!;
    await getBehavior(table, KpDataTable)!.reload();
    expect(table.closest('[data-kp-vue-table] [kp-data-table-frame]')).not.toBeNull();
    expect(table.getAttribute('aria-label')).toBe('Rows');
    expect(table.tBodies[0]!.rows).toHaveLength(1);
    before.value = true;
    await nextTick();
    expect([...host.firstElementChild!.children].map(child => child.tagName)).toEqual(['H2', 'DIV', 'P']);
    shown.value = false;
    await nextTick();
    expect(host.querySelector('[kp-data-table-frame]')).toBeNull();
    expect(errors).toEqual([]);
  });

  it('shows Vue content in a cell with a column `render`, and unmounts it with the cell', async () => {
    const log: string[] = [];
    const Actions = defineComponent({
      props: { name: { type: String, required: true } },
      setup(props) {
        onUnmounted(() => log.push(`gone ${props.name}`));
        return () => h('button', { type: 'button', onClick: () => log.push(`edit ${props.name}`) }, 'Edit');
      },
    });
    registerTable('vue-cells', defineTable<{ id: number; name: string }>({
      load: () => [{ id: 1, name: 'One' }],
      columns: [{
        id: 'actions',
        title: 'Actions',
        render: (_value, row, { signal }) => {
          const cell = document.createElement('span');
          renderVNode(h(Actions, { name: row.name }), cell);
          signal.addEventListener('abort', () => renderVNode(null, cell));
          return cell;
        },
      }],
    }));
    const shown = ref(true);
    await mount(defineComponent({ setup: () => () => (shown.value ? h(DataTable, { table: 'vue-cells' }) : null) }));
    const table = host.querySelector('table')!;
    await getBehavior(table, KpDataTable)!.reload();
    table.tBodies[0]!.querySelector('button')!.click();
    expect(log.at(-1)).toBe('edit One');
    log.length = 0;
    shown.value = false;
    await nextTick();
    flushBehaviors();
    expect(log).toEqual(['gone One']);
    expect(errors).toEqual([]);
  });
});

describe('openModal', () => {
  it('opens a component with props and the app\'s provides, closes it with a result and unmounts it', async () => {
    const Edit = defineComponent({
      props: { name: { type: String, required: true } },
      setup(props) {
        const dialog = useDialogRef<string>();
        const suffix = inject<string>('suffix', '?');
        return () => h('button', { type: 'button', onClick: () => dialog.close(props.name.toUpperCase() + suffix) }, `Save ${props.name}`);
      },
    });
    let open!: ReturnType<typeof useModal>;
    await mount(defineComponent({ setup: () => { open = useModal(); return () => null; } }), created => created.provide('suffix', '!'));
    const ref = open<string>(Edit, { title: 'Edit', props: { name: 'box' } });
    const button = ref.body.querySelector<HTMLButtonElement>('[kp-modal-content] button')!;
    expect(button.textContent).toBe('Save box');
    button.click();
    await expect(ref.closed).resolves.toBe('BOX!');
    await new Promise(resolve => setTimeout(resolve));
    expect(document.querySelector('[kp-modal-content] button')).toBeNull();
  });

  it('opens without an app context too', async () => {
    const Plain = defineComponent({ setup: () => () => h('p', 'Plain') });
    const ref = openModal(Plain);
    expect(ref.body.querySelector('[kp-modal-content] p')!.textContent).toBe('Plain');
    ref.close(undefined);
    await ref.closed;
  });

  it('refuses useDialogRef outside a modal', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    await mount(defineComponent({ setup: () => { useDialogRef(); return () => null; } }));
    expect(String(errors[0])).toContain('only available inside a component opened with openModal()');
    warn.mockRestore();
  });
});
