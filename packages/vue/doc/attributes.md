# attributes.ts
[Source](../src/attributes.ts) · Package: @ketpsi/ui-vue

## Purpose
Lets Vue's type checking accept the components' own attributes on native elements: in templates checked with `vue-tsc` and `strictTemplates`, and in TSX. Vue's types only know each element's standard attributes, so `<nav kp-pagination pages="12">` or `<button kp-button variant="outlined">` fail there with "Property 'pages' does not exist". Without strict template checking Vue accepts any attribute, and this changes nothing.

## How it works
- `KpTemplateAttributes` lists the attributes without a hyphen that the components read in their code or CSS, each with a one-line note of the component that reads it. It's the same list as `KpJsxAttributes` in `@ketpsi/ui-react` ([jsx](../../react/doc/jsx.md)), with Vue's values.
- A `declare module 'vue'` block makes Vue's `HTMLAttributes` extend it, so every native element accepts them. It applies as soon as the app imports anything from the package.
- `KpAttributeValue` is `string | number | true | null | undefined`. `false` is left out: Vue writes it on an attribute it doesn't know as `"false"`, and the attribute is then present. Turn a flag off with `null`.
- `multiple`, `required`, `disabled`, `readonly` and `selected` take booleans (`KpBooleanAttribute`). Vue knows them as boolean attributes, so `false` removes them.
- `KpTemplatePatterns` accepts names by pattern: `onKp...` listeners (`@kp-page-change`), each taking a `CustomEvent`, and any attribute with a hyphen (`kp-button`, `group-separator`). Strict templates reject unknown hyphenated names otherwise. The cost is that a misspelled hyphenated attribute isn't reported, as in TSX. An app needs no `dataAttributes` setting.
- Left out: attributes Vue already types on every element (`color`, `hidden`, `role`, ...).

## Checks
The package's build compiles two files that are never bundled, each with accepted markup and cases that must fail:
- `check/Template.check.vue` with `vue-tsc` and `strictTemplates` (`tsconfig.template.json`): templates, listeners, and `DataTable`'s props and template ref.
- `check/attributes.check.tsx` with `tsc` (`tsconfig.check.json`): TSX.

`vue-tsc` needs TypeScript's JavaScript API, which TypeScript 7 doesn't have, so this package installs TypeScript 6 in its own folder.

## Notes
- When a component gains an attribute without a hyphen, add it here and to `KpJsxAttributes` in `@ketpsi/ui-react`.
