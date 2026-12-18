# ids.ts
[Source](../../src/dom/ids.ts) · Package: @ketpsi-net/ui-core

## Purpose
Helpers that components use to wire accessibility attributes (`for`, `aria-describedby`) between elements without requiring authors to write ids. Used by [KpField](../../../ui/doc/field/field.md).

## How it works
- `uniqueId(prefix = 'kp')`: increments a module counter and returns `<prefix>-<n>`, for example `kp-field-3`.
- `ensureId(element, prefix = 'kp')`: returns `element.id`, assigning a unique one first when it is empty. An existing id is never changed.
- `addIdReference(element, attribute, id)`: reads a space-separated id list attribute (such as `aria-describedby`), adds `id` without duplicates, writes it back. Existing ids keep their order.

## Decisions and why
- **Ids are only generated when missing.** Authors' own ids (used by tests, CSS or links) stay untouched.
- **`addIdReference` appends instead of overwriting.** The control may already have an author-written `aria-describedby`.

## Pitfalls
- The counter is per module instance and starts at 1. Two bundled copies of the core could generate the same id.
- Ids are unique only inside the page that uses this module; they are not stable between renders.

## Related
[template](template.md) · [index](../index.md)
