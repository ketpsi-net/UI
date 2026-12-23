import { defineBehavior, defineTable, flushBehaviors, getBehavior, registerTable, setLocale, en } from '@ketpsi/ui-core';
import { KpDataTable } from './data-table';

interface Row {
  id: number;
  name: string;
}

const rows = (count: number): Row[] => Array.from({ length: count }, (_, index) => ({ id: index + 1, name: `Row${index + 1}` }));

beforeAll(() => defineBehavior(KpDataTable));
afterEach(() => {
  setLocale(en);
  document.body.replaceChildren();
  flushBehaviors();
});

const settle = () => new Promise(resolve => setTimeout(resolve));
const key = (target: Element, name: string, init: KeyboardEventInit = {}) => target.dispatchEvent(new KeyboardEvent('keydown', { key: name, bubbles: true, cancelable: true, ...init }));

async function render(definition: Parameters<typeof registerTable>[1]) {
  registerTable('test-virtual', definition);
  document.body.innerHTML = '<table kp-data-table="test-virtual" id="grid"></table>';
  flushBehaviors();
  await settle();
  const table = document.querySelector('table')!;
  const grid = getBehavior(table, KpDataTable)! as KpDataTable<Row>;
  const bodyRows = () => [...table.tBodies[0]!.rows].filter(tr => !tr.hasAttribute('data-kp-virtual-spacer'));
  return { table, grid, bodyRows };
}

const columns = [{ field: 'id', title: 'Id', type: 'number', sortable: true, filter: true }, { field: 'name', title: 'Name', sortable: true, filter: true }] as const;

describe('kp-data-table windowing', () => {
  it('renders a small window of 10,000 rows with real aria-rowindex and aria-rowcount', async () => {
    const { table, grid, bodyRows } = await render(defineTable<Row>({ columns, pageSize: 0, selection: 'multiple', load: () => rows(10_000) }));
    expect(grid.windowed).toBe(true);
    expect(grid.rows).toHaveLength(10_000);
    expect(bodyRows().length).toBeLessThan(40);
    expect(table.getAttribute('aria-rowcount')).toBe(String(10_000 + 2));
    expect(bodyRows()[0]!.getAttribute('aria-rowindex')).toBe('3');
    expect(table.closest('[kp-data-table-scroll]')!.hasAttribute('data-virtual')).toBe(true);
    expect(table.querySelectorAll('[tabindex="0"]')).toHaveLength(1);
  });

  it('does not window a small table, windows a short one when forced, and not when forced off', async () => {
    expect((await render(defineTable<Row>({ columns, load: () => rows(100) }))).grid.windowed).toBe(false);
    document.body.replaceChildren();
    flushBehaviors();
    expect((await render(defineTable<Row>({ columns, virtual: true, load: () => rows(50) }))).grid.windowed).toBe(true);
    document.body.replaceChildren();
    flushBehaviors();
    const off = await render(defineTable<Row>({ columns, pageSize: 0, virtual: false, load: () => rows(500) }));
    expect(off.grid.windowed).toBe(false);
    expect(off.bodyRows()).toHaveLength(500);
  });

  it('a page with more rows than the threshold is windowed too', async () => {
    const { grid } = await render(defineTable<Row>({ columns, pageSize: 500, load: () => rows(1000) }));
    expect(grid.windowed).toBe(true);
    expect(grid.pageRows).toHaveLength(500);
  });

  it('Ctrl+End and ArrowDown reach rows that are not rendered, and focus follows', async () => {
    const { table, grid, bodyRows } = await render(defineTable<Row>({ columns, pageSize: 0, selection: 'multiple', load: () => rows(10_000) }));
    const first = bodyRows()[0]!.cells[2]!;
    first.focus();
    key(first, 'End', { ctrlKey: true });
    const active = document.activeElement as HTMLTableCellElement;
    expect(active.closest('tr')!.getAttribute('aria-rowindex')).toBe(String(10_000 + 2));
    expect(active.closest('tr')).toBe(bodyRows().at(-1));
    expect(grid.currentRow?.name).toBe('Row10000');
    expect(bodyRows().length).toBeLessThan(40);
    expect(table.querySelectorAll('[tabindex="0"]')).toHaveLength(1);

    key(active, 'ArrowUp');
    expect(grid.currentRow?.name).toBe('Row9999');
    key(document.activeElement!, 'Home', { ctrlKey: true });
    expect(grid.currentRow?.name).toBe('Row1');
    expect(document.activeElement!.closest('tr')!.getAttribute('aria-rowindex')).toBe('3');
  });

  it('PageDown moves a screenful inside the windowed page', async () => {
    const { grid, bodyRows } = await render(defineTable<Row>({ columns, pageSize: 0, load: () => rows(5000) }));
    const first = bodyRows()[0]!.cells[1]!;
    first.focus();
    key(first, 'PageDown');
    const index = grid.rows.indexOf(grid.currentRow!);
    expect(index).toBeGreaterThan(5);
    expect(document.activeElement!.closest('tr')!.getAttribute('aria-rowindex')).toBe(String(index + 3));
  });

  it('Ctrl+A selects every row, rendered or not, and the selection is kept in data', async () => {
    const { grid, bodyRows } = await render(defineTable<Row>({ columns, pageSize: 0, selection: 'multiple', load: () => rows(10_000) }));
    const first = bodyRows()[0]!.cells[2]!;
    first.focus();
    key(first, 'a', { ctrlKey: true });
    expect(grid.selectedRows).toHaveLength(10_000);
    expect(bodyRows().every(tr => tr.getAttribute('aria-selected') === 'true')).toBe(true);
    key(first, 'End', { ctrlKey: true });
    expect(document.activeElement!.closest('tr')!.getAttribute('aria-selected')).toBe('true');
  });

  it('turns windowing off while a row detail is open and on again after it closes', async () => {
    const { grid, bodyRows } = await render(
      defineTable<Row>({ columns, pageSize: 0, load: () => rows(1000), detail: row => Object.assign(document.createElement('div'), { textContent: row.name }) }),
    );
    expect(grid.windowed).toBe(true);
    const row = grid.rows[3]!;
    grid.expandRow(row);
    expect(grid.windowed).toBe(false);
    expect(bodyRows().length).toBeGreaterThan(1000);
    grid.collapseRow(row);
    expect(grid.windowed).toBe(true);
    expect(bodyRows().length).toBeLessThan(40);
  });

  it('sorting a windowed table keeps the window small', async () => {
    const { grid, bodyRows } = await render(defineTable<Row>({ columns, pageSize: 0, load: () => rows(5000) }));
    grid.sortBy('id', 'descending');
    expect(bodyRows().length).toBeLessThan(40);
    expect(bodyRows()[0]!.cells[2]!.textContent).toBe('Row5000');
  });
});
