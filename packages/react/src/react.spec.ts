import { KpDataTable, KpDialog, KpList, KpNumber, KpRating, KpTree, KpTriStateCheckbox } from '@ketpsi/ui';
import { defineBehavior, defineTable, flushBehaviors, getBehavior, registerTable, setPropertySilently } from '@ketpsi/ui-core';
import { act, createElement as h, useEffect, useRef, useState, type ReactNode } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { DataTable } from './data-table';
import { useKpEvent } from './events';
import { openModal, useDialogRef } from './modal';
import { readKpValue } from '@ketpsi/ui';
import { useKpValue } from './value';

/** Props with kp-* attributes: JSX accepts hyphenated names, createElement's object type does not. */
const attrs = (props: Record<string, unknown>) => props as object;

// React's act() warns unless the environment says tests drive it.
(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

beforeAll(() => [KpNumber, KpTriStateCheckbox, KpList, KpRating, KpDataTable, KpDialog].forEach(defineBehavior));

let root: Root | undefined;
let container: HTMLElement;
beforeEach(() => {
  container = document.createElement('div');
  document.body.append(container);
});
afterEach(() => {
  act(() => root?.unmount());
  root = undefined;
  document.body.replaceChildren();
  flushBehaviors();
});

function render(node: ReactNode): void {
  root ??= createRoot(container);
  act(() => root!.render(node));
  flushBehaviors();
}

/** Typing: the text changes without the value setter (which counts as code), then `input` fires. */
function type(input: HTMLInputElement, text: string): void {
  act(() => {
    setPropertySilently(input, 'value', text);
    input.dispatchEvent(new InputEvent('input', { bubbles: true, inputType: 'insertText' }));
  });
}

describe('useKpValue', () => {
  it('gives React a number from kp-number and writes a number set in state', () => {
    const seen: (number | null)[] = [];
    let set!: (value: number | null) => void;
    function Amount() {
      const [amount, setAmount] = useState<number | null>(1200);
      set = setAmount;
      return h('input', attrs({
        type: 'text',
        'kp-number': '',
        'group-separator': ',',
        ref: useKpValue(amount, value => {
          seen.push(value);
          setAmount(value);
        }),
      }));
    }
    render(h(Amount));
    const input = container.querySelector('input')!;
    expect(input.value).toBe('1,200');
    type(input, '5000');
    expect(seen).toEqual([5000]);
    expect(input.value).toBe('5,000');
    act(() => set(2500000));
    expect(input.value).toBe('2,500,000');
    expect(getBehavior(input, KpNumber)!.formValue).toBe(2500000);
    // Writing the state back does not call onValue again.
    expect(seen).toEqual([5000]);
  });

  it('keeps a tri-state\'s either apart from no', () => {
    const seen: unknown[] = [];
    function Changed() {
      const [state, setState] = useState<boolean | null>(false);
      return h('input', attrs({ type: 'checkbox', 'kp-tristate': '', ref: useKpValue(state, value => (seen.push(value), setState(value))) }));
    }
    render(h(Changed));
    const box = container.querySelector('input')!;
    expect(getBehavior(box, KpTriStateCheckbox)!.state).toBe(false);
    act(() => box.click()); // no → either
    expect(seen).toEqual([null]);
  });

  it('selects kp-list items React renders later, and gives the values of a multiple list', () => {
    const seen: unknown[] = [];
    let addItem!: () => void;
    function Branches() {
      const [values, setValues] = useState<string[]>(['30']);
      const [items, setItems] = useState(['10', '20']);
      addItem = () => setItems(list => [...list, '30']);
      return h(
        'ul',
        attrs({ 'kp-list': '', multiple: true, 'aria-label': 'Branches', ref: useKpValue(values, value => (seen.push(value), setValues(value))) }),
        items.map(value => h('li', { key: value, 'data-value': value }, `Branch ${value}`)),
      );
    }
    render(h(Branches));
    const list = container.querySelector('ul')!;
    expect(readKpValue(list)).toEqual([]);
    act(() => addItem());
    // The observer runs after the DOM change.
    return Promise.resolve().then(() => {
      expect(readKpValue(list)).toEqual(['30']);
      expect(seen).toEqual([]);
    });
  });

  it('reads a kp-rating whose radios the component makes', () => {
    const seen: unknown[] = [];
    function Score() {
      const [score, setScore] = useState<number | null>(3);
      return h('fieldset', attrs({ 'kp-rating': '', name: 'score', max: '5', ref: useKpValue(score, value => (seen.push(value), setScore(value))) }), h('legend', null, 'Score'));
    }
    render(h(Score));
    const fieldset = container.querySelector('fieldset')!;
    expect(readKpValue(fieldset)).toBe(3);
    act(() => fieldset.querySelectorAll('input')[4]!.click());
    expect(seen).toEqual([5]);
  });

});

describe('useKpEvent', () => {
  it('calls the latest handler for a custom event, and stops on unmount', () => {
    const calls: string[] = [];
    function Pager({ label }: { label: string }) {
      const ref = useRef<HTMLElement>(null);
      useKpEvent<CustomEvent<{ page: number }>>(ref, 'kp-page-change', event => calls.push(`${label}:${event.detail.page}`));
      return h('nav', { ref });
    }
    render(h(Pager, { label: 'a' }));
    const fire = (page: number) => container.querySelector('nav')?.dispatchEvent(new CustomEvent('kp-page-change', { detail: { page } }));
    fire(2);
    render(h(Pager, { label: 'b' }));
    fire(3);
    const nav = container.querySelector('nav')!;
    act(() => root!.render(null));
    nav.dispatchEvent(new CustomEvent('kp-page-change', { detail: { page: 4 } }));
    expect(calls).toEqual(['a:2', 'b:3']);
  });
});

describe('kp-tree checkboxes', () => {
  it('binds the checked leaves with useKpValue', () => {
    defineBehavior(KpTree);
    let value: string[] = [];
    function Permissions() {
      const [checked, setChecked] = useState(['edit']);
      value = checked;
      return h('ul', attrs({ 'kp-tree': '', checkboxes: '', ref: useKpValue(checked, setChecked) }),
        h('li', attrs({ 'data-value': 'users' }), h('span', null, 'Users'), h('ul', null, h('li', attrs({ 'data-value': 'view' }), 'View'), h('li', attrs({ 'data-value': 'edit' }), 'Edit'))));
    }
    render(h(Permissions));
    const branch = container.querySelector<HTMLElement>('[data-value="users"]')!;
    expect(branch.getAttribute('aria-checked')).toBe('mixed');
    act(() => branch.querySelector('span')!.click());
    expect(value).toEqual(['view', 'edit']);
  });
});

describe('DataTable', () => {
  it('lets React unmount the table the component moved into its frame', async () => {
    registerTable(
      'react-rows',
      defineTable<{ id: number; name: string }>({ load: () => [{ id: 1, name: 'One' }], columns: [{ field: 'name', title: 'Name' }] }),
    );
    render(h(DataTable, { table: 'react-rows', 'aria-label': 'Rows' }));
    const table = container.querySelector('table')!;
    await act(async () => getBehavior(table, KpDataTable)!.reload());
    expect(container.querySelector('[data-kp-react-table] [kp-data-table-frame] table')).toBe(table);
    expect(table.tBodies[0]!.rows).toHaveLength(1);
    expect(() => act(() => root!.render(null))).not.toThrow();
    expect(container.innerHTML).toBe('');
  });

  it('shows React content in a cell with a column `render`, and unmounts it with the cell', async () => {
    const log: string[] = [];
    function Actions({ name }: { name: string }) {
      useEffect(() => () => void log.push(`gone ${name}`), [name]);
      return h('button', { type: 'button', onClick: () => log.push(`edit ${name}`) }, 'Edit');
    }
    registerTable(
      'react-cells',
      defineTable<{ id: number; name: string }>({
        load: () => [{ id: 1, name: 'One' }],
        columns: [
          {
            id: 'actions',
            title: 'Actions',
            render: (_value, row, { signal }) => {
              const host = document.createElement('span');
              const cell = createRoot(host);
              cell.render(h(Actions, { name: row.name }));
              signal.addEventListener('abort', () => queueMicrotask(() => cell.unmount()));
              return host;
            },
          },
        ],
      }),
    );
    render(h(DataTable, { table: 'react-cells' }));
    const table = container.querySelector('table')!;
    await act(async () => getBehavior(table, KpDataTable)!.reload());
    const button = table.tBodies[0]!.querySelector('button')!;
    expect(button.tabIndex).toBe(-1);
    act(() => button.click());
    expect(log.at(-1)).toBe('edit One');
    log.length = 0;
    await act(async () => root!.render(null));
    flushBehaviors();
    await act(async () => {});
    expect(log).toEqual(['gone One']);
  });
});

describe('openModal', () => {
  it('renders React content in a dialog, closes it with a result and unmounts it', async () => {
    function Edit({ name }: { name: string }) {
      const dialog = useDialogRef<string>();
      return h('button', { type: 'button', onClick: () => dialog.close(name.toUpperCase()) }, `Save ${name}`);
    }
    let ref!: ReturnType<typeof openModal<string>>;
    act(() => {
      ref = openModal<string>(h(Edit, { name: 'box' }), { title: 'Edit', wrap: content => h('section', { 'data-wrapped': '' }, content) });
    });
    const button = ref.body.querySelector<HTMLButtonElement>('[kp-modal-content] [data-wrapped] button')!;
    expect(button.textContent).toBe('Save box');
    act(() => button.click());
    await expect(ref.closed).resolves.toBe('BOX');
    await act(async () => await new Promise(resolve => setTimeout(resolve)));
    expect(document.querySelector('[kp-modal-content] button')).toBeNull();
  });

  it('refuses useDialogRef outside a modal', () => {
    function Lost() {
      useDialogRef();
      return null;
    }
    const error = vi.spyOn(console, 'error').mockImplementation(() => {});
    expect(() => render(h(Lost))).toThrow('only available inside content opened with openModal()');
    error.mockRestore();
  });
});
