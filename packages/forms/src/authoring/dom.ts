/**
 * Turns a `KpHtmlNode` tree into DOM, for a designer's canvas, and remembers which tree node each element came from.
 * The canvas is drawn by the real components, which add markup of their own (chevrons, messages, `data-kp-*` state), so
 * a designer never reads the canvas back: it edits the tree and draws again, and maps a click on the canvas to its
 * tree node with `nodeOf`.
 */
import { isUnsafeAttribute, isUnsafeElement } from './check';
import type { KpHtmlElement, KpHtmlNode } from './tree';

export interface KpFormDom {
  readonly fragment: DocumentFragment;
  /** The tree node a DOM node was made from. Markup a component added has none: walk up to an ancestor that has. */
  readonly nodeOf: WeakMap<Node, KpHtmlNode>;
  /** The DOM element made from a tree element. */
  readonly elementOf: WeakMap<KpHtmlElement, Element>;
}

/**
 * Makes DOM from the tree. Unsafe markup (scripts, frames, `on…` handlers, `javascript:` URLs) is left out even when
 * the tree has it, so drawing an unchecked form never runs its code; check the form to see what was left out.
 */
export function createFormDom(nodes: readonly KpHtmlNode[], document: Document = globalThis.document): KpFormDom {
  const nodeOf = new WeakMap<Node, KpHtmlNode>();
  const elementOf = new WeakMap<KpHtmlElement, Element>();
  const fragment = document.createDocumentFragment();

  const build = (children: readonly KpHtmlNode[], parent: Node) => {
    for (const node of children) {
      let made: Node;
      if (node.type === 'text') made = document.createTextNode(node.text);
      else if (node.type === 'comment') made = document.createComment(node.text);
      else {
        if (isUnsafeElement(node.tag)) continue;
        let element: Element;
        try {
          element = document.createElement(node.tag);
        } catch {
          continue;
        }
        for (const attribute of node.attributes) {
          if (isUnsafeAttribute(node.tag, attribute.name, attribute.value ?? '')) continue;
          try {
            element.setAttribute(attribute.name, attribute.value ?? '');
          } catch {
            // A name the DOM refuses; the checker reports it.
          }
        }
        build(node.children, element);
        elementOf.set(node, element);
        made = element;
      }
      nodeOf.set(made, node);
      parent.appendChild(made);
    }
  };

  build(nodes, fragment);
  return { fragment, nodeOf, elementOf };
}

/** The tree node behind a DOM node: the node itself, or its nearest ancestor that came from the tree. */
export function treeNodeAt(dom: KpFormDom, target: Node | null): KpHtmlNode | undefined {
  for (let node = target; node; node = node.parentNode) {
    const found = dom.nodeOf.get(node);
    if (found) return found;
  }
  return undefined;
}
