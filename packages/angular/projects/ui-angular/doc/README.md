# @ketpsi-net/ui-angular

The Angular adapter of KetPsi.UI. `provideKetPsiUi()` installs the components, locale, theme and lookups for an Angular app, `KpValueAccessor` binds Angular forms to `kp-number`, `kp-date` and `kp-lookup` with typed values, `KpListValueAccessor` binds them to `kp-list`, `KpFieldValidation` shows Angular validator errors in `kp-field` (`KpForms` imports all three), and `KpToast`, `KpMessageBox` and `KpModal` give Angular code the feedback services (toast, message box, dialog with a component). It depends on [@ketpsi-net/ui-core](../../../../core/doc/README.md) and [@ketpsi-net/ui](../../../../ui/doc/README.md); they never depend on it.

## Rules
- Follows the `angular` skill: attribute selectors, standalone, `inject()`, `provideAppInitializer`.
- Only peer dependencies on `@angular/core`, `@angular/forms`, `@ketpsi-net/ui` and `@ketpsi-net/ui-core`; the only runtime dependency is `tslib`.
- The adapter adds typed values and set-up; the controls stay native elements.

## Layout
The package lives in a separate Angular CLI workspace, `packages/angular`, which is **not** a member of the root npm workspaces.

| Path | Contents |
|---|---|
| `packages/angular` | Workspace: `package.json`, `angular.json`, `tsconfig.json` |
| `packages/angular/projects/ui-angular` | The library: `package.json`, `ng-package.json`, `README.md` (usage) |
| `projects/ui-angular/src/lib` | `provide-ketpsi-ui.ts`, `kp-value-accessor.ts`, `kp-list-value-accessor.ts`, `kp-segmented-value-accessor.ts`, `kp-tags-value-accessor.ts`, `kp-text-value-accessor.ts`, `kp-field-validation.ts`, `kp-forms.ts`, `feedback.ts`, `kp-modal.ts`, `kp-date-pipes.ts` and the specs |
| `projects/ui-angular/src/public-api.ts` | Public exports |

## Files
| Doc | Summary |
|---|---|
| [public-api](public-api.md) | Public exports |
| [lib/provide-ketpsi-ui](lib/provide-ketpsi-ui.md) | `provideKetPsiUi({ plugins, locale, theme, applyLocaleToDocument, lookups, masks })` |
| [lib/kp-value-accessor](lib/kp-value-accessor.md) | `KpValueAccessor` for `input[kp-number]`, `input[kp-date]` (ISO string or `Date`) and `select[kp-lookup]` (also `multiple`, as an array) |
| [lib/kp-list-value-accessor](lib/kp-list-value-accessor.md) | `KpListValueAccessor` for `ul[kp-list]`: `string | null` (single) or `string[]` (multiple) |
| [lib/kp-field-validation](lib/kp-field-validation.md) | `KpFieldValidation`: Angular validator errors shown in `kp-field`, following touched and reset |
| [lib/kp-segmented-value-accessor](lib/kp-segmented-value-accessor.md) | `KpSegmentedValueAccessor` for `kp-segmented`: value, `string[]` or `boolean` for the whole group |
| [lib/kp-rating-value-accessor](lib/kp-rating-value-accessor.md) | `KpRatingValueAccessor` for `kp-rating`: a `number` or `null` for the whole group |
| [lib/kp-file-value-accessor](lib/kp-file-value-accessor.md) | `KpFileValueAccessor` for `input[kp-file][upload]`: the uploaded file references as a `string` / `string[]`, invalid while uploading |
| [lib/kp-tags-value-accessor](lib/kp-tags-value-accessor.md) | `KpTagsValueAccessor` for `select[kp-tags]`: the tags as a `string[]` |
| [lib/kp-tristate-value-accessor](lib/kp-tristate-value-accessor.md) | `KpTriStateValueAccessor` for `input[kp-tristate]`: `true`, `false` or `null` |
| [lib/kp-text-value-accessor](lib/kp-text-value-accessor.md) | `KpTextValueAccessor` for plain text inputs and textareas: Latin digits in the form value |
| [lib/kp-forms](lib/kp-forms.md) | `KpForms`: all form directives for `imports` |
| [lib/feedback](lib/feedback.md) | `KpToast` (with `configure`) and `KpMessageBox` injectables over the ui services |
| [lib/kp-date-pipes](lib/kp-date-pipes.md) | `KpDatePipe` (`kpDate`) and `KpRelativeTimePipe` (`kpRelativeTime`): dates in the locale's calendar and digits, impure with a cache, redrawn on a locale change without zone.js |
| [lib/kp-modal](lib/kp-modal.md) | `KpModal.open(Component, options)`, `injectDialogRef`, `KP_DIALOG_REF` |

## Decisions and why
- **A separate Angular CLI workspace, not an npm workspace of the root.** Angular's compiler and `ng-packagr` require TypeScript 6.0, while the root uses TypeScript 7. The workspace links `@ketpsi-net/ui` and `@ketpsi-net/ui-core` with `file:` dependencies (`../ui`, `../core`), so the root must be built first (`npm run build`, then `npm run build:angular`).

## Commands
From the repository root:
```bash
npm run build           # root packages first (the Angular workspace uses their dist)
npm run build:angular   # ng build ui-angular
npm run test:angular    # ng test ui-angular --watch=false
```

Back to the [root README](../../../../../README.MD) · [Architecture](../../../../../docs/architecture.md) · [usage README](../README.md).
