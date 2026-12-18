import { defineTheme } from '@ketpsi-net/ui-core';
import css from './theme.css?inline';

/**
 * The default theme as a plugin: the same token values the components already carry, so picking it in a theme switcher goes back to the default look. Its CSS file also gives an app that loads only CSS the default tokens. Register it with `KetPsiUI.use(baseTheme)` for switching, or make it active with `KetPsiUI.theme = baseTheme`.
 */
export const baseTheme = defineTheme({ id: 'base', label: 'Base', css });
