import type { KpPlugin } from '@ketpsi-net/ui-core';
import { KpChart } from './chart';
import { KpSparkline } from './sparkline';

export { defineChart, getChart, KpChart, registerChart, type KpChartData, type KpChartSeries, type KpChartType } from './chart';
export { dateFormat, niceTicks, numberFormat } from './format';
export { KpSparkline } from './sparkline';

/** Plugin that defines the charts: `KetPsiUI.use(kpCharts)`. Load `@ketpsi-net/ui-charts/styles.css` too. */
export const kpCharts: KpPlugin = {
  name: '@ketpsi-net/ui-charts',
  install: ui => {
    ui.define(KpChart, KpSparkline);
  },
};
