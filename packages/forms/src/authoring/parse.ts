/**
 * Reads a form's HTML into a `KpHtmlNode` tree with line numbers, without a DOM. It is stricter than a browser on
 * purpose: a form is a small, known kind of file, so every element must be closed and nothing is guessed. What it
 * cannot read is reported as an issue with its line, and the rest is still returned.
 */
import type { KpFormIssue } from './issues';
import { RAW_TEXT_ELEMENTS, VOID_ELEMENTS, type KpHtmlAttribute, type KpHtmlElement, type KpHtmlNode, type KpSourcePosition } from './tree';

export interface KpParseResult {
  readonly nodes: KpHtmlNode[];
  /** Syntax problems; an empty list means the markup was read as written. */
  readonly issues: KpFormIssue[];
}

const NAMED_ENTITIES: Record<string, string> = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', zwnj: '‌', zwj: '‍', lrm: '‎', rlm: '‏' };

/** Decodes character references: the common named ones and all numeric ones. Unknown names stay as written. */
export function decodeEntities(text: string): string {
  return text.replace(/&(#x[0-9a-f]+|#[0-9]+|[a-z]+);/gi, (match, body: string) => {
    if (body[0] === '#') {
      const code = body[1] === 'x' || body[1] === 'X' ? parseInt(body.slice(2), 16) : parseInt(body.slice(1), 10);
      return code > 0 && code <= 0x10ffff ? String.fromCodePoint(code) : match;
    }
    return NAMED_ENTITIES[body.toLowerCase()] ?? match;
  });
}

