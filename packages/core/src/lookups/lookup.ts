/** Passed to `load`: aborted when the lookup reloads (new params) or its element goes away. */
export interface KpLookupContext {
  readonly signal: AbortSignal;
  /**
   * The typed text, when an `<input kp-autocomplete server-search>` asks only for the items that match it; then
   * `load` should return just those. Undefined otherwise: return every item.
   * A `<select kp-lookup server-search>` sets it too, for the text typed in its search box.
   */
  readonly query?: string | undefined;
  /**
   * The values (as strings, the way the DOM compares them) of items a `<select kp-lookup server-search>` needs but
   * hasn't seen: a value set from code or a saved record before anything was searched. `load` should return at
   * least those items, so the field can show their text. Undefined otherwise.
   */
  readonly values?: readonly string[] | undefined;
}

/**
 * Describes where a lookup's items come from and how they are shown. One definition is shared by every
 * `<select kp-lookup="name">` (and later by data-table columns) that uses it.
 *
 * Methods are declared with method syntax on purpose: it lets definitions with different item types share one registry.
 */
export interface KpLookupDefinition<T = unknown, V = unknown, P = unknown> {
  /** Loads the items. `params` come from the element's `lookup-params` attribute (JSON) or its `params` property. */
  load(params: P, context: KpLookupContext): Promise<readonly T[]> | readonly T[];
  /** The value stored in the form for an item. Compared as a string in the DOM, kept typed in `formValue`. */
  value(item: T): V;
  /** The text shown for an item. */
  display(item: T): string;
  /** Fields matched by the search box. When set, the lookup gets a searchable popup instead of the native list. */
  readonly search?: readonly ((item: T) => unknown)[] | undefined;
  /**
   * Makes the lookup a tree: the value (as `value(item)` would give it) of the item's parent, or `null` / `undefined`
   * for a root. For flat data with parent keys, the usual shape of an API. `load` returns every item, in any order.
   */
  parent?(item: T): unknown;
  /** Makes the lookup a tree from nested data: the child items of an item. `load` then returns the roots. */
  children?(item: T): readonly T[] | null | undefined;
}

/** Identity helper that infers the item, value and params types of a lookup definition. */
export function defineLookup<T, V, P = void>(definition: KpLookupDefinition<T, V, P>): KpLookupDefinition<T, V, P> {
  return definition;
}

/** A lookup of any item, value and params type, as stored in the registry. Every `KpLookupDefinition` fits it. */
export interface KpAnyLookup {
  load(params: never, context: KpLookupContext): Promise<readonly unknown[]> | readonly unknown[];
  value(item: never): unknown;
  display(item: never): string;
  readonly search?: readonly ((item: never) => unknown)[] | undefined;
  parent?(item: never): unknown;
  children?(item: never): readonly unknown[] | null | undefined;
}

const lookups = new Map<string, KpAnyLookup>();
const registrations = new EventTarget();

/**
 * Registers a lookup under a name used by `<select kp-lookup="name">`. Registering a name again replaces the
 * definition (an app that starts again, hot reload, tests); selects already loaded keep their items until they reload.
 */
export function registerLookup(name: string, definition: KpAnyLookup): void {
  lookups.set(name, definition);
  registrations.dispatchEvent(new CustomEvent<string>('register', { detail: name }));
}

/**
 * Calls `listener` whenever a lookup is registered under `name`, until `signal` aborts. A select that was attached
 * before its lookup was registered (`KetPsiUI.use(...)` runs before `.lookup(...)`) uses this to load later.
 */
export function onLookupRegistered(name: string, listener: () => void, signal: AbortSignal): void {
  registrations.addEventListener(
    'register',
    event => {
      if ((event as CustomEvent<string>).detail === name) listener();
    },
    { signal },
  );
}

/** Returns the lookup registered under `name`. */
export function getLookup(name: string): KpAnyLookup | undefined {
  return lookups.get(name);
}
