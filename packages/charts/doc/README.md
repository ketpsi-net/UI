# @ketpsi-net/ui-charts

Charts for KetPsi.UI, as an optional package on top of [@ketpsi-net/ui-core](../../core/doc/README.md): line, area, grouped and stacked column, grouped and stacked bar and donut charts, and sparklines for stat tiles. Like the components, they are `kp-*` attributes on native elements, and they follow the theme's colors, light and dark, the reading direction (time runs right to left in a right-to-left page) and the page's digits. An app that doesn't need charts doesn't load this package. Its only runtime dependency is the core.

```ts
import { KetPsiUI } from '@ketpsi-net/ui-core';
import { kpCharts, registerChart } from '@ketpsi-net/ui-charts';
import '@ketpsi-net/ui-charts/styles.css';

KetPsiUI.use(kpCharts);
registerChart('flow', {
  type: 'column',
  label: 'Receipts and payments',
  labels: [new Date(2024, 7, 1), new Date(2024, 7, 2)],
  series: [
    { name: 'Receipts', values: [120, 80] },
    { name: 'Payments', values: [60, 100] },
  ],
});
```

```html
<figure kp-chart="flow" height="240"><figcaption>Receipts and payments</figcaption></figure>
<span kp-sparkline values="3,5,4,8"></span>
```

## Rules
- Only marks take series colors (`--kp-chart-1` … `--kp-chart-8`); text keeps the theme's text tokens.
- Series colors go in a fixed order, never cycled; a ninth series is gray (`--kp-chart-other`).
- Every chart has its numbers as a table (`view="table"`), a tooltip reachable from the keyboard, and a legend for two or more series, so nothing is told by color alone.
- One value axis, starting at 0.

## Layout
| Folder | Contents |
|---|---|
| `src` | `chart.ts` (`kp-chart` and the chart registry), `sparkline.ts`, `format.ts` (number and date formats, axis steps), `styles.css`, `index.ts` |

## Files
| Doc | Summary |
|---|---|
| [index](index.md) | Public API list and the `kpCharts` plugin |
| [chart](chart.md) | `kp-chart`: types, data, the registry, view, tooltip, keyboard, colors |
| [sparkline](sparkline.md) | `kp-sparkline`: a trend line for a stat tile |
| [format](format.md) | `numberFormat`, `dateFormat`, `niceTicks` |
| [styles](styles.md) | `styles.css`: the chart color tokens and the chart styles |

Back to the [root README](../../../README.MD) · [Architecture](../../../docs/architecture.md).
