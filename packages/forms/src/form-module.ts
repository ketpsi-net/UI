import type { KpFormRequest } from './request';

/** What a form's code gets: the form, its values, and helpers to change them and call web APIs. */
export interface KpFormContext {
  readonly form: HTMLFormElement;
  /** Aborted when the form leaves the page: pass it to anything that should stop then. */
  readonly signal: AbortSignal;
  /** The form's values with their types (numbers, lookup values, booleans). */
  values(): Record<string, unknown>;
  get(name: string): unknown;
  /** Writes a field through its component and updates everything that depends on it. */
  set(name: string, value: unknown): void;
  /** Writes every property that names a field. */
  setValues(values: Record<string, unknown>): void;
  /** Shows a message under a field (as a server error would) until the field changes; `''` clears it. */
  setError(name: string, message: string): void;
  /** Calls a web API with the app's request options and the form's signal. */
  request<T = unknown>(request: KpFormRequest): Promise<T>;
  /** Runs an action by name, a built-in `kp.*` one or one of the module's. */
  run(action: string, trigger?: HTMLElement, event?: Event): Promise<unknown>;
  /** Recomputes `data-compute` fields and re-checks `data-*-if` conditions and rules. */
  refresh(): void;
}

/** An action: what a `data-action` button or field runs. A promise marks the trigger busy until it settles. */
export type KpFormAction = (context: KpFormContext, trigger: HTMLElement | undefined, event: Event | undefined) => unknown;

/** A rule for `data-validate`: returns a message when the field is wrong, else `''`, `null` or nothing. */
export type KpFormRule = (context: KpFormContext, control: HTMLElement) => string | null | undefined | void;

/** A form's code: its `form.ts`. Every part is optional. */
export interface KpFormModule {
  /** Runs once the form is on the page, before it loads `data-load-url`. */
  setup?(context: KpFormContext): void;
  readonly actions?: Readonly<Record<string, KpFormAction>>;
  readonly rules?: Readonly<Record<string, KpFormRule>>;
}

/** Identity helper that checks a module's types. */
export function defineFormModule(module: KpFormModule): KpFormModule {
  return module;
}

const modules = new Map<string, KpFormModule>();
const listeners = new Map<string, Set<() => void>>();

/** Registers a form's code under a name, for `<form kp-form-module="name">`. Registering again updates its forms. */
export function registerFormModule(name: string, module: KpFormModule): void {
  modules.set(name, module);
  for (const listener of listeners.get(name) ?? []) listener();
}

export function getFormModule(name: string): KpFormModule | undefined {
  return modules.get(name);
}

export function onFormModuleRegistered(name: string, listener: () => void, signal: AbortSignal): void {
  let set = listeners.get(name);
  if (!set) listeners.set(name, (set = new Set()));
  set.add(listener);
  signal.addEventListener('abort', () => set.delete(listener), { once: true });
}
