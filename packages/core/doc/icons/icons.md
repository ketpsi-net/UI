# icons.ts
[Source](../../src/icons/icons.ts) · Package: @ketpsi-net/ui-core

## Purpose
The icon registry. An app (or a plugin) registers SVG icons under names, and every `<span kp-icon="name">` draws the one with its name ([icon component](../../../ui/doc/icon/icon.md)). The registry only turns SVG markup into a CSS-ready data URL and tells listeners when something was registered; it has no DOM and no CSS.

## How it works
- `KpIconDefinition`: `{ svg: string; mirror?: boolean }`. `svg` is a whole `<svg>` document or only the shapes of a 24x24 icon. `mirror` (default `false`) marks icons that point somewhere (arrows, chevrons) so they flip in right-to-left text.
- `KpIconSet`: `Record<string, string | KpIconDefinition>`. A plain string is the same as `{ svg }`.
- `registerIcons(set)`: for each name, stores a `KpRegisteredIcon` and then notifies listeners once for the whole call. A name registered again replaces the earlier one.
- `getIcon(name)`: the `KpRegisteredIcon` (`{ url, mirror }`) or `undefined`.
- `onIconsRegistered(listener, signal)`: calls `listener` after every `registerIcons`, until `signal` aborts (a private `EventTarget`, like the locale and lookup registries).
- `KetPsiUI.icons(set)` calls `registerIcons` ([ketpsi-ui](../plugins/ketpsi-ui.md)).

The SVG becomes `url("data:image/svg+xml,...")` with the markup passed through `encodeURIComponent`. Conversion steps: the text is trimmed; markup that does not start with `<svg` is wrapped in `<svg viewBox="0 0 24 24">...</svg>`; an `<svg>` without `xmlns` gets `xmlns="http://www.w3.org/2000/svg"` (once).

```ts
KetPsiUI.icons({
  bank: '<path d="M3 10h18L12 4 3 10zM5 10v8M19 10v8M9 10v8M15 10v8M3 20h18" fill="none" stroke="#000" stroke-width="2"/>',
  back: { svg: '<path d="m15 6-6 6 6 6" fill="none" stroke="#000" stroke-width="2"/>', mirror: true },
});
```

## Decisions and why
- **The registry stores CSS data URLs, not SVG elements.** The icon component paints with a CSS mask, so the DOM of the page is never changed ([icon](../../../ui/doc/icon/icon.md)). A data URL is an SVG document of its own, which is why the namespace is added when it is missing (code comment).
- **Bare shapes are wrapped in a 24x24 `<svg>`.** A set can be written as just the shapes of a 24x24 grid (code comment and example).
- **A later registration replaces a name.** An app's own icons override a set registered earlier (code comment).
- **Registration notifies listeners.** Elements already showing an icon of the set update, so a set registered after the components attached (the usual order, since `use(kpComponents)` runs before a chained `.icons(...)`) still shows up without a reload.
- **`mirror` is part of the definition.** Only the author knows whether an icon is directional; the component flips marked icons in RTL.

## Pitfalls
- Names are global; two plugins using one name silently replace each other.
- The mask uses only the shape of the SVG (its alpha); colors inside the SVG do not show. The element's text color is used.

## Related
[ketpsi-ui](../plugins/ketpsi-ui.md) · [icon component](../../../ui/doc/icon/icon.md) · [lookup](../lookups/lookup.md) · [index](../index.md)
