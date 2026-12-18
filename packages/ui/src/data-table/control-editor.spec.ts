import { defineBehavior, defineLookup, defineTable, en, flushBehaviors, getBehavior, registerLookup, registerTable, setLocale, type KpCellEditor } from '@ketpsi-net/ui-core';
import { KpLookup } from '../lookup/lookup';
import { KpMask } from '../mask/mask';
import { KpTags } from '../tags/tags';
import { controlEditor } from './control-editor';
import { KpDataTable } from './data-table';

interface Row {
  id: number;
  name: string;
  card: string | null;
  arz: number | null;
  labels: string[];
}

const data = (): Row[] => [
  { id: 1, name: 'One', card: '12345678', arz: 2, labels: ['a'] },
  { id: 2, name: 'Two', card: null, arz: null, labels: [] },
];

beforeAll(() => {
  defineBehavior(KpDataTable);
  defineBehavior(KpMask);
  defineBehavior(KpTags);
  registerLookup(
    'editor-arz',
    defineLookup({
      load: () => [
        { id: 1, title: 'Rial' },
        { id: 2, title: 'Dollar' },
      ],
      value: item => item.id,
      display: item => item.title,
    }),
  );
});
beforeEach(() => setLocale(en));
afterEach(() => {
  setLocale(en);
  document.body.replaceChildren();
  flushBehaviors();
});

const settle = () => new Promise(resolve => setTimeout(resolve));
const key = (target: Element, name: string, init: KeyboardEventInit = {}) => target.dispatchEvent(new KeyboardEvent('keydown', { key: name, bubbles: true, cancelable: true, ...init }));

async function render(editors: Record<string, KpCellEditor<Row>>) {
  registerTable(
    'test-editors',
    defineTable<Row>({
      rowNumber: false,
      editable: true,
      load: data,
      columns: [
        { field: 'name', title: 'Name' },
        { field: 'card', title: 'Card', ...(editors['card'] ? { editor: editors['card'] } : {}) },
        { field: 'arz', title: 'Currency', type: 'lookup', lookup: 'editor-arz', ...(editors['arz'] ? { editor: editors['arz'] } : {}) },
        { field: 'labels', title: 'Labels', ...(editors['labels'] ? { editor: editors['labels'] } : {}) },
      ],
    }),
  );
  document.body.innerHTML = '<button id="outside">outside</button><table kp-data-table="test-editors" id="grid"></table>';
  flushBehaviors();
  await settle();
  const table = document.querySelector('table')!;
  const grid = getBehavior(table, KpDataTable)! as KpDataTable<Row>;
  const cell = (row: number, column: number) => table.tBodies[0]!.rows[row]!.cells[column]!;
  const changes: unknown[] = [];
  table.addEventListener('kp-cell-change', event => changes.push((event as CustomEvent).detail));
  return { table, grid, cell, changes };
}

function type(input: HTMLInputElement, text: string) {
  input.focus();
  for (const char of text) {
    input.setRangeText(char, input.selectionStart ?? input.value.length, input.selectionEnd ?? input.value.length, 'end');
    input.dispatchEvent(new Event('input', { bubbles: true }));
  }
}

