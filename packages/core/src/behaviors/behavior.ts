const controllers = new WeakMap<KpBehavior<Element>, AbortController>();

/**
 * Base class of every `kp-*` component. A behavior is attached to a native element that carries its attribute
 * (`<button kp-button>`) and is detached when the element leaves the document or loses the attribute.
 */
export abstract class KpBehavior<E extends Element = Element> {
  constructor(readonly host: E) {
    controllers.set(this, new AbortController());
  }

  /** Aborted when the behavior is detached. Pass it to `addEventListener`, `fetch` and timers so they clean up. */
  protected get signal(): AbortSignal {
    return controllers.get(this)!.signal;
  }

  /** Called once after the behavior is attached and its observed attributes were reported. */
  connected(): void {}

  /** Called once when the behavior is detached, before `signal` is aborted. */
  disconnected(): void {}

  /** Called for the behavior's own attribute and each of its `observedAttributes` when they are set, changed or removed. */
  attributeChanged(_name: string, _oldValue: string | null, _newValue: string | null): void {}
}

/** Describes a behavior class: the attribute that activates it and the elements it may be placed on. */
export interface KpBehaviorType<E extends Element = Element> {
  new (host: E): KpBehavior<E>;
  /** The activating attribute, `kp-` followed by lowercase letters, digits and dashes. */
  readonly attribute: string;
  /** Lowercase tag names this behavior may be placed on. Omit to allow any element. */
  readonly hosts?: readonly string[] | undefined;
  /** Extra attributes whose changes are reported to `attributeChanged`. */
  readonly observedAttributes?: readonly string[] | undefined;
}

/** Any behavior class, whatever element type it is written for. Used where several behavior types are handled together. */
export interface KpAnyBehaviorType {
  new (host: never): KpBehavior<Element>;
  readonly attribute: string;
  readonly hosts?: readonly string[] | undefined;
  readonly observedAttributes?: readonly string[] | undefined;
}

/** Aborts the behavior's `signal`. Used by the registry only. */
export function disposeBehavior(behavior: KpBehavior<Element>): void {
  controllers.get(behavior)?.abort();
}
