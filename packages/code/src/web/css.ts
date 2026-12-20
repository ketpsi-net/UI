import type { KpLanguage, KpLanguageRule } from '../tokenizer';

const comment: KpLanguageRule = { match: /\/\*[\s\S]*?(?:\*\/|$)/, token: 'comment' };
const strings: KpLanguageRule[] = [
  { match: /"(?:[^"\\\n]|\\[\s\S])*"?/, token: 'string' },
  { match: /'(?:[^'\\\n]|\\[\s\S])*'?/, token: 'string' },
];
const number: KpLanguageRule = { match: /[-+]?(?:\d+\.?\d*|\.\d+)(?:e[-+]?\d+)?(?:%|[a-z]+)?/i, token: 'number' };
const hex: KpLanguageRule = { match: /#[\da-f]{3,8}\b/i, token: 'number' };
const variable: KpLanguageRule = { match: /--[\w-]+/, token: 'variable' };
const fn: KpLanguageRule = { match: /[a-z-][\w-]*(?=\()/i, token: 'function' };

/** Selectors, at-rules and the start of blocks: used at the top level and inside blocks, for nesting. */
const selectors: KpLanguageRule[] = [
  comment,
  ...strings,
  { match: /@[\w-]+/, token: 'keyword' },
  { match: /\.-?[_a-z][\w-]*/i, token: 'type' },
  { match: /#-?[_a-z][\w-]*/i, token: 'type' },
  { match: /::?[a-z-]+/i, token: 'keyword' },
  { match: /(?<=\[)\s*[\w-]+/, token: 'attribute' },
  { match: /!important\b/i, token: 'keyword' },
  variable,
  fn,
  number,
  { match: /\{/, token: 'punctuation', push: 'block' },
  { match: /\}/, token: 'punctuation', pop: true },
  { match: /[>+~*&]/, token: 'operator' },
  { match: /[,;:()[\]=]/, token: 'punctuation' },
];

/** CSS, with nesting. */
export const css: KpLanguage = {
  name: 'css',
  aliases: ['scss', 'less'],
  states: {
    root: selectors,
    block: [
      comment,
      // A declaration: a name and a colon with no `{` before the next `;`, which would make it a nested selector.
      { match: /-{0,2}[_a-z][\w-]*(?=\s*:(?![^;{}]*\{))/i, token: (match: string) => (match.startsWith('--') ? 'variable' : 'property'), push: 'value' },
      ...selectors,
    ],
    value: [
      comment,
      ...strings,
      { match: /;/, token: 'punctuation', pop: true },
      { match: /(?=\})/, pop: true },
      { match: /!important\b/i, token: 'keyword' },
      hex,
      variable,
      fn,
      number,
      { match: /[:,()/]/, token: 'punctuation' },
    ],
  },
};
