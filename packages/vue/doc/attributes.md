# attributes.ts
[Source](../src/attributes.ts) · Package: @ketpsi/ui-vue

## Purpose
Lets Vue's type checking accept the components' own attributes on native elements: in templates checked with `vue-tsc` and `strictTemplates`, and in TSX. Vue's types only know each element's standard attributes, so `<nav kp-pagination pages="12">` or `<button kp-button variant="outlined">` fail there with "Property 'pages' does not exist". Without strict template checking Vue accepts any attribute, and this changes nothing.

## How it works
- `KpTemplateAttributes` lists the attributes without a hyphen that the components read in their code or CSS, each with a one-line note of the component that reads it. It's the same list as `KpJsxAttributes` in `@ketpsi/ui-react` ([jsx](../../react/doc/jsx.md)), with Vue's values.
- A `declare module 'vue'` block makes Vue's `HTMLAttributes` extend it, so every native element accepts them. It applies as soon as the app imports anything from the package.
- `KpAttributeValue` is `string | number | true | null | undefined`. `false` is left out: Vue writes it on an attribute it doesn't know as `"false"`, and the attribute is then present. Turn a flag off with `null`.
- `multiple`, `required`, `disabled`, `readonly` and `selected` take booleans (`KpBooleanAttribute`). Vue knows them as boolean attributes, so `false` removes them.
- Left out: attributes Vue already types (`color`, `type`, `hidden`, `role`, `value`, ...).

## Checks
`check/attributes.check.tsx` holds documented markup and cases that must fail (`collapsed={false}`, a misspelled attribute, with `@ts-expect-error`). The package's build compiles it with `tsconfig.check.json` (`jsxImportSource: vue`) against the built `@ketpsi` packages, so an attribute missing from the types fails the build.

## Notes
- When a component gains an attribute without a hyphen, add it here and to `KpJsxAttributes` in `@ketpsi/ui-react`.
