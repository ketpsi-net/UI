# ensure-defined.ts
[Source](../../src/internal/ensure-defined.ts) · Package: @ketpsi-net/ui

## Purpose
`ensureDefined(type)` defines a behavior if nothing is defined under its attribute yet. The code services `openDialog`, `messageBox`, `toast` and `withLoading` call it, so they work even when the app never installed `kpComponents`. Not exported from the package.

## How it works
`if (!isBehaviorDefined(type.attribute)) defineBehavior(type)` ([registry](../../../core/doc/behaviors/registry.md)). Defining the same class again is already a no-op in the registry; the check also avoids the error thrown when a different class owns the attribute.

## Decisions and why
- **Services define their own behavior.** A developer can call `toast.success(...)` without any set-up and still get a working region; the behavior is needed to build the region and the dialog parts.
- **It is internal.** Apps use `KetPsiUI.use(kpComponents)`; this is only a safety net for code paths that create DOM themselves.

## Pitfalls
- It defines only the behavior the service needs, not others it styles with. For example toast action buttons carry `kp-button`, which is CSS-only unless `kpComponents` is installed (the `loading` state of `KpButton` would not work).

## Related
[dialog](../dialog/dialog.md) · [toast](../toast/toast.md) · [loading](../loading/loading.md) · [index](../index.md)
