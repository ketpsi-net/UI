import type { KpPlugin } from '@ketpsi/ui-core';
import { KpCode } from './code';

export { KpCode } from './code';
export {
  atLineStart,
  defineLanguage,
  getLanguage,
  languageNames,
  previousChar,
  previousWord,
  tokenize,
  tokenTypes,
  wordList,
  words,
  type KpLanguage,
  type KpLanguageRule,
  type KpToken,
  type KpTokenPicker,
  type KpTokenType,
} from './tokenizer';

/**
 * Plugin that defines `pre[kp-code]`: `KetPsiUI.use(kpCode)`. Load `@ketpsi/ui-code/styles.css` too, and register the
 * languages you show with `defineLanguage`, from `@ketpsi/ui-code/web`, `/json` and `/csharp` or your own.
 */
export const kpCode: KpPlugin = {
  name: '@ketpsi/ui-code',
  install: ui => {
    ui.define(KpCode);
  },
};
