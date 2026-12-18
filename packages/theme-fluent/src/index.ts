import { defineTheme } from '@ketpsi-net/ui-core';
import css from './theme.css?inline';

/**
 * The Fluent 2 look as a theme plugin. Register it with `KetPsiUI.use(fluentTheme)` for switching, or make it active with `KetPsiUI.theme = fluentTheme`.
 */
export const fluentTheme = defineTheme({ id: 'fluent', label: 'Fluent', css });
