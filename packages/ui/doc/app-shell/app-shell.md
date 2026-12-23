# app-shell.ts / app-shell.css
[Source (ts)](../../src/app-shell/app-shell.ts) · [Source (css)](../../src/app-shell/app-shell.css) · Package: @ketpsi/ui

## Purpose
`<div kp-app-shell>` (`KpAppShell`): the frame of an application: a header on top, a navigation at the inline-start edge (the right in right-to-left text) and the main content, which scrolls on its own. Mobile-first: on narrow screens the navigation is an off-canvas drawer opened by a toggle button; on wide screens it is a column that can collapse to an icon rail.

```html
<div kp-app-shell storage-key="inbox-nav">
  <header kp-app-header>
    <button kp-app-nav-toggle></button>
    <h1>Inbox</h1>
    <menu kp-menubar>…</menu>
  </header>
  <nav kp-app-nav aria-label="Main">
    <a href="/inbox" aria-current="page"><span kp-icon="inbox"></span><span kp-app-nav-label>Inbox</span></a>
    <a href="/done"><span kp-icon="check"></span><span kp-app-nav-label>Done</span></a>
    <button kp-app-nav-collapse></button>
  </nav>
  <main kp-app-main>…</main>
</div>
```
```ts
const shell = getBehavior(host, KpAppShell)!;
shell.openDrawer(); shell.closeDrawer(); shell.collapsed = true;
host.addEventListener('kp-app-nav-drawer', event => (event as CustomEvent<KpAppNavDrawerDetail>).detail.open);
```

## Parts
Attributes on the shell's descendants (the first one inside this shell is used; a nested shell's parts belong to it):
- `kp-app-header`: the top bar (a flex row; put the toggle, the title, a `kp-menubar` in it).
- `kp-app-nav-toggle`: the button that opens and closes the drawer. Hidden from 48rem. Gets `type="button"`, `aria-controls` (the nav, which gets an id if it has none) and `aria-expanded`. With no text and no `aria-label` it is named by the locale text `openNavigation`.
- `kp-app-nav`: the navigation, normally `<nav aria-label="…">`, a direct child of the shell. Give it an accessible name.
- `kp-app-nav-label`: the text of a navigation item. In the icon rail it is hidden visually but stays in the accessibility tree, so each link keeps its name.
- `kp-app-nav-collapse`: an optional button that collapses and expands the rail (shown from 48rem). Gets `aria-controls`, `aria-expanded` and, when unnamed, the label `collapseNavigation` or `expandNavigation`.
- `kp-app-main`: the content. It scrolls (`overflow: auto`); the shell is `100dvh` high, so put it where it can have that height.

## Attributes
- `collapsed`: the navigation is the icon rail (wide screens only; the drawer is always full).
- `storage-key`: remember `collapsed` in `localStorage` under this key. The stored value wins over the attribute; an unreadable one is ignored. The `collapsed` property and the collapse button save too.

## How it works
`KpAppShell`: `attribute = 'kp-app-shell'`, `hosts = ['div', 'section']`, `observedAttributes = ['collapsed']`.

- **Breakpoint: a media query, `(min-width: 48rem)`, not a container query.** A container query cannot style the container itself, and `container-type` would make the shell the containing block of the fixed drawer. The CSS and `WIDE` in `app-shell.ts` must agree; change both together. Without `matchMedia` the shell counts as narrow.
- **Wide:** a grid of `auto` and `1fr` columns. The nav is column 1 (the inline-start side, so right in RTL), `--_app-nav-size` (16rem) wide, or `--_app-nav-rail-size` (4rem) with `collapsed`; the header spans both columns; `main` scrolls.
- **Narrow:** one column. The nav is `position: fixed` at the inline-start edge, off screen (`inset-inline-start` is negative, so RTL needs no mirroring), `visibility: hidden` and `inert` while closed. The shell's `::before` is the dimmed area behind the open drawer; a click on it reaches the shell itself and closes the drawer.
- **Opening** (toggle click, `open = true`, `openDrawer()`): sets `data-nav-open` on the shell, removes `inert` from the nav, makes the shell's other children (header, main) `inert`, and moves focus to the `aria-current="page"` link, else the first focusable item, else the nav itself. `aria-expanded` of the toggle follows.
- **Closing** (Escape, a click on the dimmed area, a click on an `a[href]` in the nav, the toggle, `closeDrawer()`, or the screen becoming wide): clears the marks and, when focus was in the nav, gives it back to the toggle. Escape is ignored if another handler already called `preventDefault()` (an open menu keeps its own Escape).
- **Current page:** a link (or any item) with `aria-current="page"` in the nav gets the primary-container color. The shell does not set it; the router or the server does.
- **Safe areas:** the header, main and drawer pad with `env(safe-area-inset-*)`. `env()` has no logical names, so the inline sides use the larger of the left and right insets.
- **Events** (bubble): `kp-app-nav-drawer` (`detail: { open }`) and `kp-app-nav-collapsed` (`detail: { collapsed }`), also for changes made from code.
- **Menus:** a `kp-menubar` or `kp-menu` in the header works as anywhere else; the header is only `inert` while the drawer is open.
- Added or removed children are picked up (ids, ARIA and `inert` are re-applied); `disconnected()` removes the marks it set.

## Decisions and why
- **Backdrop is a pseudo-element, not a DOM node.** No extra element to insert, hide from assistive technology or clean up.
- **`inert` instead of a focus trap.** With the header and main inert and the nav the only live part, Tab cannot reach the page behind, with no key handling.
- **Closed drawer is `inert` and `visibility: hidden`.** Off-screen links must not be Tab stops or announced.
- **The `collapsed` state is remembered, the open drawer is not.** A drawer should start closed on every page load.

## Pitfalls
- Setting `open` on a wide screen does nothing; `open` reads `false` there.
- The shell is `100dvh` high. Inside a taller layout, set `block-size` on the shell.
- `[kp-app-nav] a[href]` and `button` are styled as items; other elements (headings, separators) are not.
- Add `kp-app-nav-label` to item texts or the rail shows them, cut off.
- Shells can nest (a shell in another shell's main content): each shell's drawer and rail state reaches only its own `kp-app-nav`, its direct child.

## Related
[menubar](../menubar/menubar.md) · [menu](../menu/menu.md) · [dialog](../dialog/dialog.md) · [splitter](../splitter/splitter.md) · [filter-bar](../filter-bar/filter-bar.md) · [layout](../layout/layout.md) · [index](../index.md)
