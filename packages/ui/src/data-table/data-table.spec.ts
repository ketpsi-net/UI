import { defineBehavior, defineLookup, defineTable, en, flushBehaviors, getBehavior, registerLookup, registerTable, setLocale, type KpTableQuery } from '@ketpsi/ui-core';
import { fa, normalizePersian } from '@ketpsi/ui-locale-fa';
import { KpDataTable, matchesShortcut } from './data-table';

interface Cash {
  code: number;
  name: string;
  amount: number | null;
  arz: number;
  active: boolean;
}

const cash = (): Cash[] => [
  { code: 1, name: 'مرکزی', amount: 1500, arz: 1, active: true },
  { code: 2, name: 'ونک', amount: 250.5, arz: 2, active: false },
  { code: 3, name: 'کرج', amount: null, arz: 1, active: true },
];

const columns = [
  { field: 'code', title: 'کد', type: 'number', width: 80, locked: true, editable: false, sortable: true, filter: true },
  { field: 'name', title: 'نام', required: true, sortable: true, filter: true },
  { field: 'amount', title: 'مبلغ', type: 'number', total: 'sum', sortable: true, filter: true },
  { field: 'arz', title: 'ارز', type: 'lookup', lookup: 'test-arz', sortable: true, filter: true },
  { field: 'active', title: 'فعال', type: 'boolean', sortable: true, filter: true },
] as const;

