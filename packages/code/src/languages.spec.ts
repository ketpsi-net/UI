import { csharp } from './csharp';
import { json } from './json';
import { defineLanguage, getLanguage, languageNames, tokenize, type KpLanguage, type KpTokenType } from './tokenizer';
import { css, html, javascript, typescript, web } from './web';

/** The coloured pieces of `text` as `[type, text]`, in order. */
function pieces(text: string, language: KpLanguage): [KpTokenType, string][] {
  return tokenize(text, language).map(token => [token.type, text.slice(token.start, token.end)]);
}

/** The text of every piece of one type. */
function of(type: KpTokenType, text: string, language: KpLanguage): string[] {
  return pieces(text, language)
    .filter(([t]) => t === type)
    .map(([, s]) => s);
}

describe('tokenizer', () => {
  const tiny: KpLanguage = {
    name: 'tiny',
    states: {
      root: [
        { match: /\(/, token: 'punctuation', push: 'inner' },
        { match: /[a-z]+/, token: 'keyword' },
      ],
      inner: [
        { match: /\)/, token: 'punctuation', pop: true },
        { match: /[a-z]+/, token: 'string' },
        { match: /(?=x)/ },
      ],
    },
  };

  it('leaves unmatched text uncoloured and follows pushed and popped states', () => {
    expect(pieces('ab (cd) ef', tiny)).toEqual([
      ['keyword', 'ab'],
      ['punctuation', '('],
      ['string', 'cd'],
      ['punctuation', ')'],
      ['keyword', 'ef'],
    ]);
  });

  it('never loops on an empty match and never leaves the first state', () => {
    expect(pieces(') x (', tiny)).toEqual([
      ['keyword', 'x'],
      ['punctuation', '('],
    ]);
  });

  it('registers languages by name and alias, case ignored', () => {
    defineLanguage(...web, json, csharp);
    expect(getLanguage('TS')).toBe(typescript);
    expect(getLanguage('c#')).toBe(csharp);
    expect(getLanguage('jsonc')).toBe(json);
    expect(getLanguage('cobol')).toBeUndefined();
    expect(languageNames()).toEqual(expect.arrayContaining(['html', 'css', 'javascript', 'typescript', 'json', 'csharp']));
  });
});

describe('javascript and typescript', () => {
  it('colours keywords, strings, numbers, comments, calls and types', () => {
    const code = "// total\nconst total = sum(items, 0.5) + 1e3; /* done */ return new Date('x');";
    expect(of('comment', code, javascript)).toEqual(['// total', '/* done */']);
    expect(of('keyword', code, javascript)).toEqual(['const', 'return', 'new']);
    expect(of('function', code, javascript)).toEqual(['sum', 'Date']);
    expect(of('number', code, javascript)).toEqual(['0.5', '1e3']);
    expect(of('string', code, javascript)).toEqual(["'x'"]);
  });

  it('tells a regex literal from a division', () => {
    expect(of('regex', 'const r = /a+b/gi; x = a / b / c;', javascript)).toEqual(['/a+b/gi']);
    expect(of('regex', 'return /\\d+/.test(s)', javascript)).toEqual(['/\\d+/']);
  });

  it('colours the expressions inside template literals, nested braces included', () => {
    const code = '`Hi ${user.name} ${fn({ a: 1 })} done`';
    expect(of('string', code, javascript)).toEqual(['`Hi ', ' ', ' done`']);
    expect(of('function', code, javascript)).toEqual(['fn']);
    expect(of('number', code, javascript)).toEqual(['1']);
  });

  it('does not colour properties as types', () => {
    expect(of('type', 'const a: Order = x.Total;', typescript)).toEqual(['Order']);
  });

  it('knows TypeScript words that JavaScript does not', () => {
    const code = 'interface A { readonly id: string }';
    expect(of('keyword', code, typescript)).toEqual(['interface', 'readonly']);
    expect(of('type', code, typescript)).toEqual(['A', 'string']);
    expect(of('keyword', code, javascript)).toEqual([]);
  });
});

