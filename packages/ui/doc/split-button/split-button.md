# split-button.ts / split-button.css
[Source](../../src/split-button/split-button.ts) · [Styles](../../src/split-button/split-button.css) · Package: @ketpsi-net/ui

## Purpose
`kp-split-button` joins a main `kp-button` to a button that opens a `kp-menu` of related actions, such as "Export to Excel" with "All pages / This page". It replaces PrimeNG's `p-splitButton`.

```html
<div kp-split-button menu="export-menu">
  <button kp-button color="success" type="button"><span kp-icon="download"></span> خروجی اکسل</button>
</div>
<menu kp-menu id="export-menu">
  <li><button>همه صفحه‌ها</button></li>
  <li><button>همین صفحه</button></li>
</menu>
```

## Markup and attributes
- **Host:** a `div` or `span` with `kp-split-button`. It gets `role="group"` unless it has a role.
- **Main button:** the first `[kp-button]` inside that doesn't open the menu. Its click is the main action; give it your own handler.
- **Menu button:** a `[kp-menu-trigger]` button you write inside the group, or one the behavior adds for the `menu` attribute.
- **The menu:** a [kp-menu](../menu/menu.md) elsewhere in the page; its items fire `kp-menu-select` as usual.

| Attribute | Meaning |
|---|---|
| `menu` | The id of the `kp-menu`. Adds the menu button when the group has none of its own |
| `disabled` | Disables both buttons. `disabled` on the main button alone leaves the menu usable |

## How it works
`KpSplitButton` (`hosts`: `div`, `span`; observes `menu` and `disabled`):
- **The added menu button:** a `button[kp-button][kp-split-button-toggle]` at the end of the group, with `kp-menu-trigger` set to `menu`. It copies the main button's `variant`, `color` and `size`, also when they change later. A `MutationObserver` on the group follows those attributes and a replaced main button (a framework's `@if`).
- **A menu button you write** is kept as it is, apart from getting `kp-split-button-toggle`. The behavior adds none then.
- **Name:** a menu button with no text and no `aria-label` of its own is named with the localized `moreActions` text, which follows locale changes.
- **`disabled`:** disables both buttons and marks them `data-kp-disabled-by-group`, so removing it re-enables only what the group disabled.
- **Keyboard:** ArrowDown or ArrowUp on the main button moves focus to the menu button and opens the menu on the first or last item. The menu button itself works like any `kp-menu-trigger`.
- **Where the menu opens:** `kp-menu` anchors a trigger inside a `[kp-split-button]` to the whole group, so the menu starts at the group's start edge.
- `main` and `toggle` give the two buttons.
- `disconnected()` removes the menu button it added and the `role` it set.

## Styles
In `@layer kp.components`:
- **Shape:** the group is an inline flex row. The buttons' inner corners are square, the outer corners keep `--kp-radius-control`, and the second button overlaps the first by one border width, so outlined buttons share one border line.
- **Divider:** a filled pair shows a thin line in the button's text color (40%) between the two. It's an `::after` line, not a border or shadow, so themes that restyle those keep it.
- **Hover and focus:** the hovered or focused button draws over its neighbor, so its whole ring shows.
- **Menu button:** narrow (`--kp-space-2` padding). With no content of its own it shows a down chevron that turns up while the menu is open. Reduced motion turns the turn off.
- **Material** keeps the group one pill: its inner edges stay square, and the menu button gets `--kp-space-3` padding.

## Decisions and why
- **Built on `kp-button` and `kp-menu`.** The two buttons keep everything they already do (colors, sizes, `loading`, ripple; menu keyboard, typeahead, `kp-menu-select`), and the menu stays markup the page owns.
- **The menu button is added for you.** It's always the same chevron button; one attribute is shorter than writing it, and copying the main button's look keeps the pair matching.
- **Disabling the main action alone keeps the menu.** A split button offers other choices of the same action; one being unavailable shouldn't hide the rest.

## Pitfalls
- Put `color`, `variant` and `size` on the main button, not on the group.
- The menu items are plain buttons: handle them with their own clicks or `kp-menu-select`.

## Related
[button](../button/button.md) · [menu](../menu/menu.md) · [index](../index.md)
