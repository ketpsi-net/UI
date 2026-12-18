import type { KpPlugin } from '@ketpsi/ui-core';
import { KpChart } from './chart';
import { KpSparkline } from './sparkline';

export { defineChart, getChart, KpChart, registerChart, type KpChartData, type KpChartSeries, type KpChartType } from './chart';
export { dateFormat, niceTicks, numberFormat } from './format';
export { KpSparkline } from './sparkline';

/** Plugin that defines the charts: `KetPsiUI.use(kpCharts)`. Load `@ketpsi/ui-charts/styles.css` too. */
export const kpCharts: KpPlugin = {
  name: '@ketpsi/ui-charts',
  install: ui => {
    ui.define(KpChart, KpSparkline);
  },
};
