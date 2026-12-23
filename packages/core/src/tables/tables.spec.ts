import { en, setLocale } from '../locale/locale';
import { fa } from '@ketpsi/ui-locale-fa';
import { columnTotal, filterRows, formatColumnNumber, parseFilter, sortRows, type KpQueryColumn } from './query';
import { columnId, defineTable, getTable, registerTable, type KpCellEditor, type KpColumn } from './table';
import { columnName, createXlsx } from './xlsx';

interface Cash {
  code: number;
  name: string;
  amount: number | null;
  date: string | null;
  active: boolean;
}

const rows: Cash[] = [
  { code: 3, name: 'يزد', amount: 1500.5, date: '2024-08-02', active: true },
  { code: 1, name: 'کرج', amount: null, date: '2024-03-20', active: false },
  { code: 2, name: 'آبادان', amount: 200, date: null, active: true },
  { code: 10, name: 'تهران', amount: 0.1, date: '2025-01-01', active: true },
];

const definitions: KpColumn<Cash>[] = [
  { field: 'code', title: 'Code', type: 'number' },
  { field: 'name', title: 'Name' },
  { field: 'amount', title: 'Amount', type: 'number', total: 'sum' },
  { field: 'date', title: 'Date', type: 'date', filter: 'greaterThanOrEqual' },
  { field: 'active', title: 'Active', type: 'boolean' },
  { id: 'label', title: 'Label', value: row => `${row.code}-${row.name}` },
];
const columns: KpQueryColumn<Cash>[] = definitions.map((column, index) => ({ id: columnId(column, index), column }));
const column = (id: string) => columns.find(entry => entry.id === id)!.column as KpColumn<unknown>;
const codes = (list: readonly Cash[]) => list.map(row => row.code);

describe('table definitions', () => {
  it('registers by name and replaces on a second registration', () => {
    const first = defineTable<Cash>({ columns: definitions });
    const second = defineTable<Cash>({ columns: [] });
    registerTable('cash', first);
    registerTable('cash', second);
    expect(getTable('cash')).toBe(second);
  });
});

describe('table queries', () => {
  it('reads filter text by column type, with Persian digits', () => {
    expect(parseFilter('code', column('code'), '۱۲٬۵۰۰', fa)?.value).toBe(12500);
    expect(parseFilter('code', column('code'), 'abc', fa)).toBeNull();
    expect(parseFilter('date', column('date'), '۱۴۰۳/۰۵/۱۲', fa)).toMatchObject({ operator: 'greaterThanOrEqual', text: '1403/05/12' });
    expect(parseFilter('name', column('name'), '  ', fa)).toBeNull();
    expect(parseFilter('name', column('name'), 'کر', fa)).toMatchObject({ operator: 'contains', value: 'کر' });
  });

  it('filters text with Arabic and Persian letters made equal (in fa), and numbers and dates by value', () => {
    setLocale(fa);
    onTestFinished(() => setLocale(en));
    const name = parseFilter('name', column('name'), 'يز', fa)!; // Arabic yeh matches Persian ی
    expect(codes(filterRows(rows, columns, [name]))).toEqual([3]);
    expect(codes(filterRows(rows, columns, [parseFilter('name', column('name'), 'یزد', fa)!]))).toEqual([3]);

    const code = parseFilter('code', column('code'), '2', fa)!;
    expect(codes(filterRows(rows, columns, [code]))).toEqual([2]);

    const since = parseFilter('date', column('date'), '1403/05/12', fa)!;
    expect(codes(filterRows(rows, columns, [since]))).toEqual([3, 10]);

    const label = parseFilter('label', column('label'), '10-', fa)!;
    expect(codes(filterRows(rows, columns, [label, code]))).toEqual([]);
  });

  it('sorts numbers by value, text with Persian collation, and keeps empty values last', () => {
    expect(codes(sortRows(rows, columns, [{ column: 'code', direction: 'ascending' }]))).toEqual([1, 2, 3, 10]);
    expect(codes(sortRows(rows, columns, [{ column: 'name', direction: 'ascending' }], undefined, fa))).toEqual([2, 10, 1, 3]);
    expect(codes(sortRows(rows, columns, [{ column: 'amount', direction: 'descending' }]))).toEqual([3, 2, 10, 1]);
    expect(codes(sortRows(rows, columns, [{ column: 'date', direction: 'ascending' }]))).toEqual([1, 3, 10, 2]);
    expect(codes(sortRows(rows, columns, [{ column: 'active', direction: 'ascending' }, { column: 'code', direction: 'descending' }]))).toEqual([1, 10, 3, 2]);
  });

  it('totals without floating-point noise and skips empty values', () => {
    expect(columnTotal(definitions[2]!, rows)).toBe(1700.6);
    expect(columnTotal({ title: 'n', field: 'amount', total: 'average' }, rows)).toBeCloseTo(566.866, 2);
    expect(columnTotal({ title: 'n', field: 'amount', total: 'count' }, rows)).toBe(4);
    expect(columnTotal({ title: 'n', total: list => list.length * 2 }, rows)).toBe(8);
    expect(columnTotal(definitions[0]!, rows)).toBeUndefined();
  });

  it('formats numbers with grouping, precision and the locale digits', () => {
    expect(formatColumnNumber(1250000.5, {}, en)).toBe('1,250,000.5');
    expect(formatColumnNumber(-1250, { precision: 2 }, en)).toBe('-1,250.00');
    expect(formatColumnNumber(1250, { grouping: false }, fa)).toBe('۱۲۵۰');
    expect(formatColumnNumber(1250, {}, fa)).toBe('۱,۲۵۰');
    expect(formatColumnNumber(2.5, {}, { ...en, digits: 'arab', number: { decimalSeparator: '٫' } })).toBe('٢٫٥');
  });
});

