# menu.ts / menu.css
[Source (ts)](../../src/menu/menu.ts) · [Source (css)](../../src/menu/menu.css) · Package: @ketpsi-net/ui

## Purpose
`KpMenu`: a popup menu of buttons or links, opened from a trigger button (`kp-menu-trigger`) or as the **context menu** (right click, Shift+F10, Menu key) of any element (`kp-context-menu`).

```html
<button kp-button kp-menu-trigger="row-menu">Actions</button>
<menu kp-menu id="row-menu">
  <li><button>Edit</button></li>
  <li><button>Copy</button></li>
  <li role="separator"></li>
  <li><button class="danger">Delete</button></li>
</menu>

<tr kp-context-menu="row-menu">…</tr>
```

```ts
menu.addEventListener('kp-menu-select', event => {
  const { item, target } = (event as CustomEvent<KpMenuSelectDetail>).detail;
});
```

## How it works
`attribute = 'kp-menu'`, `hosts = ['menu', 'ul', 'ol', 'div']`. The menu needs an `id`; one is generated when missing. Triggers and context targets are found by that id anywhere in the page, also ones added later (listeners are on `document`).

`connected()`: `role="menu"`, `popover="manual"` when none, `hidden`, then `#decorate()`: triggers get `aria-haspopup="menu"`, `aria-controls` and `aria-expanded`; `li` get `role="none"`, `hr` and `[role=separator]` separate groups; items (`button`, `a[href]`, `[role=menuitem]`, not inside a separator, also those of submenus) get `role="menuitem"`, `tabindex=-1` and `type="button"` for buttons.

- `open(anchor, opener, focus = 'first' | 'last')`: shows the popover ([floating](../../../core/doc/dom/floating.md)), places it below the anchor (offset 4 for an element, 0 for a point; a trigger inside a [kp-split-button](../split-button/split-button.md) anchors the menu to the whole split button), sets `aria-expanded` on a trigger and focuses the first or last enabled item. While open it closes on a `pointerdown` outside the menu (and outside the trigger), on `resize`, and on a `scroll` outside the menu.
- `close(returnFocus = true)`: hides it, resets `aria-expanded` and focuses the opener.
- Trigger: a click toggles it. ArrowDown opens on the first item, ArrowUp on the last (Enter and Space reach the trigger as a click). Disabled triggers do nothing.
- Context menu: `contextmenu` on (or inside) `[kp-context-menu="id"]` is prevented and opens the menu at `pointAnchor(clientX, clientY)`; when the event has no position (0,0), as a keyboard context menu may, it opens at the element.
- In the menu: arrows (vertical roving, [roving](../../../core/doc/dom/roving.md)), Home/End, type-ahead (`createTypeahead`: letters typed within 500 ms are joined and matched with `normalizeSearch` on the items' text, disabled items skipped; shared with list and tree, [typeahead](../../../core/doc/dom/typeahead.md), [normalize-search](../../../core/doc/text/normalize-search.md)), Enter/Space choose, Escape closes and returns focus, Tab closes and returns focus first so the browser moves on from the opener.
- Choosing an item: `kp-menu-select` is dispatched on the menu (bubbles, `detail: KpMenuSelectDetail = { item, target }`, where `target` is the opener: the trigger, or the right-clicked element) after the item's own click, then the menu closes. Focus is not returned after a link item. A disabled item (`disabled` or `aria-disabled="true"`) is skipped and its click is prevented.
- Submenus (to any depth): a `menu`, `ul` or `ol` right after an item (`<li><button>Export</button><menu>…</menu></li>`) is its submenu. The behavior gives it `role="menu"`, `data-kp-submenu`, `popover="manual"` and `hidden`, and the item `aria-haspopup="menu"`, `aria-controls` and `aria-expanded`. The logic is in [menu-tree](menu-tree.md). A submenu opens beside its item (`placement: 'end'`, so on the other side in a right-to-left page, flipped when there is no room, kept inside the viewport). ArrowRight, Enter, Space or a click open it (the first three focus its first item); ArrowLeft or Escape close one level and focus the parent item (ArrowLeft and ArrowRight swap in a right-to-left page); hovering opens it after 150 ms. Choosing an item of any level fires `kp-menu-select` on the root menu and closes every level. A pointerdown outside, `resize` and an outside `scroll` close the whole chain. `items` lists only the root menu's own items.

## Decisions and why
- **Manual popover and `placeFloating`.** The menu is drawn in the top layer, above a modal dialog ([floating](../../../core/doc/dom/floating.md)).
- **One menu serves both trigger and context menu, through `pointAnchor`.** A context menu has no element to anchor to, only a point ([floating](../../../core/doc/dom/floating.md)).
- **A context menu without a position opens at the element.** Shift+F10 and the Menu key may give no pointer position. `event.button` is not used to tell: Control-click on macOS reports button 0 with a real position (code comment).
- **Type-ahead is the shared `createTypeahead`.** The menu had its own copy; the list and tree needed the same, so it moved to core ([typeahead](../../../core/doc/dom/typeahead.md)).
- **The menu `id` is escaped** (`CSS.escape`) when looking up triggers and context targets, so any id works.
- **`kp-menu-select` after the item's own click.** The item's handler runs first; the event is for code that wants to handle all items in one place.
- **Tab closes the menu, with focus returned first.** Otherwise the browser would continue from an arbitrary place (code comment).
- **A submenu is a nested element, not another `kp-menu`.** One behavior owns the chain, so closing, outside clicks and `kp-menu-select` stay in one place; each submenu is a manual popover of its own so it is not clipped by the parent's scrolling.
- **Closes on scroll outside the menu and on resize.** The popup would otherwise detach from its anchor; the code chooses closing over re-placing.

## Pitfalls
- The menu adds listeners on `document` for each menu instance; they end when the behavior disconnects.

## Related
[menu-tree](menu-tree.md) · [menubar](../menubar/menubar.md) · [roving](../../../core/doc/dom/roving.md) · [typeahead](../../../core/doc/dom/typeahead.md) · [floating](../../../core/doc/dom/floating.md) · [toolbar](../toolbar/toolbar.md) · [dialog](../dialog/dialog.md) · [index](../index.md)
