# value.ts
[Source](../src/value.ts) · Package: @ketpsi/ui-react

## Purpose
Binds a `kp-*` control to React state with typed values, as `formControlName` does with `@ketpsi/ui-angular`'s value accessors. React's own `onChange` gives the text a control shows: `"5,000"`, or Persian digits in Persian.

```tsx
const [amount, setAmount] = useState<number | null>(1200);
<input type="text" kp-number="" group-separator="," ref={useKpValue(amount, setAmount)} />
```

## How it works
- `readKpValue(element)` attaches the behavior if it isn't yet (`upgrade`), then reads the typed value:

  | Control | Value |
  |---|---|
  | `kp-list` | `string[]` when `multiple`, else `string \| null` |
  | `kp-rating` | `number \| null` |
  | `kp-segmented` | Its value |
  | `kp-tags` | `string[]` |
  | Plain checkbox | `true` or `false` |
  | `kp-number`, `kp-lookup`, `kp-date`, `kp-time`, `kp-mask`, `kp-tristate`, `kp-file`, plain inputs, selects and textareas | `getControlValue`, the value its form gives ([form-value](../../core/doc/forms/form-value.md)) |
  | Anything else | `undefined` |

- `writeKpValue(element, value)` writes through each component's own API, like Angular's `writeValue`. It fires no `input` or `change`.

  | Control | Accepts |
  |---|---|
  | `kp-number` | A number or a numeric string |
  | `kp-date` | An ISO date or a `Date` |
  | `kp-time` | Text, seconds or a `Date` |
  | `kp-lookup` | An item's value |
  | `kp-tags` and a multiple `kp-list` | An array |
  | `kp-file` | Uploaded file references |
  | `kp-tristate` | `true`, `false` or `null` |
  | Plain checkbox | `checked` |
  | Multiple select | The selected options |
  | Other inputs | `value` |

  `null` and `undefined` clear the control.
- `useKpValue(value, onValue)` returns a ref callback:
  - **On attach:** it writes `value` (unless `undefined`), remembers the value read back, and listens to `input`, `change` and `kp-list-change`. On each of those it reads the value and calls `onValue` only if the value changed. Arrays are compared item by item, dates by time.
  - **Late items:** a `kp-list`, `kp-rating` or `kp-segmented` also gets a `MutationObserver`. Items or radios React renders after the value are then selected when they arrive.
  - **When `value` changes:** an effect writes it, unless the control already gives that value. While the user types, the state holds what the control shows, so the text and the caret are left alone.
  - **On detach:** the listeners and the observer are removed (React 19 calls the ref's cleanup).
- `value` `undefined` means read only: nothing is written.
