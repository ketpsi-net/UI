import type { KpLanguage, KpLanguageRule } from '../tokenizer';
import { css } from './css';
import { javascript } from './javascript';

/** Attribute names, values and the end of a start tag. `close` is the rule for `>`, which may embed a language. */
function attributes(close: KpLanguageRule): KpLanguageRule[] {
  return [
    { match: /\s+/ },
    { match: /"[^"]*"?/, token: 'string' },
    { match: /'[^']*'?/, token: 'string' },
    { match: /(?<==\s*)[^\s"'=<>`]+/, token: 'string' },
    { match: /=/, token: 'punctuation' },
    { match: /\/>/, token: 'punctuation', pop: true },
    close,
    { match: /[^\s"'<>/=]+/, token: 'attribute' },
  ];
}

/**
 * HTML, and markup like it (framework templates, SVG, XML). Colours the CSS in `<style>` and the JavaScript in
 * `<script>`. Attribute names are coloured as written, so `kp-field`, `(click)` and `[value]` all show as attributes.
 */
export const html: KpLanguage = {
  name: 'html',
  aliases: ['htm', 'xml', 'svg', 'xhtml'],
  states: {
    root: [
      { match: /<!--[\s\S]*?(?:-->|$)/, token: 'comment' },
      { match: /<!\[CDATA\[[\s\S]*?(?:\]\]>|$)/, token: 'string' },
      { match: /<![A-Za-z][^>]*>?/, token: 'meta' },
      { match: /<\?[\s\S]*?(?:\?>|$)/, token: 'meta' },
      { match: /<(?=style\b)/i, token: 'punctuation', push: 'styleName' },
      { match: /<(?=script\b)/i, token: 'punctuation', push: 'scriptName' },
      { match: /<\/?(?=[A-Za-z])/, token: 'punctuation', push: 'tagName' },
      { match: /&(?:#\d+|#x[\da-fA-F]+|[A-Za-z][\w]*);/, token: 'constant' },
    ],
    tagName: [{ match: /[A-Za-z][\w:.-]*/, token: 'tag', next: 'attributes' }],
    attributes: attributes({ match: />/, token: 'punctuation', pop: true }),
    styleName: [{ match: /style/i, token: 'tag', next: 'styleAttributes' }],
    styleAttributes: attributes({ match: />/, token: 'punctuation', pop: true, embed: { language: css, end: /<\/style\s*>/i } }),
    scriptName: [{ match: /script/i, token: 'tag', next: 'scriptAttributes' }],
    scriptAttributes: attributes({
      match: />/,
      token: 'punctuation',
      pop: true,
      embed: { language: javascript, end: /<\/script\s*>/i },
    }),
  },
};
