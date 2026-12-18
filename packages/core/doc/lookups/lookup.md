# lookup.ts
[Source](../../src/lookups/lookup.ts) · Package: @ketpsi-net/ui-core

## Purpose
The lookup registry. A lookup describes where a list of items comes from and how to show it (currencies, banks, cash desks). An app registers it once under a name and every `<select kp-lookup="name">` and `<input kp-autocomplete="name">` uses it ([lookup component](../../../ui/doc/lookup/lookup.md)). It replaces the per-dropdown helper files of the old app ([roadmap](../../../../docs/roadmap.md)).

## How it works
- `KpLookupDefinition<T, V, P>`:
  - `load(params, { signal, query?, values? })`: the items, or a promise of them. `params` come from the select's `lookup-params` attribute or its `params` property. The signal aborts when the lookup reloads or the element goes away (`KpLookupContext`). `query` is optional: the typed text, set only when an `<input kp-autocomplete server-search>` or a `<select kp-lookup server-search>` asks for the items that match it; `load` should then return just those. `values` is optional too: the values (as strings) of items a `<select kp-lookup server-search>` needs but has not seen, for example a saved value before any search; `load` should return at least those items. Both are `undefined` otherwise (return every item).
  - `value(item)`: the value stored in the form (typed `V`).
  - `display(item)`: the text shown.
  - `search?`: array of functions returning the fields the search box matches. When present, the select gets the searchable popup.
  - `parent?(item)`: makes the lookup a **tree** from flat data: the value (what `value` returns for it) of the item's parent, or `null` / `undefined` for a root. `load` returns every item, in any order.
  - `children?(item)`: makes it a tree from nested data: the child items. `load` returns the roots. The two can be combined. The tree is built by [lookup-tree](lookup-tree.md); the popup then shows a tree ([lookup component](../../../ui/doc/lookup/lookup.md#tree)). Without either, the lookup is flat as before.
- `defineLookup(definition)`: an identity function that infers `T`, `V` and `P` from the object, so `value` and `display` are typed without annotations. `P` defaults to `void`.
- `registerLookup(name, definition)` stores it in a module `Map`; `getLookup(name)` reads it. `KetPsiUI.lookup(name, definition)` calls `registerLookup` ([ketpsi-ui](../plugins/ketpsi-ui.md)).
- `onLookupRegistered(name, listener, signal)`: calls `listener` every time a lookup is registered under `name`, until `signal` aborts. `registerLookup` notifies through a private `EventTarget` (a `register` event whose `detail` is the name).
- `KpAnyLookup`: the loose interface the registry stores.

```ts
KetPsiUI.lookup('currency', defineLookup({
  load: () => fetch('/api/currencies').then(r => r.json() as Promise<Currency[]>),
  value: c => c.code,
  display: c => `${c.code} - ${c.name}`,
  search: [c => c.code, c => c.name],
}));
```

```ts
// Flat rows with a parent key, the usual API shape: <select kp-lookup="account" multiple show-path>
KetPsiUI.lookup('account', defineLookup({
  load: () => fetch('/api/accounts').then(r => r.json() as Promise<Account[]>),
  value: a => a.id,
  display: a => a.name,
  parent: a => a.parentId, // null for a root
  search: [a => a.code, a => a.name],
}));
```

## Decisions and why
- **`parent` and `children` are optional members of the definition, not a separate kind of lookup.** A tree is still "items with a value and a text", so `value`, `display` and `search` mean the same, and one registry, one `load` and the form value keep working. Presence of either member turns the tree on.
- **A later registration under the same name replaces the earlier one.** Angular app initializers, tests and hot reload register again; throwing (as `defineBehavior` does for a different class) would break them. Selects that already loaded keep their items until they reload.
- **`KpAnyLookup` is an explicit loose interface, written with method syntax.** Method parameters are compared bivariantly, and `KpAnyLookup` uses `never` parameters, so every `KpLookupDefinition<T, V, P>` fits it while the registry stays free of `any` (a project rule). `KpLookupDefinition` also uses method syntax so definitions with different item types share one registry.
- **A select can wait for a lookup that is not registered yet (`onLookupRegistered`).** `KetPsiUI.use(kpComponents)` attaches behaviors to the DOM that already exists before a chained `.lookup(...)` runs, so a `kp-lookup` often connects first. Waiting replaces an immediate "not registered" failure. The event target is private, like the locale's, so it needs no `document`.
- **`KpLookupContext.query` is optional and only set for a server search.** A plain `kp-lookup` and a local `kp-autocomplete` still get every item; only a long list searched on the server needs the text (`kp-autocomplete server-search`, [autocomplete](../../../ui/doc/autocomplete/autocomplete.md), and `kp-lookup server-search`, [lookup component](../../../ui/doc/lookup/lookup.md#server-search)). Existing definitions keep working unchanged.
- **`KpLookupContext.values` lets a server-searched select show a chosen item it never searched for.** Without it the field would hold a value and no text until the user searched again. It is separate from `query` so one `load` can tell "find matches" from "fetch these".
- **`defineLookup` is only a typing helper.** It adds no behavior.
- **The value is typed in the definition but compared as a string in the DOM.** An `<option value>` is a string; `KpLookup` keeps a map from that string to the item and returns `definition.value(item)` as `formValue`.

## Pitfalls
- `getLookup` returns the loose `KpAnyLookup`; callers pass `never` or cast.
- Names are global; two plugins using one name silently replace each other.
- A select that attached before its lookup was registered loads when the lookup arrives (see [lookup component](../../../ui/doc/lookup/lookup.md)); a select that already loaded keeps its items until `reload()`.

## Related
[lookup-tree](lookup-tree.md) · [ketpsi-ui](../plugins/ketpsi-ui.md) · [lookup component](../../../ui/doc/lookup/lookup.md) · [autocomplete](../../../ui/doc/autocomplete/autocomplete.md) · [index](../index.md) · [Angular provider](../../../angular/projects/ui-angular/doc/lib/provide-ketpsi-ui.md)
