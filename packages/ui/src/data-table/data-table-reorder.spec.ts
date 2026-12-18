import { defineBehavior, defineTable, en, flushBehaviors, getBehavior, registerTable, setLocale } from '@ketpsi-net/ui-core';
import { fa } from '@ketpsi-net/ui-locale-fa';
import { KpDataTable, type KpRowReorderDetail } from './data-table';

interface Row {
  id: number;
  name: string;
}

const rows = (count: number): Row[] => Array.from({ length: count }, (_, index) => ({ id: index + 1, name: `Row${index + 1}` }));
const columns = [{ field: 'name', title: 'Name' }, { field: 'id', title: 'Id', type: 'number' }] as const;

beforeAll(() => defineBehavior(KpDataTable));
beforeEach(() => setLocale(en));
afterEach(() => {
  setLocale(en);
  document.body.replaceChildren();
  flushBehaviors();
});

const settle = () => new Promise(resolve => setTimeout(resolve));
const key = (target: Element, name: string, init: KeyboardEventInit = {}) => target.dispatchEvent(new KeyboardEvent('keydown', { key: name, bubbles: true, cancelable: true, ...init }));
const drag = (target: Element, type: string, clientY = 0) => target.dispatchEvent(new MouseEvent(type, { bubbles: true, cancelable: true, clientY }));

async function render(definition: Parameters<typeof registerTable>[1]) {
  registerTable('test-reorder', definition);
  document.body.innerHTML = '<table kp-data-table="test-reorder" id="grid"></table>';
  flushBehaviors();
  await settle();
  const table = document.querySelector('table')!;
  const grid = getBehavior(table, KpDataTable)! as KpDataTable<Row>;
  const trs = () => [...table.tBodies[0]!.rows].filter(tr => !tr.hasAttribute('data-kp-virtual-spacer'));
  const names = () => grid.rows.map(row => row.name);
  const handle = (index: number) => trs()[index]!.querySelector<HTMLElement>('[kp-data-table-handle]')!;
  const cell = (row: number, column: number) => trs()[row]!.cells[column]!;
  const status = () => table.closest('[kp-data-table-frame]')!.querySelector('[kp-data-table-status]')!.textContent;
  return { table, grid, trs, names, handle, cell, status };
}

