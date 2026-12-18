# normalize-search.ts
[Source](../../src/text/normalize-search.ts) · Package: @ketpsi-net/ui-core

## Purpose
Makes text comparable for search. Lookups, autocomplete and data-table filtering use it. The core's rules are language-neutral; a language adds its own through the locale's `normalizeSearch` hook.

## How it works
`normalizeSearch(text, locale = current)`, in order:
1. `toLatinDigits` ([digits](digits.md)).
2. The locale's `normalizeSearch(text)`, when it has one: [normalizePersian](../../../locale-fa/doc/fa.md) in `fa`, [normalizeArabic](../../../locale-ar/doc/ar.md) in `ar`.
3. Whitespace runs collapse to one space; the result is trimmed and lower-cased (`toLocaleLowerCase`).

`matchesSearch(text, query, locale = current)`: true when the normalized query is empty or the normalized text contains it.

## Decisions and why
- **Letter rules are a locale hook.** Arabic and Persian letter variants (ي/ی, ك/ک, ZWNJ) used to be folded in the core; they now live in the locale packages, so the core carries no language-specific rule.
- **Digits are always normalized.** "۱۲" matches "12" in every locale.
- **The locale is a parameter, defaulting to the active one.** A caller can match with another locale's rules without switching.
- **Containment, not prefix or fuzzy matching.** The simplest rule; richer matching is not in scope.

## Pitfalls
- Case folding uses `toLocaleLowerCase()` with the default locale of the browser; no diacritic stripping is done unless the locale's hook does it (Arabic does).
- Matching is `includes`, so there is no ranking.
- With `en` active, Arabic ي and Persian ی are different letters; load the `fa` or `ar` locale to fold them.

## Related
[digits](digits.md) · [locale](../locale/locale.md) · [index](../index.md)
