# events.ts
[Source](../src/events.ts) · Package: @ketpsi/ui-react

## Purpose
`useKpEvent(ref, type, handler, options?)` listens to an event of the element in `ref`. Use it for the components' custom events: `kp-page-change`, `kp-filter-change`, `kp-cell-change`, `kp-list-change`, `kp-tag-add` and the others. React 19 attaches `on*` props only to custom elements, so `onkp-page-change` on a `<nav kp-pagination>` is ignored.

```tsx
const nav = useRef<HTMLElement>(null);
useKpEvent<CustomEvent<{ page: number }>>(nav, 'kp-page-change', event => void load(event.detail.page));
<nav kp-pagination="" pages="12" ref={nav}></nav>
```

## How it works
- The handler is kept in a ref and updated on every render, so the newest handler runs and the listener is not re-added when the handler changes.
- An effect adds one listener per element and type (and `capture`, from `options`), and removes it when the component unmounts or the type changes.
- `E` is the event type the handler gets (default `CustomEvent`). Cancelable events can be cancelled with `event.preventDefault()` as usual.
