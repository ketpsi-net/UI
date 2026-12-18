import { defineTheme } from '@ketpsi-net/ui-core';
import css from './theme.css?inline';

/**
 * The Bootstrap 5 look as a theme plugin. Register it with `KetPsiUI.use(bootstrapTheme)` for switching, or make it active with `KetPsiUI.theme = bootstrapTheme`.
 */
export const bootstrapTheme = defineTheme({ id: 'bootstrap', label: 'Bootstrap', css });
