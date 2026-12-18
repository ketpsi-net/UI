# feedback.ts
[Source](../../src/lib/feedback.ts) · Package: @ketpsi-net/ui-angular

## Purpose
`KpToast` and `KpMessageBox` are root-provided injectables that expose the `toast` and `messageBox` services of `@ketpsi-net/ui` ([toast](../../../../../ui/doc/toast/toast.md), [message-box](../../../../../ui/doc/message-box/message-box.md)) to Angular code.

```ts
readonly #toast = inject(KpToast);
save() { /* … */ this.#toast.success('Saved'); }

if (await inject(KpMessageBox).confirm('Delete this cash box?', { type: 'danger' })) { /* … */ }
```

## How it works
- `KpToast` (`providedIn: 'root'`) has the members `show`, `info`, `success`, `warning`, `danger`, `dismissAll` and `configure` (page-wide defaults for `duration` and `progress`, see [toast](../../../../../ui/doc/toast/toast.md)), each the same function as on `toast`.
- `KpMessageBox` (`providedIn: 'root'`) has `show`, `alert`, `confirm`, `ask`, each the same function as on `messageBox`, plus `confirmPopup` (the same function as `confirmPopup` from `@ketpsi-net/ui`: yes/no in a panel next to a button).
- The members are plain function references, not wrappers: no Angular zone, change-detection or injector logic is added.

## Decisions and why
- **Injectable wrappers around the ui services.** Components depend on something they can replace in tests (code comment) instead of importing a module-level singleton.
- **`configure` is exposed too.** An Angular app sets its toast defaults through the injectable, with no import of the ui service.
- **Delegation only.** The behavior lives once, in `@ketpsi-net/ui`; the adapter adds no logic.
- **They replace `MessageBoxService`** of the old app ([roadmap](../../../../../../docs/roadmap.md)).

## Pitfalls
- The members are not bound methods of a class: `this` inside is not the injectable, and spying in tests means replacing the property.
- The services work without `provideKetPsiUi()` (they define their own behavior), but the styles and the other components still need the app set-up.

## Related
[kp-modal](kp-modal.md) · [public-api](../public-api.md) · [Package README](../README.md)
