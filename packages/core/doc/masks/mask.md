# mask.ts
[Source](../../src/masks/mask.ts) · Package: @ketpsi-net/ui-core

## Purpose
The registry and fitting logic behind `<input kp-mask>` ([mask](../../../ui/doc/mask/mask.md)). The library ships **no masks**: an app defines the ones it needs (a card number, a postal code, a product code) and registers them by name, or writes a pattern in place.

```ts
KetPsiUI.mask('card', defineMask({ pattern: '9999 9999 9999 9999', validate: luhn }));
KetPsiUI.mask('sku', { pattern: 'aaa-9999', transform: 'upper', keepLiterals: true });
```

## How it works
`KpMaskDefinition`:

| Field | Meaning |
|---|---|
| `pattern` | `9` a digit, `a` a letter, `*` a letter or digit; any other character is a literal typed for you. `\` before `9`, `a`, `*` or `\` makes it a literal. |
| `transform` | `upper` or `lower`: changes the case of typed letters. |
| `keepLiterals` | Keep the literals in the form value. Default `false`. |
| `validate(value)` | Checks a complete value (the form value, Latin digits). `true` or nothing: valid; `false`: the locale's `invalid` text; a string: that message. |

Functions:
- `defineMask(definition)`: identity helper for typing.
- `registerMask(name, definition)`: stores it; a name registered again is replaced. Fires a registration event. `KetPsiUI.mask(name, definition)` ([ketpsi-ui](../plugins/ketpsi-ui.md)) and Angular's `provideKetPsiUi({ masks })` call it.
- `getMask(name)`, `onMaskRegistered(listener, signal)`: lookup and change notification (an input attached before its mask was registered picks it up).
- `parseMaskPattern(pattern)`: the pattern as `KpMaskSlot`s, each `{ accepts: 'digit' | 'letter' | 'alphanumeric' }` or `{ literal }`.
- `applyMask(text, slots, transform?, typedBeforeCaret?)`: returns `KpMaskResult` `{ text, raw, complete, caret }`.
  1. Turns digits of any numbering system into Latin digits (digits match `\p{Nd}`, letters `\p{L}`).
  2. Walks the text: before each typed place it adds the literals; a typed copy of the next literal is taken as it.
  3. A character that doesn't fit its place is dropped; text past the last place is cut.
  4. Literals after the last typed character are left out, so Backspace isn't stuck on them.
  5. `raw` is the typed characters; `complete` is true when every typed place is filled; `caret` is right after the `typedBeforeCaret`-th typed character.
- `typedCount(text, position, slots, transform?)`: how many characters before `position` would be taken as typed, for keeping the caret in place.

## Pitfalls
- Literals are characters of the pattern, so a prefix such as `ID-` must not contain `9`, `a` or `*` unless escaped (`\a`).
- `validate` only runs on a complete value; an unfinished one gets the locale's `maskIncomplete` text from the input.
