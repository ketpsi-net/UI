import { disposeBehavior, type KpAnyBehaviorType, type KpBehavior, type KpBehaviorType } from './behavior';

const ATTRIBUTE_PATTERN = /^kp-[a-z0-9]+(?:-[a-z0-9]+)*$/;

const types = new Map<string, KpBehaviorType<Element>>();
const live = new WeakMap<Element, Map<string, KpBehavior<Element>>>();
const warnedHosts = new Set<string>();
let observer: MutationObserver | undefined;
let observedDocument: Document | undefined;

/**
 * Registers a behavior. Elements already in the document that carry its attribute are upgraded immediately;
 * elements added later are upgraded by a `MutationObserver`.
 */
export function defineBehavior(behaviorType: KpAnyBehaviorType): void {
  // A behavior only ever receives hosts that passed its `hosts` check, so treating its host as Element is safe.
  const type = behaviorType as unknown as KpBehaviorType<Element>;
  const { attribute } = type;
  if (!ATTRIBUTE_PATTERN.test(attribute)) {
    throw new Error(`KetPsi.UI: "${attribute}" is not a valid behavior attribute. Use "kp-" followed by lowercase words.`);
  }
  const existing = types.get(attribute);
  if (existing === type) return;
  if (existing) throw new Error(`KetPsi.UI: the attribute "${attribute}" is already defined by another behavior.`);

  types.set(attribute, type);

  if (typeof document === 'undefined') return;
  watch(document);
  upgrade(document);
}

/** True when a behavior is registered for the attribute. */
export function isBehaviorDefined(attribute: string): boolean {
  return types.has(attribute);
}

/** Returns the behavior instance of the given type attached to an element, if any. */
export function getBehavior<B extends KpBehavior<Element>>(
  element: Element,
  type: abstract new (host: never) => B,
): B | undefined {
  const behaviors = live.get(element);
  if (!behaviors) return undefined;
  for (const behavior of behaviors.values()) {
    if (behavior instanceof type) return behavior;
  }
  return undefined;
}

/** Returns every behavior attached to an element, in the order they were attached. */
export function getBehaviors(element: Element): readonly KpBehavior<Element>[] {
  return [...(live.get(element)?.values() ?? [])];
}

/** Attaches behaviors to `root` and its descendants. Useful for content outside the observed document (e.g. a detached fragment rendered by a framework). */
export function upgrade(root: ParentNode): void {
  if (types.size === 0) return;
  if (root instanceof Element) connectAll(root);
  root.querySelectorAll(selectorOfAll()).forEach(connectAll);
}

/** Processes pending DOM mutations now instead of waiting for the observer's microtask. */
export function flushBehaviors(): void {
  if (observer) handle(observer.takeRecords());
}

function watch(doc: Document): void {
  observer ??= new MutationObserver(handle);
  if (observedDocument && observedDocument !== doc) observer.disconnect();
  observedDocument = doc;
  // Calling observe() again on the same node replaces the options, which refreshes the attribute filter.
  observer.observe(doc, {
    childList: true,
    subtree: true,
    attributes: true,
    attributeOldValue: true,
    attributeFilter: [...attributeNames()],
  });
}

function handle(records: MutationRecord[]): void {
  for (const record of records) {
    if (record.type === 'childList') {
      record.removedNodes.forEach(node => {
        if (node instanceof Element && !node.isConnected) disconnectTree(node);
      });
      record.addedNodes.forEach(node => {
        if (node instanceof Element && node.isConnected) upgrade(node);
      });
      continue;
    }

    const element = record.target;
    const name = record.attributeName;
    if (!(element instanceof Element) || !name || !element.isConnected) continue;
    const newValue = element.getAttribute(name);

    const ownType = types.get(name);
    if (ownType) {
      const attached = live.get(element)?.get(name);
      if (newValue === null) disconnect(element, name);
      else if (attached) attached.attributeChanged(name, record.oldValue, newValue);
      else connect(element, ownType);
    }

    live.get(element)?.forEach((behavior, attribute) => {
      if (attribute === name) return;
      if (types.get(attribute)?.observedAttributes?.includes(name)) {
        behavior.attributeChanged(name, record.oldValue, newValue);
      }
    });
  }
}

function connectAll(element: Element): void {
  for (const [attribute, type] of types) {
    if (element.hasAttribute(attribute)) connect(element, type);
  }
}

function connect(element: Element, type: KpBehaviorType<Element>): void {
  const behaviors = live.get(element) ?? new Map<string, KpBehavior<Element>>();
  if (behaviors.has(type.attribute)) return;

  const tag = element.localName;
  if (type.hosts && !type.hosts.includes(tag)) {
    const key = `${type.attribute}:${tag}`;
    if (!warnedHosts.has(key)) {
      warnedHosts.add(key);
      console.warn(`KetPsi.UI: [${type.attribute}] can't be placed on <${tag}>. Allowed: ${type.hosts.join(', ')}.`);
    }
    return;
  }

  const behavior = new type(element);
  behaviors.set(type.attribute, behavior);
  live.set(element, behaviors);

  for (const name of [type.attribute, ...(type.observedAttributes ?? [])]) {
    const value = element.getAttribute(name);
    if (value !== null) behavior.attributeChanged(name, null, value);
  }
  behavior.connected();
}

function disconnect(element: Element, attribute: string): void {
  const behaviors = live.get(element);
  const behavior = behaviors?.get(attribute);
  if (!behaviors || !behavior) return;
  behaviors.delete(attribute);
  if (behaviors.size === 0) live.delete(element);
  try {
    behavior.disconnected();
  } finally {
    disposeBehavior(behavior);
  }
}

function disconnectTree(root: Element): void {
  const elements = [root, ...root.querySelectorAll(selectorOfAll())];
  for (const element of elements) {
    const behaviors = live.get(element);
    if (behaviors) [...behaviors.keys()].forEach(attribute => disconnect(element, attribute));
  }
}

function attributeNames(): Set<string> {
  const names = new Set<string>();
  for (const type of types.values()) {
    names.add(type.attribute);
    type.observedAttributes?.forEach(name => names.add(name));
  }
  return names;
}

function selectorOfAll(): string {
  return [...types.keys()].map(attribute => `[${attribute}]`).join(',');
}
