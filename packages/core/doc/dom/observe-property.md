# observe-property.ts
[Source](../../src/dom/observe-property.ts) · Package: @ketpsi-net/ui-core

## Purpose
Lets a behavior react when code assigns `input.value = x`, `input.checked = x` or `option.selected = x`. Browsers fire no event for such an assignment, and frameworks (Angular's value accessors, form libraries) write values this way. `KpNumber`, `KpLookup` and `KpField` use it ([number](../../../ui/doc/number/number.md), [lookup](../../../ui/doc/lookup/lookup.md), [field](../../../ui/doc/field/field.md)).

## How it works
`observeProperty(element, property, onSet, signal)`; `property` is `'value'`, `'checked'` or `'selected'` (`ObservableProperty`); `element` is an input, select, textarea or option. `KpPickList` watches its options' `selected`, which Angular's multiple-select binding sets ([pick-list](../../../ui/doc/pick-list/pick-list.md)).
1. Does nothing when `signal` is already aborted.
2. Module state: a `WeakMap` from element to a `Map` from property to a `Set` of listeners.
3. The first observer of an element and property finds the native accessor by walking the prototype chain (`findNativeDescriptor`) and defines an **instance-level** accessor on the element with `Object.defineProperty`. Its getter calls the native getter. Its setter calls the native setter, then calls every listener with the value that was assigned. If there is no native getter and setter pair, nothing is installed.
4. Later observers of the same element and property only add themselves to the set.
5. When `signal` aborts the listener is removed. When the last one is removed, the per-instance accessor is deleted, so the element is back to the native prototype accessor.

The listener gets the **assigned** value (for example the number `1250.5`), not the value after the element normalized it. `KpNumber` uses this to tell a number from a string.

`setPropertySilently(element, property, value)` writes through the native accessor and notifies nobody. Behaviors use it when they rewrite the value themselves (formatting, selecting an option), so they do not trigger their own observer or another behavior's.

## Decisions and why
- **One accessor on the instance, delegating to the native one, instead of patching the prototype.** The project rule is "no prototype patching": changing `HTMLInputElement.prototype` would affect every input on the page, including ones without a `kp-*` attribute.
- **Shared by several observers and removed when the last one aborts.** `KpField` and `KpLookup` (or `KpNumber`) can sit on the same control; each would otherwise wrap the previous accessor, and removal order would matter. One accessor with a listener set makes them independent, and cleanup leaves no trace.
- **The listener receives the assigned value.** The element may normalize it (a number becomes a string, a missing option becomes `''`); the original is the only way to know what the caller meant.
- **`setPropertySilently` exists.** A behavior that formats the text after an input event must write without re-entering its own observer.
- **Cleanup through the behavior's `AbortSignal`**, like every listener in the library ([behavior](../behaviors/behavior.md)).

## Pitfalls
- Only code that assigns the property is observed. `setAttribute('value', ...)`, typing and `form.reset()` are not (user edits arrive as `input` and `change` events).
- Listeners run synchronously inside the assignment, after the native setter. A listener that throws makes the assignment throw.
- When the last observer stops, the instance property is deleted. An instance-level `value` property defined by someone else on the same element would be replaced while observed and removed afterwards.

## Related
[registry](../behaviors/registry.md) · [index](../index.md) · [Architecture](../../../../docs/architecture.md)