describe('xlsx', () => {
  it('names columns like Excel', () => {
    expect([0, 25, 26, 701, 702].map(columnName)).toEqual(['A', 'Z', 'AA', 'ZZ', 'AAA']);
  });

  it('writes a zip with a typed, escaped sheet', async () => {
    const blob = createXlsx({
      name: 'صندوق: لیست',
      rtl: true,
      columns: [{ title: 'Code', width: 70 }, { title: 'Name' }],
      rows: [
        [1, 'A & <B>'],
        [true, null],
      ],
      footer: ['جمع', 3],
    });
    expect(blob.type).toBe('application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
    const bytes = new Uint8Array(await blob.arrayBuffer());
    const text = new TextDecoder().decode(bytes);
    expect(text.startsWith('PK\u0003\u0004')).toBe(true);
    expect(text).toContain('<sheet name="صندوق  لیست"');
    expect(text).toContain('rightToLeft="1"');
    expect(text).toContain('<c r="A2"><v>1</v></c><c r="B2" t="inlineStr"><is><t xml:space="preserve">A &amp; &lt;B&gt;</t></is></c>');
    expect(text).toContain('<c r="A3" t="b"><v>1</v></c>');
    expect(text).toContain('<c r="B4" s="1"><v>3</v></c>');
    // End of central directory: 6 entries.
    const end = new DataView(bytes.buffer, bytes.length - 22);
    expect(end.getUint32(0, true)).toBe(0x06054b50);
    expect(end.getUint16(10, true)).toBe(6);
  });

  it('writes merged cells under the header', async () => {
    const blob = createXlsx({ columns: [{ title: 'Order' }, { title: 'Item' }], rows: [[7, 'a'], [null, 'b'], [8, 'c']], merges: [{ row: 0, column: 0, rows: 2 }, { row: 2, column: 1, rows: 1 }] });
    const text = new TextDecoder().decode(new Uint8Array(await blob.arrayBuffer()));
    expect(text).toContain('</sheetData><mergeCells count="1"><mergeCell ref="A2:A3"/></mergeCells></worksheet>');
  });
});

describe('table definition: reorder and cell editors', () => {
  it('keeps `reorder` and a column `editor` as given, and an editor is only a factory', () => {
    const created: unknown[] = [];
    const editor: KpCellEditor<Cash> = {
      create(context) {
        created.push(context.row, context.value);
        const element = document.createElement('input');
        return { element, value: () => element.value };
      },
    };
    const definition = defineTable<Cash>({ reorder: true, editable: true, columns: [{ field: 'name', title: 'Name', editor }] });
    expect(definition.reorder).toBe(true);
    const row = { code: 1, name: 'A', amount: null, date: null, active: true };
    const instance = definition.columns[0]!.editor!.create({ row, column: definition.columns[0]!, value: 'A', signal: new AbortController().signal });
    expect(instance.element).toBeInstanceOf(HTMLInputElement);
    expect(created).toEqual([row, 'A']);
  });
});
