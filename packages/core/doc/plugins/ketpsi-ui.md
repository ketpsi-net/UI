# ketpsi-ui.ts
[Source](../../src/plugins/ketpsi-ui.ts) · Package: @ketpsi-net/ui-core

## Purpose
The entry point of the library. `KetPsiUI` (an instance of `KetPsiUIApi`) installs plugins, defines behaviors, registers calendars and gets or sets the locale and the theme. An app calls `KetPsiUI.use(kpComponents)` once at start-up. A plugin is the unit of extension: it can define components, locales, themes, calendars, lookups, tables and icon sets. A locale from `defineLocale` and a theme from `defineTheme` are plugins, so `KetPsiUI.use(fa)` and `KetPsiUI.use(materialTheme)` register them.

## How it works
- `KpPlugin`: `{ name: string; install(ui: KetPsiUIApi): void }`.
- `use(plugin)`: if the name was installed before, returns without doing anything; otherwise records the name, then calls `install(this)`. Returns `this` for chaining.
- `isInstalled(name)`.
- `define(...types)`: calls `defineBehavior` ([registry](../behaviors/registry.md)) for each type. Returns `this`.
- `lookup(name, definition)`: calls `registerLookup` ([lookup](../lookups/lookup.md)). Returns `this`. A later call with the same name replaces the definition.
- `mask(name, definition)`: calls `registerMask` ([mask](../masks/mask.md)). Returns `this`. A later call with the same name replaces the definition.
- `uploader(name, definition)`: calls `registerUploader` ([upload](../uploads/upload.md)), so `<input type="file" kp-file upload="name">` sends its files with it. Returns `this`. A later call with the same name replaces the definition.
- `table(name, definition)`: calls `registerTable` ([table](../tables/table.md)), so `<table kp-data-table="name">` shows that definition. Returns `this`. A later call with the same name replaces the definition.
- `icons(set)`: calls `registerIcons` ([icons](../icons/icons.md)), so `<span kp-icon="name">` draws those icons. Returns `this`. A later call with the same name replaces the icon.
- `calendar(calendar)`: calls `registerCalendar` ([get-calendar](../dates/get-calendar.md)). Returns `this`.
- `locale` getter and setter delegate to `getLocale` / `setLocale` ([locale](../locale/locale.md)). The setter takes a locale or a registered locale's code.
- `theme` getter and setter delegate to `getTheme` / `setTheme` ([theme](../themes/theme.md)). The setter takes a theme, a registered theme's id, or `null` (no theme).
- `KetPsiUI` is the shared instance; `new KetPsiUIApi()` is also possible (tests do this), but the behavior registry and locale behind it are global anyway.

## Decisions and why
- **Plugins are identified by name and installed once.** Several libraries or modules can call `use` on the same plugin without double registration.
- **The name is recorded before `install` runs.** A plugin that installs itself (directly or through another plugin) again does not recurse.
- **Behaviors are not defined by importing a module.** Registration is explicit (`use`/`define`), so the package stays `sideEffects: false` and tree-shakable.
- **Lookups are registered through the API (`ui.lookup`) too, not only with the plain `registerLookup` function.** A plugin's `install(ui)` then has one object for components, locale and lookups, as the roadmap describes for plugins.
- **Tables are registered through the API (`ui.table`) too**, for the same reason as lookups: a plugin's `install(ui)` has one object for components, locale, lookups and tables.
- **Icons are registered through the API (`ui.icons`) too**, for the same reason: a plugin's `install(ui)` can bring an icon set along with its components.
- **Calendars, locales and themes are registered through the API too**, so a locale or theme package is a plain plugin and the core knows no language or look.
- **Adapters depend on the core, never the other way.** Extension goes through `KpPlugin`, as in [roadmap](../../../../docs/roadmap.md).

## Pitfalls
- A throwing `install` leaves the name recorded, so a second `use` will not retry.
- The state behind `define`, `locale` and `theme` is global per page, not per `KetPsiUIApi` instance. `isInstalled` is the only per-instance state.

## Related
[registry](../behaviors/registry.md) · [lookup](../lookups/lookup.md) · [table](../tables/table.md) · [icons](../icons/icons.md) · [locale](../locale/locale.md) · [theme](../themes/theme.md) · [index](../index.md) · [Architecture](../../../../docs/architecture.md) · [@ketpsi-net/ui index](../../../ui/doc/index.md)
