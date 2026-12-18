import { defineBehavior, defineTable, en, flushBehaviors, getBehavior, registerTable, setLocale } from '@ketpsi-net/ui-core';
import { KpDataTable } from './data-table';

interface Account {
  id: number;
  parentId: number | null;
  name: string;
  balance: number | null;
}

const accounts = (): Account[] => [
  { id: 1, parentId: null, name: 'Assets', balance: null },
  { id: 11, parentId: 1, name: 'Cash', balance: null },
  { id: 111, parentId: 11, name: 'Main box', balance: 300 },
  { id: 112, parentId: 11, name: 'Branch box', balance: 200 },
  { id: 12, parentId: 1, name: 'Bank', balance: 1000 },
  { id: 2, parentId: null, name: 'Liabilities', balance: 400 },
];

const columns = [
  { field: 'name', title: 'Name' },
  { field: 'balance', title: 'Balance', type: 'number', total: 'sum', rollup: 'sum' },
] as const;

beforeAll(() => defineBehavior(KpDataTable));
beforeEach(() => setLocale(en));
afterEach(() => {
  document.body.replaceChildren();
  flushBehaviors();
});

const settle = () => new Promise(resolve => setTimeout(resolve));
const key = (target: Element, name: string, init: KeyboardEventInit = {}) =>
  target.dispatchEvent(new KeyboardEvent('keydown', { key: name, bubbles: true, cancelable: true, ...init }));

async function render(definition: Parameters<typeof registerTable>[1]) {
  registerTable('test-accounts', definition);
  document.body.innerHTML = `<div dir="ltr"><table kp-data-table="test-accounts"></table></div>`;
  flushBehaviors();
  await settle();
  const table = document.querySelector('table')!;
  const grid = getBehavior(table, KpDataTable)! as KpDataTable<Account>;
  const rows = () => [...table.tBodies[0]!.rows];
  const names = () => rows().map(row => row.querySelector('[kp-data-table-tree-text]')?.textContent);
  const nameCell = (name: string) => rows().find(row => row.querySelector('[kp-data-table-tree-text]')?.textContent === name)!.cells[1]!;
  return { table, grid, rows, names, nameCell };
}

const flat = (extra: object = {}) =>
  defineTable<Account>({ columns, key: row => row.id, parent: row => row.parentId, load: accounts, rowNumber: false, ...extra });

