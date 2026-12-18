# digits.ts
[Source](../../src/text/digits.ts) · Package: @ketpsi-net/ui-core

## Purpose
Converts digits between numbering systems, for any decimal system the browser's `Intl` knows. Users type Persian (۰-۹), Arabic-Indic (٠-٩), Devanagari or other digits; the app needs Latin digits to parse them, and the locale's digits to display values. Used by [normalizeSearch](normalize-search.md), `kp-number`, `kp-date` and `formatText`.

## How it works
- `KpDigits` is a `string`: an `Intl` numbering system name such as `latn` (0-9), `arab` (٠-٩), `arabext` (۰-۹), `deva`, `thai`.
- `digitCharacters(system)`: the ten characters of the system, or `null` when it is not a decimal system this browser can write. It asks `Intl.NumberFormat('en-u-nu-<system>')` once and caches the answer. `latn` needs no `Intl`.
- `isDigitSystem(system)`: `digitCharacters(system) !== null`.
- `toLatinDigits(text)`: replaces the digits of every numbering system with `0-9`. Text that is all ASCII is returned as it is. A map of all systems from `Intl.supportedValuesOf('numberingSystem')` (or a fixed list when that is missing) is built on first use, and matched with `\p{Nd}`. Other characters are unchanged.
- `toLocalDigits(text, digits)`: converts to Latin first, then writes `0-9` in the given system. An unknown system gives Latin digits.

## Decisions and why
- **Generic over `Intl`, not Persian and Arabic only.** The core no longer knows any language; a locale chooses its `digits` and every system works. The earlier version converted two hard-coded character ranges.
- **`toLocalDigits` normalizes to Latin first.** Mixed input (`۱۲ 3`) always ends up in one numbering system.
- **The `digits` argument uses `KpLocale.digits`**, so a caller passes `getLocale().digits` ([locale](../locale/locale.md)).
- **Characters come from `Intl`, but the dates and names never do.** Digit characters are fixed by Unicode, so the result is the same in every browser that knows the system.

## Pitfalls
- Only digits change. Separators (`,`, the Arabic decimal and thousands separators) are not converted.
- A system the browser does not know is ignored: `toLocalDigits` writes Latin digits, and `toLatinDigits` cannot read it unless its digits are `\p{Nd}` of a listed system.
- Only systems with one character per digit work (`fullwide` and similar are checked the same way).

## Related
[normalize-search](normalize-search.md) · [locale](../locale/locale.md) · [index](../index.md)
