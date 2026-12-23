# styles.css
[Source](../src/styles.css) · Package: @ketpsi/ui

## Purpose
The single stylesheet of the package (`@ketpsi/ui/styles.css`). It declares the cascade layer order, imports the default tokens ([tokens](tokens.md)) and each component's CSS into `kp.components`. Apps import it once; with no theme the components use the default tokens, and a theme ([theme](../../core/doc/themes/theme.md), or a theme's `theme.css`) overrides them.

## How it works
1. `@layer kp.tokens, kp.components, kp.theme;` fixes the order: default tokens first, then component structure, then the theme (so the theme wins).
2. `@import url('./tokens.css');` puts the default token values in `kp.tokens` ([tokens](tokens.md)), then `hidden.css` (in `kp.components`) makes `[hidden]` win over every component's `display`: `:where([hidden]:not([hidden='until-found'])) { display: none !important; }`. Without it a `div kp-field hidden` (flex) or a filter bar's name box (inline-flex) stays visible. `@ketpsi/ui-charts`, `@ketpsi/ui-flow` and `@ketpsi/ui-code` carry the same rule.
3. `@import url('./button/button.css') layer(kp.components);` and the same for `field/field.css`, `number/number.css`, `choice/choice.css` and `lookup/lookup.css`, then `dialog/dialog.css`, `message-box/message-box.css`, `toast/toast.css`, `tooltip/tooltip.css`, `spinner/spinner.css`, `progress/progress.css`, `alert/alert.css`, `badge/badge.css` and `loading/loading.css`, then (phase 4) `date/date.css`, `tabs/tabs.css`, `toolbar/toolbar.css`, `menu/menu.css`, `layout/layout.css` and `navigation/navigation.css` (in this order), then (phase 5) `data-table/data-table.css` and `tree/tree.css`. Phase 8 adds `icon/icon.css` (first, before `button`) and `autocomplete/autocomplete.css` (right after `lookup`). Phase 9 adds `busy/busy.css`, `grid/grid.css` and `slider/slider.css`, in that order, right after `icon` and before `button`. `file/file.css` comes right after `date/date.css`. `kp-form` has no CSS.

```css
@import '@ketpsi/ui/styles.css';
/* optional: a theme as a plain stylesheet; or KetPsiUI.theme = materialTheme in code */
@import '@ketpsi/ui-theme-material/theme.css';
```

## Decisions and why
- **Three layers: `kp.tokens`, `kp.components`, `kp.theme`.** Default token values sit below the component styles and any theme sits above them.
- **Component CSS goes into `kp.components`, themes into `kp.theme`.** Layers make the order independent of import order and specificity. Together with `:where()` (zero specificity), a theme or an app rule overrides any component rule without `!important` or selector tricks. No Shadow DOM is used for the same reason ([roadmap](../../../docs/roadmap.md)).
- **The layer order is declared in the component and the theme stylesheets alike** (every theme file starts with the same three-layer line). The first declaration wins, so the order is right whichever file loads first.
- **The stylesheet carries default token values (the base theme's), so no theme is needed.** A theme package replaces the tokens without touching components; "no theme" and the base theme look the same.

## Pitfalls
- Unlayered CSS in the app beats both layers regardless of specificity. That is intended for app overrides; it also means a stray unlayered reset can override component styles.
- A new component's `.css` must be added here.

## Related
[button](button/button.md) · [field](field/field.md) · [number](number/number.md) · [choice](choice/choice.md) · [lookup](lookup/lookup.md) · [date](date/date.md) · [tabs](tabs/tabs.md) · [toolbar](toolbar/toolbar.md) · [menu](menu/menu.md) · [layout](layout/layout.md) · [busy](busy/busy.md) · [grid](grid/grid.md) · [slider](slider/slider.md) · [file](file/file.md) · [navigation](navigation/navigation.md) · [data-table](data-table/data-table.md) · [tree](tree/tree.md) · [dialog](dialog/dialog.md) · [toast](toast/toast.md) · [index](index.md) · [tokens](tokens.md) · [theme](../../core/doc/themes/theme.md) · [theme-base](../../theme-base/doc/README.md) · [Architecture](../../../docs/architecture.md)
