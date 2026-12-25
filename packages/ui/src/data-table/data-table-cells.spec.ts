import { defineBehavior, defineTable, en, flushBehaviors, getBehavior, type KpColumn, registerTable, setLocale } from '@ketpsi/ui-core';
import { fa } from '@ketpsi/ui-locale-fa';
import { KpDataTable } from './data-table';

interface User {
  id: number;
  name: string;
  active: boolean;
}

const settle = () => new Promise(resolve => setTimeout(resolve));
const key = (target: Element, name: string) => target.dispatchEvent(new KeyboardEvent('keydown', { key: name, bubbles: true, cancelable: true }));

function button(label: string, click?: () => void): HTMLButtonElement {
  const element = document.createElement('button');
  element.type = 'button';
  element.textContent = label;
  if (click) element.addEventListener('click', click);
  return element;
}

/** Two buttons in a column with nothing else. */
const actions = (clicked: (row: User, action: string) => void = () => {}): KpColumn<User> => ({
  id: 'actions',
  title: 'Actions',
  render: (_value, row) => {
    const both = document.createDocumentFragment();
    both.append(button('Edit', () => clicked(row, 'edit')), button('Delete', () => clicked(row, 'delete')));
    return both;
  },
});

async function render(columns: readonly KpColumn<User>[], options: Partial<Parameters<typeof defineTable<User>>[0]> = {}) {
  registerTable('test-users', defineTable<User>({
    key: user => user.id,
    columns,
    rowNumber: false,
    load: () => [{ id: 1, name: 'Sara', active: true }, { id: 2, name: 'Ali', active: false }, { id: 3, name: 'Mina', active: true }],
    ...options,
  }));
  document.body.innerHTML = '<table kp-data-table="test-users"></table>';
  flushBehaviors();
  await settle();
  const table = document.querySelector('table')!;
  const grid = getBehavior(table, KpDataTable)! as unknown as KpDataTable<User>;
  const cell = (row: number, column: number) => table.tBodies[0]!.rows[row]!.cells[column]!;
  return { table, grid, cell };
}

beforeAll(() => defineBehavior(KpDataTable));
beforeEach(() => setLocale(en));
afterEach(() => {
  setLocale(en);
  document.body.replaceChildren();
  flushBehaviors();
  vi.restoreAllMocks();
});

