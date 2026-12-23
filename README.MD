# KetPsi.UI

[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg?style=flat-square)](LICENSE)

**Components as attributes. Native HTML underneath.**

A UI component library in plain TypeScript, HTML and CSS with no framework dependency. A component is a `kp-*` attribute on a native element, so forms, validation, focus and accessibility keep working and framework form bindings need no wrapper.

```html
<button kp-button>Save</button>

<div kp-field>
  <label>Cash name</label>
  <input name="cashName" required>
  <small kp-hint>Up to 50 characters</small>
</div>
```

---

## Packages

| Package | Status | Description |
|---------|--------|-------------|
| **[@ketpsi/ui-core](./packages/core/doc/README.md)** | Available | Behavior registry, plugin API, a language-neutral locale (only `en`; `defineLocale` makes a locale a plugin), themes as plugins (`defineTheme`, `KetPsiUI.theme`), text helpers, template helper, floating placement and popover helpers, calendar arithmetic (Gregorian day numbers and a calendar registry, no dependency on the browser's `Intl`), roving focus and type-ahead, table definitions (`defineTable`) with filter, sort and total functions, and an `.xlsx` writer |
| **[@ketpsi/ui](./packages/ui/doc/README.md)** | Available | Components (`kp-button`, `kp-field`, `kp-form`, `kp-number`, `kp-lookup` (also `multiple`), `kp-autocomplete`, `kp-icon`, `kp-prefix` / `kp-suffix` in `kp-field`, `kp-checkbox`, `kp-switch`, `kp-radio`, groups), the date and navigation components (`kp-date` with a calendar popup, `kp-tabs`, `kp-toolbar`, `kp-menu` and context menu, `kp-breadcrumb`, `kp-pagination`, `kp-stepper`, CSS-only `kp-card`, `kp-fieldset`, `kp-accordion`), the data components (`kp-data-table`, `kp-list`, `kp-tree`) and the feedback components (`kp-dialog` and `openDialog`, also as a drawer, `messageBox`, `kp-toast-region` and `toast`, `kp-tooltip`, `kp-spinner`, `kp-progress`, `kp-alert`, `kp-badge`, `kp-timeline`, `kp-divider`, `kp-avatar`, `kp-tristate`, `kp-overlay`, `kp-loading` and `withLoading`, CSS-only `kp-empty`), the application frame `kp-app-shell`, `kp-filter-bar` for lists, `kp-design` (design mode for a form builder's canvas), `kp-lookup` with `server-search`, and from phase 9 `kp-busy` (a progress ring, with `markBusy` and `withBusy`), `kp-slider`, `kp-range-slider`, `kp-time`, CSS-only `kp-grid`, richer `kp-card` (variants, accent, media, clickable, collapsible) and `kp-tooltip` (rich content, colors, triggers), with `styles.css` |
| **[@ketpsi/ui-charts](./packages/charts/doc/README.md)** | Available | Optional charts: `kp-chart` (line, area, grouped and stacked columns and bars, donut, with legend, keyboard tooltip and a table view) and `kp-sparkline`, with eight color-blind-safe series colors for light and dark; following the theme, the reading direction and the page's digits |
| **[@ketpsi/ui-flow](./packages/flow/doc/README.md)** | Available | Optional flow diagram canvas: `kp-flow` places the app's own node elements, draws connections between their ports, pans, zooms, moves, connects and deletes with mouse and keyboard, adds a step after an open port, inserts one into a connection, fans out to several nodes and into named inputs, shows a minimap and issues, and lays flows out in layers with no dependency; following the theme and the reading direction |
| **[@ketpsi/ui-code](./packages/code/doc/README.md)** | Available | Optional code blocks: `pre[kp-code]` with syntax colours from its own small tokenizer (no other dependency), a copy button and line numbers; the code stays plain text, coloured with the CSS Custom Highlight API. Languages are separate entries: `@ketpsi/ui-code/web` (HTML, CSS, JavaScript, TypeScript), `/json` and `/csharp`; `defineLanguage` adds more |
| **[@ketpsi/ui-forms](./packages/forms/doc/README.md)** | Available | Forms written as a folder of HTML, CSS and TS: `<form kp-form-module>` runs computed fields, conditions, rules and web API actions from `data-*` attributes with a safe expression language (never `eval`'d), and an optional `defineFormModule` module for the rest; server field errors show under their fields. The subpath `@ketpsi/ui-forms/authoring` has the parser, checker, writer, canvas helpers and component catalog for a visual designer or a server ([docs](./packages/forms/doc/authoring/README.md)) |
| **[@ketpsi/ui-locale-fa](./packages/locale-fa/doc/README.md)** | Available | The Persian locale plugin (`fa`: fa-IR, rtl, Persian digits, Saturday first, Persian texts) and the Persian (Jalali) calendar |
| **[@ketpsi/ui-locale-ar](./packages/locale-ar/doc/README.md)** | Available | The Arabic locale plugin (`ar`: rtl, Arabic-Indic digits, Saturday first, Arabic texts) and the Hijri (lunar) calendar with `configureHijri` |
| **[@ketpsi/ui-theme-base](./packages/theme-base/doc/README.md)** | Available | Default `--kp-*` design tokens, light and dark, as a theme plugin (`baseTheme`) and `theme.css`; `compact.css`, a compact density (`data-kp-density="compact"`) for any theme |
| **[@ketpsi/ui-theme-material](./packages/theme-material/doc/README.md)** | Available | Material Design 3 tokens, refinements and motion, light and dark; `materialTheme` plugin that runs the press ripple while it is active |
| **[@ketpsi/ui-theme-bootstrap](./packages/theme-bootstrap/doc/README.md)** | Available | Bootstrap 5.3 tokens and refinements; follows `--bs-*` variables when Bootstrap is on the page |
| **[@ketpsi/ui-theme-fluent](./packages/theme-fluent/doc/README.md)** | Available | Fluent 2 tokens and refinements: Segoe UI 14px, bottom-stroke fields, two-tone focus ring, borderless shadowed cards |
| **[@ketpsi/ui-angular](./packages/angular/projects/ui-angular/doc/README.md)** | Available (separate workspace) | `provideKetPsiUi()`, a typed `KpValueAccessor` for `kp-number`, `kp-date` and `kp-lookup`, `KpListValueAccessor` for `kp-list`, `KpFieldValidation` for validator messages in `kp-field` (all three in `KpForms`), and `KpToast`, `KpMessageBox`, `KpModal`; [usage](./packages/angular/projects/ui-angular/README.md) |
| **[@ketpsi/ui-react](./packages/react/doc/README.md)** | Available | React 19 support: `useKpValue` for typed values in React state, `useKpEvent` for the components' custom events, `<DataTable>` (a wrapper React can remove) and `openModal` / `useDialogRef` for React content in a dialog |
| **[@ketpsi/ui-vue](./packages/vue/doc/README.md)** | Available | Vue 3.5 support: `useKpValue` for typed values in refs, `<DataTable>` (a wrapper Vue can render around), `useModal` / `openModal` / `useDialogRef` for Vue components in a dialog, and template types for the components' attributes |

---

## Install

```sh
npm install @ketpsi/ui-core @ketpsi/ui
```

Add the theme, locale, chart, flow, code, forms or Angular packages you use. They all share one version.

### Behind an npm mirror

If your npm reads from a private mirror (Nexus, Artifactory, Verdaccio) that doesn't carry the `@ketpsi` packages, fetch only that scope from the public registry. Add both lines to the project's `.npmrc`:

```ini
@ketpsi:registry=https://registry.npmjs.org/
replace-registry-host=never
```

Without `replace-registry-host=never`, npm rewrites the npmjs.org download links in the lockfile to the mirror's address, and the install fails with 404.

## Quick start

Register the components and load the styles. The components carry default `--kp-*` token values, so they look right with no theme:

```ts
import { KetPsiUI } from '@ketpsi/ui-core';
import { kpComponents } from '@ketpsi/ui';
import '@ketpsi/ui/styles.css';

KetPsiUI.use(kpComponents);
```

Themes and locales are plugins. Register the ones you offer and make one active:

```ts
import { materialTheme } from '@ketpsi/ui-theme-material';
import { fa } from '@ketpsi/ui-locale-fa';

KetPsiUI.use(materialTheme).use(fa); // registered, for pickers
KetPsiUI.theme = materialTheme; // or a theme id, or null for no theme
KetPsiUI.locale = fa; // or a registered code such as 'fa-IR'
```

The other themes are `bootstrapTheme`, `fluentTheme` and `baseTheme`. Each theme package still ships a plain `theme.css` (`@ketpsi/ui-theme-material/theme.css`, …) for apps that load CSS only; use one theme at a time, by one way. For smaller controls, spacing and text on any theme, also import `@ketpsi/ui-theme-base/compact.css` and set `data-kp-density="compact"` on `<html>` or on any element ([compact density](./packages/theme-base/doc/README.md#compact-density)).

Then use plain HTML:

```html
<button kp-button>Save</button>

<div kp-field>
  <label>Name</label>
  <input name="name" required>
</div>
```

Form controls with typed values (`formValue` gives numbers and lookup values, not strings):

```html
<form kp-form>
  <div kp-field>
    <label>Amount</label>
    <input type="text" kp-number name="amount" precision="2" group-separator="," min="0" required>
  </div>
  <div kp-field>
    <label>Currency</label>
    <select kp-lookup="currency" name="currency" required></select>
  </div>
  <label><input type="checkbox" kp-switch name="active"> Active</label>
  <button kp-button type="submit">Save</button>
</form>
```

```ts
KetPsiUI.use(kpComponents).lookup('currency', defineLookup({ load, value: c => c.code, display: c => c.name, search: [c => c.name] }));
```

Feedback: services return promises, and the components are attributes too:

```ts
import { messageBox, openDialog, toast, withLoading } from '@ketpsi/ui';

toast.success('Saved');
if (await messageBox.confirm('Delete this cash box?', { type: 'danger' })) await withLoading(remove(), form);
const ref = openDialog({ title: 'Edit', content: '…', buttons: [{ label: 'OK', value: true, autofocus: true }] });
await ref.closed; // the button value, or undefined when dismissed
```

```html
<button kp-button kp-tooltip="Saves and closes">Save</button>
<div kp-alert type="warning" dismissible>The exchange rate is from yesterday.</div>
<progress kp-progress value="35" max="100"></progress>
```

Switch the language with `KetPsiUI.locale = fa` (import `fa` from `@ketpsi/ui-locale-fa`, or `ar` from `@ketpsi/ui-locale-ar`; the core ships only `en`). Calendars come with the locale packages (Persian with `fa`, Hijri with `ar`). Force a color scheme with `data-kp-color-scheme="light|dark"` on any element. See the [theme docs](./packages/theme-base/doc/README.md).

---

## Design goals

- **Native first** — the real control is a native element; `kp-*` adds behavior and style
- **No Shadow DOM** — themes and apps restyle anything with plain CSS in cascade layers (`kp.tokens`, `kp.components`, `kp.theme`)
- **No framework, no runtime dependencies** — separate `.ts`, `.html`, `.css` files per component
- **RTL and LTR** — logical properties and `--kp-*` tokens only

---

## Commands

```bash
npm install
npm run build        # builds every package (core first)
npm test             # Vitest, jsdom
npm run typecheck    # tsc over all packages
npm run build:angular  # Angular adapter (build the root first)
npm run test:angular   # Angular adapter tests
```

Requirements: Node with npm, TypeScript 7 at the root (target and lib `ES2024`, for `Map.groupBy`). The Angular adapter is a separate workspace (`packages/angular`) because Angular's compiler needs TypeScript 6.0; it links `@ketpsi/ui` and `@ketpsi/ui-core` with `file:` dependencies, so run `npm run build` at the root first. See the [adapter docs](./packages/angular/projects/ui-angular/doc/README.md). The React and Vue adapters (`packages/react`, `packages/vue`) install their framework in their own folder: run `npm --prefix packages/react ci` and `npm --prefix packages/vue ci` before the root's `typecheck` and `test`, which include them ([React docs](./packages/react/doc/README.md), [Vue docs](./packages/vue/doc/README.md)).

## Publishing to npm

Every package is published on its own under the `@ketpsi` scope: `@ketpsi/ui-core`, `@ketpsi/ui-locale-fa`, `@ketpsi/ui-locale-ar`, `@ketpsi/ui`, `@ketpsi/ui-charts`, `@ketpsi/ui-flow`, `@ketpsi/ui-code`, `@ketpsi/ui-forms`, `@ketpsi/ui-theme-base`, `-bootstrap`, `-fluent`, `-material`, `@ketpsi/ui-react`, `@ketpsi/ui-vue` and `@ketpsi/ui-angular`. They share one version.

```bash
npm login                          # once; needs publish rights on the @ketpsi scope
npm run version:set -- 0.2.0       # every package to 0.2.0, @ketpsi dependencies to ^0.2.0, lockfile updated
npm run release:dry                # build, test, and show every tarball; publishes nothing
npm run release                    # publish, in dependency order
npm run release -- --tag next      # a prerelease (0.2.0-beta.1) must use a tag, so "latest" stays on a release
```

- `scripts/packages.mjs` lists the packages in publishing order (core, the locales, the themes, ui, then the Angular adapter).
- `scripts/publish.mjs` builds, runs the tests, builds the Angular adapter, then runs `npm publish` for each package. It stops if the versions differ, and skips a package whose version is already on the registry, so a release that failed halfway can be run again.
- Each package's `prepack` and `postpack` run `scripts/package-files.mjs`, which puts a `README.md` (made from the package's `doc/README.md`, links rewritten to work from the package root) and the root `LICENSE` into the tarball and removes them afterwards. The `doc/` folder is published too. The Angular adapter is published from `packages/angular/dist/ui-angular`, where the script adds its `LICENSE` and `doc/`.
- `publishConfig.access` is `public`, because scoped packages are private by default.


---

## Status

Version 0.1.0: every package above is built, tested and documented, and not yet published to npm. The [roadmap](./docs/roadmap.md) lists what each phase added.

---

## Documentation

| Where | What |
|-------|------|
| [docs/roadmap.md](./docs/roadmap.md) | Design rules, packages, phases |
| [docs/architecture.md](./docs/architecture.md) | Behavior registry, plugins, locale and theme plugins, lookups, form values, value observing, top layer and floating popups, feedback services, Angular workspace, CSS layering, adding a component |
| [packages/core/doc](./packages/core/doc/README.md) | `@ketpsi/ui-core`, one doc per source file |
| [packages/ui/doc](./packages/ui/doc/README.md) | `@ketpsi/ui` components and styles |
| [packages/charts/doc](./packages/charts/doc/README.md) | `@ketpsi/ui-charts`: charts and sparklines |
| [packages/flow/doc](./packages/flow/doc/README.md) | `@ketpsi/ui-flow`: the flow diagram canvas |
| [packages/code/doc](./packages/code/doc/README.md) | `@ketpsi/ui-code`: code blocks and the tokenizer |
| [packages/forms/doc](./packages/forms/doc/README.md) | `@ketpsi/ui-forms`: forms from HTML, CSS and TS |
| [packages/locale-fa/doc](./packages/locale-fa/doc/README.md) | `@ketpsi/ui-locale-fa`: the Persian locale and calendar |
| [packages/locale-ar/doc](./packages/locale-ar/doc/README.md) | `@ketpsi/ui-locale-ar`: the Arabic locale and the Hijri calendar |
| [packages/theme-base/doc](./packages/theme-base/doc/README.md) | Tokens, color scheme and compact density |
| [packages/theme-material/doc](./packages/theme-material/doc/README.md) | Material theme: token values, refinements, motion and the ripple plugin |
| [packages/theme-bootstrap/doc](./packages/theme-bootstrap/doc/README.md) | Bootstrap theme: token values, refinements, `--bs-*` variables |
| [packages/theme-fluent/doc](./packages/theme-fluent/doc/README.md) | Fluent 2 theme: token values and refinements |
| [packages/react/doc](./packages/react/doc/README.md) | `@ketpsi/ui-react`: typed values, custom events, data table wrapper and modal for React |
| [packages/vue/doc](./packages/vue/doc/README.md) | `@ketpsi/ui-vue`: typed values, data table wrapper, modal and template types for Vue |
| [packages/angular/projects/ui-angular/doc](./packages/angular/projects/ui-angular/doc/README.md) | `@ketpsi/ui-angular`: provider, value accessors, validation messages, feedback services and modal |

---

## License

MIT License
