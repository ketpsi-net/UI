# reflect-attribute.ts
[Source](../../src/dom/reflect-attribute.ts) · Package: @ketpsi/ui-core

## Purpose
Gives an element a boolean property that mirrors an attribute, the way `select.multiple` mirrors `multiple`. Some frameworks set a property instead of an attribute: React always writes `multiple` as `element.multiple = true`, even on a `<ul>`. Without this, `<ul kp-list multiple>` in JSX would never be multiple. `KpList` and `KpTree` use it for `multiple` ([list](../../../ui/doc/list/list.md), [tree](../../../ui/doc/tree/tree.md)).

## How it works
`reflectBooleanAttribute(element, name, signal)`:
1. Does nothing when `signal` is already aborted, or when the element's prototype already has the property (a native `<select>` keeps its own `multiple`).
2. If code already set the property as a plain value before the call (React sets properties when it creates the element, before the behavior connects), it removes that value and sets or removes the attribute from it: `true`, `''` or the name itself mean present.
3. Defines an instance-level accessor: reading gives `hasAttribute(name)`, and assigning calls `toggleAttribute(name, !!value)`. The change then reaches the behavior's `attributeChanged` like any attribute change.
4. When `signal` aborts the accessor is deleted. The attribute stays.

## Notes
- Only for boolean attributes. Values that are not booleans go through attributes or the behavior's own API.
