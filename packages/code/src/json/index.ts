import type { KpLanguage } from '../tokenizer';

/** JSON, with the comments and trailing commas of JSONC tolerated. Object keys are coloured as properties. */
export const json: KpLanguage = {
  name: 'json',
  aliases: ['jsonc', 'json5'],
  states: {
    root: [
      { match: /\/\/[^\n]*/, token: 'comment' },
      { match: /\/\*[\s\S]*?(?:\*\/|$)/, token: 'comment' },
      { match: /"(?:[^"\\\n]|\\.)*"(?=\s*:)/, token: 'property' },
      { match: /"(?:[^"\\\n]|\\.)*"?/, token: 'string' },
      { match: /-?(?:0|[1-9]\d*)(?:\.\d+)?(?:[eE][+-]?\d+)?/, token: 'number' },
      { match: /\b(?:true|false|null)\b/, token: 'constant' },
      { match: /[{}[\],:]/, token: 'punctuation' },
    ],
  },
};