describe('kp-data-table tree', () => {
  it('shows the top rows as a treegrid and opens a parent with its button', async () => {
    const { table, grid, rows, names } = await render(flat());
    expect(table.getAttribute('role')).toBe('treegrid');
    expect(names()).toEqual(['Assets', 'Liabilities']);
    const assets = rows()[0]!;
    expect(assets.getAttribute('aria-level')).toBe('1');
    expect(assets.getAttribute('aria-expanded')).toBe('false');
    expect(rows()[1]!.hasAttribute('aria-expanded')).toBe(false);

    (assets.querySelector('[kp-data-table-tree-toggle]') as HTMLButtonElement).click();
    expect(names()).toEqual(['Assets', 'Cash', 'Bank', 'Liabilities']);
    expect(rows()[1]!.getAttribute('aria-level')).toBe('2');
    expect(rows()[1]!.getAttribute('aria-posinset')).toBe('1');
    expect(rows()[1]!.getAttribute('aria-setsize')).toBe('2');
    expect(grid.isRowOpen(grid.rows[0]!)).toBe(true);
    expect(grid.isRowOpen(accounts()[0]!)).toBe(true); // rows are matched by key
  });

  it('shows rollups on parents and totals only the leaves', async () => {
    const { table, grid, nameCell } = await render(flat({ expandAll: true }));
    expect(grid.pageRows.map(row => row.name)).toEqual(['Assets', 'Cash', 'Main box', 'Branch box', 'Bank', 'Liabilities']);
    expect(nameCell('Assets').textContent).toBe('1,500');
    expect(nameCell('Cash').textContent).toBe('500');
    expect(nameCell('Cash').hasAttribute('data-rollup')).toBe(true);
    expect(nameCell('Bank').textContent).toBe('1,000');
    expect(table.tFoot!.textContent).toContain('1,900');
  });

  it('sorts siblings among themselves', async () => {
    const { grid } = await render(flat({ expandAll: true }));
    grid.sortBy('name', 'ascending');
    expect(grid.pageRows.map(row => row.name)).toEqual(['Assets', 'Bank', 'Cash', 'Branch box', 'Main box', 'Liabilities']);
  });

  it('keeps filter matches with their ancestors, which are open', async () => {
    const { grid, names } = await render(flat());
    grid.setFilter('name', 'branch');
    expect(names()).toEqual(['Assets', 'Cash', 'Branch box']);
    grid.closeRow(grid.pageRows[1]!);
    expect(names()).toEqual(['Assets', 'Cash']);
    grid.setFilter('name', '');
    expect(names()).toEqual(['Assets', 'Liabilities']);
  });

  it('opens and closes rows with the arrow keys on the tree column', async () => {
    const { table, grid, rows, names } = await render(flat());
    const cell = rows()[0]!.cells[0]!;
    cell.focus();
    key(cell, 'ArrowRight');
    expect(names()).toEqual(['Assets', 'Cash', 'Bank', 'Liabilities']);
    expect(document.activeElement).toBe(rows()[0]!.cells[0]);
    key(document.activeElement!, 'ArrowDown');
    expect(grid.currentRow?.name).toBe('Cash');
    // The backward arrow on a closed child goes to its parent, then closes it.
    key(document.activeElement!, 'ArrowLeft');
    expect(grid.currentRow?.name).toBe('Assets');
    key(document.activeElement!, 'ArrowLeft');
    expect(names()).toEqual(['Assets', 'Liabilities']);
    // Alt+↓ opens from any cell.
    const balance = rows()[0]!.cells[1]!;
    balance.focus();
    key(balance, 'ArrowDown', { altKey: true });
    expect(names()).toHaveLength(4);
    expect(table.getAttribute('role')).toBe('treegrid');
  });

  it('builds the tree from nested children', async () => {
    interface Node {
      code: string;
      title: string;
      amount: number;
      items?: Node[];
    }
    registerTable(
      'test-nested',
      defineTable<Node>({
        columns: [{ field: 'title', title: 'Title' }, { field: 'amount', title: 'Amount', type: 'number', rollup: 'sum' }],
        key: row => row.code,
        children: row => row.items,
        expandAll: true,
        rowNumber: false,
        load: () => [{ code: 'a', title: 'A', amount: 0, items: [{ code: 'a1', title: 'A1', amount: 5 }, { code: 'a2', title: 'A2', amount: 7 }] }],
      }),
    );
    document.body.innerHTML = `<table kp-data-table="test-nested"></table>`;
    flushBehaviors();
    await settle();
    const table = document.querySelector('table')!;
    const texts = [...table.tBodies[0]!.rows].map(row => [...row.cells].map(cell => cell.textContent));
    expect(texts).toEqual([
      ['A', '12'],
      ['A1', '5'],
      ['A2', '7'],
    ]);
    getBehavior(table, KpDataTable)!.closeAllRows();
    expect(table.tBodies[0]!.rows).toHaveLength(1);
  });

  it('does not let a rolled-up cell be edited', async () => {
    const { grid, nameCell } = await render(flat({ expandAll: true, editable: true }));
    expect(nameCell('Cash').getAttribute('aria-readonly')).toBe('true');
    expect(nameCell('Bank').getAttribute('aria-readonly')).toBe('false');
    const bank = grid.pageRows.find(row => row.name === 'Bank')!;
    bank.balance = 50;
    grid.refreshRow(bank);
    expect(nameCell('Assets').textContent).toBe('550');
  });
});
