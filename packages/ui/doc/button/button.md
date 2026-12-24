# button.ts / button.css
[Source (ts)](../../src/button/button.ts) · [Source (css)](../../src/button/button.css) · Package: @ketpsi/ui

## Purpose
`kp-button` turns a native `<button>` or `<a>` into a themed button. Appearance comes from attributes handled in CSS (`color`, `variant`, `size`); the `KpButton` behavior only handles the `loading` state. Form submission, focus and keyboard behavior stay native.

```html
<button kp-button>Save</button>
<button kp-button color="danger" variant="outlined" size="sm">Delete</button>
<a kp-button href="/orders" variant="text">Orders</a>
<button kp-button loading>Saving</button>          <!-- the busy ring runs around it -->
<button kp-button loading="spinner">Saving</button> <!-- a spinner inside instead -->
```

## How it works
Behavior (`KpButton`): `attribute = 'kp-button'`, `hosts = ['button', 'a']`, `observedAttributes = ['loading']`.
1. `connected()` adds a capture-phase `click` listener (with the behavior signal). While the host has `loading`, it calls `preventDefault()` and `stopImmediatePropagation()`.
2. `attributeChanged('loading', ...)` calls `#setLoading(newValue !== null, newValue === 'spinner')`, also when the value changes while loading.
3. `#setLoading(true)`:
   - sets `aria-busy`;
   - on a `<button>`: sets `disabled = true` if it was not disabled, and remembers that it did so;
   - on a link: sets `aria-disabled="true"`;
   - by default, sets `kp-busy` through `markBusy` ([busy](../busy/busy.md)), so the progress ring runs around the button; an author's own `kp-busy` is left alone;
   - with `loading="spinner"`, inserts `<span kp-button-spinner aria-hidden="true">` as the first child instead.
4. `#setLoading(false)` undoes the same things; a button is re-enabled only when the behavior disabled it.
5. `disconnected()` runs `#setLoading(false)`, so the host is left clean.

## Attributes
| Attribute | Values | Effect |
|---|---|---|
| `kp-button` | none | Activates the behavior and styles |
| `color` | `neutral`, `danger`, `success`, `warning`; default primary | Sets the background and foreground tokens |
| `variant` | default filled, `outlined`, `text` | `outlined` and `text` use the color as the text color on a transparent background; `outlined` also gets an outline border |
| `size` (or `kp-size`) | `sm`, `lg`; default medium | Control height, inline padding, font size |
| `loading` | empty, or `spinner` | Busy state, described above: the ring around the button, or with `spinner` a spinner inside it |

## States and CSS
- Styles are in `@layer kp.components` (through [styles.css](../styles.md)); every selector is wrapped in `:where()`, so specificity is zero.
- Private custom properties `--_bg`, `--_fg`, `--_border`, `--_height`, `--_padding-inline` hold the variants; color and size attributes only reassign them.
- Hover and active: `color-mix()` of the background with the foreground by `--kp-state-hover` / `--kp-state-pressed`; not applied when `:disabled` or `[aria-disabled='true']`. Outlined and text variants mix the accent over transparent.
- `:focus-visible`: outline with `--kp-focus-ring-width`, `--kp-color-focus-ring`, `--kp-focus-ring-offset`.
- Disabled (`:disabled` or `aria-disabled`): `--kp-state-disabled-opacity`, `cursor: not-allowed`. `[aria-busy]`: `cursor: progress`.
- Spinner `[kp-button-spinner]`: 1em ring rotating with `kp-button-spin`; slowed under `prefers-reduced-motion: reduce`.

Tokens used: `--kp-color-primary|neutral|danger|success|warning` and their `--kp-color-on-*`, `--kp-color-outline`, `--kp-color-focus-ring`, `--kp-control-height`, `-sm`, `-lg`, `--kp-space-2|3|4|5`, `--kp-border-width`, `--kp-radius-control`, `--kp-font-weight-medium`, `--kp-font-size-sm|lg`, `--kp-motion-fast`, `--kp-state-hover|pressed|disabled-opacity`, `--kp-focus-ring-width|offset`. See [theme-base](../../../theme-base/doc/README.md).

## Accessibility
- Native `<button>` keeps keyboard, focus and form behavior.
- Loading sets `aria-busy`; the spinner is `aria-hidden`.
- Links cannot be disabled, so `aria-disabled="true"` is set and clicks are swallowed.
- Logical properties (`padding-inline`, `min-block-size`, `border-inline-end-color`) keep the layout right in RTL.

## Decisions and why
- **It is an attribute on the native element.** Native forms, `type="submit"`, focus and framework bindings keep working; there is no custom tag ([roadmap](../../../../docs/roadmap.md)).
- **The ring is the default, not a spinner inside.** The ring is the same busy sign as on cards, lookups and other components, and it doesn't change the button's content or width while it loads. `spinner` stays for a button in a tight row, where a ring 3px outside the button would touch its neighbours.
- **It only re-enables a button it disabled itself.** An author may disable a button for their own reason (`<button kp-button disabled loading>`); ending `loading` must not enable it. The spec covers this case.
- **Loading disables a `<button>` natively but uses `aria-disabled` plus a capture click guard on links.** Links have no `disabled` state.
- **The click guard runs in the capture phase with `stopImmediatePropagation`.** It stops the event before the app's own listeners, so a loading button cannot double-submit.
- **No text in the component.** The spinner has no label, so there is no locale dependency.

## Pitfalls
- A host with `loading` and `disabled` set by the app at the same time: the app's `disabled` stays after loading ends (by design), but the app must remove it itself.
- Any custom `href` navigation on a loading link is blocked only by the click handler; middle-click or keyboard activation that does not fire `click` is not covered. (Observation, not tested.)
- The spinner is the first child of the host; code that assumes `firstChild` is the label sees it during loading.
- `color` and `variant` are plain attributes, not observed; they work through CSS only.

## Related
[field](../field/field.md) · [styles](../styles.md) · [index](../index.md) · [KpBehavior](../../../core/doc/behaviors/behavior.md)
