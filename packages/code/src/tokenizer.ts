/** What a token is, which picks its colour: each type is drawn with the `--kp-code-<type>` token. */
export type KpTokenType =
  | 'comment'
  | 'keyword'
  | 'string'
  | 'number'
  | 'constant'
  | 'type'
  | 'function'
  | 'tag'
  | 'attribute'
  | 'property'
  | 'variable'
  | 'regex'
  | 'meta'
  | 'operator'
  | 'punctuation';

/** Every token type. */
export const tokenTypes: readonly KpTokenType[] = [
  'comment',
  'keyword',
  'string',
  'number',
  'constant',
  'type',
  'function',
  'tag',
  'attribute',
  'property',
  'variable',
  'regex',
  'meta',
  'operator',
  'punctuation',
];

/** A coloured stretch of the text: `start` and `end` are offsets into it, `end` excluded. */
export interface KpToken {
  readonly type: KpTokenType;
  readonly start: number;
  readonly end: number;
}

/**
 * Picks the type of a match. Gets the matched text, the whole text and where the match starts, and returns the type,
 * or `null` to leave the match uncoloured.
 */
export type KpTokenPicker = (match: string, text: string, index: number) => KpTokenType | null;

/** One rule of a language state: tried in order at each position; the first that matches wins. */
export interface KpLanguageRule {
  /** What to match, without the `g` or `y` flag: the tokenizer matches it exactly at the current position. */
  readonly match: RegExp;
  /** The type of the match, a picker, or `null` / left out to leave it uncoloured. */
  readonly token?: KpTokenType | KpTokenPicker | null;
  /** Only try the rule when this returns true, e.g. to tell a regex literal from a division. */
  readonly when?: (text: string, index: number) => boolean;
  /** Enter this state after the match. */
  readonly push?: string;
  /** Leave the current state after the match. The first state is never left. */
  readonly pop?: boolean;
  /** Replace the current state with this one after the match. */
  readonly next?: string;
  /**
   * After the match, colour the text up to `end` with another language (CSS inside `<style>`), then go on from there.
   * Without a match for `end`, the rest of the text is embedded.
   */
  readonly embed?: { readonly language: KpLanguage; readonly end: RegExp };
}

/** A language the tokenizer can colour: named states of rules, starting in `root`. */
export interface KpLanguage {
  /** Lowercase name used by `pre[kp-code][language]`, e.g. `typescript`. */
  readonly name: string;
  /** Other names for it, e.g. `ts`. */
  readonly aliases?: readonly string[];
  readonly states: { readonly root: readonly KpLanguageRule[]; readonly [state: string]: readonly KpLanguageRule[] };
}

const MAX_DEPTH = 64;
const compiled = new WeakMap<RegExp, RegExp>();

function sticky(pattern: RegExp): RegExp {
  let regex = compiled.get(pattern);
  if (!regex) {
    regex = new RegExp(pattern.source, pattern.flags.replace(/[gy]/g, '') + 'y');
    compiled.set(pattern, regex);
  }
  return regex;
}

/**
 * Splits `text` into coloured tokens by the rules of `language`. Text no rule matches is left uncoloured. Never throws:
 * unfinished strings and comments run to the end, as an editor shows them while typing.
 */
export function tokenize(text: string, language: KpLanguage): KpToken[] {
  const tokens: KpToken[] = [];
  run(text, 0, text.length, language, tokens);
  return tokens;
}

function run(text: string, from: number, to: number, language: KpLanguage, tokens: KpToken[]): void {
  const stack = ['root'];
  let index = from;
  while (index < to) {
    const rules = language.states[stack[stack.length - 1]!] ?? language.states.root;
    let matched = false;
    for (const rule of rules) {
      if (rule.when && !rule.when(text, index)) continue;
      const regex = sticky(rule.match);
      regex.lastIndex = index;
      const found = regex.exec(text);
      if (!found) continue;
      let end = Math.min(index + found[0].length, to);
      const changesState = rule.push !== undefined || rule.pop === true || rule.next !== undefined;
      // An empty match that changes nothing would loop forever.
      if (end === index && !changesState && !rule.embed) continue;
      const type = typeof rule.token === 'function' ? rule.token(found[0], text, index) : (rule.token ?? null);
      if (type && end > index) add(tokens, { type, start: index, end });
      if (rule.pop && stack.length > 1) stack.pop();
      if (rule.next !== undefined) stack[stack.length - 1] = rule.next;
      if (rule.push !== undefined && stack.length < MAX_DEPTH) stack.push(rule.push);
      if (rule.embed) {
        const close = new RegExp(rule.embed.end.source, rule.embed.end.flags.replace(/[gy]/g, '') + 'g');
        close.lastIndex = end;
        const closing = close.exec(text);
        const stop = closing && closing.index < to ? closing.index : to;
        if (stop > end) run(text, end, stop, rule.embed.language, tokens);
        end = stop;
      }
      index = end;
      matched = true;
      break;
    }
    if (!matched) index++;
  }
}

/** Adds a token, joining it to the previous one when they touch and share a type. */
function add(tokens: KpToken[], token: KpToken): void {
  const last = tokens[tokens.length - 1];
  if (last && last.type === token.type && last.end === token.start) tokens[tokens.length - 1] = { ...last, end: token.end };
  else tokens.push(token);
}

const languages = new Map<string, KpLanguage>();

/** Registers languages by name and aliases, so `pre[kp-code][language]` finds them. A later one with the same name wins. */
export function defineLanguage(...definitions: KpLanguage[]): void {
  for (const language of definitions) {
    for (const name of [language.name, ...(language.aliases ?? [])]) languages.set(name.toLowerCase(), language);
  }
}

/** The registered language with this name or alias, case ignored. */
export function getLanguage(name: string): KpLanguage | undefined {
  return languages.get(name.trim().toLowerCase());
}

/** The names of the registered languages, without aliases. */
export function languageNames(): string[] {
  return [...new Set([...languages.values()].map(language => language.name))];
}

/** A picker that colours the words in `map` with their type, and any other word with `otherwise`. */
export function words(map: Readonly<Record<string, KpTokenType>>, otherwise: KpTokenType | null = null): KpTokenPicker {
  return match => (Object.hasOwn(map, match) ? map[match]! : otherwise);
}

/** Builds a word map: every word of the space-separated `list` gets `type`. */
export function wordList(list: string, type: KpTokenType): Record<string, KpTokenType> {
  return Object.fromEntries(
    list
      .split(/\s+/)
      .filter(Boolean)
      .map(word => [word, type]),
  );
}

/** The last non-blank character before `index`, or an empty string at the start. */
export function previousChar(text: string, index: number): string {
  let i = index - 1;
  while (i >= 0 && /\s/.test(text[i]!)) i--;
  return i >= 0 ? text[i]! : '';
}

/** The word that ends right before `index`, blanks skipped, or an empty string. */
export function previousWord(text: string, index: number): string {
  let end = index;
  while (end > 0 && /\s/.test(text[end - 1]!)) end--;
  let start = end;
  while (start > 0 && /[\w$]/.test(text[start - 1]!)) start--;
  return text.slice(start, end);
}

/** True when only spaces or tabs stand between the start of the line and `index`. */
export function atLineStart(text: string, index: number): boolean {
  let i = index - 1;
  while (i >= 0 && (text[i] === ' ' || text[i] === '\t')) i--;
  return i < 0 || text[i] === '\n' || text[i] === '\r';
}
