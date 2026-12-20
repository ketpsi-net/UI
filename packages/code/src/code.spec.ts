import { defineBehavior, en, flushBehaviors, getBehavior, setLocale } from '@ketpsi/ui-core';
import { fa } from '@ketpsi/ui-locale-fa';
import { KpCode } from './code';
import { json } from './json';
import { defineLanguage } from './tokenizer';
import { web } from './web';

/** A stand-in for the browser's highlight registry, which jsdom lacks. */
class FakeHighlight extends Set<Range> {}
const registry = new Map<string, FakeHighlight>();

beforeAll(() => {
  defineLanguage(...web, json);
  defineBehavior(KpCode);
  vi.stubGlobal('Highlight', FakeHighlight);
  vi.stubGlobal('CSS', { highlights: registry });
});
afterAll(() => vi.unstubAllGlobals());
afterEach(() => {
  document.body.replaceChildren();
  flushBehaviors();
  setLocale(en);
});

function render(html: string) {
  document.body.innerHTML = html;
  flushBehaviors();
  const host = document.querySelector<HTMLPreElement>('pre[kp-code]')!;
  return { host, code: getBehavior(host, KpCode)! };
}

/** The highlighted texts of one token type, across the page. */
const painted = (type: string) => [...(registry.get(`kp-code-${type}`) ?? [])].map(range => range.toString());

describe('pre[kp-code]', () => {
  it('colours its code without changing the text', () => {
    const { host, code } = render('<pre kp-code language="json"><code>{ "id": 1 }</code></pre>');
    expect(code.language).toBe('json');
    expect(host.querySelector('code')!.innerHTML).toBe('{ "id": 1 }');
    expect(painted('property')).toEqual(['"id"']);
    expect(painted('number')).toEqual(['1']);
  });

  it('wraps bare text in a code element and reads the language from a language- class', () => {
    const { host, code } = render('<pre kp-code class="language-ts">let a: string;</pre>');
    expect(host.querySelector(':scope > code')!.textContent).toBe('let a: string;');
    expect(code.language).toBe('typescript');
    expect(painted('keyword')).toEqual(['let']);
  });

  it('re-colours when the text changes, and drops the old colours', async () => {
    const { host, code } = render('<pre kp-code language="json"><code>1</code></pre>');
    host.querySelector('code')!.firstChild!.textContent = 'true';
    await Promise.resolve();
    expect(painted('number')).toEqual([]);
    expect(painted('constant')).toEqual(['true']);
    code.code = '"x"';
    expect(painted('constant')).toEqual([]);
    expect(painted('string')).toEqual(['"x"']);
  });

  it('maps colours across several text nodes', () => {
    render('<pre kp-code language="json"><code>{ "a<b>b": 1</b>2 }</code></pre>');
    expect(painted('property')).toEqual(['"ab"']);
    expect(painted('number')).toEqual(['12']);
  });

  it('shows no colours for an unknown language', () => {
    const { code } = render('<pre kp-code language="cobol"><code>MOVE 1 TO X.</code></pre>');
    expect(code.language).toBe('');
    expect(code.tokens).toEqual([]);
  });

  it('numbers the lines when asked, and follows the attribute', () => {
    const { host } = render('<pre kp-code line-numbers><code>a\nb\nc\n</code></pre>');
    const gutter = host.querySelector('[kp-code-gutter]')!;
    expect(gutter.textContent).toBe('1\n2\n3');
    expect(gutter.getAttribute('aria-hidden')).toBe('true');
    host.removeAttribute('line-numbers');
    flushBehaviors();
    expect(host.querySelector('[kp-code-gutter]')).toBeNull();
  });

  it('copies the code and says so, in the page language', async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    vi.stubGlobal('navigator', { clipboard: { writeText } });
    const { host } = render('<pre kp-code><code>a = 1</code></pre>');
    const button = host.querySelector<HTMLButtonElement>('[kp-code-copy]')!;
    expect(button.getAttribute('aria-label')).toBe('Copy code');
    button.click();
    await vi.waitFor(() => expect(button.hasAttribute('data-copied')).toBe(true));
    expect(writeText).toHaveBeenCalledWith('a = 1');
    expect(host.querySelector('[kp-code-status]')!.textContent).toBe('Copied');
    setLocale(fa);
    expect(button.getAttribute('aria-label')).toBe('کپی شد');
    vi.stubGlobal('navigator', window.navigator);
  });

  it('falls back to English copy texts for a locale without them', () => {
    // A locale object as a core from before these texts hands it over.
    setLocale({ ...en, text: { ...en.text, codeCopy: undefined, codeCopied: undefined } } as unknown as typeof en);
    const { host } = render('<pre kp-code><code>a</code></pre>');
    expect(host.querySelector('[kp-code-copy]')!.getAttribute('aria-label')).toBe('Copy code');
  });

  it('selects the code when the clipboard refuses', async () => {
    vi.stubGlobal('navigator', { clipboard: { writeText: () => Promise.reject(new Error('denied')) } });
    const { host, code } = render('<pre kp-code><code>secret</code></pre>');
    await expect(code.copy()).resolves.toBe(false);
    expect(window.getSelection()!.toString()).toBe('secret');
    expect(host.querySelector('[kp-code-copy]')!.hasAttribute('data-copied')).toBe(false);
    vi.stubGlobal('navigator', window.navigator);
  });

  it('has no copy button with no-copy, and cleans up when removed', () => {
    const { host } = render('<pre kp-code no-copy language="json"><code>1</code></pre>');
    expect(host.querySelector('[kp-code-copy]')).toBeNull();
    expect(painted('number')).toEqual(['1']);
    host.removeAttribute('kp-code');
    flushBehaviors();
    expect(painted('number')).toEqual([]);
  });
});
