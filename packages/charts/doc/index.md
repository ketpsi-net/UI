# index.ts
[Source](../src/index.ts) · Package: @ketpsi-net/ui-charts

## Purpose
The public API of `@ketpsi-net/ui-charts`, and the `kpCharts` plugin that defines its behaviors. The package is ESM and depends only on `@ketpsi-net/ui-core`; its CSS is `@ketpsi-net/ui-charts/styles.css`.

## Public API
| Export | Kind | Documented in |
|---|---|---|
| `kpCharts` | plugin: `KetPsiUI.use(kpCharts)` defines `KpChart` and `KpSparkline` | this page |
| `KpChart` | behavior (`kp-chart`) | [chart](chart.md) |
| `defineChart`, `registerChart`, `getChart` | functions | [chart](chart.md) |
| `KpChartData`, `KpChartSeries`, `KpChartType` | types | [chart](chart.md) |
| `KpSparkline` | behavior (`kp-sparkline`) | [sparkline](sparkline.md) |
| `numberFormat`, `dateFormat`, `niceTicks` | functions | [format](format.md) |

## Decisions and why
- **A separate package, not part of `@ketpsi-net/ui`.** `@ketpsi-net/ui` holds the basic building blocks; charts are a field of their own, and many apps never draw one. Apps that do load this package, or a chart library of their choice.
- **Importing registers nothing.** `KetPsiUI.use(kpCharts)` defines the behaviors; only the CSS import has side effects (`sideEffects: ["*.css"]`).

## Related
[Package README](README.md)
