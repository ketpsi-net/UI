/**
 * Writes a `KpHtmlNode` tree back as tidy HTML: one element per line, indented, attributes in their order, and a line
 * per attribute when a tag would be too long. Text inside labels, buttons and other short elements stays on the
 * element's line. Reading what it writes gives a tree with the same meaning (spaces in text collapse, whitespace between
 * elements goes), and writing that again gives the same text, so a designer and a person editing the file can take
 * turns.
 */
import { RAW_TEXT_ELEMENTS, VOID_ELEMENTS, type KpHtmlAttribute, type KpHtmlElement, type KpHtmlNode } from './tree';

export interface KpWriteOptions {
  /** One level of indentation. Default two spaces. */
  readonly indent?: string;
  /** A start tag longer than this puts each attribute on its own line. Default 120. */
  readonly width?: number;
  /** End of line. Default `\n`. */
  readonly newline?: string;
}

/** Elements whose text is shown as it is written, spaces and line breaks included. */
const PREFORMATTED: ReadonlySet<string> = new Set(['pre', 'textarea']);

/** Elements that sit inside a line of text, so text around them keeps its spaces. */
const INLINE: ReadonlySet<string> = new Set(['a', 'abbr', 'b', 'bdi', 'bdo', 'br', 'code', 'em', 'i', 'kbd', 'mark', 'q', 's', 'small', 'span', 'strong', 'sub', 'sup', 'time', 'u', 'wbr']);

const escapeText = (text: string) => text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/ /g, '&nbsp;');
const escapeAttribute = (text: string) => text.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/ /g, '&nbsp;');

function attributeText(attribute: KpHtmlAttribute): string {
  return attribute.value === null ? attribute.name : `${attribute.name}="${escapeAttribute(attribute.value)}"`;
}

/** Whether a node's content is written on its own line: only text and inline elements inside. */
function isInlineContent(nodes: readonly KpHtmlNode[]): boolean {
  return nodes.every(node => node.type === 'text' || (node.type === 'element' && INLINE.has(node.tag) && isInlineContent(node.children)));
}

const collapse = (text: string) => text.replace(/\s+/g, ' ');

export function writeFormHtml(nodes: readonly KpHtmlNode[], options: KpWriteOptions = {}): string {
  const indent = options.indent ?? '  ';
  const width = options.width ?? 120;
  const newline = options.newline ?? '\n';
  const lines: string[] = [];

  const startTag = (element: KpHtmlElement, depth: number, closing: string): string[] => {
    const pad = indent.repeat(depth);
    const attributes = element.attributes.map(attributeText);
    const close = VOID_ELEMENTS.has(element.tag) ? ' />' : '>';
    const oneLine = `${pad}<${element.tag}${attributes.map(text => ` ${text}`).join('')}${close}`;
    if (oneLine.length + closing.length <= width || attributes.length <= 1) return [oneLine];
    return [`${pad}<${element.tag}`, ...attributes.map((text, index) => `${pad}${indent}${text}${index === attributes.length - 1 ? close : ''}`)];
  };

  /** Inline content as one string: text with its spaces collapsed, inline elements written in place. */
  const inline = (nodes: readonly KpHtmlNode[]): string =>
    nodes
      .map(node => {
        if (node.type === 'text') return escapeText(collapse(node.text));
        if (node.type === 'comment') return '';
        const attributes = node.attributes.map(attribute => ` ${attributeText(attribute)}`).join('');
        return VOID_ELEMENTS.has(node.tag) ? `<${node.tag}${attributes} />` : `<${node.tag}${attributes}>${inline(node.children)}</${node.tag}>`;
      })
      .join('');

  const block = (nodes: readonly KpHtmlNode[], depth: number) => {
    const pad = indent.repeat(depth);
    for (const node of nodes) {
      if (node.type === 'text') {
        const text = collapse(node.text).trim();
        if (text) lines.push(pad + escapeText(text));
        continue;
      }
      if (node.type === 'comment') {
        lines.push(`${pad}<!--${node.text}-->`);
        continue;
      }
      if (VOID_ELEMENTS.has(node.tag)) {
        lines.push(...startTag(node, depth, ''));
        continue;
      }
      const end = `</${node.tag}>`;
      if (RAW_TEXT_ELEMENTS.has(node.tag) || PREFORMATTED.has(node.tag)) {
        // Written exactly as it is: spaces and line breaks are part of the value.
        const content = node.children.map(child => (child.type === 'text' ? (node.tag === 'script' || node.tag === 'style' ? child.text : escapeText(child.text)) : '')).join('');
        const tag = startTag(node, depth, content + end);
        tag[tag.length - 1] += content + end;
        lines.push(...tag);
        continue;
      }
      if (isInlineContent(node.children)) {
        const content = inline(node.children).trim();
        const tag = startTag(node, depth, content + end);
        tag[tag.length - 1] += content + end;
        lines.push(...tag);
        continue;
      }
      lines.push(...startTag(node, depth, ''));
      block(node.children, depth + 1);
      lines.push(pad + end);
    }
  };

  block(nodes, 0);
  return lines.join(newline) + newline;
}
