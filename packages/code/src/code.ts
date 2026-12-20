import { getLocale, KpBehavior, onLocaleChange } from '@ketpsi/ui-core';
import { getLanguage, tokenize, type KpLanguage, type KpToken, type KpTokenType } from './tokenizer';

const SVG = 'http://www.w3.org/2000/svg';
const COPIED_FOR = 2000;

/** One shared `Highlight` per token type, registered as `kp-code-<type>` and styled with `::highlight(kp-code-<type>)`. */
const highlights = new Map<KpTokenType, Highlight>();

function highlightsSupported(): boolean {
  return typeof CSS !== 'undefined' && 'highlights' in CSS && typeof Highlight === 'function';
}

function highlightFor(type: KpTokenType): Highlight {
  let highlight = highlights.get(type);
  if (!highlight) {
    highlight = new Highlight();
    CSS.highlights.set(`kp-code-${type}`, highlight);
    highlights.set(type, highlight);
  }
  return highlight;
}

/**
 * The copy texts of the active locale, in English when it has none: a core from before @ketpsi/ui-code, or a locale
 * written for it, lacks them.
 */
function copyTexts(): { copy: string; copied: string } {
  const text: Partial<Record<'codeCopy' | 'codeCopied', string>> = getLocale().text;
  return { copy: text.codeCopy ?? 'Copy code', copied: text.codeCopied ?? 'Copied' };
}

function icon(paths: string[]): SVGSVGElement {
  const svg = document.createElementNS(SVG, 'svg');
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('aria-hidden', 'true');
  for (const d of paths) {
    const path = document.createElementNS(SVG, 'path');
    path.setAttribute('d', d);
    svg.append(path);
  }
  return svg;
}

/**
 * `pre[kp-code]`: shows code with syntax colours, a copy button and optional line numbers. The code stays plain text in
 * its `<code>` child: colours are drawn with the CSS Custom Highlight API, so selecting, searching and copying work as
 * on any text, and a framework that binds the text keeps working. Re-colours whenever the text changes.
 */
export class KpCode extends KpBehavior<HTMLPreElement> {
  static readonly attribute = 'kp-code';
  static readonly hosts = ['pre'];
  static readonly observedAttributes = ['language', 'line-numbers', 'no-copy'];

  #code: HTMLElement | null = null;
  #gutter: HTMLElement | null = null;
  #button: HTMLButtonElement | null = null;
  #status: HTMLElement | null = null;
  #observer: MutationObserver | null = null;
  #ranges: [Highlight, Range][] = [];
  #tokens: KpToken[] = [];
  #language: KpLanguage | undefined;
  #copiedTimer: ReturnType<typeof setTimeout> | undefined;

  /** The code shown. Setting it replaces the text of the `<code>` element. */
  get code(): string {
    return this.#code?.textContent ?? '';
  }

