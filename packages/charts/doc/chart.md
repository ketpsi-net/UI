# chart.ts
[Source](../src/chart.ts) · Package: @ketpsi/ui-charts

## Purpose
`kp-chart`: a line, area, column, bar or donut chart drawn in SVG, with a legend, a tooltip and the same numbers as a table. Put it on a `<figure>` (its `<figcaption>` stays first); on any other element it gets `role="figure"`.

## Usage
```ts
registerChart('balance', defineChart({
  type: 'area',
  label: 'Balance over 30 days',
  labels: days, // Date[] or string[]
  series: [{ name: 'Balance', values: balances }],
  number: { notation: 'compact', maximumFractionDigits: 2 },
}));
```
```html
<figure kp-chart="balance" height="240"></figure>
```
Or set the data in code, which wins over a registered name: `getBehavior(figure, KpChart).data = { … }`.

## Data (`KpChartData`)
| Field | Meaning |
|---|---|
| `type` | `line`, `area` (line over a 10% wash), `column` (grouped), `stacked-column`, `bar` (grouped, horizontal), `stacked-bar`, `donut` |
| `labels` | One per point, group, bar row or donut part, in order. `Date`s are written in the locale's calendar and the element's digits |
| `series` | `{ name, values, color? }`. `null` in `values` is a gap: no point (a line breaks there) and no column |
| `number` | `Intl.NumberFormatOptions` for the tooltip, the table and the line's end value. Ticks are always compact |
| `date` | `Intl.DateTimeFormatOptions` for `Date` labels. Default: day and short month |
| `label` | The accessible name. Default: the host's `aria-label`, else its `<figcaption>` |

## Attributes
| Attribute | Meaning |
|---|---|
| `kp-chart` | Empty, or the name of a registered chart. Changing it shows the new chart |
| `height` | The plot's height in pixels. Default 240; bars default to as tall as their rows need (32px a row for one series). The width is the host's |
| `view` | `table` shows the table instead of the chart and legend |

## Registry
| Function | Meaning |
|---|---|
| `registerChart(name, data)` | Registers or replaces a chart's data. Charts showing that name redraw |
| `getChart(name)` | The data registered under `name` |
| `defineChart(data)` | Identity helper that checks the data's type |

## What it draws
- **One value axis from 0**, in round steps (`niceTicks`), with compact tick labels at the start edge and recessive gridlines.
- **Lines** 2px, a dot on the last point with its value beside it (up to four series), and dots ringed in the surface color.
- **Columns** at most 24px wide, 2px apart, with a 4px rounded top on a square base. Stacked segments have a 2px gap between them, and only the top one is rounded.
- **Labels** along the bottom, about one per 90px, the last one always.
- **Bars** (`bar`, `stacked-bar`): a row per label, its name at the start edge (cut with `…` past 40% of the width), bars growing toward the end edge from a 0 baseline, the value axis along the bottom. Bars are at most 24px thick, 2px apart, with a 4px rounded end. With one series each bar has its value at its end; a stacked bar has its total there. Bars suit rankings and long names: sort the labels yourself.
- **Donut** (`donut`): the first series' values as the parts of a whole, a slice per label from the top, clockwise, 2px of surface between slices. The total (compact unless `number` is given) and the series name sit in the middle. Gaps and negatives count as 0; all zeros draw an empty track. Parts take the series colors in label order. Keep it to 2–5 parts; fold the rest into an "other" label.
- **Colors**: the series' `color`, else `--kp-chart-1` … `--kp-chart-8` in order, then `--kp-chart-other`.

## Reading it
- **Tooltip** on hover: the label, then each series' value and name, beside the hovered point or group, with a crosshair (lines) or a band (columns and bar rows). Bars put it past the row's end, or under the row when there is no room. A donut shows the part's value and share, enlarges its slice, and puts the tooltip beside the ring, or in the corner across from the slice.
- **Keyboard**: the chart is one tab stop. Focus shows the first point's tooltip; the arrow keys move in the reading direction (Down and Up too, for bars and donuts); Home and End go to the ends. Blur hides it.
- **Legend** for two or more series: a box for columns, bars and areas, a short line for lines. A donut's legend names its parts, each with its share. Hidden from screen readers, which get the table and the tooltip.
- **Table**: a row per label, a column per series, always in the page (hidden until `view="table"`). A donut's table has one column, each value with its share.
- **Locale**: a new locale rewrites the texts and redraws once the page has its new direction.

## Decisions and why
- **SVG, not canvas**: it scales, prints, and takes the theme's CSS variables.
- **Time runs in the reading direction.** The SVG lays out left to right and the chart mirrors its x itself in a right-to-left page, so labels and the tooltip stay in place. Its texts (axis labels, category names, values) still read in the page's direction, so "۶۰ میلیارد" and "۳ آذر" keep their word order; in RTL the stylesheet swaps their `text-anchor` start and end to keep each one on its side.
- **No second axis, no pie.** Two measures of different scale belong in two charts. A full pie hides the parts' sizes in angles alone; the donut keeps a hole for the total and shows the shares in the legend, and bars stay the better choice past five parts.
- **Eight colors, then gray.** More hues would not stay apart, for color-blind readers above all; a ninth series should go into "other" or a second chart.

## Limits
- No zoom, no brush, no export to an image.
- Negative values are drawn at 0, in every type.
- No labels on the slices of a donut; the legend, the tooltip and the table carry the shares.
- `height` is fixed; the width follows the host.

## Related
[sparkline](sparkline.md) · [format](format.md) · [styles](styles.md) · [Package README](README.md)
