# template.ts
[Source](../../src/dom/template.ts) · Package: @ketpsi-net/ui-core

## Purpose
`renderTemplate(html)` turns the HTML of a component's `x.html` file (imported as a string) into a fresh `DocumentFragment`. It is for components that add DOM; `KpButton` and `KpField` currently build their few elements in code and do not use it yet.

## How it works
1. Looks up a cached `<template>` by the HTML string.
2. If none, creates one with `document.createElement('template')`, sets `innerHTML` to the trimmed HTML and caches it.
3. Returns `template.content.cloneNode(true)`, so every call yields a new independent fragment.

## Decisions and why
- **Templates live in separate `.html` files, parsed once and cloned.** This follows the repo rule of separate `.ts`, `.html` and `.css` files with no framework or Lit. Cloning a parsed template is cheaper than parsing the string on every use.
- **The cache key is the HTML string itself.** No ids or registration needed.

## Pitfalls
- Needs a `document` at call time (it is not called on import).
- The HTML is trusted: it comes from the component's own file. Never pass user input.
- The fragment is not upgraded by itself; once inserted into the document the registry's observer attaches behaviors, or call `upgrade(fragment)` for detached content.

## Related
[registry](../behaviors/registry.md) · [ids](ids.md) · [index](../index.md)
