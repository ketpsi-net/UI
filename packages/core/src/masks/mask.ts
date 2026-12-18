import { toLatinDigits } from '../text/digits';

/**
 * A mask for `<input kp-mask>`: the pattern the text follows and, optionally, a check on the whole value.
 *
 * Pattern characters: `9` a digit, `a` a letter, `*` a letter or digit. Any other character is a literal the input
 * types for you (`-`, a space, `/`, a prefix such as `ID`); put `\` before `9`, `a`, `*` or `\` to use it as a literal.
 */
export interface KpMaskDefinition {
  readonly pattern: string;
  /** Changes the case of typed letters. */
  readonly transform?: 'upper' | 'lower' | undefined;
  /** Keep the literals in the form value (`1234-5678` instead of `12345678`). Default `false`. */
  readonly keepLiterals?: boolean | undefined;
  /**
   * Checks a complete value (the form value, with Latin digits). Return `true` (or nothing) when it is valid, `false`
   * for the locale's "not valid" message, or a message of your own.
   */
  readonly validate?: ((value: string) => boolean | string | void) | undefined;
}

/** Identity helper that types a mask definition. */
export function defineMask(definition: KpMaskDefinition): KpMaskDefinition {
  return definition;
}

const masks = new Map<string, KpMaskDefinition>();
const registrations = new EventTarget();

/** Registers a mask under a name used by `<input kp-mask="name">`. Registering a name again replaces it. */
export function registerMask(name: string, definition: KpMaskDefinition): void {
  masks.set(name, definition);
  registrations.dispatchEvent(new CustomEvent<string>('register', { detail: name }));
}

/** Returns the mask registered under `name`. */
export function getMask(name: string): KpMaskDefinition | undefined {
  return masks.get(name);
}

/** Calls `listener` whenever a mask is registered (any name), until `signal` aborts. */
export function onMaskRegistered(listener: (name: string) => void, signal: AbortSignal): void {
  registrations.addEventListener('register', event => listener((event as CustomEvent<string>).detail), { signal });
}

/** One place of a pattern: a kind of character the user types, or a literal. */
export type KpMaskSlot = { readonly accepts: 'digit' | 'letter' | 'alphanumeric' } | { readonly literal: string };

/** Splits a pattern into its places. */
export function parseMaskPattern(pattern: string): KpMaskSlot[] {
  const slots: KpMaskSlot[] = [];
  const chars = [...pattern];
  for (let i = 0; i < chars.length; i++) {
    const char = chars[i]!;
    if (char === '\\' && i + 1 < chars.length) slots.push({ literal: chars[++i]! });
    else if (char === '9') slots.push({ accepts: 'digit' });
    else if (char === 'a') slots.push({ accepts: 'letter' });
    else if (char === '*') slots.push({ accepts: 'alphanumeric' });
    else slots.push({ literal: char });
  }
  return slots;
}

const isDigit = (char: string) => /^\p{Nd}$/u.test(char);
const isLetter = (char: string) => /^\p{L}$/u.test(char);

function accepts(slot: { accepts: string }, char: string): boolean {
  if (slot.accepts === 'digit') return isDigit(char);
  if (slot.accepts === 'letter') return isLetter(char);
  return isDigit(char) || isLetter(char);
}

/** The result of fitting text to a mask. */
export interface KpMaskResult {
  /** The text to show, with Latin digits. */
  readonly text: string;
  /** The typed characters only, with Latin digits. */
  readonly raw: string;
  /** Every typed place is filled. */
  readonly complete: boolean;
  /** Where the caret goes in `text`, given `typedBeforeCaret`. */
  readonly caret: number;
}

/**
 * Fits `text` to the places of a mask: typed characters fill the typed places in order (others are dropped), literals
 * are added between them, and text past the last place is cut. Literals after the last typed character are left out,
 * so Backspace isn't stuck on them. `typedBeforeCaret` is how many accepted characters were before the caret.
 */
export function applyMask(
  text: string,
  slots: readonly KpMaskSlot[],
  transform?: 'upper' | 'lower',
  typedBeforeCaret = Number.POSITIVE_INFINITY,
): KpMaskResult {
  let shown = '';
  let raw = '';
  let pending = '';
  let caret = 0;
  let slot = 0;
  for (const typed of toLatinDigits(text)) {
    if (slot >= slots.length) break;
    let current = slots[slot]!;
    // Literals before the next typed place: a typed copy of one is taken as it, the others are added.
    while ('literal' in current) {
      pending += current.literal;
      slot++;
      if (typed === current.literal) break;
      if (slot >= slots.length) break;
      current = slots[slot]!;
    }
    if ('literal' in current) continue;
    if (slot >= slots.length || !accepts(current, typed)) continue;
    const char = transform === 'upper' ? typed.toLocaleUpperCase() : transform === 'lower' ? typed.toLocaleLowerCase() : typed;
    shown += pending + char;
    pending = '';
    raw += char;
    slot++;
    if (raw.length <= typedBeforeCaret) caret = shown.length;
  }
  const typedPlaces = slots.filter(place => 'accepts' in place).length;
  return { text: shown, raw, complete: raw.length === typedPlaces, caret };
}

/** How many characters of `text` before `position` a mask would take as typed. */
export function typedCount(text: string, position: number, slots: readonly KpMaskSlot[], transform?: 'upper' | 'lower'): number {
  return applyMask(text.slice(0, position), slots, transform).raw.length;
}
