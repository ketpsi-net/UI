# behavior.ts
[Source](../../src/behaviors/behavior.ts) · Package: @ketpsi-net/ui-core

## Purpose
`KpBehavior` is the base class of every `kp-*` component. A behavior instance is attached to one native element that carries its attribute (`<button kp-button>`) and lives until the element leaves the document or loses the attribute. The file also holds the typing of a behavior class (`KpBehaviorType`, `KpAnyBehaviorType`) used by [the registry](registry.md), and `disposeBehavior`, which only the registry calls.

## How it works
- The constructor receives the `host` element and creates an `AbortController`, stored in a module-level `WeakMap` keyed by the behavior.
- `signal` (protected) returns that controller's `AbortSignal`. Pass it to `addEventListener`, `fetch`, timers and `onLocaleChange` so they are cleaned up on detach.
- Lifecycle hooks, all optional no-ops by default:
  - `connected()`: once, after the behavior is attached and the values of its attributes were reported through `attributeChanged`.
  - `disconnected()`: once, on detach, before `signal` is aborted.
  - `attributeChanged(name, oldValue, newValue)`: for the behavior's own attribute and each of its `observedAttributes`. `newValue` is `null` when the attribute was removed.
- `KpBehaviorType<E>` describes the static side of a behavior class:
  - `attribute`: `kp-` + lowercase letters, digits and dashes.
  - `hosts?`: lowercase tag names the behavior may sit on; omitted means any element.
  - `observedAttributes?`: extra attributes reported to `attributeChanged`.
- `KpAnyBehaviorType` is the same shape with `new (host: never)`, so classes written for different host types (`HTMLButtonElement`, `HTMLElement`) fit in one list, such as `defineBehavior(...)` arguments.
- `disposeBehavior(behavior)` aborts the controller. It is exported from the file but not from the package index.

## Decisions and why
- **Cleanup goes through an `AbortSignal` that behaviors pass to their listeners.** One `abort()` removes every listener at once, so a behavior does not need to keep a list of handlers and a `disconnected()` that mirrors `connected()`. `CLAUDE.md` makes `{ signal: this.signal }` a rule.
- **The controller lives in a `WeakMap`, not in a field.** The signal cannot be replaced or aborted by subclasses; only the registry can abort it through `disposeBehavior`.
- **`host` is typed by the subclass (`KpBehavior<HTMLButtonElement | HTMLAnchorElement>`).** Safe because the registry checks `hosts` before constructing the behavior.

## Pitfalls
- `disconnected()` runs before the signal is aborted, so it can still use the signal, but listeners added with it are removed right after.
- A behavior that is moved inside the document is not disconnected, so `connected()` does not run again.

## Related
[registry](registry.md) · [ketpsi-ui](../plugins/ketpsi-ui.md) · [index](../index.md) · [Architecture](../../../../docs/architecture.md)