export function parseFormHtml(source: string): KpParseResult {
  const issues: KpFormIssue[] = [];
  const lineStarts = [0];
  for (let index = 0; index < source.length; index++) if (source[index] === '\n') lineStarts.push(index + 1);
  const position = (offset: number): KpSourcePosition => {
    let low = 0;
    let high = lineStarts.length - 1;
    while (low < high) {
      const middle = (low + high + 1) >> 1;
      if (lineStarts[middle]! <= offset) low = middle;
      else high = middle - 1;
    }
    return { line: low + 1, column: offset - lineStarts[low]! + 1, offset };
  };
  const report = (offset: number, code: string, message: string) => issues.push({ severity: 'error', code, message, at: position(offset) });

  const root: KpHtmlNode[] = [];
  const stack: KpHtmlElement[] = [];
  const children = () => (stack.length ? stack[stack.length - 1]!.children : root);
  let index = 0;

  const addText = (start: number, end: number) => {
    if (end > start) children().push({ type: 'text', text: decodeEntities(source.slice(start, end)), at: position(start) });
  };

  while (index < source.length) {
    const open = source.indexOf('<', index);
    if (open < 0) {
      addText(index, source.length);
      break;
    }
    addText(index, open);

    if (source.startsWith('<!--', open)) {
      const close = source.indexOf('-->', open + 4);
      if (close < 0) {
        report(open, 'syntax', 'A comment is not closed with -->');
        break;
      }
      children().push({ type: 'comment', text: source.slice(open + 4, close), at: position(open) });
      index = close + 3;
      continue;
    }

    if (source[open + 1] === '!' || source[open + 1] === '?') {
      // <!DOCTYPE>, <![CDATA[, <?xml: not part of a form file.
      const close = source.indexOf('>', open);
      report(open, 'syntax', `"${source.slice(open, Math.min(close < 0 ? source.length : close + 1, open + 20))}" is not allowed in a form`);
      index = close < 0 ? source.length : close + 1;
      continue;
    }

    if (source[open + 1] === '/') {
      const match = /^<\/([a-zA-Z][a-zA-Z0-9-]*)\s*>/.exec(source.slice(open));
      if (!match) {
        report(open, 'syntax', 'A closing tag is not written as </name>');
        index = open + 2;
        continue;
      }
      const tag = match[1]!.toLowerCase();
      const at = stack.map(element => element.tag).lastIndexOf(tag);
      if (at < 0) report(open, 'syntax', `</${tag}> closes nothing: there is no open <${tag}>`);
      else {
        for (let inner = stack.length - 1; inner > at; inner--) report(open, 'syntax', `<${stack[inner]!.tag}> (line ${stack[inner]!.at!.line}) is not closed before </${tag}>`);
        stack.length = at;
      }
      index = open + match[0].length;
      continue;
    }

    const name = /^<([a-zA-Z][a-zA-Z0-9-]*)/.exec(source.slice(open));
    if (!name) {
      // A lone "<" in text: a browser keeps it as text, but it is almost always a mistake in a form.
      report(open, 'syntax', 'A "<" in text must be written &lt;');
      addText(open, open + 1);
      index = open + 1;
      continue;
    }
    const element: KpHtmlElement = { type: 'element', tag: name[1]!.toLowerCase(), attributes: [], children: [], at: position(open) };
    index = open + name[0].length;

    // Attributes, up to ">" or "/>".
    let selfClosed = false;
    for (;;) {
      while (index < source.length && /\s/.test(source[index]!)) index++;
      if (index >= source.length) {
        report(open, 'syntax', `<${element.tag}> is not finished with >`);
        break;
      }
      if (source[index] === '>') {
        index++;
        break;
      }
      if (source.startsWith('/>', index)) {
        selfClosed = true;
        index += 2;
        break;
      }
      const attributeName = /^[^\s"'>/=]+/.exec(source.slice(index));
      if (!attributeName) {
        report(index, 'syntax', `Unexpected "${source[index]}" in <${element.tag}>`);
        index++;
        continue;
      }
      const attribute: KpHtmlAttribute = { name: attributeName[0].toLowerCase(), value: null, at: position(index) };
      index += attributeName[0].length;
      let look = index;
      while (look < source.length && /\s/.test(source[look]!)) look++;
      if (source[look] === '=') {
        look++;
        while (look < source.length && /\s/.test(source[look]!)) look++;
        const quote = source[look];
        if (quote === '"' || quote === "'") {
          const end = source.indexOf(quote, look + 1);
          if (end < 0) {
            report(look, 'syntax', `The value of ${attribute.name} is not closed with ${quote}`);
            attribute.value = decodeEntities(source.slice(look + 1));
            index = source.length;
          } else {
            attribute.value = decodeEntities(source.slice(look + 1, end));
            index = end + 1;
          }
        } else {
          const bare = /^[^\s>]*/.exec(source.slice(look))![0];
          attribute.value = decodeEntities(bare.endsWith('/') && source[look + bare.length] === '>' ? bare.slice(0, -1) : bare);
          index = look + (bare.endsWith('/') && source[look + bare.length] === '>' ? bare.length - 1 : bare.length);
        }
      }
      if (element.attributes.some(item => item.name === attribute.name)) report(attribute.at!.offset, 'syntax', `${attribute.name} is written twice on <${element.tag}>`);
      else element.attributes.push(attribute);
    }

    children().push(element);
    if (VOID_ELEMENTS.has(element.tag)) continue;
    if (selfClosed) {
      // A browser ignores "/>" on a non-void element and leaves it open; reading it as closed would differ from the page.
      report(open, 'syntax', `<${element.tag} /> does not close it in HTML: write <${element.tag}></${element.tag}>`);
      continue;
    }
    if (RAW_TEXT_ELEMENTS.has(element.tag)) {
      const close = source.toLowerCase().indexOf(`</${element.tag}`, index);
      const end = close < 0 ? source.length : close;
      if (close < 0) report(open, 'syntax', `<${element.tag}> is not closed`);
      if (end > index) element.children.push({ type: 'text', text: element.tag === 'textarea' || element.tag === 'title' ? decodeEntities(source.slice(index, end)) : source.slice(index, end), at: position(index) });
      const closeEnd = close < 0 ? source.length : source.indexOf('>', close);
      index = closeEnd < 0 ? source.length : closeEnd + 1;
      continue;
    }
    stack.push(element);
  }

  for (const element of stack.reverse()) report(element.at!.offset, 'syntax', `<${element.tag}> is not closed`);
  return { nodes: root, issues };
}
