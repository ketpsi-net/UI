# jsx.ts
[Source](../src/jsx.ts) · Package: @ketpsi/ui-react

## Purpose
Lets TypeScript accept the components' own attributes in JSX. React's types only know the standard attributes of each element, so `<nav kp-pagination="" pages="12">` or `<button kp-button="" variant="outlined">` fail with "Property 'pages' does not exist". Hyphenated attributes (`kp-*`, `max-size`, `span-md`) are never checked in JSX, so only the names without a hyphen need types.

## How it works
- `KpJsxAttributes` lists the attributes without a hyphen that the components read in their code or CSS, each with a one-line note of the component that reads it.
- A `declare module 'react'` block makes React's `HTMLAttributes<T>` extend it, so every native element accepts them. It applies as soon as the app imports anything from the package (the package's types re-export the interface).
- `KpAttributeValue` is `string | number | undefined`. A flag (`collapsed`, `searchable`, `negative`, ...) is written with an empty string. `true` is rejected, because React drops `true` on attributes it doesn't know.
- `size`, `span` and `rows` are `KpNumericValue` (a number, or a string holding one). React removes any other value, so `size="sm"` is a type error; write `kp-size="sm"` or `kp-span="full"` ([grid](../../ui/doc/grid/grid.md)).
- `multiple`, `required`, `disabled` and `readOnly` are `boolean`. React knows these and writes them on any element: `readOnly` as the `readonly` attribute, `multiple` as a property, which `kp-list` and `kp-tree` read ([reflect-attribute](../../core/doc/dom/reflect-attribute.md)).
- Left out: attributes React already types on every element (`color`, `hidden`, `role`, ...), and `selected` on a tab, which React writes as a property; use `aria-selected="true"`.

## Checks
`check/jsx.check.tsx` holds the documented JSX and cases that must fail (`collapsed={true}`, `size="sm"`, a misspelled attribute, with `@ts-expect-error`). The package's build compiles it with `tsconfig.jsx.json` against the built `@ketpsi` packages, so an attribute missing from the types fails the build.

## Notes
- When a component gains an attribute without a hyphen, add it to `KpJsxAttributes` and to `KpTemplateAttributes` in `@ketpsi/ui-vue` ([attributes](../../vue/doc/attributes.md)).
