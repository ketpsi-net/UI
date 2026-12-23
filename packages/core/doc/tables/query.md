# query.ts
[Source](../../src/tables/query.ts) · Package: @ketpsi/ui-core

## Purpose
The pure functions behind a client-side table ([table](table.md), load mode): reading a filter text, filtering, sorting, computing totals and formatting numbers. `KpDataTable` calls them ([data-table](../../../ui/doc/data-table/data-table.md)); they have no DOM and can be used alone.

```ts
const columns = definition.columns.map((column, index) => ({ id: columnId(column, index), column }));
const filter = parseFilter('amount', columns[2]!.column, '۱٬۲۰۰', fa); // { column: 'amount', operator: 'equal', text: '1٬200', value: 1200 }
const rows = sortRows(filterRows(all, columns, filter ? [filter] : []), columns, [{ column: 'name', direction: 'ascending' }]);
```

## How it works
- `KpQueryColumn<T>` is `{ id, column }`; `KpDisplayText<T>` is `(column, row) => string`, the text the user sees (used to filter and sort lookup and formatted columns; default `String(value)`).
- `defaultFilterOperator(column)`: `contains` for `text` and `lookup`, `equal` for the other types.
- `filterOperatorOf(column)`: the operator the column's `filter` names, or `defaultFilterOperator` when it is `true`.
- `parseFilter(id, column, text, locale = current)`: Persian digits become Latin and the text is trimmed. Returns `null` (the filter is ignored) when the text is empty or cannot be read for the column type, otherwise `{ column: id, operator, text, value }` with the operator from `column.filter` or the default.
  - `number`: thousands separators (`,`, spaces, `٬`) are removed and `٫` or `/` become the decimal point.
  - `date`: read with `parseDay` in the locale's calendar ([format](../dates/format.md)); `value` is the **day number**.
  - `boolean`: only `true` or `false`.
  - others: `value` is the text.
- `filterRows(rows, columns, filters, display?)`: keeps rows that match every filter. A filter for an unknown column is skipped.
  - `number`, `date`, `boolean`: the cell value is made comparable (`comparable`) and compared with the filter value using the operator. An empty cell matches only `notEqual`.
  - `text` and `lookup`: the displayed text and the filter text go through `normalizeSearch` ([normalize-search](../text/normalize-search.md)), so Persian and Arabic letters and digits are equal. `contains`, `startsWith`, `endsWith`, `equal` and `notEqual` compare strings; the four ordering operators use `localeCompare`.
- `sortRows(rows, columns, sort, display?, locale = current)`: sorts by each sort in turn. Empty values go last in both directions. Text uses `Intl.Collator(locale.code, { numeric: true, sensitivity: 'base' })`, numbers, dates and booleans compare by value. The sort is stable (ties keep their order). Unknown columns are skipped, and it returns a copy.
- `columnTotal(column, rows)`: `undefined` when the column has no `total`; a function total is called with the rows; `count` is the number of rows; `sum`, `average`, `min`, `max` use the numeric values and skip empty ones (`average`, `min` and `max` give `null` when there are none). A sum is rounded to the most decimals of its terms (up to 10), so `0.1 + 0.2` gives `0.3`.
- `formatColumnNumber(value, format = {}, locale = current)`: `precision` decimals with `.` (`toFixed`), thousands grouped with `,` unless `grouping: false`, then the locale's digits. A Persian user reads `۱,۲۵۰,۰۰۰`, the same as the `kp-number` input shows it ([number](../../../ui/doc/number/number.md)).
- `comparable(column, value)`: a number, a day number or a boolean for comparing, `null` when empty or unreadable. Dates accept an ISO string (the first 10 characters), a `Date` or a day number.

## Decisions and why
- **Filter text is read by column type, in the locale's calendar.** A date filter typed as `1403/05/12` in Persian means a day; the filter then compares day numbers, so it works the same for any display calendar ([calendar](../dates/calendar.md)).
- **Text filters match the displayed text, normalized.** The source says to match "what the user sees, with Persian/Arabic letters and digits made equal"; a lookup column is therefore filtered by its display text, not its id.
- **Empty values sort last in both directions.** Stated in the source.
- **Persian sorts with the locale's collation** (`Intl.Collator`); the source says this makes Persian sort correctly. This is `Intl` for text order, not for dates.
- **Sums are rounded to the decimals of their terms.** The source says it keeps money sums like `0.1 + 0.2` at `0.3`.
- **These are plain functions of rows and columns, with no DOM.** The code has no further reason; the Excel export ([xlsx](xlsx.md)) takes its totals from the same `columnTotal` through the table.
- **Number format keeps `,` and `.` and only changes the digits.** The source gives the `kp-number` input as the reason.

## Pitfalls
- `KpFilter.value` for a date is a day number, not an ISO string ([table](table.md)).
- `count` counts every row, including those whose value is empty.
- A filter whose text cannot be read (letters in a number column) is ignored, not an error.
- Number filters treat `/` as a decimal point, so a date-like text typed in a number column becomes a number or is dropped.

## Related
[table](table.md) · [xlsx](xlsx.md) · [format](../dates/format.md) · [normalize-search](../text/normalize-search.md) · [digits](../text/digits.md) · [data-table](../../../ui/doc/data-table/data-table.md) · [index](../index.md)
