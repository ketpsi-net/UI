# format.ts
[Source](../src/format.ts) · Package: @ketpsi-net/ui-charts

## Purpose
Number and date formats in the locale's language and the element's digits, and round axis steps. The charts use them; an app can use them for the figures around a chart (a stat tile's value, a percent).

## API
| Function | Returns |
|---|---|
| `numberFormat(element, options?)` | An `Intl.NumberFormat` in the locale's language and `digitsFor(element)`, so a `digits` attribute above the element wins |
| `dateFormat(element, options?)` | The same for dates (`Intl.DateTimeFormat`) |
| `niceTicks(max, count = 4)` | Steps from 0 up to at least `max`, about `count` of them, of 1, 2, 2.5 or 5 times a power of ten. A `max` of 0 or less gives `[0, 1]` |

## Decisions and why
- **A fallback without the numbering system** where the browser doesn't know it, so the format never throws.
- **Ticks always start at 0**, so a column's height reads as its value.

## Related
[chart](chart.md) · [Package README](README.md)
