/**
 * A numbering system, named as in `Intl` (`numberingSystem`): `latn` (0-9), `arab` (٠-٩), `arabext` (۰-۹), `deva`
 * (०-९), `thai`, `beng`, … Any decimal system the browser's `Intl` knows works; a locale picks its own.
 */
export type KpDigits = string;

/** Systems tried when the browser can't list its numbering systems. */
const KNOWN_SYSTEMS = ['arab', 'arabext', 'beng', 'deva', 'fullwide', 'gujr', 'guru', 'khmr', 'knda', 'laoo', 'mlym', 'mymr', 'orya', 'tamldec', 'telu', 'thai', 'tibt'];

const charsBySystem = new Map<string, readonly string[] | null>();
let latinOf: Map<string, string> | undefined;

/** The ten digit characters of a numbering system, or `null` when the browser doesn't know it as a decimal system. */
export function digitCharacters(system: KpDigits): readonly string[] | null {
  if (system === 'latn') return ['0', '1', '2', '3', '4', '5', '6', '7', '8', '9'];
  let chars = charsBySystem.get(system);
  if (chars !== undefined) return chars;
  chars = null;
  try {
    const format = new Intl.NumberFormat(`en-u-nu-${system}`, { useGrouping: false });
    if (format.resolvedOptions().numberingSystem === system) {
      const found = Array.from({ length: 10 }, (_, digit) => format.format(digit));
      if (found.every(char => [...char].length === 1) && found[0] !== '0') chars = found;
    }
  } catch {
    // Not a valid numbering system name.
  }
  charsBySystem.set(system, chars);
  return chars;
}

/** Whether `system` names a decimal numbering system this browser can write. */
export function isDigitSystem(system: string): boolean {
  return digitCharacters(system) !== null;
}

function latinMap(): Map<string, string> {
  if (latinOf) return latinOf;
  latinOf = new Map();
  let systems: readonly string[] = KNOWN_SYSTEMS;
  try {
    systems = Intl.supportedValuesOf('numberingSystem');
  } catch {
    // Older browsers: the known list.
  }
  for (const system of systems) {
    digitCharacters(system)?.forEach((char, digit) => latinOf!.set(char, String(digit)));
  }
  latinOf.delete('0');
  return latinOf;
}

/** Replaces the digits of every numbering system (Persian ۰-۹, Arabic ٠-٩, Devanagari, …) with Latin digits. */
export function toLatinDigits(text: string): string {
  if (!/[^\x00-\x7f]/.test(text)) return text;
  const map = latinMap();
  return text.replace(/\p{Nd}/gu, char => map.get(char) ?? char);
}

/** Writes every digit in the given numbering system; an unknown system gives Latin digits. */
export function toLocalDigits(text: string, digits: KpDigits): string {
  const latin = toLatinDigits(text);
  const chars = digits === 'latn' ? null : digitCharacters(digits);
  return chars ? latin.replace(/[0-9]/g, digit => chars[Number(digit)]!) : latin;
}
