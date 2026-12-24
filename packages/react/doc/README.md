# @ketpsi/ui-react

React support for KetPsi.UI. The components need no wrappers in React: they are `kp-*` attributes on native elements, so JSX writes them as it writes any attribute. This package adds what React can't do on its own:
- typed values for form state (`useKpValue`)
- custom events (`useKpEvent`)
- a data table that React can remove (`DataTable`)
- modals holding React content (`openModal`, `useDialogRef`)

It has peer dependencies on React 19, `@ketpsi/ui` and `@ketpsi/ui-core`, and no runtime dependencies.

```bash
npm install @ketpsi/ui-core @ketpsi/ui @ketpsi/ui-theme-base @ketpsi/ui-react
```

## Set-up
Set up the library once, before the first render, as without React:

```ts
import { KetPsiUI } from '@ketpsi/ui-core';
import { basicIcons, kpComponents } from '@ketpsi/ui';
import { baseTheme } from '@ketpsi/ui-theme-base';
import '@ketpsi/ui/styles.css';

KetPsiUI.use(baseTheme).use(kpComponents).icons(basicIcons);
createRoot(document.getElementById('root')!).render(<App />);
```

## Writing kp-* attributes in JSX
- **Give every `kp-*` attribute a value.** `<button kp-button="">`, not `<button kp-button>`. A bare attribute is `true` in JSX, and React drops `true` on attributes it doesn't know, with a warning.
- **The components' other attributes are typed.** Importing the package teaches TypeScript the attributes the components read without a hyphen (`variant`, `pages`, `collapsed`, ...), so `<nav kp-pagination="" pages="12">` compiles. Hyphenated attributes need nothing. A flag takes an empty string: `collapsed=""`, or `collapsed={open ? '' : undefined}`; `collapsed={true}` is a type error, because React would drop it ([jsx](jsx.md)).
- **Write `kp-size` and `kp-span` for values that aren't numbers.** React removes `size` and `span` unless the value is a number of at least 1, so `size="sm"` does nothing. The components also read `kp-size="sm"` and `kp-span="full"`. The types accept only numbers for `size`, `span` and `rows`, so the mistake is a compile error.
- **A tab is selected with `aria-selected="true"`, not `selected`.** React writes `selected` as a property, which the tabs don't read.
- **Custom events need `useKpEvent`.** `onkp-page-change` on a native element is ignored by React 19.
- **`multiple` works on `kp-list` and `kp-tree`.** React writes `multiple` as a property, never as an attribute; these components turn the property into the attribute. Write `multiple` (or `multiple={true}`), not `multiple=""`: React treats `''` as false for `multiple`.
- **Don't give a `kp-*` control React's `value` or `defaultValue`.** The component formats the text it shows (`1,200`, Persian digits, a Jalali date), and React would write its raw text back. Use `useKpValue`.
- **Wrap `kp-data-table` with `DataTable`.** The table moves its `<table>` into a frame, and React can't remove a node that isn't where React put it.

## Example
```tsx
import { DataTable, openModal, useDialogRef, useKpEvent, useKpValue } from '@ketpsi/ui-react';

function Payment() {
  const [amount, setAmount] = useState<number | null>(1200);
  const [currency, setCurrency] = useState<number | null>(1);
  const pager = useRef<HTMLElement>(null);
  useKpEvent<CustomEvent<{ page: number }>>(pager, 'kp-page-change', event => void load(event.detail.page));
  return (
    <form kp-form="">
      <div kp-field="">
        <label>Amount</label>
        <input type="text" kp-number="" group-separator="," ref={useKpValue(amount, setAmount)} />
      </div>
      <div kp-field="">
        <label>Currency</label>
        <select kp-lookup="currency" ref={useKpValue(currency, setCurrency)}></select>
      </div>
      <DataTable table="payments" aria-label="Payments" />
      <nav kp-pagination="" pages="12" ref={pager}></nav>
    </form>
  );
}
```

## Files
| Doc | Summary |
|---|---|
| [index](index.md) | Public exports |
| [value](value.md) | `useKpValue(value, onValue)`: typed values for React state |
| [events](events.md) | `useKpEvent(ref, type, handler)`: custom events of the components |
| [jsx](jsx.md) | `KpJsxAttributes`: the components' attributes in JSX types |
| [data-table](data-table.md) | `<DataTable table="name" />`: `kp-data-table` inside a wrapper React owns |
| [modal](modal.md) | `openModal(<Content />, options)` and `useDialogRef<R>()` |

## Decisions and why
- **Hooks and one wrapper, not a component per control.** The controls are native elements with attributes, and React renders them as they are; a `<KpNumber>` component would only hide the element. The hooks add what attributes can't carry: typed values and events.
- **React is installed in `packages/react`, not in the root workspace.** The package has its own `package-lock.json` and `.npmrc` (`legacy-peer-deps`, so npm doesn't fetch the `@ketpsi` peers from the registry). Run `npm --prefix packages/react ci` before the root's `typecheck` and `test`, which include its source and specs. Its build uses the root's Vite and `vite.lib.ts`, with `react` and `react-dom` kept external.
- **Found by a spike.** A React 19 app in StrictMode rendered every component, re-rendered it with React's own children added next to the library's, and removed it and rendered it again. Only the data table failed: React couldn't remove the `<table>` the table had moved. The value, event and attribute rules above came from the same app.

## Commands
From the repository root:
```bash
npm --prefix packages/react ci          # React and its types
npm --prefix packages/react run build   # dist/index.js, the .d.ts files, and the JSX attribute check
npx vitest run packages/react           # its specs, with the other packages' source
```

Back to the [root README](../../../README.MD).