beforeAll(() => {
  defineBehavior(KpDataTable);
  registerLookup(
    'test-arz',
    defineLookup({
      load: () => [
        { id: 1, title: 'ریال' },
        { id: 2, title: 'دلار' },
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
  localStorage.clear();
});

const settle = () => new Promise(resolve => setTimeout(resolve));
const key = (target: Element, name: string, init: KeyboardEventInit = {}) =>
  target.dispatchEvent(new KeyboardEvent('keydown', { key: name, bubbles: true, cancelable: true, ...init }));

async function render(definition: Parameters<typeof registerTable>[1], attributes = '') {
  registerTable('test-cash', definition);
  document.body.innerHTML = `<div dir="rtl"><table kp-data-table="test-cash" id="grid" ${attributes}></table></div>`;
  flushBehaviors();
  await settle();
  const table = document.querySelector('table')!;
  const grid = getBehavior(table, KpDataTable)! as KpDataTable<Cash>;
  const texts = () => [...table.tBodies[0]!.rows].map(row => [...row.cells].map(cell => cell.textContent));
  const cell = (row: number, column: number) => table.tBodies[0]!.rows[row]!.cells[column]!;
  return { table, grid, texts, cell };
}

describe('kp-data-table', () => {
  it('renders a frame, a header with filters, rows, totals and a footer with roles', async () => {
    const { table, texts } = await render(defineTable<Cash>({ columns, load: cash }));
    expect(table.parentElement!.matches('[kp-data-table-scroll]')).toBe(true);
    expect(table.closest('[kp-data-table-frame]')!.querySelector('[kp-data-table-footer]')).not.toBeNull();
    expect(table.getAttribute('role')).toBe('grid');
    expect([...table.tHead!.rows[0]!.cells].map(cell => cell.textContent)).toEqual(['#', 'کد', 'نام', 'مبلغ', 'ارز', 'فعال']);
    expect(table.querySelectorAll('[kp-data-table-filter]')).toHaveLength(5);
    expect(texts()).toEqual([
      ['1', '1', 'مرکزی', '1,500', 'ریال', ''],
      ['2', '2', 'ونک', '250.5', 'دلار', ''],
      ['3', '3', 'کرج', '', 'ریال', ''],
    ]);
    expect(table.tFoot!.rows[0]!.cells[3]!.textContent).toBe('1,750.5');
    expect(table.getAttribute('aria-rowcount')).toBe('6');
    expect(table.closest('[kp-data-table-frame]')!.querySelector('[kp-data-table-range]')!.textContent).toBe('1–3 of 3');
  });

  it('uses the locale digits and texts', async () => {
    setLocale(fa);
    const { table, texts } = await render(defineTable<Cash>({ columns, load: cash }));
    expect(texts()[0]!.slice(0, 4)).toEqual(['۱', '۱', 'مرکزی', '۱,۵۰۰']);
    expect(table.tHead!.rows[0]!.cells[0]!.textContent).toBe('ردیف');
    expect(table.tFoot!.rows[0]!.cells[0]!.textContent).toBe('جمع');
  });

  it('sorts from the header and filters from the filter row', async () => {
    setLocale({ ...en, normalizeSearch: normalizePersian });
    const { table, grid, texts } = await render(defineTable<Cash>({ columns, load: cash }));
    table.tHead!.rows[0]!.cells[3]!.click();
    expect(table.tHead!.rows[0]!.cells[3]!.getAttribute('aria-sort')).toBe('ascending');
    expect(texts().map(row => row[1])).toEqual(['2', '1', '3']); // empty last
    table.tHead!.rows[0]!.cells[3]!.click();
    expect(texts().map(row => row[1])).toEqual(['1', '2', '3']);

    const filter = table.querySelector<HTMLInputElement>('[kp-data-table-filter][data-column="arz"]')!;
    filter.value = 'ريال'; // Arabic yeh still matches the lookup text with Persian search rules
    filter.dispatchEvent(new Event('input', { bubbles: true }));
    expect(texts().map(row => row[1])).toEqual(['1', '3']);
    expect(grid.rows.map(row => row.code)).toEqual([1, 3]);
    expect(table.tFoot!.rows[0]!.cells[3]!.textContent).toBe('1,500');
  });

  it('pages rows and moves pages from the pager', async () => {
    const many = Array.from({ length: 25 }, (_, index) => ({ code: index + 1, name: `n${index}`, amount: 1, arz: 1, active: true }));
    const { table, grid, texts } = await render(defineTable<Cash>({ columns, load: () => many, pageSize: 10 }));
    expect(texts()).toHaveLength(10);
    const pager = table.closest('[kp-data-table-frame]')!.querySelector('[kp-pagination]')!;
    expect(pager.getAttribute('pages')).toBe('3');
    pager.querySelector<HTMLButtonElement>('[kp-page-step="next"]')!.click();
    await settle();
    expect(grid.page).toBe(2);
    expect(texts()[0]![0]).toBe('11');
    grid.setPageSize(0);
    expect(texts()).toHaveLength(25);
  });

  it('asks a server for each page, sort and filter', async () => {
    const query = vi.fn((request: KpTableQuery) => ({ rows: cash().slice(0, 1), total: 41, totals: { amount: 99 } }));
    const { table, grid } = await render(defineTable<Cash>({ columns, query, pageSize: 20 }));
    expect(query).toHaveBeenLastCalledWith(expect.objectContaining({ page: 1, pageSize: 20, sort: [], filters: [] }));
    expect(table.tFoot!.rows[0]!.cells[3]!.textContent).toBe('99');
    grid.sortBy('code', 'descending');
    await settle();
    expect(query).toHaveBeenLastCalledWith(expect.objectContaining({ sort: [{ column: 'code', direction: 'descending' }] }));
    grid.setFilter('code', '۵');
    await settle();
    expect(query.mock.lastCall![0].filters).toEqual([{ column: 'code', operator: 'equal', text: '5', value: 5 }]);
    await grid.goToPage(3);
    expect(query).toHaveBeenLastCalledWith(expect.objectContaining({ page: 3 }));
  });

  it('selects rows with clicks, Space and the header checkbox, and fires kp-selection-change', async () => {
    const { table, grid, cell } = await render(defineTable<Cash>({ columns, load: cash, selection: 'multiple', key: row => row.code }));
    const onChange = vi.fn();
    table.addEventListener('kp-selection-change', onChange);
    cell(0, 2).click();
    expect(grid.selectedRows.map(row => row.code)).toEqual([1]);
    cell(2, 2).dispatchEvent(new MouseEvent('click', { bubbles: true, shiftKey: true }));
    expect(grid.selectedRows.map(row => row.code)).toEqual([1, 2, 3]);
    key(cell(1, 2), ' ');
    expect(grid.selectedRows.map(row => row.code)).toEqual([1, 3]);
    table.querySelector<HTMLInputElement>('[kp-data-table-select-all]')!.click();
    expect(grid.selectedRows).toHaveLength(3);
    expect(onChange).toHaveBeenCalledTimes(4);
    expect(table.tBodies[0]!.rows[0]!.getAttribute('aria-selected')).toBe('true');

    await grid.reload(); // the selection is kept by key
    expect(grid.selectedRows).toHaveLength(3);
  });

  it('moves between cells with arrow keys in RTL and keeps one tab stop', async () => {
    const { table, cell } = await render(defineTable<Cash>({ columns, load: cash }));
    expect(table.querySelectorAll('[tabindex="0"]')).toHaveLength(1);
    cell(0, 1).focus();
    key(cell(0, 1), 'ArrowLeft'); // RTL: forward
    expect(document.activeElement).toBe(cell(0, 2));
    key(cell(0, 2), 'ArrowDown');
    expect(document.activeElement).toBe(cell(1, 2));
    key(cell(1, 2), 'ArrowUp');
    key(cell(0, 2), 'ArrowUp'); // the filter row: its input takes focus
    expect(document.activeElement).toBe(table.querySelector('[kp-data-table-filter][data-column="name"]'));
    key(document.activeElement!, 'ArrowUp');
    expect(document.activeElement).toBe(table.tHead!.rows[0]!.cells[2]);
    key(document.activeElement!, 'Enter');
    expect(table.tHead!.rows[0]!.cells[2]!.getAttribute('aria-sort')).toBe('ascending');
    expect(table.querySelectorAll('[tabindex="0"]')).toHaveLength(1);
  });

  it('fires kp-row-activate on Enter in a read-only table', async () => {
    const { table, cell } = await render(defineTable<Cash>({ columns, load: cash }));
    const onActivate = vi.fn((event: Event) => (event as CustomEvent).detail.row.code);
    table.addEventListener('kp-row-activate', onActivate);
    cell(1, 1).focus();
    key(cell(1, 1), 'Enter');
    expect(onActivate.mock.results[0]!.value).toBe(2);
  });

  describe('editing', () => {
    const editable = () => defineTable<Cash>({ columns, load: cash, editable: true, newRow: () => ({ code: 0, name: '', amount: null, arz: 1, active: false }) });

    it('edits a cell with Enter, saves on Enter and moves to the next editable cell', async () => {
      const { table, grid, cell } = await render(editable());
      const onChange = vi.fn((event: Event) => (event as CustomEvent).detail);
      table.addEventListener('kp-cell-change', onChange);
      cell(0, 2).focus();
      key(cell(0, 2), 'Enter');
      const editor = cell(0, 2).querySelector<HTMLInputElement>('[kp-data-table-editor]')!;
      expect(editor.value).toBe('مرکزی');
      expect(document.activeElement).toBe(editor);
      editor.value = 'مرکز';
      editor.dispatchEvent(new Event('input', { bubbles: true }));
      key(editor, 'Enter');
      expect(grid.rows[0]!.name).toBe('مرکز');
      expect(onChange.mock.results[0]!.value).toMatchObject({ column: 'name', value: 'مرکز', oldValue: 'مرکزی' });
      expect(grid.statusOf(grid.rows[0]!)).toBe('changed');
      expect(table.tBodies[0]!.rows[0]!.dataset['status']).toBe('changed');
      // The amount (a kp-number) is edited next.
      const amount = cell(0, 3).querySelector<HTMLInputElement>('input[kp-number]')!;
      expect(document.activeElement).toBe(amount);
      expect(amount.value).toBe('1,500');
      amount.value = '2,000';
      amount.dispatchEvent(new Event('input', { bubbles: true }));
      key(amount, 'Escape');
      expect(grid.rows[0]!.amount).toBe(1500);
      expect(cell(0, 3).textContent).toBe('1,500');
      expect(document.activeElement).toBe(cell(0, 3));
    });

    it('toggles booleans in place, adds a row after the last one and tracks changes', async () => {
      const { grid, cell, table } = await render(editable());
      cell(0, 5).focus();
      key(cell(0, 5), ' ');
      expect(grid.rows[0]!.active).toBe(false);

      // Enter on the last editable cell of the last row adds a row and edits its first editable cell.
      cell(2, 4).focus();
      key(cell(2, 4), 'Enter');
      key(cell(2, 4).querySelector('[kp-data-table-editor]')!, 'Enter');
      expect(grid.rows).toHaveLength(4);
      expect(grid.statusOf(grid.rows[3]!)).toBe('new');
      const editor = cell(3, 2).querySelector<HTMLInputElement>('[kp-data-table-editor]')!;
      expect(document.activeElement).toBe(editor);
      expect(cell(3, 2).getAttribute('aria-invalid')).toBe('true'); // required and empty
      editor.value = 'تازه';
      editor.dispatchEvent(new Event('input', { bubbles: true }));
      key(editor, 'Tab');
      expect(grid.changes.added.map(row => row.name)).toEqual(['تازه']);
      expect(grid.changes.changed.map(row => row.code)).toEqual([1]);
      expect(grid.validate()).toBe(true);
      grid.acceptChanges();
      expect(grid.changes).toMatchObject({ added: [], changed: [], removed: [], moved: false });
      expect(grid.changes.order).toEqual(grid.rows);
      expect(table.querySelector('[data-status]')).toBeNull();
    });

    it('drops new rows left empty when focus leaves the table', async () => {
      document.body.insertAdjacentHTML('beforeend', '<button id="outside">x</button>');
      const { grid } = await render(editable());
      document.body.append(document.getElementById('outside') ?? document.createElement('button'));
      grid.addRow();
      expect(grid.rows).toHaveLength(4);
      const outside = document.createElement('button');
      document.body.append(outside);
      outside.focus();
      await settle();
      await settle();
      expect(grid.rows).toHaveLength(3);
    });

    it('removes rows after confirming, and remembers removed rows', async () => {
      const { grid } = await render(editable());
      const removing = grid.removeRows([grid.rows[1]!]);
      flushBehaviors();
      document.querySelector<HTMLButtonElement>('dialog [kp-dialog-close="yes"], dialog button[value="yes"]')?.click();
      const yes = [...document.querySelectorAll<HTMLButtonElement>('dialog button')].find(button => button.textContent === en.text.yes);
      yes?.click();
      expect(await removing).toBe(true);
      expect(grid.rows.map(row => row.code)).toEqual([1, 3]);
      expect(grid.changes.removed.map(row => row.code)).toEqual([2]);
    });
  });

  it('runs shortcuts and command buttons', async () => {
    const run = vi.fn();
    document.body.innerHTML = '';
    const { grid } = await render(defineTable<Cash>({ columns, load: cash, shortcuts: { 'Ctrl+E': run } }));
    document.body.insertAdjacentHTML('beforeend', '<button kp-for="grid" needs-selection id="edit">Edit</button><button kp-table-command="columns" kp-for="grid" id="cols">Columns</button>');
    grid.clearSelection();
    expect(document.querySelector<HTMLButtonElement>('#edit')!.disabled).toBe(true);
    grid.select([grid.rows[0]!]);
    expect(document.querySelector<HTMLButtonElement>('#edit')!.disabled).toBe(false);

    key(grid.element.tBodies[0]!.rows[0]!.cells[1]!, 'e', { ctrlKey: true });
    expect(run).toHaveBeenCalledWith(grid);

    document.querySelector<HTMLButtonElement>('#cols')!.click();
    const chooser = document.querySelector<HTMLElement>('[kp-data-table-columns]')!;
    expect(chooser.hidden).toBe(false);
    const boxes = [...chooser.querySelectorAll<HTMLInputElement>('input')];
    expect(boxes[0]!.disabled).toBe(true); // locked code column
    boxes[1]!.click();
    expect([...grid.element.tHead!.rows[0]!.cells].map(cell => cell.textContent)).toEqual(['#', 'کد', 'مبلغ', 'ارز', 'فعال']);
  });

  it('enables add once an editable definition arrives, and leaves a button the app disabled alone', async () => {
    document.body.innerHTML = `
      <button kp-table-command="add" kp-for="late" id="add">Add</button>
      <button kp-table-command="add" kp-for="late" id="add-off" disabled>Add</button>
      <button kp-table-command="remove" kp-for="late" id="remove">Remove</button>
      <table kp-data-table="test-late" id="late"></table>`;
    flushBehaviors();
    await settle();
    const button = (id: string) => document.querySelector<HTMLButtonElement>(`#${id}`)!;
    expect(button('add').disabled).toBe(true);
    expect(button('remove').disabled).toBe(true);

    registerTable('test-late', defineTable<Cash>({ columns, load: cash, editable: true }));
    await settle();
    await settle();
    const grid = getBehavior(document.querySelector('table')!, KpDataTable)! as KpDataTable<Cash>;
    expect(grid.rows).toHaveLength(3);
    expect(button('add').disabled).toBe(false);
    expect(button('add-off').disabled).toBe(true);
    // Remove follows the selection and the current row, as before.
    grid.select([grid.rows[0]!]);
    expect(button('remove').disabled).toBe(false);
  });

  it('sorts and filters only the columns that ask for it', async () => {
    const plain = [
      { field: 'code', title: 'کد', type: 'number' },
      { field: 'name', title: 'نام', sortable: true },
      { field: 'amount', title: 'مبلغ', type: 'number', filter: 'greaterThan' },
    ] as const;
    const { table, grid } = await render(defineTable<Cash>({ columns: plain, load: cash }));
    const head = (title: string) => [...table.tHead!.rows[0]!.cells].find(cell => cell.textContent === title)!;
    const [code, name] = [head('کد'), head('نام')];
    expect(code!.hasAttribute('aria-sort')).toBe(false);
    expect(code!.hasAttribute('kp-sortable')).toBe(false);
    code!.click();
    expect(grid.sort).toEqual([]);
    expect(name!.getAttribute('aria-sort')).toBe('none');
    const boxes = [...table.querySelectorAll<HTMLInputElement>('[kp-data-table-filter]')];
    expect(boxes.map(box => box.dataset['column'])).toEqual(['amount']);
    expect(boxes[0]!.dataset['operator']).toBe('greaterThan');

    document.body.replaceChildren();
    flushBehaviors();
    const none = await render(defineTable<Cash>({ columns: [{ field: 'name', title: 'نام' }], load: cash }));
    expect(none.table.querySelector<HTMLElement>('[kp-data-table-filters]')!.hidden).toBe(true);
  });

  describe('merged rows', () => {
    const lines = (): Cash[] => [
      { code: 1, name: 'الف', amount: 100, arz: 1, active: true },
      { code: 2, name: 'الف', amount: 100, arz: 1, active: true },
      { code: 3, name: 'ب', amount: 100, arz: 2, active: true },
      { code: 4, name: '', amount: null, arz: 2, active: true },
      { code: 5, name: '', amount: null, arz: 2, active: true },
    ];
    const marks = (table: HTMLTableElement, column: number) =>
      [...table.tBodies[0]!.rows].map(row => (row.cells[column]!.hasAttribute('data-merged') ? 'm' : '') + (row.cells[column]!.hasAttribute('data-merge-next') ? 'n' : ''));

    it('shows equal, non-empty neighbouring values once, and a function decides when given', async () => {
      const merged = [
        { field: 'code', title: 'کد', type: 'number' },
        { field: 'name', title: 'نام', merge: true },
        { field: 'amount', title: 'مبلغ', type: 'number', merge: (previous: Cash, row: Cash) => previous.arz === row.arz },
      ] as const;
      const { table, cell } = await render(defineTable<Cash>({ columns: merged, load: lines }));
      // Columns: row number, code, name, amount.
      expect(marks(table, 2)).toEqual(['n', 'm', '', '', '']); // two empty names don't merge
      expect(marks(table, 3)).toEqual(['n', 'm', 'n', 'mn', 'm']); // by currency, whatever the amount
      expect(marks(table, 1)).toEqual(['', '', '', '', '']);
      // The hidden cell keeps its value for assistive technology.
      expect(cell(1, 2).textContent).toBe('الف');
    });

    it('changes every row of a merged cell when it is edited, and an open detail splits a merge', async () => {
      const merged = [
        { field: 'code', title: 'کد', type: 'number', editable: false },
        { field: 'name', title: 'نام', merge: true },
      ] as const;
      const { table, grid, cell } = await render(
        defineTable<Cash>({ columns: merged, load: lines, editable: true, detail: row => Object.assign(document.createElement('p'), { textContent: row.name }) }),
      );
      const onChange = vi.fn();
      table.addEventListener('kp-cell-change', onChange);
      const name = [...table.tHead!.rows[0]!.cells].findIndex(each => each.textContent === 'نام');
      cell(1, name).focus();
      key(cell(1, name), 'Enter');
      const editor = cell(1, name).querySelector<HTMLInputElement>('[kp-data-table-editor]')!;
      editor.value = 'ج';
      editor.dispatchEvent(new Event('input', { bubbles: true }));
      key(editor, 'Enter');
      expect(grid.rows.map(row => row.name)).toEqual(['ج', 'ج', 'ب', '', '']);
      expect(onChange).toHaveBeenCalledTimes(2);
      expect(grid.statusOf(grid.rows[0]!)).toBe('changed');

      grid.expandRow(grid.rows[0]!);
      await settle();
      const dataRows = [...table.tBodies[0]!.rows].filter(row => !row.hasAttribute('kp-data-table-detail'));
      expect(dataRows[0]!.cells[name]!.hasAttribute('data-merge-next')).toBe(false);
      expect(dataRows[1]!.cells[name]!.hasAttribute('data-merged')).toBe(false);
    });
  });

  it('puts every title with the page direction, and numbers and dates on the left', async () => {
    const dated = [
      { field: 'name', title: 'نام' },
      { field: 'amount', title: 'مبلغ', type: 'number' },
      { field: 'openedOn', title: 'تاریخ', type: 'date' },
      { field: 'code', title: 'کد', type: 'number', align: 'center' },
    ] as const;
    const { table } = await render(
      defineTable<Cash & { openedOn: string }>({ columns: dated, load: () => cash().map(row => ({ ...row, openedOn: '2026-12-23' })) }),
    );
    const head = (title: string) => [...table.tHead!.rows[0]!.cells].find(cell => cell.textContent === title)!;
    const cell = (title: string) => table.tBodies[0]!.rows[0]!.cells[head(title).cellIndex]!;
    expect(head('نام').style.textAlign).toBe('start');
    expect(head('مبلغ').style.textAlign).toBe('start');
    expect(cell('مبلغ').style.textAlign).toBe('left');
    expect(head('تاریخ').style.textAlign).toBe('start');
    expect(cell('تاریخ').style.textAlign).toBe('left');
    expect(head('کد').style.textAlign).toBe('center');
    expect(cell('کد').style.textAlign).toBe('center');
  });

  it('keeps the column layout under its persist key', async () => {
    await render(defineTable<Cash>({ columns, load: cash, persist: 'cash' }));
    const grid = getBehavior(document.querySelector('table')!, KpDataTable)!;
    grid.chooseColumns();
    const boxes = [...document.querySelectorAll<HTMLInputElement>('[kp-data-table-columns] input')];
    boxes[2]!.click(); // hide amount
    expect(JSON.parse(localStorage.getItem('kp-table:cash')!).hidden).toEqual(['amount']);

    document.body.replaceChildren();
    flushBehaviors();
    const { table } = await render(defineTable<Cash>({ columns, load: cash, persist: 'cash' }));
    expect(table.querySelector('th[data-column="amount"]')).toBeNull();
  });

  it('keeps a header in the author\'s frame, names the table after its title and toggles its panel', async () => {
    registerTable('test-cash', defineTable<Cash>({ columns, load: cash }));
    document.body.innerHTML = `
      <div kp-data-table-frame>
        <header kp-data-table-header>
          <h2>Cash boxes</h2>
          <button type="button" kp-data-table-header-toggle>Search</button>
          <form kp-data-table-header-panel hidden><input name="q"></form>
        </header>
        <table kp-data-table="test-cash"></table>
        <p id="note">below</p>
      </div>`;
    flushBehaviors();
    await settle();
    const frame = document.querySelector('[kp-data-table-frame]')!;
    const table = document.querySelector('table')!;
    const toggle = frame.querySelector<HTMLButtonElement>('[kp-data-table-header-toggle]')!;
    const panel = frame.querySelector<HTMLFormElement>('[kp-data-table-header-panel]')!;
    expect([...frame.children].map(child => child.localName + (child.id ? `#${child.id}` : ''))).toEqual(['header', 'div', 'p#note', 'div']);
    expect(table.parentElement!.hasAttribute('kp-data-table-scroll')).toBe(true);
    expect(document.getElementById(table.getAttribute('aria-labelledby')!)!.textContent).toBe('Cash boxes');
    expect(toggle.getAttribute('aria-controls')).toBe(panel.id);
    expect(toggle.getAttribute('aria-expanded')).toBe('false');

    toggle.click();
    expect(panel.hidden).toBe(false);
    expect(toggle.getAttribute('aria-expanded')).toBe('true');
    expect(document.activeElement).toBe(panel.querySelector('input'));
    toggle.click();
    expect(panel.hidden).toBe(true);

    table.removeAttribute('kp-data-table');
    flushBehaviors();
    expect(table.hasAttribute('aria-labelledby')).toBe(false);
  });

  it('leaves a table\'s own name alone', async () => {
    registerTable('test-cash', defineTable<Cash>({ columns, load: cash }));
    document.body.innerHTML = `
      <div kp-data-table-frame>
        <header kp-data-table-header><h2>Cash boxes</h2></header>
        <table kp-data-table="test-cash" aria-label="Boxes"></table>
      </div>`;
    flushBehaviors();
    await settle();
    expect(document.querySelector('table')!.hasAttribute('aria-labelledby')).toBe(false);
  });

  it('unwraps the table when the attribute is removed', async () => {
    const { table } = await render(defineTable<Cash>({ columns, load: cash }));
    table.removeAttribute('kp-data-table');
    flushBehaviors();
    expect(table.parentElement!.matches('div[dir]')).toBe(true);
    expect(document.querySelector('[kp-data-table-frame]')).toBeNull();
  });

  it('matches shortcut descriptions exactly', () => {
    const event = (init: KeyboardEventInit) => new KeyboardEvent('keydown', init);
    expect(matchesShortcut('Ctrl+Shift+E', event({ key: 'E', ctrlKey: true, shiftKey: true }))).toBe(true);
    expect(matchesShortcut('Ctrl+E', event({ key: 'e', ctrlKey: true, shiftKey: true }))).toBe(false);
    expect(matchesShortcut('Delete', event({ key: 'Delete' }))).toBe(true);
    expect(matchesShortcut('Space', event({ key: ' ' }))).toBe(true);
  });
  it('pins the selection, row-number and frozen columns at the start edge', async () => {
    const frozen = columns.map(column => (column.field === 'name' ? { ...column, frozen: true, width: 120 } : column));
    const { table } = await render(defineTable<Cash>({ columns: frozen, selection: 'multiple', load: cash }));
    const head = [...table.tHead!.rows[0]!.cells];
    expect(head.map(cell => cell.hasAttribute('data-frozen'))).toEqual(head.map((_, index) => index < 3));
    expect(head.map(cell => cell.style.insetInlineStart).slice(0, 3)).toEqual(['0px', '44px', '100px']);
    expect(head[2]!.hasAttribute('data-frozen-edge')).toBe(true);
    const row = table.tBodies[0]!.rows[0]!;
    expect(row.cells[2]!.dataset['column'] ?? head[2]!.dataset['column']).toBe('name');
    expect(row.cells[2]!.style.insetInlineStart).toBe('100px');
    expect(row.cells[3]!.hasAttribute('data-frozen')).toBe(false);
  });

  describe('row details', () => {
    const detail = (row: Cash) => {
      const box = document.createElement('p');
      box.textContent = `detail ${row.code}`;
      return box;
    };
    const bodyRows = (table: HTMLTableElement) => [...table.tBodies[0]!.rows];
    const detailTexts = (table: HTMLTableElement) => bodyRows(table).filter(tr => tr.hasAttribute('kp-data-table-detail')).map(tr => tr.textContent);

    it('adds an expand column whose buttons open and close a detail row under the row', async () => {
      const { table, grid, cell } = await render(defineTable<Cash>({ columns, load: cash, detail, hasDetail: row => row.code !== 3 }));
      expect(table.tHead!.rows[0]!.cells[0]!.getAttribute('aria-label')).toBe('Details');
      expect(cell(2, 0).querySelector('[kp-data-table-expand]')).toBeNull();
      const events: string[] = [];
      table.addEventListener('kp-row-expand', event => events.push(`open ${(event as CustomEvent<{ row: Cash }>).detail.row.code}`));
      table.addEventListener('kp-row-collapse', event => events.push(`close ${(event as CustomEvent<{ row: Cash }>).detail.row.code}`));

      const button = cell(1, 0).querySelector<HTMLButtonElement>('[kp-data-table-expand]')!;
      expect(button.getAttribute('aria-expanded')).toBe('false');
      button.click();
      const detailRow = bodyRows(table)[2]!;
      expect(detailRow.hasAttribute('kp-data-table-detail')).toBe(true);
      expect(detailRow.cells[0]!.colSpan).toBe(7);
      expect(detailRow.textContent).toBe('detail 2');
      expect(cell(1, 0).querySelector('[kp-data-table-expand]')!.getAttribute('aria-expanded')).toBe('true');
      expect(grid.isExpanded(grid.rows[1]!)).toBe(true);
      // Opening doesn't select; the row under the detail is still the third data row.
      expect(grid.selectedRows).toEqual([]);
      expect(grid.expandedRows.map(row => row.code)).toEqual([2]);

      cell(1, 0).querySelector<HTMLButtonElement>('[kp-data-table-expand]')!.click();
      expect(detailTexts(table)).toEqual([]);
      expect(events).toEqual(['open 2', 'close 2']);
    });

    it('keeps open details across sorting, and opens one at a time in single mode', async () => {
      const { table, grid } = await render(defineTable<Cash>({ columns, load: cash, detail, detailMode: 'single' }));
      grid.expandRow(grid.rows[0]!);
      grid.sortBy('code', 'descending');
      expect(bodyRows(table).map(tr => tr.textContent?.startsWith('detail') ? tr.textContent : tr.cells[2]!.textContent)).toEqual(['3', '2', '1', 'detail 1']);
      grid.expandRow(grid.rows[0]!);
      expect(detailTexts(table)).toEqual(['detail 3']);
      grid.collapseAll();
      expect(detailTexts(table)).toEqual([]);
    });

    it('shows a loading text for a promise, and keeps the content while the row stays the same', async () => {
      let resolve!: (node: Node) => void;
      let calls = 0;
      const { table, grid } = await render(
        defineTable<Cash>({
          columns,
          load: cash,
          detail: () => {
            calls += 1;
            return new Promise<Node>(done => (resolve = done));
          },
        }),
      );
      grid.expandRow(grid.rows[0]!);
      const content = table.querySelector('[kp-data-table-detail-content]')!;
      expect(content.getAttribute('aria-busy')).toBe('true');
      expect(content.textContent).toBe('Loading…');
      resolve(document.createTextNode('ready'));
      await settle();
      expect(content.textContent).toBe('ready');
      expect(content.hasAttribute('aria-busy')).toBe(false);
      grid.select([grid.rows[1]!]);
      grid.sortBy('name', 'ascending');
      expect(table.querySelector('[kp-data-table-detail-content]')).toBe(content);
      expect(calls).toBe(1);
    });

    it('moves into the detail cell with the arrow keys, and opens and closes with the keyboard', async () => {
      const { table, grid, cell } = await render(defineTable<Cash>({ columns, load: cash, detail, filters: false }));
      cell(0, 0).focus();
      key(cell(0, 0), 'Enter');
      const detailCell = bodyRows(table)[1]!.cells[0]!;
      expect(detailCell.textContent).toBe('detail 1');
      key(document.activeElement!, 'ArrowDown');
      expect(document.activeElement).toBe(detailCell);
      expect(detailCell.tabIndex).toBe(0);
      // Space on the detail cell doesn't select its row.
      key(detailCell, ' ');
      expect(grid.selectedRows).toEqual([]);
      key(detailCell, 'ArrowDown');
      expect(document.activeElement).toBe(cell(2, 0));
      expect(grid.currentRow!.code).toBe(2);
      key(document.activeElement!, 'ArrowDown', { altKey: true });
      expect(detailTexts(table)).toEqual(['detail 1', 'detail 2']);
      key(document.activeElement!, 'ArrowUp');
      key(document.activeElement!, 'ArrowUp', { altKey: true });
      expect(detailTexts(table)).toEqual(['detail 2']);
      expect(document.activeElement).toBe(cell(0, 0));
    });

    it('leaves the clicks, keys and tab stops of a nested table to it', async () => {
      registerTable('test-nested', defineTable<Cash>({ columns, load: cash, selection: 'multiple' }));
      const { table, grid } = await render(
        defineTable<Cash>({
          columns,
          load: cash,
          detail: () => {
            const nested = document.createElement('table');
            nested.setAttribute('kp-data-table', 'test-nested');
            return nested;
          },
        }),
      );
      grid.expandRow(grid.rows[0]!);
      flushBehaviors();
      await settle();
      const nested = table.querySelector<HTMLTableElement>('[kp-data-table-detail] table')!;
      const inner = getBehavior(nested, KpDataTable)!;
      nested.querySelector<HTMLInputElement>('[kp-data-table-select-all]')!.click();
      expect(inner.selectedRows).toHaveLength(3);
      expect(grid.selectedRows).toEqual([]);
      nested.tBodies[0]!.rows[1]!.cells[2]!.click();
      expect(grid.selectedRows).toEqual([]);
      expect(nested.querySelectorAll('[tabindex="0"]')).toHaveLength(1);
      grid.select([grid.rows[2]!]);
      expect(nested.querySelectorAll('[tabindex="0"]')).toHaveLength(1);
    });

    it('shows a table made by KpDataTable.create in a detail', async () => {
      const { table, grid } = await render(
        defineTable<Cash>({
          columns,
          load: cash,
          detail: row => KpDataTable.create(defineTable<{ text: string }>({ columns: [{ field: 'text', title: 'Text' }], load: () => [{ text: `item of ${row.code}` }], filters: false })),
        }),
      );
      grid.expandRow(grid.rows[1]!);
      flushBehaviors();
      await settle();
      const nested = table.querySelector<HTMLTableElement>('[kp-data-table-detail] table')!;
      expect(nested.closest('[kp-data-table-frame]')!.parentElement!.matches('[kp-data-table-detail-content]')).toBe(true);
      expect(nested.tBodies[0]!.rows[0]!.cells[1]!.textContent).toBe('item of 2');
    });

    it('closes details that were open when the definition changes', async () => {
      const { table, grid } = await render(defineTable<Cash>({ columns, load: cash, detail }));
      grid.expandRow(grid.rows[0]!);
      registerTable('test-cash', defineTable<Cash>({ columns, load: cash, detail }));
      await settle();
      expect(detailTexts(table)).toEqual([]);
      expect(grid.expandedRows).toEqual([]);
    });
  });
});