describe('kp-data-table row reorder', () => {
  it('adds a handle column at the start; tables without `reorder` have none', async () => {
    const { table, handle, trs } = await render(defineTable<Row>({ columns, reorder: true, load: () => rows(3) }));
    expect(table.tHead!.rows[0]!.cells[0]!.getAttribute('aria-label')).toBe('Move row');
    expect(handle(0).getAttribute('draggable')).toBe('true');
    expect(handle(0).getAttribute('aria-disabled')).toBeNull();
    expect(trs()[0]!.cells[0]!.contains(handle(0))).toBe(true);
    document.body.replaceChildren();
    flushBehaviors();
    const plain = await render(defineTable<Row>({ columns, load: () => rows(3) }));
    expect(plain.table.querySelector('[kp-data-table-handle]')).toBeNull();
  });

  it('moves the current row with Alt+Shift+Down / Up, Home and End, keeping focus on it', async () => {
    const { grid, names, cell, status } = await render(defineTable<Row>({ columns, reorder: true, load: () => rows(5) }));
    const onReorder = vi.fn();
    const onRows = vi.fn();
    grid.element.addEventListener('kp-row-reorder', event => onReorder((event as CustomEvent<KpRowReorderDetail<Row>>).detail));
    grid.element.addEventListener('kp-rows-change', event => onRows((event as CustomEvent).detail));
    cell(1, 2).focus();
    key(cell(1, 2), 'ArrowDown', { altKey: true, shiftKey: true });
    expect(names()).toEqual(['Row1', 'Row3', 'Row2', 'Row4', 'Row5']);
    expect(onReorder).toHaveBeenCalledWith({ row: grid.rows[2], from: 1, to: 2 });
    expect(onRows).toHaveBeenCalledWith({ added: [], removed: [], moved: [grid.rows[2]] });
    expect(status()).toBe('Row2: 3 of 5');
    expect(grid.currentRow!.name).toBe('Row2');
    expect(document.activeElement).toBe(cell(2, 2));

    key(document.activeElement!, 'ArrowUp', { altKey: true, shiftKey: true });
    expect(names()).toEqual(['Row1', 'Row2', 'Row3', 'Row4', 'Row5']);
    key(document.activeElement!, 'End', { altKey: true, shiftKey: true });
    expect(names()).toEqual(['Row1', 'Row3', 'Row4', 'Row5', 'Row2']);
    expect(status()).toBe('Row2: 5 of 5');
    key(document.activeElement!, 'Home', { altKey: true, shiftKey: true });
    expect(names()[0]).toBe('Row2');
    expect(document.activeElement).toBe(cell(0, 2));
    // At the top already: nothing moves, no event.
    onReorder.mockClear();
    key(document.activeElement!, 'ArrowUp', { altKey: true, shiftKey: true });
    expect(onReorder).not.toHaveBeenCalled();
  });

  it('reports the new order in rows and changes, and no change once the order is back', async () => {
    const { grid, cell } = await render(defineTable<Row>({ columns, reorder: true, load: () => rows(4) }));
    expect(grid.changes.moved).toBe(false);
    expect(grid.changes.order.map(row => row.id)).toEqual([1, 2, 3, 4]);
    cell(0, 2).focus();
    key(cell(0, 2), 'ArrowDown', { altKey: true, shiftKey: true });
    expect(grid.changes.moved).toBe(true);
    expect(grid.changes.order.map(row => row.id)).toEqual([2, 1, 3, 4]);
    expect(grid.changes.changed).toEqual([]);
    expect(grid.rows.map(row => row.id)).toEqual([2, 1, 3, 4]);
    key(document.activeElement!, 'ArrowUp', { altKey: true, shiftKey: true });
    expect(grid.changes.moved).toBe(false);
    key(document.activeElement!, 'ArrowDown', { altKey: true, shiftKey: true });
    expect(grid.changes.moved).toBe(true);
    grid.acceptChanges();
    expect(grid.changes.moved).toBe(false);
    expect(grid.rows.map(row => row.id)).toEqual([2, 1, 3, 4]);
  });

  it('keeps added rows where the user put them', async () => {
    const { grid } = await render(defineTable<Row>({ columns, reorder: true, editable: true, load: () => rows(3) }));
    const added = grid.addRow({ id: 9, name: 'New' })!;
    key(document.activeElement!, 'Escape');
    expect(grid.rows.at(-1)).toBe(added);
    expect(grid.changes.moved).toBe(false);
    expect(grid.moveRow(added, 0)).toBe(true);
    expect(grid.rows[0]).toBe(added);
    expect(grid.changes.order[0]).toBe(added);
    expect(grid.changes.moved).toBe(true);
    expect(grid.changes.added).toEqual([added]);
  });

  it('moves a row by dragging its handle, with a drop line', async () => {
    const { grid, handle, trs, names, status } = await render(defineTable<Row>({ columns, reorder: true, load: () => rows(5) }));
    drag(handle(0), 'dragstart');
    expect(trs()[0]!.hasAttribute('data-dragging')).toBe(true);
    drag(trs()[2]!.cells[2]!, 'dragover', 1); // lower half of row 3
    expect(trs()[2]!.hasAttribute('data-drop-after')).toBe(true);
    drag(trs()[3]!.cells[2]!, 'dragover', 0); // upper half of row 4: the line moves
    expect(trs()[2]!.hasAttribute('data-drop-after')).toBe(false);
    expect(trs()[3]!.hasAttribute('data-drop-before')).toBe(true);
    const over = drag(trs()[2]!.cells[2]!, 'dragover', 1);
    expect(over).toBe(false); // default prevented: a drop is allowed
    drag(trs()[2]!.cells[2]!, 'drop', 1);
    drag(handle(0), 'dragend');
    expect(names()).toEqual(['Row2', 'Row3', 'Row1', 'Row4', 'Row5']);
    expect(status()).toBe('Row1: 3 of 5');
    expect(grid.changes.moved).toBe(true);
    expect(grid.element.querySelector('[data-drop-before], [data-drop-after], [data-dragging]')).toBeNull();

    // Dropped before a row above the dragged one.
    drag(handle(2), 'dragstart');
    drag(trs()[0]!.cells[2]!, 'drop', 0);
    expect(names()).toEqual(['Row1', 'Row2', 'Row3', 'Row4', 'Row5']);
    expect(grid.changes.moved).toBe(false);
  });

  it('dropping a row on itself moves nothing', async () => {
    const { names, handle, trs } = await render(defineTable<Row>({ columns, reorder: true, load: () => rows(3) }));
    const onReorder = vi.fn();
    document.addEventListener('kp-row-reorder', onReorder);
    drag(handle(1), 'dragstart');
    drag(trs()[1]!.cells[2]!, 'drop', 1);
    expect(names()).toEqual(['Row1', 'Row2', 'Row3']);
    expect(onReorder).not.toHaveBeenCalled();
    document.removeEventListener('kp-row-reorder', onReorder);
  });

  it('a canceled kp-row-reorder leaves the order alone', async () => {
    const { grid, names, handle, trs, cell } = await render(defineTable<Row>({ columns, reorder: true, load: () => rows(3) }));
    grid.element.addEventListener('kp-row-reorder', event => event.preventDefault());
    cell(0, 2).focus();
    key(cell(0, 2), 'ArrowDown', { altKey: true, shiftKey: true });
    expect(names()).toEqual(['Row1', 'Row2', 'Row3']);
    drag(handle(0), 'dragstart');
    drag(trs()[2]!.cells[2]!, 'drop', 1);
    expect(names()).toEqual(['Row1', 'Row2', 'Row3']);
    expect(grid.changes.moved).toBe(false);
    expect(grid.moveRow(grid.rows[0]!, 2)).toBe(false);
  });

  it('is refused while a sort is active: disabled handles say why, keys and drags do nothing', async () => {
    const { grid, handle, trs, names, cell } = await render(defineTable<Row>({ columns, reorder: true, load: () => rows(3) }));
    grid.sortBy('id', 'descending');
    expect(grid.canReorder).toBe(false);
    expect(names()).toEqual(['Row3', 'Row2', 'Row1']);
    expect(handle(0).getAttribute('aria-disabled')).toBe('true');
    expect(handle(0).getAttribute('draggable')).toBeNull();
    expect(handle(0).title).toBe(en.text.moveRowDisabled);
    cell(0, 2).focus();
    key(cell(0, 2), 'ArrowDown', { altKey: true, shiftKey: true });
    expect(names()).toEqual(['Row3', 'Row2', 'Row1']);
    expect(drag(handle(0), 'dragstart')).toBe(false); // canceled
    drag(trs()[2]!.cells[2]!, 'drop', 1);
    expect(names()).toEqual(['Row3', 'Row2', 'Row1']);
    expect(grid.moveRow(grid.rows[0]!, 2)).toBe(false);

    // Without the sort it works again, from the loaded order.
    grid.sortBy('id', null);
    expect(grid.canReorder).toBe(true);
    expect(handle(0).getAttribute('aria-disabled')).toBeNull();
    expect(names()).toEqual(['Row1', 'Row2', 'Row3']);
  });

  it('is refused for a server-paged (query) table and for a tree table', async () => {
    const server = await render(defineTable<Row>({ columns, reorder: true, query: () => ({ rows: rows(3), total: 3 }) }));
    expect(server.grid.canReorder).toBe(false);
    expect(server.handle(0).getAttribute('aria-disabled')).toBe('true');
    expect(server.handle(0).title).toBe(en.text.moveRowDisabled);
    server.cell(0, 2).focus();
    key(server.cell(0, 2), 'ArrowDown', { altKey: true, shiftKey: true });
    expect(server.names()).toEqual(['Row1', 'Row2', 'Row3']);
    expect(server.grid.moveRow(server.grid.rows[0]!, 1)).toBe(false);
    expect(server.grid.changes.moved).toBe(false);

    document.body.replaceChildren();
    flushBehaviors();
    const tree = await render(
      defineTable<Row & { parent?: number }>({ columns, reorder: true, key: row => row.id, parent: row => row.parent, load: () => rows(3) }),
    );
    expect(tree.table.querySelector('[kp-data-table-handle]')).toBeNull();
    expect(tree.grid.canReorder).toBe(false);
  });

  it('with a filter moves among the visible rows and keeps the full order consistent', async () => {
    const data = ['a1', 'b2', 'a3', 'b4', 'a5'].map((name, index) => ({ id: index + 1, name }));
    const { grid, names, cell } = await render(defineTable<Row>({ columns, reorder: true, load: () => data }));
    grid.setFilter('name', 'a');
    expect(names()).toEqual(['a1', 'a3', 'a5']);
    const onReorder = vi.fn();
    grid.element.addEventListener('kp-row-reorder', event => onReorder((event as CustomEvent<KpRowReorderDetail<Row>>).detail));
    cell(2, 2).focus();
    key(cell(2, 2), 'ArrowUp', { altKey: true, shiftKey: true });
    // Indexes are among the visible rows; hidden rows keep their place next to the row they followed.
    expect(onReorder).toHaveBeenCalledWith({ row: data[4], from: 2, to: 1 });
    expect(names()).toEqual(['a1', 'a5', 'a3']);
    expect(grid.changes.order.map(row => row.id)).toEqual([1, 2, 5, 3, 4]);
    grid.setFilter('name', '');
    expect(names()).toEqual(['a1', 'b2', 'a5', 'a3', 'b4']);
  });

  it('the page follows a row moved past the page edge', async () => {
    const { grid, names, cell } = await render(defineTable<Row>({ columns, reorder: true, pageSize: 3, load: () => rows(7) }));
    cell(2, 2).focus();
    key(cell(2, 2), 'ArrowDown', { altKey: true, shiftKey: true });
    expect(grid.page).toBe(2);
    expect(grid.currentRow!.name).toBe('Row3');
    expect(names()).toEqual(['Row1', 'Row2', 'Row4', 'Row3', 'Row5', 'Row6', 'Row7']);
    expect(document.activeElement!.closest('tr')!.cells[2]!.textContent).toBe('Row3');
  });

  it('works while windowed: the moved row stays rendered and focused', async () => {
    const { grid, trs, names } = await render(defineTable<Row>({ columns, reorder: true, pageSize: 0, load: () => rows(500) }));
    expect(grid.windowed).toBe(true);
    const first = trs()[0]!.cells[2]!;
    first.focus();
    key(first, 'End', { altKey: true, shiftKey: true });
    expect(names().at(-1)).toBe('Row1');
    expect(names()[0]).toBe('Row2');
    expect(grid.currentRow!.name).toBe('Row1');
    expect(trs().length).toBeLessThan(60);
    expect(document.activeElement!.closest('tr')!.cells[2]!.textContent).toBe('Row1');
    expect(trs().at(-1)!.cells[2]!.textContent).toBe('Row1');

    // A dragged row stays rendered; the drop moves it.
    key(document.activeElement!, 'Home', { altKey: true, shiftKey: true });
    drag(trs()[0]!.querySelector('[kp-data-table-handle]')!, 'dragstart');
    expect(trs()[0]!.hasAttribute('data-dragging')).toBe(true);
    drag(trs()[3]!.cells[2]!, 'drop', 1);
    expect(names().slice(0, 4)).toEqual(['Row2', 'Row3', 'Row4', 'Row1']);
  });

  it('announces in the locale, with its digits', async () => {
    setLocale(fa);
    const { cell, status, table } = await render(defineTable<Row>({ columns, reorder: true, load: () => rows(5) }));
    expect(table.tHead!.rows[0]!.cells[0]!.getAttribute('aria-label')).toBe(fa.text.moveRow);
    cell(0, 2).focus();
    key(cell(0, 2), 'ArrowDown', { altKey: true, shiftKey: true });
    expect(status()).toContain('۲ از ۵');
  });

  it('with a row detail the keys still open and close it', async () => {
    const { grid, cell } = await render(defineTable<Row>({ columns, reorder: true, load: () => rows(3), detail: () => 'x' }));
    // handle, expand, number, name
    cell(0, 3).focus();
    key(cell(0, 3), 'ArrowDown', { altKey: true });
    expect(grid.expandedRows).toHaveLength(1);
    key(document.activeElement!, 'ArrowDown', { altKey: true, shiftKey: true });
    expect(grid.rows.map(row => row.id)).toEqual([2, 1, 3]);
  });
});
