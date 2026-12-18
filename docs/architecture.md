# Architecture

How the core works and how components are built. Design rules and phases are in [roadmap](roadmap.md); the per-file details are in each package's `doc/` folder ([core](../packages/core/doc/README.md), [ui](../packages/ui/doc/README.md), [theme-base](../packages/theme-base/doc/README.md), [theme-material](../packages/theme-material/doc/README.md), [theme-bootstrap](../packages/theme-bootstrap/doc/README.md), [theme-fluent](../packages/theme-fluent/doc/README.md), [locale-fa](../packages/locale-fa/doc/README.md), [locale-ar](../packages/locale-ar/doc/README.md), [charts](../packages/charts/doc/README.md), [forms](../packages/forms/doc/README.md)).

## Big picture
An app imports the components package, registers it once and writes plain HTML. A behavior class from `@ketpsi-net/ui` is attached to every native element that carries its `kp-*` attribute. The registry in `@ketpsi-net/ui-core` finds those elements and manages the behavior's life. CSS is separate: the components' stylesheet uses `--kp-*` tokens, which have default values, and a theme overrides them.

## Packages and layering
`@ketpsi-net/ui-core` depends on nothing and knows no language and no look. Everything else is a plugin on top of it:

```
@ketpsi-net/ui-core            registry, plugins, locale and theme registries, Gregorian calendar, only the `en` locale
  ^ @ketpsi-net/ui-locale-fa   fa locale + Persian calendar (a plugin)
  ^ @ketpsi-net/ui-locale-ar   ar locale + Hijri calendar (a plugin)
  ^ @ketpsi-net/ui-theme-*     base, material, bootstrap, fluent: a theme plugin + theme.css each
  ^ @ketpsi-net/ui             components, styles.css (with default tokens)
  ^ @ketpsi-net/ui-charts      optional charts and sparklines (a plugin; core only)
  ^ @ketpsi-net/ui-forms       forms from HTML, CSS and TS (a plugin; core and ui)
  ^ @ketpsi-net/ui-angular     adapter (imports locale-fa in its specs)
```

Locale and theme packages depend only on the core, never on `@ketpsi-net/ui` or each other (specs in several packages import `fa` as test code). An app picks the packages it needs, registers them with `KetPsiUI.use(...)` and makes one active with `KetPsiUI.locale` / `KetPsiUI.theme`.

```
KetPsiUI.use(kpComponents) -> defineBehavior(KpButton, KpField)
        -> MutationObserver on document + upgrade(document)
        -> <button kp-button> found -> new KpButton(el) -> connected()
```

## Behavior registry
Source: [registry](../packages/core/doc/behaviors/registry.md), [behavior](../packages/core/doc/behaviors/behavior.md).

**Defining.** `defineBehavior(Type)` validates the attribute (`kp-` + lowercase words), stores the class, starts or refreshes one `MutationObserver` on `document` and upgrades elements already in the page. The observer watches child additions and removals in the whole subtree and attribute changes limited by `attributeFilter` to the defined attributes plus every `observedAttributes` entry.

**Attach.** For each element with the attribute, `connect`:
1. skips if this attribute already has a behavior on the element;
2. checks `hosts` against the tag name. A mismatch logs one warning per attribute and tag, and nothing is attached;
3. creates the behavior, reports the current value of its attribute and of each present observed attribute through `attributeChanged(name, null, value)`, then calls `connected()`.

**Updates.** Changing the own attribute calls `attributeChanged(name, old, new)`. Changes of an observed attribute are forwarded to behaviors that list it. Removing the own attribute detaches the behavior; adding it later attaches again.

**Detach and signal cleanup.** When a node is removed and is no longer connected, its whole tree is detached. `disconnected()` runs, then (in a `finally`) the behavior's `AbortController` is aborted. Listeners added with `{ signal: this.signal }`, `onLocaleChange(fn, this.signal)`, `fetch` and similar are removed by that one abort. A node moved within the document keeps its behavior.

**Sync helpers.** The observer is asynchronous (microtask). `flushBehaviors()` processes pending records now. `upgrade(root)` attaches behaviors in a detached or foreign subtree. Use both in tests and in framework code that needs the behavior right after rendering. `getBehavior(el, Type)` returns the instance by `instanceof`.

**Rules.** The same class defined twice is a no-op; a different class on the same attribute throws. Definitions are global and cannot be removed.