describe('css', () => {
  it('tells properties from nested selectors and colours values', () => {
    const code = '.card { color: #fff; &:hover { margin: 0 4px !important; } --gap: var(--kp-space-2); }';
    expect(of('type', code, css)).toEqual(['.card']);
    expect(of('property', code, css)).toEqual(['color', 'margin']);
    expect(of('keyword', code, css)).toEqual([':hover', '!important']);
    expect(of('number', code, css)).toEqual(['#fff', '0', '4px']);
    expect(of('variable', code, css)).toEqual(['--gap', '--kp-space-2']);
    expect(of('function', code, css)).toEqual(['var']);
  });

  it('colours at-rules', () => {
    expect(of('keyword', '@media (min-width: 600px) { a { b: c } }', css)).toEqual(['@media']);
  });
});

describe('html', () => {
  it('colours tags, attributes, values, comments and entities', () => {
    const code = '<!-- note --><div kp-field (click)="go()" hidden>A &amp; B</div>';
    expect(of('comment', code, html)).toEqual(['<!-- note -->']);
    expect(of('tag', code, html)).toEqual(['div', 'div']);
    expect(of('attribute', code, html)).toEqual(['kp-field', '(click)', 'hidden']);
    expect(of('string', code, html)).toEqual(['"go()"']);
    expect(of('constant', code, html)).toEqual(['&amp;']);
  });

  it('colours CSS in style tags and JavaScript in script tags', () => {
    const code = '<style>a { color: red }</style><script type="module">const x = 1;</script><p>const</p>';
    expect(of('property', code, html)).toEqual(['color']);
    expect(of('keyword', code, html)).toEqual(['const']);
    expect(of('tag', code, html)).toEqual(['style', 'style', 'script', 'script', 'p', 'p']);
  });
});

describe('json', () => {
  it('colours keys as properties and values by kind', () => {
    const code = '{ "id": 12, "name": "Rial", "rate": -1.5e2, "ok": true, "tags": [null] }';
    expect(of('property', code, json)).toEqual(['"id"', '"name"', '"rate"', '"ok"', '"tags"']);
    expect(of('string', code, json)).toEqual(['"Rial"']);
    expect(of('number', code, json)).toEqual(['12', '-1.5e2']);
    expect(of('constant', code, json)).toEqual(['true', 'null']);
  });
});

describe('csharp', () => {
  it('colours keywords, built-in types, types, calls and numbers', () => {
    const code = 'public sealed record Order(int Id) { public decimal Total => Lines.Sum(l => l.Amount * 1.5m); }';
    expect(of('keyword', code, csharp)).toEqual(['public', 'sealed', 'record', 'int', 'public', 'decimal']);
    expect(of('function', code, csharp)).toEqual(['Order', 'Sum']);
    expect(of('type', code, csharp)).toEqual(['Id', 'Total', 'Lines']);
    expect(of('number', code, csharp)).toEqual(['1.5m']);
  });

  it('colours every kind of string and the code inside interpolations', () => {
    const code = 'var a = $"Hi {user.Name.ToUpper()} {{x}}"; var b = @"C:\\dir"; var c = """\n raw "text"\n """;';
    expect(of('string', code, csharp)).toEqual(['$"Hi ', ' {{x}}"', '@"C:\\dir"', '"""\n raw "text"\n """']);
    expect(of('function', code, csharp)).toEqual(['ToUpper']);
  });

  it('colours preprocessor lines and comments, and leaves generics readable', () => {
    const code = '#nullable enable\n/// <summary>Doc</summary>\nvar list = new List<string>(); // done\nvar h = a#b;';
    expect(of('meta', code, csharp)).toEqual(['#nullable enable']);
    expect(of('comment', code, csharp)).toEqual(['/// <summary>Doc</summary>', '// done']);
    expect(of('function', code, csharp)).toEqual(['List']);
    expect(of('keyword', code, csharp)).toContain('string');
  });

  it('does not colour common names as contextual keywords', () => {
    expect(of('keyword', 'value = file + on;', csharp)).toEqual([]);
  });
});