describe('kp-data-table render', () => {
  it('shows an element, text or nothing, and gives the value, the row and the default text', async () => {
    const calls: unknown[] = [];
    const { cell } = await render([
      { field: 'name', title: 'Name', render: (value, row, { text }) => { calls.push([value, row.id, text]); return row.id === 1 ? button('Sara') : row.id === 2 ? '<b>Ali</b>' : null; } },
    ]);
    expect(calls).toEqual([['Sara', 1, 'Sara'], ['Ali', 2, 'Ali'], ['Mina', 3, 'Mina']]);
    expect(cell(0, 0).querySelector('button')!.textContent).toBe('Sara');
    expect(cell(1, 0).textContent).toBe('<b>Ali</b>'); // text, never markup
    expect(cell(1, 0).children).toHaveLength(0);
    expect(cell(2, 0).textContent).toBe('');
  });

  it('gives the text in the digits of the locale', async () => {
    setLocale(fa);
    const { cell } = await render([{ field: 'id', title: 'Id', type: 'number', render: (_value, _row, { text }) => text }]);
    expect(cell(0, 0).textContent).toBe('۱');
  });

  it('keeps the digits and direction a column asks for, also while editing', async () => {
    setLocale(fa);
    const { cell } = await render([{ field: 'id', title: 'Id', type: 'number' }, { field: 'name', title: 'Name', value: user => `10.0.0.${user.id}`, digits: 'latn', dir: 'ltr' }], { editable: true });
    expect([cell(0, 0).textContent, cell(0, 1).textContent]).toEqual(['۱', '10.0.0.1']);
    expect([cell(0, 0).dir, cell(0, 1).dir, cell(0, 1).style.textAlign]).toEqual(['', 'ltr', 'left']);
    cell(0, 1).focus();
    key(cell(0, 1), 'Enter');
    expect(cell(0, 1).querySelector('input')!.closest('[digits]')!.getAttribute('digits')).toBe('latn');
  });

  it('gives the total of a column its digits', async () => {
    setLocale(fa);
    const { table } = await render([{ field: 'name', title: 'Name' }, { field: 'id', title: 'Id', type: 'number', total: 'sum', digits: 'latn' }]);
    expect(table.tFoot!.rows[0]!.cells[1]!.textContent).toBe('6');
  });

  it('leaves a click on a control to it: the row is not selected or activated', async () => {
    const clicked = vi.fn();
    const { table, grid, cell } = await render([{ field: 'name', title: 'Name' }, actions(clicked)]);
    const activated = vi.fn();
    table.addEventListener('kp-row-activate', activated);
    const edit = cell(1, 1).querySelector('button')!;
    edit.focus();
    edit.click();
    edit.dispatchEvent(new MouseEvent('dblclick', { bubbles: true }));
    expect(clicked).toHaveBeenCalledWith(expect.objectContaining({ id: 2 }), 'edit');
    expect(grid.selectedRows).toEqual([]);
    expect(activated).not.toHaveBeenCalled();
    expect(document.activeElement).toBe(edit);
    cell(1, 1).click(); // the cell around it still selects
    expect(grid.selectedRows.map(user => user.id)).toEqual([2]);
  });

  it('keeps one Tab stop; Enter goes into the cell, arrows move between its buttons, Escape comes back', async () => {
    const { table, cell } = await render([{ field: 'name', title: 'Name' }, actions()]);
    const [edit, remove] = [...cell(0, 1).querySelectorAll('button')];
    expect([edit!.tabIndex, remove!.tabIndex]).toEqual([-1, -1]);
    cell(0, 1).focus();
    key(cell(0, 1), 'Enter');
    expect(document.activeElement).toBe(edit);
    expect(table.querySelectorAll('tbody [tabindex="0"]')).toHaveLength(1);
    key(edit!, 'ArrowRight');
    expect(document.activeElement).toBe(remove);
    key(remove!, 'Escape');
    expect(document.activeElement).toBe(cell(0, 1));
    key(cell(0, 1), 'Enter');
    key(edit!, 'ArrowLeft'); // past the first control: the next cell
    expect(document.activeElement).toBe(cell(0, 0));
  });

  it('takes controls added to the cell later out of the tab order too', async () => {
    const { cell } = await render([{ field: 'name', title: 'Name' }, { id: 'later', title: 'Later', render: () => document.createElement('span') }]);
    const late = button('Late');
    cell(0, 1).querySelector('span')!.append(late);
    await settle();
    expect(late.tabIndex).toBe(-1);
  });

  it('leaves Enter, Space and typing to a control', async () => {
    const { grid, cell } = await render([{ field: 'name', title: 'Name' }, { id: 'note', title: 'Note', render: () => document.createElement('input') }]);
    const input = cell(0, 1).querySelector('input')!;
    input.focus();
    for (const name of ['Enter', ' ', 'a', 'ArrowLeft', 'ArrowDown']) expect(key(input, name)).toBe(true);
    expect(grid.selectedRows).toEqual([]);
    expect(document.activeElement).toBe(input);
  });

  it('Enter still activates the row on a custom cell without controls', async () => {
    const { table, cell } = await render([{ field: 'name', title: 'Name', render: value => String(value) }]);
    const activated = vi.fn();
    table.addEventListener('kp-row-activate', activated);
    cell(0, 0).focus();
    key(cell(0, 0), 'Enter');
    expect(activated).toHaveBeenCalledOnce();
  });

  it('aborts the signal when the cell is drawn again, leaves the page or the table goes away', async () => {
    const signals = new Map<number, AbortSignal[]>();
    const { table, grid } = await render(
      [{ field: 'name', title: 'Name', render: (value, row, { signal }) => { signals.set(row.id, [...(signals.get(row.id) ?? []), signal]); return String(value); } }],
      { pageSize: 2 },
    );
    const aborted = (id: number) => signals.get(id)!.map(signal => signal.aborted);
    expect(aborted(1)).toEqual([false]);
    grid.refreshRow(grid.rows[0]!);
    await settle();
    expect(aborted(1)).toEqual([true, false]);
    expect(aborted(2)).toEqual([false]);
    await grid.goToPage(2);
    await settle();
    expect(aborted(1)).toEqual([true, true]);
    expect(aborted(3)).toEqual([false]);
    table.closest('[kp-data-table-frame]')!.remove();
    flushBehaviors();
    expect(aborted(3)).toEqual([true]);
  });

  it('aborts every signal when no rows are left', async () => {
    const signals: AbortSignal[] = [];
    const { grid } = await render([{ field: 'name', title: 'Name', filter: true, render: (value, _row, { signal }) => { signals.push(signal); return String(value); } }]);
    grid.setFilter('name', 'nobody');
    await settle();
    expect(signals.every(signal => signal.aborted)).toBe(true);
  });

  it('keeps the focus on the same button when its row is drawn again', async () => {
    const { grid, cell } = await render([{ field: 'name', title: 'Name' }, actions()]);
    const old = cell(1, 1).querySelectorAll('button')[1]!;
    old.focus();
    grid.refreshRow(grid.rows[1]!);
    const now = cell(1, 1).querySelectorAll('button')[1]!;
    expect(now).not.toBe(old);
    expect(document.activeElement).toBe(now);
    await grid.reload();
    expect(document.activeElement).toBe(cell(1, 1).querySelectorAll('button')[1]);
  });

  it('filters and sorts by the value, not by what is drawn', async () => {
    const { grid } = await render([{ field: 'name', title: 'Name', sortable: true, filter: true, render: () => 'same' }]);
    grid.sortBy('name', 'ascending');
    expect(grid.rows.map(user => user.name)).toEqual(['Ali', 'Mina', 'Sara']);
    grid.setFilter('name', 'min');
    expect(grid.rows.map(user => user.name)).toEqual(['Mina']);
  });

  it('still edits a column with a field', async () => {
    const { grid, cell } = await render([{ field: 'name', title: 'Name', render: value => button(String(value)) }], { editable: true });
    cell(0, 0).focus();
    key(cell(0, 0), 'Enter');
    const input = cell(0, 0).querySelector<HTMLInputElement>('input[kp-data-table-editor]')!;
    input.value = 'Zahra';
    input.dispatchEvent(new Event('input', { bubbles: true }));
    key(input, 'Enter');
    expect(grid.rows[0]!.name).toBe('Zahra');
    expect(cell(0, 0).querySelector('button')!.textContent).toBe('Zahra');
  });

  it('opens and closes a tree row whose tree column has a custom cell', async () => {
    const { grid, cell } = await render([{ field: 'name', title: 'Name', render: value => button(String(value)) }], { parent: user => (user.id === 1 ? null : 1) });
    expect(grid.pageRows).toHaveLength(1);
    cell(0, 0).querySelector<HTMLElement>('[kp-data-table-tree-toggle]')!.click();
    expect(grid.pageRows).toHaveLength(3);
  });

  it('leaves a column of buttons out of the Excel export', async () => {
    let file: Blob | undefined;
    vi.stubGlobal('URL', Object.assign(URL, { createObjectURL: (blob: Blob) => ((file = blob), 'blob:x'), revokeObjectURL: () => {} }));
    vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {});
    const { grid } = await render([{ field: 'name', title: 'Name', render: () => button('drawn') }, actions()]);
    grid.exportExcel();
    const bytes = await new Promise<string>(resolve => {
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result as string);
      reader.readAsText(file!);
    });
    vi.unstubAllGlobals();
    expect(bytes).toContain('Name');
    expect(bytes).toContain('Sara'); // the value, not the button
    expect(bytes).not.toContain('drawn');
    expect(bytes).not.toContain('Actions');
  });

  it('shows the plain text when render throws', async () => {
    const error = vi.spyOn(console, 'error').mockImplementation(() => {});
    const { cell } = await render([{ field: 'name', title: 'Name', render: () => { throw new Error('no'); } }]);
    expect(cell(0, 0).textContent).toBe('Sara');
    expect(error).toHaveBeenCalled();
  });
});