describe('controlEditor', () => {
  it('shows the cell value through the control, saves the typed value on Enter and moves on', async () => {
    const { grid, cell, changes } = await render({ card: controlEditor('<input kp-mask="9999 9999">') });
    cell(0, 1).focus();
    key(cell(0, 1), 'Enter');
    const input = cell(0, 1).querySelector<HTMLInputElement>('input[kp-data-table-editor]')!;
    expect(input).not.toBeNull();
    expect(input.value).toBe('1234 5678'); // written through the mask
    expect(input.getAttribute('aria-label')).toBe('Card');
    expect(document.activeElement).toBe(input);
    input.value = '';
    type(input, '87654321');
    expect(input.value).toBe('8765 4321');
    key(input, 'Enter');
    expect(grid.rows[0]!.card).toBe('87654321'); // the mask's typed value, not its display text
    expect(changes).toEqual([{ row: grid.rows[0], column: 'card', value: '87654321', oldValue: '12345678' }]);
    expect(cell(0, 1).textContent).toBe('87654321');
    expect(cell(0, 1).hasAttribute('data-editing')).toBe(false);
    expect(grid.statusOf(grid.rows[0]!)).toBe('changed');
    // Enter moves to the next editable cell.
    expect(cell(0, 2).querySelector('[kp-data-table-editor]')).not.toBeNull();
  });

  it('Escape cancels and leaves the value; an untouched editor saves nothing', async () => {
    const { grid, cell, changes } = await render({ card: controlEditor('<input kp-mask="9999 9999">') });
    cell(0, 1).focus();
    key(cell(0, 1), 'Enter');
    let input = cell(0, 1).querySelector<HTMLInputElement>('input')!;
    input.value = '';
    type(input, '1111');
    key(input, 'Escape');
    expect(grid.rows[0]!.card).toBe('12345678');
    expect(cell(0, 1).querySelector('input')).toBeNull();
    expect(document.activeElement).toBe(cell(0, 1));

    key(cell(0, 1), 'F2');
    input = cell(0, 1).querySelector<HTMLInputElement>('input')!;
    key(input, 'Tab'); // saves the untouched value: nothing changes
    expect(changes).toEqual([]);
    expect(grid.statusOf(grid.rows[0]!)).toBe('unchanged');
    expect(grid.rows[0]!.card).toBe('12345678');
  });

  it('a double click on an editable cell starts editing it', async () => {
    const { cell } = await render({ card: controlEditor('<input kp-mask="9999 9999">') });
    const target = cell(0, 1);
    target.dispatchEvent(new MouseEvent('click', { bubbles: true, detail: 1 }));
    target.dispatchEvent(new MouseEvent('click', { bubbles: true, detail: 2 }));
    target.dispatchEvent(new MouseEvent('dblclick', { bubbles: true, detail: 2 }));
    const input = target.querySelector<HTMLInputElement>('input');
    expect(input).not.toBeNull();
    expect(document.activeElement).toBe(input);
  });

  it('Tab saves the edit', async () => {
    const { grid, cell } = await render({ card: controlEditor('<input kp-mask="9999 9999">') });
    cell(1, 1).focus();
    key(cell(1, 1), 'Enter');
    const input = cell(1, 1).querySelector<HTMLInputElement>('input')!;
    expect(input.value).toBe('');
    type(input, '1234');
    key(input, 'Tab');
    expect(grid.rows[1]!.card).toBe('1234');
  });

  it('writes a lookup through the component and reads its typed value back', async () => {
    const { grid, cell } = await render({ arz: controlEditor('<select kp-lookup="editor-arz"></select>') });
    cell(0, 2).focus();
    key(cell(0, 2), 'Enter');
    await settle();
    const select = cell(0, 2).querySelector<HTMLSelectElement>('select[kp-data-table-editor]')!;
    expect(getBehavior(select, KpLookup)).toBeDefined();
    expect(select.value).toBe('2');
    getBehavior(select, KpLookup)!.setValue(1);
    select.dispatchEvent(new Event('change', { bubbles: true }));
    key(select, 'Tab');
    expect(grid.rows[0]!.arz).toBe(1);
    expect(cell(0, 2).textContent).toBe('Rial');
  });

  it('works with a tags input, a wrapper element and a markup function', async () => {
    const { grid, cell } = await render({
      labels: controlEditor(() => {
        const wrapper = document.createElement('div');
        wrapper.innerHTML = '<span>Labels</span><select kp-tags multiple aria-label="Labels field"></select>';
        return wrapper;
      }),
    });
    cell(0, 3).focus();
    key(cell(0, 3), 'Enter');
    const wrapper = cell(0, 3).querySelector<HTMLElement>('div[kp-data-table-editor]')!;
    const input = wrapper.querySelector('select')!;
    expect(getBehavior(input, KpTags)!.tags).toEqual(['a']);
    expect(input.getAttribute('aria-label')).toBe('Labels field'); // the markup's own name is kept
    expect(document.activeElement!.hasAttribute('kp-tags-input')).toBe(true); // the control forwards focus to its text box
    getBehavior(input, KpTags)!.tags = ['a', 'b'];
    input.dispatchEvent(new Event('change', { bubbles: true }));
    key(input, 'Enter');
    expect(grid.rows[0]!.labels).toEqual(['a', 'b']);
  });

  it('counts a popup outside the cell as inside, and saves when focus really leaves', async () => {
    const { grid, cell } = await render({ card: controlEditor('<input kp-mask="9999 9999">') });
    cell(0, 1).focus();
    key(cell(0, 1), 'Enter');
    const input = cell(0, 1).querySelector<HTMLInputElement>('input')!;
    input.value = '';
    type(input, '1111');
    // A control's popup (calendar, list) lives in the body, as a popover.
    const popup = document.createElement('div');
    popup.setAttribute('popover', 'manual');
    popup.innerHTML = '<button type="button" id="in-popup">pick</button>';
    document.body.append(popup);
    popup.querySelector('button')!.focus();
    await settle();
    await settle();
    expect(cell(0, 1).hasAttribute('data-editing')).toBe(true);
    expect(grid.rows[0]!.card).toBe('12345678');
    // Clicking inside the popup is not a click on a row.
    popup.querySelector('button')!.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    expect(cell(0, 1).hasAttribute('data-editing')).toBe(true);

    document.getElementById('outside')!.focus();
    await settle();
    await settle();
    expect(cell(0, 1).hasAttribute('data-editing')).toBe(false);
    expect(grid.rows[0]!.card).toBe('1111');
  });

  it('refuses markup without a control or an element', async () => {
    const { grid } = await render({});
    const column = grid.definition!.columns[0]!;
    const context = { row: data()[0]!, column, value: null, signal: new AbortController().signal };
    expect(() => controlEditor('<div>no field</div>').create(context)).toThrow(/no input/);
    expect(() => controlEditor('   ').create(context)).toThrow(/one element/);
  });
});

