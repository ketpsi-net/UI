# value.ts
[Source](../src/value.ts) · Package: @ketpsi/ui-react

## Purpose
Binds a `kp-*` control to React state with typed values, as `formControlName` does with `@ketpsi/ui-angular`'s value accessors. React's own `onChange` gives the text a control shows: `"5,000"`, or Persian digits in Persian.

```tsx
const [amount, setAmount] = useState<number | null>(1200);
<input type="text" kp-number="" group-separator="," ref={useKpValue(amount, setAmount)} />
```

## How it works
- `readKpValue` and `writeKpValue` come from `@ketpsi/ui`, and the package re-exports them. They read and write a control's typed value through its component ([control-value](../../ui/doc/form/control-value.md)).
- `useKpValue(value, onValue)` returns a ref callback:
  - **On attach:** it writes `value` (unless `undefined`), remembers the value read back, and listens to `input`, `change`, `kp-list-change` and `kp-tree-select`. On each of those it reads the value and calls `onValue` only if the value changed. Arrays are compared item by item, dates by time.
  - **Late items:** a `kp-list`, `kp-tree checkboxes`, `kp-rating` or `kp-segmented` also gets a `MutationObserver`. Items or radios React renders after the value are then selected when they arrive.
  - **When `value` changes:** an effect writes it, unless the control already gives that value. While the user types, the state holds what the control shows, so the text and the caret are left alone.
  - **On detach:** the listeners and the observer are removed (React 19 calls the ref's cleanup).
- `value` `undefined` means read only: nothing is written.