  set code(value: string) {
    if (!this.#code) return;
    this.#code.textContent = value;
    this.#observer?.takeRecords();
    this.refresh();
  }

  /** The tokens of the code, as last coloured. Empty when no registered language matches. */
  get tokens(): readonly KpToken[] {
    return this.#tokens;
  }

  /** The name of the language used, or `''` when none matched. */
  get language(): string {
    return this.#language?.name ?? '';
  }

  override connected(): void {
    const host = this.host;
    let code = host.querySelector<HTMLElement>(':scope > code');
    if (!code) {
      code = document.createElement('code');
      code.append(...host.childNodes);
      host.append(code);
    }
    this.#code = code;
    this.#observer = new MutationObserver(() => this.refresh());
    this.#observer.observe(code, { childList: true, characterData: true, subtree: true });
    onLocaleChange(() => this.#label(), this.signal);
    this.#syncCopy();
    this.refresh();
  }

  override disconnected(): void {
    this.#observer?.disconnect();
    this.#observer = null;
    this.#clear();
    clearTimeout(this.#copiedTimer);
    this.#gutter?.remove();
    this.#button?.remove();
    this.#status?.remove();
    this.#gutter = this.#button = this.#status = null;
  }

  override attributeChanged(name: string): void {
    if (!this.#code) return;
    if (name === 'no-copy') this.#syncCopy();
    else this.refresh();
  }

  /** Reads the code again, colours it and updates the line numbers. Called by itself when the text or attributes change. */
  refresh(): void {
    const code = this.#code;
    if (!code) return;
    const text = code.textContent ?? '';
    this.#language = this.#findLanguage();
    this.#tokens = this.#language ? tokenize(text, this.#language) : [];
    this.#clear();
    if (highlightsSupported()) this.#paint(code);
    this.#syncGutter(text);
  }

  /** Copies the code to the clipboard. Resolves to false when the clipboard refused; the code is then selected instead. */
  async copy(): Promise<boolean> {
    try {
      await navigator.clipboard.writeText(this.code);
    } catch {
      if (this.#code) window.getSelection()?.selectAllChildren(this.#code);
      return false;
    }
    this.#button?.setAttribute('data-copied', '');
    if (this.#status) this.#status.textContent = copyTexts().copied;
    this.#label();
    clearTimeout(this.#copiedTimer);
    this.#copiedTimer = setTimeout(() => {
      this.#button?.removeAttribute('data-copied');
      if (this.#status) this.#status.textContent = '';
      this.#label();
    }, COPIED_FOR);
    return true;
  }

  #findLanguage(): KpLanguage | undefined {
    const named = this.host.getAttribute('language');
    if (named) return getLanguage(named);
    for (const element of [this.#code, this.host]) {
      const match = element && /(?:^|\s)(?:language|lang)-([\w#+-]+)/.exec(element.className);
      if (match) return getLanguage(match[1]!);
    }
    return undefined;
  }

  /** Maps each token onto the text nodes of `code` and adds it to its type's highlight. */
  #paint(code: HTMLElement): void {
    if (this.#tokens.length === 0) return;
    const nodes: { node: Text; start: number }[] = [];
    const walker = document.createTreeWalker(code, NodeFilter.SHOW_TEXT);
    let offset = 0;
    for (let node = walker.nextNode() as Text | null; node; node = walker.nextNode() as Text | null) {
      nodes.push({ node, start: offset });
      offset += node.data.length;
    }
    let at = 0;
    const locate = (position: number, end: boolean) => {
      while (at < nodes.length - 1 && (end ? nodes[at + 1]!.start < position : nodes[at + 1]!.start <= position)) at++;
      const entry = nodes[at]!;
      return { node: entry.node, offset: Math.min(position - entry.start, entry.node.data.length) };
    };
    if (nodes.length === 0) return;
    for (const token of this.#tokens) {
      if (token.end > offset) break;
      const start = locate(token.start, false);
      const end = locate(token.end, true);
      const range = new Range();
      range.setStart(start.node, start.offset);
      range.setEnd(end.node, end.offset);
      const highlight = highlightFor(token.type);
      highlight.add(range);
      this.#ranges.push([highlight, range]);
    }
  }

  #clear(): void {
    for (const [highlight, range] of this.#ranges) highlight.delete(range);
    this.#ranges = [];
  }

  #syncGutter(text: string): void {
    if (!this.host.hasAttribute('line-numbers')) {
      this.#gutter?.remove();
      this.#gutter = null;
      return;
    }
    if (!this.#gutter) {
      this.#gutter = document.createElement('span');
      this.#gutter.setAttribute('kp-code-gutter', '');
      this.#gutter.setAttribute('aria-hidden', 'true');
    }
    if (this.#gutter.parentNode !== this.host) this.host.insertBefore(this.#gutter, this.#code);
    let lines = text.split('\n').length;
    if (lines > 1 && text.endsWith('\n')) lines--;
    this.#gutter.textContent = Array.from({ length: lines }, (_, i) => String(i + 1)).join('\n');
  }

  #syncCopy(): void {
    if (this.host.hasAttribute('no-copy')) {
      this.#button?.remove();
      this.#status?.remove();
      this.#button = this.#status = null;
      return;
    }
    if (this.#button) return;
    const button = document.createElement('button');
    button.type = 'button';
    button.setAttribute('kp-code-copy', '');
    const copyIcon = icon(['M9 9h10v12H9z', 'M5 15H4V3h11v1']);
    copyIcon.setAttribute('data-icon', 'copy');
    const doneIcon = icon(['M5 12.5l4.5 4.5L19 7.5']);
    doneIcon.setAttribute('data-icon', 'copied');
    button.append(copyIcon, doneIcon);
    button.addEventListener('click', () => void this.copy(), { signal: this.signal });
    const status = document.createElement('span');
    status.setAttribute('kp-code-status', '');
    status.setAttribute('role', 'status');
    this.host.append(button, status);
    this.#button = button;
    this.#status = status;
    this.#label();
  }

  #label(): void {
    if (!this.#button) return;
    const text = copyTexts();
    const label = this.#button.hasAttribute('data-copied') ? text.copied : text.copy;
    this.#button.setAttribute('aria-label', label);
    this.#button.title = label;
  }
}
