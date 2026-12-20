import { previousChar, previousWord, wordList, type KpLanguage, type KpLanguageRule, type KpTokenType } from '../tokenizer';

const KEYWORDS =
  'as async await break case catch class const continue debugger default delete do else export extends finally for from function get if import in instanceof let new of return set static super switch this throw try typeof var void while with yield';
const TS_KEYWORDS =
  'abstract asserts declare enum implements infer interface is keyof module namespace never override private protected public readonly satisfies type unique';
const CONSTANTS = 'true false null undefined NaN Infinity';
const TS_TYPES = 'any bigint boolean number object string symbol unknown void';

/** Words after which a `/` starts a regex rather than a division. */
const BEFORE_REGEX = new Set(['return', 'typeof', 'instanceof', 'in', 'of', 'new', 'delete', 'void', 'throw', 'case', 'do', 'else', 'yield', 'await']);

function regexAllowed(text: string, index: number): boolean {
  const before = previousChar(text, index);
  if (before === '' || !/[\w$)\]}.]/.test(before)) return true;
  return BEFORE_REGEX.has(previousWord(text, index));
}

function build(name: string, aliases: string[], typescript: boolean): KpLanguage {
  const words: Record<string, KpTokenType> = {
    ...wordList(KEYWORDS, 'keyword'),
    ...(typescript ? wordList(TS_KEYWORDS, 'keyword') : {}),
    ...(typescript ? wordList(TS_TYPES, 'type') : {}),
    ...wordList(CONSTANTS, 'constant'),
  };
  const known = (word: string) => (Object.hasOwn(words, word) ? words[word]! : null);
  const afterDot = (text: string, index: number) => previousChar(text, index) === '.';

  const root: KpLanguageRule[] = [
    { match: /\/\/[^\n]*/, token: 'comment' },
    { match: /\/\*[\s\S]*?(?:\*\/|$)/, token: 'comment' },
    { match: /`/, token: 'string', push: 'template' },
    { match: /"(?:[^"\\\n]|\\[\s\S])*"?/, token: 'string' },
    { match: /'(?:[^'\\\n]|\\[\s\S])*'?/, token: 'string' },
    {
      match: /\/(?![*/])(?:\\.|\[(?:\\.|[^\]\\\n])*\]|[^/\\\n[])+\/[dgimsuvy]*/,
      token: 'regex',
      when: regexAllowed,
    },
    { match: /(?:0[xX][\da-fA-F_]+|0[bB][01_]+|0[oO][0-7_]+)n?\b/, token: 'number' },
    { match: /(?:\d[\d_]*(?:\.[\d_]*)?|\.\d[\d_]*)(?:[eE][+-]?\d+)?n?\b/, token: 'number' },
    { match: /@[A-Za-z_$][\w$.]*/, token: 'meta' },
    { match: /#[A-Za-z_$][\w$]*/, token: null },
    // A call, or a generic call `f<T>(`.
    {
      match: /[A-Za-z_$][\w$]*(?=\s*(?:<[\w$\s,.<>[\]|&?:'"]*>)?\s*\()/,
      token: (word: string) => known(word) ?? 'function',
    },
    {
      match: /[A-Za-z_$][\w$]*/,
      token: (word: string, text: string, index: number) =>
        afterDot(text, index) ? null : (known(word) ?? (/^[A-Z]/.test(word) ? 'type' : null)),
    },
    { match: /\{/, token: 'punctuation', push: 'root' },
    { match: /\}/, token: 'punctuation', pop: true },
    { match: /=>|\?\?=?|\?\.|\.\.\.|[-+*/%=&|^!<>~]=?|[?:]/, token: 'operator' },
    { match: /[()[\];,.]/, token: 'punctuation' },
  ];

  return {
    name,
    aliases,
    states: {
      root,
      template: [
        { match: /\\[\s\S]/, token: 'string' },
        { match: /\$\{/, token: 'punctuation', push: 'root' },
        { match: /`/, token: 'string', pop: true },
        { match: /[^`\\$]+|\$/, token: 'string' },
      ],
    },
  };
}

/** JavaScript: template literals, regex literals, decorators and private fields. JSX tags are not coloured as tags. */
export const javascript: KpLanguage = build('javascript', ['js', 'mjs', 'cjs', 'jsx'], false);

/** TypeScript: JavaScript plus its keywords and built-in types. */
export const typescript: KpLanguage = build('typescript', ['ts', 'mts', 'cts', 'tsx'], true);
