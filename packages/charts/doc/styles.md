# styles.css
[Source](../src/styles.css) · Package: @ketpsi-net/ui-charts

## Purpose
The chart color tokens and the styles of `kp-chart` and `kp-sparkline`, in the same cascade layers as `@ketpsi-net/ui` (`kp.tokens`, `kp.components`, `kp.theme`), so a theme can override the tokens. Import it as `@ketpsi-net/ui-charts/styles.css`, after `@ketpsi-net/ui/styles.css`.

## Tokens
| Token | Light | Dark | Use |
|---|---|---|---|
| `--kp-chart-1` | `#257de0` | `#338ced` | First series (blue) |
| `--kp-chart-2` | `#f47230` | `#e76624` | Second series (orange) |
| `--kp-chart-3` | `#00b894` | `#00a888` | Third series (aqua) |
| `--kp-chart-4` | `#f2a600` | `#d28e05` | Fourth series (amber) |
| `--kp-chart-5` | `#ee7fac` | `#e24d8b` | Fifth series (pink) |
| `--kp-chart-6` | `#008a17` | `#0aac23` | Sixth series (green) |
| `--kp-chart-7` | `#6a4ce2` | `#9887ef` | Seventh series (violet) |
| `--kp-chart-8` | `#ec4647` | `#eb6263` | Eighth series (red) |
| `--kp-chart-other` | `#9a9a9a` | `#6f6f6f` | Series (or donut parts) past the eighth |
| `--kp-chart-grid` | `#e7e7e7` | `#303236` | Gridlines, and the empty track of a donut whose values are all 0 |
| `--kp-chart-baseline` | `#c2c2c2` | `#4a4f57` | The zero line |

Each pair uses `light-dark()`, so it follows `color-scheme` and `data-kp-color-scheme`.

## Decisions and why
- **The order keeps neighbors apart for color-blind readers**, and the two steps of each color were chosen for their own surface (white and the base theme's dark surface), not flipped.
- **Some light steps are below 3:1 against white** (orange, amber, pink, aqua), which is why every chart has a legend, a tooltip and a table view.
- **Hidden parts stay hidden.** Chart parts with a `display` would override the `hidden` attribute, so `[kp-chart] [hidden]` is `display: none`.
- **The SVG lays out left to right** (`direction: ltr`); the chart mirrors time itself.

## Related
[chart](chart.md) · [Package README](README.md)
