import type { KpLanguage } from '../tokenizer';
import { css } from './css';
import { html } from './html';
import { javascript, typescript } from './javascript';

export { css, html, javascript, typescript };

/** The four web languages, for `defineLanguage(...web)`. */
export const web: readonly KpLanguage[] = [html, css, javascript, typescript];
