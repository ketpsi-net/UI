# tokenizer.ts
[Source](../src/tokenizer.ts) · Package: @ketpsi/ui-code

## Purpose
Splits code into coloured tokens by a language's rules, and keeps the registry of languages that `pre[kp-code]` looks up.

## API
| Export | Description |
|---|---|
| `tokenize(text, language)` | Returns the tokens `{ type, start, end }` in order. Text no rule matches stays uncoloured. Never throws: an unfinished string or comment runs to the end |
| `defineLanguage(...languages)` | Registers languages by name and aliases, case ignored. A later language with the same name or alias wins |
| `getLanguage(name)` | The registered language with that name or alias |
| `languageNames()` | The names of the registered languages, without aliases |
| `tokenTypes` | All token types: `comment`, `keyword`, `string`, `number`, `constant`, `type`, `function`, `tag`, `attribute`, `property`, `variable`, `regex`, `meta`, `operator`, `punctuation` |

## Writing a language
A language is plain data: a name, aliases, and named **states** of **rules**, starting in `root`. At each position the rules of the current state are tried in order, and the first that matches there wins. A position no rule matches is skipped.

```ts
import { defineLanguage, wordList, words, type KpLanguage } from '@ketpsi/ui-code';

const sql: KpLanguage = {
  name: 'sql',
  states: {
    root: [
      { match: /--[^\n]*/, token: 'comment' },
      { match: /'(?:[^']|'')*'?/, token: 'string' },
      { match: /\d+(?:\.\d+)?/, token: 'number' },
      { match: /[A-Za-z_]\w*/, token: words(wordList('select from where and or order by', 'keyword')) },
    ],
  },
};
defineLanguage(sql);
```

| Rule field | Meaning |
|---|---|
| `match` | A regex, matched exactly at the current position (written without `g` or `y`) |
| `token` | The token type, a picker `(match, text, index) => type \| null`, or nothing to leave the match uncoloured |
| `when` | `(text, index) => boolean`: try the rule only when it returns true, e.g. a regex literal only where a value can start |
| `push` / `pop` / `next` | After the match, enter a state / leave the current one / replace it. The first state is never left. An empty match is only used when it changes the state |
| `embed` | `{ language, end }`: after the match, colour the text up to `end` with another language (CSS in `<style>`), then go on from there |

Helpers: `words(map, otherwise)` makes a picker from a word map, `wordList('a b c', type)` builds one, `previousChar` and `previousWord` read what comes before a position, and `atLineStart` tells whether only blanks stand before it on its line.

## Notes
- A nested state is how braces inside template literals and interpolated strings stay balanced: `{` pushes `root`, `}` pops it.
- States nest at most 64 deep; deeper pushes are ignored.
- Adjacent tokens of the same type are joined.
