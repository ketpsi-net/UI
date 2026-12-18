import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { checkFormHtml, checkFormTree, createElement, createFormDom, fillSnippet, formCatalog, getAttribute, outlineForm, parseFormHtml, setAttribute, treeNodeAt, walkElements, writeFormHtml, type KpHtmlNode } from './index';

const invoice = readFileSync(resolve('packages/forms/src/authoring/fixtures/invoice-form.html'), 'utf8');

/** The tree without positions and whitespace-only text, with text spaces collapsed: what the markup means. */
function meaning(nodes: readonly KpHtmlNode[]): unknown[] {
  return nodes
    .filter(node => node.type !== 'text' || node.text.trim())
    .map(node =>
      node.type === 'element'
        ? { tag: node.tag, attributes: node.attributes.map(({ name, value }) => [name, value]), children: meaning(node.children) }
        : node.type === 'text'
          ? node.text.replace(/\s+/g, ' ').trim()
          : `<!--${node.text}-->`,
    );
}

const codes = (source: string, options = {}) => checkFormHtml(source, options).issues.map(issue => `${issue.severity}:${issue.code}@${issue.at?.line ?? '?'}`);

describe('parseFormHtml', () => {
  it('reads elements, attributes, text and comments with their lines', () => {
    const { nodes, issues } = parseFormHtml('<form kp-form-module="a">\n  <!-- note -->\n  <input name="x" required value=\'1 &amp; 2\' />\n  <label>A &lt; B</label>\n</form>');
    expect(issues).toEqual([]);
    const form = nodes[0]!;
    expect(form.type === 'element' && form.tag).toBe('form');
    const input = [...walkElements(nodes)].find(({ element }) => element.tag === 'input')!.element;
    expect(input.attributes).toMatchObject([{ name: 'name', value: 'x' }, { name: 'required', value: null }, { name: 'value', value: '1 & 2' }]);
    expect(input.at).toMatchObject({ line: 3, column: 3 });
    expect(input.attributes[1]!.at).toMatchObject({ line: 3, column: 19 });
  });

  it('reports what it cannot read, with the line, and keeps the rest', () => {
    const { nodes, issues } = parseFormHtml('<form>\n<div>\n<span>x</div>\n<p/>\n<input a=1 a=2>\n</form>');
    expect(issues.map(issue => `${issue.code}@${issue.at!.line}:${issue.message}`)).toEqual([
      'syntax@3:<span> (line 3) is not closed before </div>',
      'syntax@4:<p /> does not close it in HTML: write <p></p>',
      'syntax@5:a is written twice on <input>',
    ]);
    expect([...walkElements(nodes)].map(({ element }) => element.tag)).toEqual(['form', 'div', 'span', 'p', 'input']);
  });

  it('keeps the text of a textarea as written', () => {
    const textarea = [...walkElements(parseFormHtml('<textarea name="n">  a <b>\n</textarea>').nodes)][0]!.element;
    expect(textarea.children).toMatchObject([{ type: 'text', text: '  a <b>\n' }]);
  });
});

describe('writeFormHtml', () => {
  it('writes the sample invoice form back with the same meaning, and is stable', () => {
    const tree = parseFormHtml(invoice).nodes;
    const written = writeFormHtml(tree);
    expect(meaning(parseFormHtml(written).nodes)).toEqual(meaning(tree));
    expect(writeFormHtml(parseFormHtml(written).nodes)).toBe(written);
  });

  it('indents blocks, keeps short content on the line, and breaks long tags one attribute per line', () => {
    const tree = parseFormHtml('<form><div kp-field><label for="a">Name &amp; title</label><input id="a" name="a" required></div></form>').nodes;
    expect(writeFormHtml(tree)).toBe('<form>\n  <div kp-field>\n    <label for="a">Name &amp; title</label>\n    <input id="a" name="a" required />\n  </div>\n</form>\n');
    expect(writeFormHtml(tree, { width: 30 })).toContain('    <input\n      id="a"\n      name="a"\n      required />');
  });

  it('writes an edited tree', () => {
    const tree = parseFormHtml('<form><input name="a"></form>').nodes;
    const input = [...walkElements(tree)][1]!.element;
    setAttribute(input, 'data-compute', 'b * 2 > 3 && c == "x"');
    (tree[0] as { children: KpHtmlNode[] }).children.push(createElement('input', { name: 'b', readonly: null }));
    expect(writeFormHtml(tree)).toBe('<form>\n  <input name="a" data-compute="b * 2 &gt; 3 &amp;&amp; c == &quot;x&quot;" />\n  <input name="b" readonly />\n</form>\n'.replace('&gt;', '>'));
  });
});

