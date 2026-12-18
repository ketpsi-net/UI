import { defineBehavior, isBehaviorDefined, type KpAnyBehaviorType } from '@ketpsi-net/ui-core';

/**
 * Defines a behavior if nothing is defined under its attribute yet. Services such as `openDialog` and `toast` call
 * it, so they work even when the app did not install `kpComponents`.
 */
export function ensureDefined(type: KpAnyBehaviorType & { readonly attribute: string }): void {
  if (!isBehaviorDefined(type.attribute)) defineBehavior(type);
}