describe('a hand-written KpCellEditor', () => {
  it('gets the row, column, value and a signal, and its value is saved', async () => {
    const seen: { value: unknown; row: Row; column: string; aborted: boolean[] } = { value: undefined, row: undefined as never, column: '', aborted: [] };
    const calls: string[] = [];
    const editor: KpCellEditor<Row> = {
      create(context) {
        seen.value = context.value;
        seen.row = context.row;
        seen.column = context.column.title;
        context.signal.addEventListener('abort', () => seen.aborted.push(true));
        const element = document.createElement('div');
        element.innerHTML = '<button type="button">A</button><button type="button">B</button>';
        let chosen = String(context.value ?? '');
        element.addEventListener('click', event => {
          chosen = (event.target as HTMLElement).textContent ?? '';
        });
        return {
          element,
          value: () => chosen,
          attached: () => calls.push(`attached:${element.isConnected}`),
          focus: () => {
            calls.push('focus');
            element.querySelectorAll('button')[1]!.focus();
          },
        };
      },
    };
    const { grid, cell, changes } = await render({ card: editor });
    cell(0, 1).focus();
    key(cell(0, 1), 'Enter');
    expect(seen).toMatchObject({ value: '12345678', column: 'Card' });
    expect(seen.row).toBe(grid.rows[0]);
    expect(calls).toEqual(['attached:true', 'focus']);
    const wrapper = cell(0, 1).querySelector<HTMLElement>('[kp-data-table-editor]')!;
    expect(document.activeElement).toBe(wrapper.querySelectorAll('button')[1]);
    wrapper.querySelectorAll('button')[0]!.click();
    key(document.activeElement!, 'Enter');
    expect(grid.rows[0]!.card).toBe('A');
    expect(changes).toHaveLength(1);
    expect(seen.aborted).toEqual([true]); // editing ended
  });

  it('saves without any input event (the editor owns its value), and Escape cancels and aborts', async () => {
    const aborted = vi.fn();
    const editor: KpCellEditor<Row> = {
      create(context) {
        context.signal.addEventListener('abort', aborted);
        const element = document.createElement('input');
        return { element, value: () => 'fixed' };
      },
    };
    const { grid, cell } = await render({ card: editor });
    cell(0, 1).focus();
    key(cell(0, 1), 'Enter');
    expect(document.activeElement).toBe(cell(0, 1).querySelector('input')); // default focus: the first control
    key(document.activeElement!, 'Escape');
    expect(grid.rows[0]!.card).toBe('12345678');
    expect(aborted).toHaveBeenCalledTimes(1);

    key(cell(0, 1), 'Enter');
    key(document.activeElement!, 'Enter');
    expect(grid.rows[0]!.card).toBe('fixed');
    expect(aborted).toHaveBeenCalledTimes(2);
  });

  it('typing on the cell does not start a custom editor; Enter does', async () => {
    const created = vi.fn();
    const editor: KpCellEditor<Row> = {
      create() {
        created();
        return { element: document.createElement('input'), value: () => 'x' };
      },
    };
    const { cell } = await render({ card: editor });
    cell(0, 1).focus();
    key(cell(0, 1), 'a');
    expect(created).not.toHaveBeenCalled();
    key(cell(0, 1), 'Enter');
    expect(created).toHaveBeenCalledTimes(1);
  });
});