describe('checkFormHtml', () => {
  it('passes the sample invoice form', () => {
    const check = checkFormHtml(invoice, { actions: ['fillSample'], rules: ['noteForLarge'] });
    expect(check.issues).toEqual([]);
    expect(check.ok).toBe(true);
    expect(check.outline.fields.map(field => `${field.name}:${field.item ?? ''}`)).toContain('amount:number');
    expect([...check.outline.actions]).toEqual(['fillSample']);
    expect([...check.outline.rules]).toEqual(['noteForLarge']);
  });

  it('refuses code and unsafe URLs', () => {
    expect(
      codes(`<form kp-form-module="a">
<script>alert(1)</script>
<button onclick="x()">x</button>
<a href=" java\tscript:alert(1)">x</a>
<img src="data:text/html,x" alt="">
<img src="data:image/png;base64,AA" alt="">
<div style="background: url(x)"></div>
<iframe src="x"></iframe>
<my-widget></my-widget>
<form></form>
</form>`),
    ).toEqual(['error:script@2', 'error:script@3', 'error:url@4', 'error:url@5', 'error:style@7', 'error:script@8', 'error:element@9', 'error:element@10']);
  });

  it('checks formulas, assignments, URLs and the names they use', () => {
    expect(
      codes(`<form kp-form-module="a" data-load-url="/api/{query.id}" data-load-set="a = response.a; nope = 1">
<input name="a" data-compute="b +">
<input name="b" data-show-if="missing == 1" data-url="/x/{a}/{other}" data-clear-on="a, ghost">
<button type="button" data-action="kp.request, kp.fly" data-then="later" data-method="FETCH">x</button>
<input name="c" data-validate="unknownRule">
</form>`, { actions: ['soon'], rules: ['real'] }),
    ).toEqual([
      'error:expression@2',
      'error:action@4',
      'error:value@4',
      'warning:unknown-field@1',
      'warning:unknown-field@3',
      'warning:unknown-field@3',
      'warning:unknown-field@3',
      'warning:action@4',
      'warning:rule@5',
    ]);
  });

  it('reports structure: the root, ids, names, labels, unknown attributes', () => {
    expect(codes('<div></div>')).toEqual(['error:root@1']);
    expect(
      codes(`<form>
<label for="nope">x</label>
<input id="a" name="n"><input id="a" name="n">
<input type="radio" name="r"><input type="radio" name="r">
<input name="m" kp-numbr colour="red">
</form>`),
    ).toEqual(['error:duplicate-id@3', 'warning:module@1', 'warning:label-for@2', 'warning:duplicate-name@3', 'warning:attribute@5', 'warning:attribute@5']);
  });

  it('checks a tree a designer edited, without positions', () => {
    const tree = parseFormHtml('<form kp-form-module="a"><input name="a"></form>').nodes;
    setAttribute([...walkElements(tree)][1]!.element, 'onfocus', 'x()');
    const check = checkFormTree(tree);
    expect(check.ok).toBe(false);
    expect(check.issues).toEqual([{ severity: 'error', code: 'script', message: 'onfocus runs code; use data-action and the form module instead', element: [...walkElements(tree)][1]!.element, attribute: 'onfocus' }]);
    expect(outlineForm(tree).fields.map(field => field.name)).toEqual(['a']);
  });
});

describe('createFormDom', () => {
  it('draws the tree, leaves unsafe markup out, and maps DOM back to the tree', () => {
    const tree = parseFormHtml('<form><div kp-field><input name="a" onfocus="x()" required><script>x()</script></div></form>').nodes;
    const dom = createFormDom(tree);
    const host = document.createElement('div');
    host.append(dom.fragment);
    expect(host.innerHTML).toBe('<form><div kp-field=""><input name="a" required=""></div></form>');
    // Markup a component adds has no tree node: the nearest ancestor's is used.
    const added = host.querySelector('[kp-field]')!.appendChild(document.createElement('span'));
    const node = treeNodeAt(dom, added);
    expect(node?.type === 'element' && getAttribute(node, 'kp-field')).toBe('');
  });
});

describe('catalog and checker agree', () => {
  it.each(formCatalog.map(item => [item.id, item] as const))('%s: its snippet, placed in a form, passes the checker', (_, item) => {
    const form = createElement('form', { 'kp-form-module': 'test' });
    form.children = fillSnippet(item, [form], { name: 'field' });
    expect(checkFormTree([form]).issues.map(issue => `${issue.code}: ${issue.message}`)).toEqual([]);
  });

  it('makes names and ids unique against the form', () => {
    const number = formCatalog.find(item => item.id === 'number')!;
    const form = createElement('form');
    form.children = fillSnippet(number, [form], { name: 'amount', label: 'Amount' });
    const second = fillSnippet(number, [form], { name: 'amount' });
    const input = [...walkElements(second)].find(({ element }) => element.tag === 'input')!.element;
    expect([getAttribute(input, 'name'), getAttribute(input, 'id')]).toEqual(['amount2', 'field-amount2']);
  });
});
