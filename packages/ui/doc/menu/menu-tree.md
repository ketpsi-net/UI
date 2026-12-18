# menu-tree.ts
[Source (ts)](../../src/menu/menu-tree.ts) · Package: @ketpsi-net/ui

## Purpose
`KpMenuTree`: the logic of nested menus, shared by [kp-menu](menu.md) and [kp-menubar](../menubar/menubar.md). It marks up submenus, opens and places them, keeps the chain of open submenus, and handles the keys and the hover that open and close them. The owner keeps everything else (choosing an item, closing the root, outside clicks).

```ts
const tree = new KpMenuTree(host, signal, { rootPlacement: 'end' });
tree.decorate();
tree.open(item, 'first');
tree.closeAll();
```

## How it works
A submenu is the `menu`, `ul` or `ol` (or `[role=menu]`) that is the next sibling of an item (`submenuOf`). Helpers exported with the class: `MENU_ITEMS`, `isDisabled`, `isRtl`, `levelOf` (the root or submenu an item belongs to), `submenuOf`, `parentItemOf`, `itemsOf` (the items of one level only) and `pointInTriangle`.

- `decorate()`: items get `role="menuitem"`, `tabindex=-1`, `type="button"` for buttons; an item with a submenu gets `aria-haspopup="menu"`, `aria-controls` and `aria-expanded`; its submenu gets `role="menu"`, `data-kp-submenu`, `popover="manual"`, `hidden` (unless open) and `aria-labelledby`.
- `open(item, focus = 'none' | 'first' | 'last')`: closes an open sibling submenu (and its children), shows the submenu as a popover and places it with [placeFloating](../../../core/doc/dom/floating.md): `rootPlacement` `end` or `bottom` for a top-level item, `end` (beside the item, mirrored in right-to-left, flipped at the viewport edge) deeper. The open items are kept in a chain; `onActiveChange` fires when the first opens and the last closes.
- `truncate(depth)`, `closeAll()`, `closeLevel(level)`: close submenus; focus that was inside a closing submenu goes to the item that opened the outermost one (`closeAll` does not move focus unless asked).
- `handleKey(event, item)`: Escape closes the item's level (not the root level) and focuses its parent item; ArrowRight (ArrowLeft in a right-to-left page), Enter and Space open the item's submenu on its first item; the opposite arrow closes the level. Returns whether it handled the key.
- `next(event, level, item)`: the item that a vertical arrow, Home, End or type-ahead moves to within one level.
- Hover (`pointerover`, not for touch): resting on an item for 150 ms opens its submenu, or closes the open ones next to it, and focuses the item. While the pointer is inside the triangle between its last position and the near edge of the open submenu, the wait is 400 ms, so the pointer can travel across other items. Entering the submenu cancels the change. With `switchOnly` (menu bar), hovering a top-level item does nothing until a menu is open, then switches at once.

## Decisions and why
- **Shared class, not a second behavior.** Menu and menu bar need the same open, place, close and key rules; the owners differ only in how the root opens ([menu](menu.md), [menubar](../menubar/menubar.md)).
- **A delay plus a safe triangle.** Either alone is flaky: a delay alone closes the submenu when the pointer clips a neighbour; the triangle alone can't help a pointer that stops. Together they keep it open on the way and still react to a real change.
- **Hover moves focus.** Otherwise focus would stay in a submenu that just closed.

## Pitfalls
- A submenu must directly follow its item; a menu nested anywhere else is not found.
- `isRtl` reads the item's computed `direction`.

## Related
[menu](menu.md) · [menubar](../menubar/menubar.md) · [floating](../../../core/doc/dom/floating.md) · [roving](../../../core/doc/dom/roving.md) · [index](../index.md)
