# menubar.ts / menubar.css
[Source (ts)](../../src/menubar/menubar.ts) · [Source (css)](../../src/menubar/menubar.css) · Package: @ketpsi-net/ui

## Purpose
`KpMenubar`: a horizontal bar of top-level items; an item followed by a nested menu opens it below (above when there is no room). Submenus nest to any depth and behave as in [kp-menu](../menu/menu.md).

```html
<menu kp-menubar>
  <li><button>File</button>
    <menu>
      <li><button>New</button></li>
      <li><button>Export</button>
        <menu><li><button>Excel</button></li><li><button>PDF</button></li></menu>
      </li>
    </menu>
  </li>
  <li><button>Help</button></li>
</menu>
```

```ts
bar.addEventListener('kp-menu-select', event => {
  const { item, target } = (event as CustomEvent<KpMenuSelectDetail>).detail;
});
```

## How it works
`attribute = 'kp-menubar'`, `hosts = ['menu', 'ul', 'ol', 'div', 'nav']`. `connected()`: `role="menubar"`, `li` get `role="none"`, the items and submenus are decorated by [KpMenuTree](../menu/menu-tree.md) (`rootPlacement: 'bottom'`, `switchOnly`), and a `MutationObserver` decorates again when items change.

- Roving tabindex: one top-level item has `tabindex=0` (the first enabled, then the last focused); the others `-1`. ArrowRight and ArrowLeft move between them, mirrored in a right-to-left page, wrapping; Home and End jump.
- On a top-level item with a menu: ArrowDown, Enter and Space open it on the first item, ArrowUp on the last; a click toggles it. A top-level item without a menu is chosen by Enter, Space or a click.
- Inside a menu: ArrowRight (mirrored) opens a nested menu, or, on an item without one, moves to the next top-level item and opens its menu; ArrowLeft closes a nested menu, or, in the first level, moves to the previous top-level item. Escape closes one level and returns to the item above; Tab closes all and keeps focus on the top-level item so the browser moves on from there.
- Switching: once a menu is open, hovering another top-level item switches to its menu at once; arrowing to one does too (to an item without a menu the open menu closes). Hovering never opens the first menu.
- Choosing an item that opens no submenu fires `kp-menu-select` on the bar (bubbles, `detail: KpMenuSelectDetail = { item, target }`, where `target` is the top-level item the menu came from, `null` for a top-level item chosen directly) and closes every menu. A pointerdown outside, `resize` and an outside `scroll` also close them.
- `items`, `isOpen`, `open(item, focus)`, `close(returnFocus = true)`.

## Decisions and why
- **Same popup styles as `kp-menu`.** Submenus get `data-kp-submenu`, which [menu.css](../../src/menu/menu.css) styles; `menubar.css` only draws the bar.
- **Hover does not open the first menu.** As in desktop menu bars, a menu opens by click or key; hover only switches.
- **No hard-coded text.** The bar has no text of its own; name it with `aria-label`.

## Pitfalls
- A submenu must directly follow its item.
- `aria-label` (or `aria-labelledby`) on the bar is left to the page.

## Related
[menu](../menu/menu.md) · [menu-tree](../menu/menu-tree.md) · [toolbar](../toolbar/toolbar.md) · [index](../index.md)