## Plugin API
Source: [ketpsi-ui](../packages/core/doc/plugins/ketpsi-ui.md).

`KetPsiUI.use({ name, install(ui) })` installs a plugin once per name. `install` receives the API and can call `ui.define(...behaviors)`, `ui.lookup(name, definition)`, `ui.calendar(calendar)` or set `ui.locale` / `ui.theme`. Locales (`defineLocale`) and themes (`defineTheme`) are plugins: `use` registers them, setting `KetPsiUI.locale` or `KetPsiUI.theme` makes one active. `@ketpsi-net/ui` is itself a plugin (`kpComponents`). Framework adapters and themes depend on the core; components never depend on them.

## Locale
Source: [locale](../packages/core/doc/locale/locale.md).

A `KpLocale` has `code`, `dir`, `digits` (any `Intl` numbering system), `calendar` (an id), `firstDayOfWeek`, `weekdayNames`, `text`, and optionally `monthNames` (12 per calendar id), `number` (decimal mark and typed decimal marks), `normalizeSearch` and `calendars` it brings. Only `en` is built in and it is the default; other languages are locale packages made with `defineLocale`, which fills what is missing from `Intl` and English. `KetPsiUI.locale = fa` (or a registered code) calls `setLocale`, which notifies subscribers through a private `EventTarget` (no `document` needed). Components read texts with `getLocale().text` (texts with `{placeholders}` are filled by `formatText`, which writes numbers with the locale's digits) and subscribe with `onLocaleChange(listener, this.signal)`. `applyLocaleToDocument()` sets `lang` and `dir` on `<html>`; `setLocale` does not do that itself. Month names come from the locale, then the calendar (by language), then English, and weekday names from the locale, so nothing in the date code depends on the browser's `Intl`. Calendars are registered (`registerCalendar`), by a locale or by `KetPsiUI.calendar`; the core has only Gregorian. How to define your own translations is in [locale](../packages/core/doc/locale/locale.md).

## Lookups
Sources: [lookup registry](../packages/core/doc/lookups/lookup.md), [kp-lookup](../packages/ui/doc/lookup/lookup.md).

A lookup is a definition `{ load, value, display, search? }` registered by name: `KetPsiUI.lookup('currency', defineLookup({...}))`. Every `<select kp-lookup="currency">` fills itself from it. `load` gets the `lookup-params` (or the `params` property) and an `AbortSignal` that fires on reload or detach. Items are kept in a map from the option's string value to the item, so `formValue` returns the typed `value(item)`. With `search` fields (or the `searchable` attribute) the select is replaced visually by a button and a popover with a search box; the select stays in the DOM, hidden, as the source of truth.

Registration order does not matter. `KetPsiUI.use(kpComponents)` attaches behaviors to the existing DOM before a chained `.lookup(...)` runs, so a select whose lookup is missing waits (`onLookupRegistered`) and loads when it is registered; it warns only if the lookup is still missing after a `setTimeout`. A later registration under the same name replaces the earlier one.

A definition with `parent` (flat data) or `children` (nested data) makes the popup a tree: expandable rows over the same flat options, search showing matches with their ancestors, a mixed parent check box with `multiple`, `selectable`, `show-path` and `expand-all` ([lookup-tree](../packages/core/doc/lookups/lookup-tree.md)).

With `multiple`, `kp-lookup` always uses the popup (chips on the button, a list that stays open) and `formValue` is an array. `<input kp-autocomplete="name">` uses the same registry for free-text suggestions; with `server-search` it passes the typed text as `context.query` to `load` ([autocomplete](../packages/ui/doc/autocomplete/autocomplete.md)).

## Icons
Sources: [icons registry](../packages/core/doc/icons/icons.md), [kp-icon](../packages/ui/doc/icon/icon.md).

`KetPsiUI.icons({ name: svg | { svg, mirror } })` stores each SVG as a CSS data URL in a registry in core. `<span kp-icon="name">` sets it as an inline custom property and draws it as a CSS mask over `currentColor`, so the DOM is unchanged and the icon takes the text color and size. Icons marked `mirror` flip in right-to-left text. Elements update when a set is registered later. `basicIcons` is a small optional set exported by `@ketpsi-net/ui`.

## Form values
Sources: [form-value](../packages/core/doc/forms/form-value.md), [kp-form](../packages/ui/doc/form/form.md).

Behaviors whose control has a typed value expose `formValue` (`KpFormValueProvider`): `KpNumber` gives a `number | null`, `KpLookup` the lookup's value. `getControlValue(control)` takes the first attached behavior (`getBehaviors`) that has one, and `getFormValue(form)` reads a whole form keyed by `name` (checkbox groups to arrays, radio groups to the checked value, disabled and unnamed controls skipped). `kp-form` exposes it as `formValue`.

## Value observing
Source: [observe-property](../packages/core/doc/dom/observe-property.md).

Frameworks set `input.value = x`, which fires no event. `observeProperty(element, 'value', onSet, signal)` installs one accessor on that element instance, delegating to the native prototype accessor, shared by every observer and removed when the last one aborts. `KpNumber` formats what was assigned, `KpLookup` keeps an assigned value pending until its items load, and `KpField` re-validates. Behaviors write their own values with `setPropertySilently` so they do not trigger observers. The prototype is never patched.

## Top layer, floating popups and feedback
Sources: [floating](../packages/core/doc/dom/floating.md), [dialog](../packages/ui/doc/dialog/dialog.md), [toast](../packages/ui/doc/toast/toast.md), [tooltip](../packages/ui/doc/tooltip/tooltip.md), [loading](../packages/ui/doc/loading/loading.md), [ensure-defined](../packages/ui/doc/internal/ensure-defined.md).

- **Top layer.** Popups (the lookup list, tooltips, the toast region) are `popover="manual"` elements shown with `showPopover(element)` from core. The helper falls back to the `hidden` attribute where the Popover API is missing, and showing again re-raises the element above anything shown since, such as a modal dialog. `placeFloating(anchor, floating, options)` positions them with fixed coordinates: it flips to the opposite side when there is no room, maps `start`/`end` through the anchor's direction (RTL-aware), clamps to the viewport and sets `data-placement`. Callers re-place on scroll and resize.
- **Dialog on native `showModal`.** `<dialog kp-dialog>` only adds structure, size, backdrop-click and `persistent` rules and labels; the focus trap, inert page, Escape and focus return are the browser's. `openDialog()` builds one from options and returns `{ element, body, closed, close }`; `messageBox` and the Angular `KpModal` are built on it.
- **Dates are day numbers, with no browser dependency.** Core keeps a date as an integer (the Julian Day Number), the same in every calendar, with Gregorian built in and a calendar registry (Persian comes with `@ketpsi-net/ui-locale-fa`, Hijri `islamic`, tabular and adjustable with `configureHijri`, with `@ketpsi-net/ui-locale-ar`), so `kp-date` can show Jalali or Hijri while its value is an ISO Gregorian string. Names come from the locale and nothing uses `Intl`, so every browser, device and WebView gives the same dates. Sources: [calendar](../packages/core/doc/dates/calendar.md), [persian-calendar](../packages/locale-fa/doc/persian-calendar.md), [hijri-calendar](../packages/locale-ar/doc/hijri-calendar.md), [format](../packages/core/doc/dates/format.md), [date](../packages/ui/doc/date/date.md).
- **Roving focus is a pure function.** `nextRovingIndex` decides the next item for tabs, toolbar and menu; each component moves the focus itself ([roving](../packages/core/doc/dom/roving.md)). Popups can anchor to a point with `pointAnchor` (the context menu, [menu](../packages/ui/doc/menu/menu.md)).
- **Services define their own behavior.** `openDialog`, `toast` and `withLoading` call `ensureDefined(Behavior)`, so they work when the app did not install `kpComponents`.
- **Toasts and modals.** The toast region is re-shown in the top layer on each toast, so toasts draw above a modal dialog, but the browser makes everything outside an open modal inert, toasts included. That cannot be changed from here.
- **Tests.** jsdom lacks `HTMLDialogElement.showModal`/`close`; the root `vitest.setup.ts` (listed in `vitest.config.ts` and `tsconfig.json`) adds a stand-in for `showModal`, `close` and `cancel` on Escape. It also adds a style rule `[popover]:not([hidden]) { display: block; }`: jsdom hides `[popover]` until `:popover-open` but has no `showPopover`, so without the rule a popover could never open and nothing in it could take focus; the components fall back to the `hidden` attribute there, and the rule makes jsdom treat such a popover like a browser without the Popover API.

## Busy ring, grid and density
Sources: [busy](../packages/ui/doc/busy/busy.md), [grid](../packages/ui/doc/grid/grid.md), [compact density](../packages/theme-base/doc/README.md#compact-density).

- **The busy ring sits next to its element, in the parent.** `kp-busy` inserts an absolutely positioned SVG `rect` (path length 100, so progress is the dash length) right after the element, 3px outside its border and with its corner radius. That is why it works on `input`, `select` and `img`, which cannot hold children, and why a static parent gets `position: relative` (restored afterwards). A `ResizeObserver` and the window `resize` event keep it measured. `markBusy` counts overlapping users, and `kp-lookup` and `kp-autocomplete` call it while they load. Unlike `kp-loading` it blocks nothing.
- **The grid uses container queries.** `kp-grid` is an `inline-size` container named `kp-grid`; `span-sm|md|lg|xl` apply by the grid's own width (36, 48, 64, 80rem), not the window's, so the same markup works in a dialog or a drawer. The cost is that the grid cannot size to its content.
- **Density is a token overlay.** `compact.css` in theme-base overrides font-size, spacing and control-height tokens inside `kp.theme` under `data-kp-density="compact"`, on `<html>` or on any subtree, so it works with every theme. It does not set `font-size` on the root, which would shrink the `rem` unit.

## Tables
Sources: [table](../packages/core/doc/tables/table.md), [query](../packages/core/doc/tables/query.md), [xlsx](../packages/core/doc/tables/xlsx.md), [data-table](../packages/ui/doc/data-table/data-table.md).

A table is described once, in a `KpTableDefinition` (columns and where rows come from), registered by name with `KetPsiUI.table(name, defineTable({...}))` and shown by `<table kp-data-table="name">`. With `load` the table filters, sorts, totals and pages all rows itself (core's `filterRows`, `sortRows`, `columnTotal`); with `query` it asks a server for one page at a time. The definition and the query functions are in core; the DOM is in `@ketpsi-net/ui`. Excel export is a hand-written `.xlsx` (no dependency). Type-ahead is one shared function, `createTypeahead`, used by the menu, `kp-list` and `kp-tree`.

## Angular workspace
Sources: [adapter docs](../packages/angular/projects/ui-angular/doc/README.md).

`@ketpsi-net/ui-angular` is built in `packages/angular`, a separate Angular CLI workspace, not a member of the root npm workspaces. Angular's compiler and `ng-packagr` need TypeScript 6.0 and the root uses TypeScript 7. The workspace links `@ketpsi-net/ui` and `@ketpsi-net/ui-core` with `file:` dependencies, so the root must be built first (`npm run build`, then `npm run build:angular` and `npm run test:angular`). The library has `provideKetPsiUi({ plugins, locale, applyLocaleToDocument, lookups })` (lookup factories run in the injection context) and `KpValueAccessor` for `kp-number`, `kp-date` and `kp-lookup`, `KpListValueAccessor` for `kp-list`, plus `KpToast`, `KpMessageBox` and `KpModal` (`KpModal.open(Component, options)` creates a standalone component in a dialog and destroys it when the dialog closes; named `KpModal` because `KpDialog` is the behavior class).

## CSS layering
Sources: [styles](../packages/ui/doc/styles.md), [tokens](../packages/ui/doc/tokens.md), [theme](../packages/core/doc/themes/theme.md), [theme-base](../packages/theme-base/doc/README.md).

- The order `@layer kp.tokens, kp.components, kp.theme;` is declared in `styles.css` and in every theme file. Default token values live in `kp.tokens` (`tokens.css`, equal to the base theme), component structure in `kp.components`, theme values and restyling in `kp.theme`, which wins. So components look right with no theme.
- A theme is a plugin (`defineTheme`): `KetPsiUI.theme = materialTheme` adopts its CSS as a constructed stylesheet (a `<style>` where those are missing), sets `data-kp-theme` on `<html>` and runs the theme's `setup` (the Material ripple); switching removes all of it. `KetPsiUI.theme = null` goes back to the default tokens. A theme's `theme.css` also works as a plain stylesheet.
- Every component selector is wrapped in `:where()`, so it has zero specificity. An app or theme overrides it with any selector; unlayered app CSS beats both layers.
- Components use only `--kp-*` tokens (and private `--_*` properties for variants). The theme defines tokens with `light-dark()` for light and dark.
- Private `--_*` properties are also how behaviors hand values to CSS (`--_slider-fill`, `--_tooltip-arrow`), and `--kp-grid-min` is an app-set property that `themes.spec.ts` does not require a theme to define.
- Every theme defines the same token set as the base theme; `packages/ui/src/themes.spec.ts` checks this and that each theme defines every token the component CSS uses. A theme may add refinements in `kp.theme`. Because that layer beats every component rule regardless of specificity, a refinement that sets a property must also set the component's states for it again (hover, invalid, focus).
- Components use logical properties (`inline-size`, `padding-inline`, `min-block-size`, `border-inline-end-color`) so RTL and LTR both work.
- There is no Shadow DOM, so styles reach every element.

## Adding a component
1. Create `packages/ui/src/<name>/` with `<name>.ts` (behavior), `<name>.css` (structure), `<name>.html` (template, only when it adds DOM; load it with `renderTemplate`) and `<name>.spec.ts`.
2. Write the behavior: `extends KpBehavior<HostType>` with `static attribute = 'kp-<name>'`, `hosts` and, if needed, `observedAttributes`. Add listeners with `{ signal: this.signal }`; take texts from the locale.
3. Write the CSS in `:where()` selectors with `--kp-*` tokens and logical properties. If a new token is needed, add it to the base theme.
4. Register it: export the class and add it to `components` in `packages/ui/src/index.ts`; add `@import url('./<name>/<name>.css') layer(kp.components);` to `packages/ui/src/styles.css`.
5. Write the spec (use `defineBehavior`, `flushBehaviors`, `getBehavior`); run `npm test` and `npm run typecheck`.
6. Document it: `packages/ui/doc/<name>/<name>.md`, a row in `packages/ui/doc/README.md`, and update the root README if it is user-visible.

## Decisions and why
- **Components are attributes on native elements (user decision).** Native forms, validation, accessibility and framework value accessors keep working; no custom tags.
- **No Shadow DOM.** Themes (Material, Bootstrap) and apps restyle anything with plain CSS.
- **No framework and no Lit (user decision).** Zero runtime dependencies; behavior, template and CSS are separate `.ts`, `.html` and `.css` files.
- **Cleanup through `AbortSignal`.** One abort removes all listeners of a behavior.
- **`getBehavior` uses `instanceof`; `defineBehavior` throws on a duplicate attribute from a different class and ignores the same class.**
- **The locale uses a private `EventTarget`.** No dependency on `document`.
- **`KpField` uses locale texts and shows errors only after the user touched the control** ([field](../packages/ui/doc/field/field.md)); **`KpButton` only re-enables a button it disabled itself** ([button](../packages/ui/doc/button/button.md)).

- **A later `registerLookup` under the same name replaces the earlier one.** Angular initializers, tests and hot reload register again.
- **No `kp-currency` (user decision).** Not general; the old app's numpad "+000" shortcut is app-specific. `kp-number` with grouping covers amounts.
- **Dialogs are built on native `showModal`, not a custom overlay**, so focus trap, inert page, Escape and focus return come from the browser. **Overlapping `withLoading` calls are counted** and the overlay is removed even when the work fails.
- **The Angular adapter is a separate workspace** because of the TypeScript 6.0 versus 7 split (see above).

## Pitfalls
- `MutationObserver` is asynchronous: use `flushBehaviors()` in tests and framework code.
- Programmatic `input.value = x` fires no event. `KpField`, `KpNumber` and `KpLookup` observe it through `observeProperty`, but only for the `value` of their own control; `checked` and `setCustomValidity` still need `validate()`.
- Components use logical properties everywhere except the `kp-lookup` chevron, which uses physical borders on purpose so it points down in RTL too.
- Behavior definitions are global and cannot be removed; tests need a unique attribute each.
- Toasts are inert while a modal dialog is open (browser rule for the top layer).
- Component CSS that sets `display` beats the browser's `[hidden]` rule, because author styles win over the browser's own stylesheet. Every component that sets `display` and can be hidden (`kp-alert`, `kp-badge`, `kp-spinner`, the popups) therefore has its own `[hidden] { display: none }` rule. The toast region is laid out (`display: flex`) only while it is open as a popover, so a closed region stays hidden.
