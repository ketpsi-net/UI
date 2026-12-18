# registry.ts
[Source](../../src/behaviors/registry.ts) · Package: @ketpsi-net/ui-core

## Purpose
The registry maps `kp-*` attributes to [behavior](behavior.md) classes and keeps them attached to the right elements. Apps and plugins reach it through `KetPsiUI.define(...)` ([ketpsi-ui](../plugins/ketpsi-ui.md)); tests and framework code use `flushBehaviors`, `upgrade` and `getBehavior` directly. The full flow is in [Architecture](../../../../docs/architecture.md).

## How it works
Module state: `types` (attribute to class), `live` (`WeakMap` element to its behaviors by attribute), `warnedHosts`, and one `MutationObserver`.

`defineBehavior(type)`
1. Throws when `attribute` does not match `^kp-[a-z0-9]+(-[a-z0-9]+)*$`.
2. Same class already defined for the attribute: returns (no-op). A different class: throws.
3. Stores the type. When there is no `document`, stops here.
4. `watch(document)` (re)starts the observer with `childList`, `subtree`, `attributes`, `attributeOldValue` and an `attributeFilter` made of every defined attribute plus every `observedAttributes` entry; calling `observe` again refreshes the filter.
5. `upgrade(document)` attaches the behavior to elements already in the page.

`upgrade(root)`: for `root` (if it is an element) and every descendant matching `[kp-a],[kp-b],...`, runs `connect` for each defined attribute the element carries. Does nothing when no behavior is defined.

`connect(element, type)`
1. Skips when this attribute already has a behavior on the element.
2. Checks `hosts` against `element.localName`. On mismatch it warns once per `attribute:tag` pair and does not attach.
3. Creates the behavior, stores it, calls `attributeChanged(name, null, value)` for the own attribute and each observed attribute that is present, then `connected()`.

`disconnect(element, attribute)`: removes the behavior from `live`, calls `disconnected()`, and in a `finally` aborts the signal (`disposeBehavior`), so cleanup happens even if `disconnected()` throws. `disconnectTree` does this for a removed node and its descendants.

Observer handler:
- Removed nodes that are no longer connected are disconnected as a tree; added nodes that are connected are upgraded. A node moved inside the document appears in both lists but is still connected, so it keeps its behavior.
- Attribute records: removing the own attribute disconnects; changing it calls `attributeChanged` (or connects when no behavior is attached yet, for example after a failed `hosts` check or a newly added attribute). Changes of an observed attribute are forwarded to every other behavior on the element that lists it.

Other exports
- `isBehaviorDefined(attribute)`.
- `getBehavior(element, Type)`: the attached instance that is `instanceof Type`, or `undefined`.
- `getBehaviors(element)`: every behavior attached to the element, in attach order, as a new array (empty when none). `getControlValue` uses it to find a behavior with a typed `formValue` ([form-value](../forms/form-value.md)).
- `flushBehaviors()`: calls the handler with `observer.takeRecords()`, processing pending mutations synchronously.

## Decisions and why
- **A `MutationObserver` on the document instead of requiring manual init.** Elements added by any code, including frameworks that render later, get their behavior without hooks. Detached content can be handled on demand with `upgrade`.
- **`hosts` is checked at connect time, with a one-time warning.** The attribute can sit on any element in HTML, so the registry enforces where a component makes sense (`kp-button` on `button`/`a`). The warning is once per attribute and tag to avoid console floods.
- **`getBehavior` uses `instanceof`.** It matches by class instead of attribute string, so it is typed (returns `B`) and works with subclasses.
- **`defineBehavior` throws for a different class on the same attribute and is a no-op for the same class.** Two components fighting for one attribute is a bug that must be loud; defining the same class twice (a plugin loaded from two bundles' entry points, hot reload, repeated `use`) is harmless.
- **`getBehaviors` returns a copy, not the live map.** Callers cannot change the registry's state, and the order is the attach order, so rules such as "the first provider wins" are predictable.
- **Signal cleanup in a `finally`.** A throwing `disconnected()` must not leak listeners.
- **The attribute filter is rebuilt on every definition.** The observer only wakes for attributes some behavior cares about.

## Pitfalls
- `MutationObserver` callbacks are asynchronous (microtask). After changing the DOM in a test or in framework code, call `flushBehaviors()` before asserting or using `getBehavior`.
- Definitions are global and cannot be removed. Tests must use a unique attribute per test (the spec does this).
- `attributeChanged` for observed attributes is only reported on elements that already have a behavior; adding `loading` to an element with no `kp-button` does nothing.
- If `defineBehavior` runs before `document` exists (SSR), nothing is observed; call it again or `upgrade` on the client.
- The observer is tied to one `Document`; observing a different one disconnects the first.

## Related
[behavior](behavior.md) · [ketpsi-ui](../plugins/ketpsi-ui.md) · [index](../index.md) · [Architecture](../../../../docs/architecture.md)
