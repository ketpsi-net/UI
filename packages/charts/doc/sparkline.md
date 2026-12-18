# sparkline.ts
[Source](../src/sparkline.ts) · Package: @ketpsi-net/ui-charts

## Purpose
`kp-sparkline`: the shape of a trend as a line as wide as its host, for a stat tile. It has no axes and no values (the tile's figure carries the number), so it is hidden from screen readers.

## Usage
```html
<span kp-sparkline values="3,5,4,8"></span>
<span kp-sparkline values="3,5,4,8" color="var(--kp-chart-2)"></span>
```
```ts
getBehavior(span, KpSparkline).values = [3, 5, 4, 8];
```

## Attributes and properties
| Name | Meaning |
|---|---|
| `values` (attribute) | Numbers separated by commas |
| `values` (property) | The same as an array; non-finite numbers are dropped |
| `color` | The line's color. Default `--kp-chart-1` |

## Decisions and why
- **Stretched, not scaled.** A 100×32 view box with `preserveAspectRatio="none"` fills the host, and the stroke doesn't scale (`vector-effect: non-scaling-stroke`), so it stays 1.5px at any width.
- **No end dot.** Stretching would turn it into an oval.
- **Fewer than two values draw nothing.**
- **Time runs in the reading direction**, redrawn when the locale changes.

## Related
[chart](chart.md) · [Package README](README.md)
