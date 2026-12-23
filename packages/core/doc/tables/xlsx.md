# xlsx.ts
[Source](../../src/tables/xlsx.ts) · Package: @ketpsi/ui-core

## Purpose
`createXlsx(sheet)` builds an Excel `.xlsx` file as a `Blob` with no dependency, and `downloadBlob(blob, fileName)` saves it. The data table's "Export to Excel" uses both ([data-table](../../../ui/doc/data-table/data-table.md)).

```ts
const blob = createXlsx({
  name: 'Cash boxes',
  rtl: true,
  columns: [{ title: 'Name', width: 200 }, { title: 'Balance', width: 120 }],
  rows: [['Main', 1250.5], ['Branch', null]],
  footer: ['Total', 1250.5],
});
downloadBlob(blob, 'cash.xlsx');
```

## How it works
- `KpSheet`: `name` (sheet tab; characters Excel forbids, `\ / ? * [ ] :`, become spaces, at most 31 characters, default `Sheet1`), `rtl` (right-to-left sheet), `columns` (`{ title, width? }`, width in CSS pixels), `rows`, an optional bold `footer` row (for totals) and optional `merges`: `KpSheetMerge` `{ row, column, rows }` merges `rows` data rows from `row` (0 is the first data row) down in `column`; Excel shows the first row's value, so leave the others empty. `KpSheetCell` is `string | number | boolean | null | undefined`.
- `createXlsx` writes one sheet with a **bold, frozen header row**, the rows, the optional bold footer, the column widths (pixels divided by 7, at least 6 characters, default 100 px) and `rightToLeft` when `rtl`.
- Numbers (finite) and booleans stay typed in Excel; strings are inline strings; `null`, `undefined`, `''` and non-finite numbers leave the cell empty. Control characters XML 1.0 forbids are removed from text.
- The file is a hand-written zip with the files **stored, not compressed**, a CRC-32 per file and the few XML parts Excel needs (content types, relationships, workbook, styles, sheet). File names are flagged UTF-8.
- `columnName(index)`: the Excel column letters (0 gives `A`, 26 gives `AA`).
- `downloadBlob(blob, fileName)`: creates an object URL and a hidden `<a download>` in the body, clicks it, removes it and revokes the URL after one second.

## Decisions and why
- **Written by hand, no zip library.** The source says this keeps the package free of dependencies; the library has none at runtime.
- **Stored zip, not deflate.** The source says it is enough for a spreadsheet and needs no deflate.
- **Numbers and booleans keep their type.** The data table writes numbers as numbers and dates as text in the locale's calendar ([data-table](../../../ui/doc/data-table/data-table.md)), so sums in Excel work.
- **A bold, frozen header and an optional bold footer row.** The footer carries the column totals; the reason for these choices is not stated beyond the source header.
- **An `rtl` option.** For Persian sheets (source comment).

## Pitfalls
- One sheet only, and no styles beyond bold: no number formats, so dates are text.
- Large exports are built in memory.
- `downloadBlob` needs a `document`; `createXlsx` needs `Blob` and `TextEncoder`.
- Excel's 31-character sheet-name limit is applied by cutting the name.

## Related
[table](table.md) · [query](query.md) · [data-table](../../../ui/doc/data-table/data-table.md) · [index](../index.md)
