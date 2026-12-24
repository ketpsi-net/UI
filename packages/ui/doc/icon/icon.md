# icon.ts / icon.css / basic-icons.ts
[Source (ts)](../../src/icon/icon.ts) · [Source (css)](../../src/icon/icon.css) · [Source (basic icons)](../../src/icon/basic-icons.ts) · Package: @ketpsi/ui

## Purpose
`kp-icon` draws an icon from the registry ([icons](../../../core/doc/icons/icons.md)) in the text color, at the size of the text. It adds nothing inside the element: the SVG is a CSS mask.

```html
<button kp-button><span kp-icon="plus"></span> New</button>
<button kp-button variant="text" aria-label="Search"><span kp-icon="search"></span></button>
<span kp-icon="warning" size="lg" aria-label="Overdue"></span>
```

```ts
KetPsiUI.use(kpComponents).icons(basicIcons);
```

## How it works
`KpIcon`: `attribute = 'kp-icon'`, no `hosts` restriction, observed attributes `aria-label` and `aria-labelledby`.

- `connected()` subscribes with `onIconsRegistered` (so a set registered later, or a replaced icon, updates the element) and renders.
- Render looks up `getIcon(name)`. Found: sets the inline custom property `--_icon` to the data URL, sets `data-mirror` when the icon is registered with `mirror: true`, removes `data-missing`. Not found: removes `--_icon` and `data-mirror`, sets `data-missing` and warns once per name.
- The warning (`no icon is registered as "name"`) is raised in a `setTimeout`, and only if the icon is still missing then and the name was not warned about before, because icons are usually registered right after the components.
- Accessibility: without `aria-label` or `aria-labelledby` the icon is decorative and gets `aria-hidden="true"`; with one it gets `role="img"`. An `aria-hidden` or `role` written by the author is left alone. A change of the labelling attributes re-evaluates this.
- `disconnected()` removes `--_icon`, `data-mirror`, `data-missing` and only the `aria-hidden` / `role` that this behavior added.

| Attribute | Meaning |
|---|---|
| `kp-icon="name"` | The registered icon |
| `size` (or `kp-size`) | `sm` (1em) or `lg` (1.5em); default 1.25em. Or set `font-size`, or `inline-size` and `block-size` |
| `aria-label`, `aria-labelledby` | Makes the icon an image (`role="img"`) instead of decoration |
| `data-mirror` | Set by the behavior for `mirror` icons |
| `data-missing` | Set by the behavior while the name is not registered |

### CSS
`@layer kp.components`, in `:where()`. `inline-block`, `flex: none`, 1.25em square, `background-color: currentColor` masked by `var(--_icon)` (`center / contain no-repeat`), `vertical-align` adjusted per size. `[data-missing]` makes the background transparent (the space is kept). `[data-mirror]:dir(rtl)` uses `scale: -1 1`.

### `basicIcons`
A small set drawn for the library (24x24 grid, 2px round strokes), exported from the package and registered with `KetPsiUI.icons(basicIcons)`. Register your own set afterwards to replace or add names. Names:

`search`, `close`, `check`, `plus`, `minus`, `chevron-start`, `chevron-end`, `chevron-up`, `chevron-down`, `arrow-start`, `arrow-end`, `more-horizontal`, `more-vertical`, `menu`, `calendar`, `eye`, `eye-off`, `edit`, `delete`, `filter`, `download`, `upload`, `print`, `info`, `warning`, `error`.

`chevron-start`, `chevron-end`, `arrow-start` and `arrow-end` are registered with `mirror: true`, so they point to the start or end of the line in both text directions.

## Decisions and why
- **The SVG is a CSS mask painted with `currentColor`.** The icon follows the text color of its context (buttons, disabled states, themes) and nothing is added to the DOM, so framework-rendered markup is untouched.
- **Sizes follow the text (`em`).** An icon in a button or label scales with it; `size` and `font-size` override.
- **Decorative by default.** The icon gets `aria-hidden` unless labelled, so an icon next to text is not announced; a labelled one is an image.
- **Mirror is a property of the icon; basic names say `start` / `end`.** Directional icons must flip in RTL, and the names describe line direction instead of left and right.
- **A missing icon waits, and warns only after startup.** Icons are often registered right after the components (code comment). A missing icon keeps its space and draws nothing.
- **`basicIcons` is a set the app opts into.** It is exported but not registered by `kpComponents`; apps can add their own (for example Material Symbols or Lucide, code comment). It is not registered automatically so an app that uses another set ships none of these shapes and gets no name clashes; registering it is one `.icons(basicIcons)` call.

## Pitfalls
- Without `KetPsiUI.icons(...)` every icon is blank (and warns once).
- `--_icon` is an inline style, so a framework replacing the whole `style` attribute would clear it until the next registration or attribute change.
- SVG colors are ignored; only the shape (alpha) is used ([icons](../../../core/doc/icons/icons.md)).
- Keep the element empty; the mask does not hide content inside it.

## Related
[icons registry](../../../core/doc/icons/icons.md) · [button](../button/button.md) · [field adornments](../field/adornments.md) · [index](../index.md)
