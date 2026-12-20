import { atLineStart, previousChar, wordList, type KpLanguage, type KpLanguageRule, type KpTokenType } from '../tokenizer';

const KEYWORDS =
  'abstract as base break case catch checked class const continue default delegate do else enum event explicit extern finally fixed for foreach goto if implicit in interface internal is lock namespace new operator out override params private protected public readonly ref return sealed sizeof stackalloc static struct switch this throw try typeof unchecked unsafe using virtual volatile while ' +
  // Contextual keywords, without the ones that are common names (value, file, add, remove, alias, on, by, equals).
  'and ascending async await descending from get group init into join let managed nameof not notnull or orderby partial record required scoped select set unmanaged var when where with yield';
const BUILT_IN_TYPES = 'bool byte char decimal double dynamic float int long nint nuint object sbyte short string uint ulong ushort void';
const CONSTANTS = 'true false null';

const WORDS: Record<string, KpTokenType> = {
  ...wordList(KEYWORDS, 'keyword'),
  ...wordList(BUILT_IN_TYPES, 'keyword'),
  ...wordList(CONSTANTS, 'constant'),
};
const known = (word: string) => (Object.hasOwn(WORDS, word) ? WORDS[word]! : null);

const root: KpLanguageRule[] = [
  { match: /\/\/[^\n]*/, token: 'comment' },
  { match: /\/\*[\s\S]*?(?:\*\/|$)/, token: 'comment' },
  { match: /#[a-z]+\b[^\n]*/, token: 'meta', when: atLineStart },
  // Raw string literals (C# 11): three or more quotes, interpolated or not.
  { match: /\$*("{3,})[\s\S]*?(?:\1|$)/, token: 'string' },
  // Verbatim strings, interpolated or not: `""` is an escaped quote.
  { match: /(?:@\$?|\$@)"(?:[^"]|"")*"?/, token: 'string' },
  { match: /\$"/, token: 'string', push: 'interpolated' },
  { match: /"(?:[^"\\\n]|\\.)*"?/, token: 'string' },
  { match: /'(?:[^'\\\n]|\\.)+'/, token: 'string' },
  { match: /(?:0[xX][\da-fA-F_]+|0[bB][01_]+)(?:[uU][lL]?|[lL][uU]?)?\b/, token: 'number' },
  { match: /(?:\d[\d_]*(?:\.\d[\d_]*)?|\.\d[\d_]*)(?:[eE][+-]?\d+)?(?:[uU][lL]?|[lL][uU]?|[fFdDmM])?\b/, token: 'number' },
  // `@class`: a keyword used as a name.
  { match: /@[A-Za-z_]\w*/, token: null },
  // A call or a declaration, generic or not: `Get<T>(`.
  {
    match: /[A-Za-z_]\w*(?=\s*(?:<[\w\s,.<>?[\]()]*>)?\s*\()/,
    token: (word: string) => known(word) ?? 'function',
  },
  {
    match: /[A-Za-z_]\w*/,
    token: (word: string, text: string, index: number) =>
      known(word) ?? (previousChar(text, index) !== '.' && /^[A-Z]/.test(word) ? 'type' : null),
  },
  { match: /\{/, token: 'punctuation', push: 'root' },
  { match: /\}/, token: 'punctuation', pop: true },
  { match: /=>|\?\?=?|\?\.|::|[-+*/%=&|^!<>~]=?|[?:]/, token: 'operator' },
  { match: /[()[\];,.]/, token: 'punctuation' },
];

/** C#, up to C# 13: raw and interpolated strings, records, pattern words, preprocessor lines and generics. */
export const csharp: KpLanguage = {
  name: 'csharp',
  aliases: ['cs', 'c#'],
  states: {
    root,
    interpolated: [
      { match: /\{\{|\}\}/, token: 'string' },
      { match: /\\./, token: 'string' },
      { match: /\{/, token: 'punctuation', push: 'root' },
      { match: /"/, token: 'string', pop: true },
      { match: /[^"\\{}]+/, token: 'string' },
    ],
  },
};
