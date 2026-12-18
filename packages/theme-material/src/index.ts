import { defineTheme, type KpTheme } from '@ketpsi-net/ui-core';
import { installRipple } from './ripple';
import css from './theme.css?inline';

export { installRipple, materialRipple, RIPPLE_CHOICES, RIPPLE_TARGETS } from './ripple';

export interface KpMaterialThemeOptions {
  /** Start Material's press ripple while the theme is active. Default `true`. */
  readonly ripple?: boolean;
}

/** The Material 3 look as a theme plugin; with `ripple` (the default) it runs the press ripple while it is active. */
export function createMaterialTheme(options: KpMaterialThemeOptions = {}): KpTheme {
  const ripple = options.ripple ?? true;
  return defineTheme({ id: 'material', label: 'Material', css, setup: ripple ? doc => installRipple(doc) : undefined });
}

/**
 * The Material theme with its press ripple. Register it with `KetPsiUI.use(materialTheme)` for switching, or make it
 * active with `KetPsiUI.theme = materialTheme`; `createMaterialTheme({ ripple: false })` leaves the ripple out.
 */
export const materialTheme = createMaterialTheme();
