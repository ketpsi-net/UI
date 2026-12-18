import { describe, expect, it } from 'vitest';
import { compileExpression, expressionFunctions, KpExpressionError } from '../expression';
import {
  checkFormHtml,
  checkFormTree,
  createElement,
  describeElement,
  duplicateNode,
  getAttribute,
  insertNodes,
  mountForm,
  moveNode,
  parseFormHtml,
  removeNode,
  setAttribute,
  setGridSpan,
  unwrapNode,
  walkElements,
  writeFormHtml,
  type KpHtmlElement,
  type KpHtmlNode,
} from './index';

const tree = (html: string) => parseFormHtml(html).nodes;
const find = (nodes: KpHtmlNode[], test: (element: KpHtmlElement) => boolean) => [...walkElements(nodes)].find(({ element }) => test(element))!.element;
const byName = (nodes: KpHtmlNode[], name: string) => find(nodes, element => getAttribute(element, 'name') === name);
const compact = (nodes: KpHtmlNode[]) => writeFormHtml(nodes, { width: 1000 }).replace(/\n\s*/g, '');

describe('issues point at what they are about', () => {
  it('carry the element, the attribute and, for a formula, the range to underline', () => {
    const check = checkFormHtml('<form kp-form-module="a">\n<input name="a" data-compute="round(b, ) * 2">\n<input name="b" data-url="/x/{a +}" onclick="x()">\n</form>');
    const [compute, url, script] = check.issues;
    expect(compute).toMatchObject({ code: 'expression', attribute: 'data-compute', range: { start: 9, end: 10 } });
    expect(compute!.element).toBe(byName(check.nodes, 'a'));
    expect(script).toMatchObject({ code: 'script', attribute: 'onclick' });
    // The formula inside "{…}" starts at 4 of the URL; its error ("a +" ends early) is just after it.
    expect(url).toMatchObject({ code: 'expression', attribute: 'data-url', range: { start: 7, end: 8 } });
    expect(url!.element).toBe(byName(check.nodes, 'b'));
  });

  it('find elements a designer added, which have no line', () => {
    const nodes = tree('<form kp-form-module="a"></form>');
    const added = createElement('input', { name: 'x', 'data-show-if': 'nope ==' });
    insertNodes(nodes, nodes[0]!, 'last', [added]);
    const [issue] = checkFormTree(nodes).issues;
    expect(issue).toMatchObject({ code: 'expression', element: added, attribute: 'data-show-if' });
    expect(issue!.at).toBeUndefined();
  });
});

describe('describeElement', () => {
  const nodes = tree(`<form kp-form-module="a">
<div kp-grid>
  <div kp-field span="6"><label for="f-amount">Amount</label><input id="f-amount" kp-number name="amount" min="0"></div>
  <div kp-field><label for="f-cur">Currency</label><select id="f-cur" name="currency"><option>IRR</option></select></div>
  <label><input type="checkbox" kp-switch name="active"> Active</label>
  <button kp-button type="submit">Save</button>
  <section><p>Note</p></section>
</div>
</form>`);

  it('selects a whole field from its label, its control or an option', () => {
    const wrapper = find(nodes, element => getAttribute(element, 'kp-field') !== null);
    for (const clicked of [find(nodes, element => element.tag === 'label'), byName(nodes, 'amount'), wrapper]) {
      const description = describeElement(nodes, clicked);
      expect(description.item?.id).toBe('number');
      expect(description.root).toBe(wrapper);
      expect(description.control).toBe(byName(nodes, 'amount'));
    }
    expect(describeElement(nodes, find(nodes, element => element.tag === 'option')).item?.id).toBe('select');
  });

  it("splits the settings between the wrapper and the control", () => {
    const description = describeElement(nodes, byName(nodes, 'amount'));
    const root = description.rootProperties.map(spec => spec.attribute);
    const control = description.controlProperties.map(spec => spec.attribute);
    expect(root).toEqual(expect.arrayContaining(['span', 'data-show-if', 'data-enable-if']));
    expect(control).toEqual(expect.arrayContaining(['min', 'required', 'data-compute', 'data-action']));
    expect(root).not.toContain('min');
    expect(control).not.toContain('span');
  });

  it('knows a switch inside its label, a button, the form, and plain sections', () => {
    const toggle = describeElement(nodes, byName(nodes, 'active'));
    expect([toggle.item?.id, toggle.root.tag]).toEqual(['switch', 'label']);
    const button = describeElement(nodes, find(nodes, element => element.tag === 'button'));
    expect(button.item?.id).toBe('button');
    expect(button.rootProperties.map(spec => spec.attribute)).toEqual(expect.arrayContaining(['variant', 'data-action', 'data-url']));
    expect(describeElement(nodes, nodes[0] as KpHtmlElement).rootProperties.map(spec => spec.attribute)).toContain('data-submit-url');
    const section = describeElement(nodes, find(nodes, element => element.tag === 'section'));
    expect(section.item).toBeUndefined();
    expect(section.rootProperties.map(spec => spec.attribute)).toEqual(['data-show-if', 'data-enable-if']);
  });
});

describe('editing the tree', () => {
  it('inserts, moves, removes and unwraps', () => {
    const nodes = tree('<form><div id="a"></div><div id="b"><span id="c"></span></div></form>');
    const [a, b, c] = ['a', 'b', 'c'].map(id => find(nodes, element => getAttribute(element, 'id') === id));
    insertNodes(nodes, a!, 'first', [createElement('i')]);
    expect(moveNode(nodes, c!, a!, 'before')).toBe(true);
    expect(moveNode(nodes, a!, a!.children[0]!, 'after')).toBe(false); // not into itself
    expect(moveNode(nodes, a!, createElement('p'), 'after')).toBe(false); // a target outside the tree: nothing is lost
    expect(compact(nodes)).toBe('<form><span id="c"></span><div id="a"><i></i></div><div id="b"></div></form>');
    unwrapNode(nodes, a!);
    removeNode(nodes, b!);
    expect(compact(nodes)).toBe('<form><span id="c"></span><i></i></form>');
  });

  it('sets grid spans: on a kp-field, on an existing cell, or in a new cell', () => {
    const nodes = tree('<form><div kp-grid><div kp-field><input name="a"></div><div span="4"><button>x</button></div><p>text</p></div></form>');
    setGridSpan(nodes, find(nodes, element => getAttribute(element, 'kp-field') !== null), { span: '12', 'span-md': '6' });
    setGridSpan(nodes, find(nodes, element => element.tag === 'button'), { span: '6', 'span-md': '3' });
    const cell = setGridSpan(nodes, find(nodes, element => element.tag === 'p'), { span: '12' });
    expect(cell.tag).toBe('div');
    expect(compact(nodes)).toBe(
      '<form><div kp-grid><div kp-field span="12" span-md="6"><input name="a" /></div><div span="6" span-md="3"><button>x</button></div><div span="12"><p>text</p></div></div></form>',
    );
    setGridSpan(nodes, cell, { 'span-md': '' });
    expect(getAttribute(cell, 'span')).toBe('12');
  });

  it('duplicates a field with new names and ids, and the label follows', () => {
    const nodes = tree('<form><div kp-field><label for="f-a">A</label><input id="f-a" name="a" aria-describedby="f-a hint"></div></form>');
    const field = find(nodes, element => getAttribute(element, 'kp-field') !== null);
    const copy = duplicateNode(nodes, field);
    expect(compact([copy])).toBe('<div kp-field><label for="f-a2">A</label><input id="f-a2" name="a2" aria-describedby="f-a2 hint" /></div>');
    expect(checkFormTree([createElement('form', { 'kp-form-module': 'x' }, nodes[0]!.type === 'element' ? nodes[0]!.children : [])]).issues).toEqual([]);
  });
});

describe('expression support for editors', () => {
  it('lists every function the language has', () => {
    for (const { name } of expressionFunctions) expect(() => compileExpression(`${name}(1)`)).not.toThrow();
    expect(() => compileExpression('nope(1)')).toThrow(KpExpressionError);
  });

  it('gives the reason and the place apart', () => {
    try {
      compileExpression('1 + nope(2)');
      expect.unreachable();
    } catch (error) {
      expect(error).toMatchObject({ reason: 'Unknown function "nope"', at: 4, source: '1 + nope(2)' });
    }
  });
});

describe('mountForm', () => {
  const html = '<form kp-form-module="a" data-submit-url="/api/invoices"><input name="a" data-url="/api/rates/{a}"></form>';

  it('shows a form that passes, through the safe DOM', () => {
    const host = document.createElement('div');
    const result = mountForm(host, html, { urls: ['/api/'] });
    expect(result.ok).toBe(true);
    expect(result.form).toBe(host.querySelector('form'));
    expect(host.querySelector('input')?.getAttribute('data-url')).toBe('/api/rates/{a}');
  });

  it('refuses a form that calls other addresses, and leaves the host alone', () => {
    const host = document.createElement('div');
    host.textContent = 'before';
    for (const url of ['https://evil.example/collect', '//evil.example/x', '/apix', '/other']) {
      const result = mountForm(host, html.replace('/api/invoices', url), { urls: ['/api'] });
      expect(result.ok, url).toBe(false);
      expect(result.issues[0]).toMatchObject({ code: 'url-not-allowed', attribute: 'data-submit-url' });
    }
    expect(host.textContent).toBe('before');
    const pattern = /^https:\/\/api\.example\.com\//g;
    for (let time = 0; time < 2; time++) expect(mountForm(host, html.replace('/api/invoices', 'https://api.example.com/v1/x'), { urls: [pattern, '/api'] }).ok).toBe(true);
  });

  it('refuses warnings too when strict', () => {
    const host = document.createElement('div');
    const result = mountForm(host, html.replace('{a}', '{ghost}'), { strict: true });
    expect(result.ok).toBe(false);
    expect(result.form).toBeUndefined();
    expect(result.issues.map(issue => issue.code)).toEqual(['unknown-field']);
  });

  it('a designer can mark the form element itself', () => {
    const nodes = tree(html);
    setAttribute(nodes[0] as KpHtmlElement, 'data-load-url', '/api/invoices/{query.id}');
    expect(checkFormTree(nodes, { urls: ['/api/'] }).ok).toBe(true);
  });
});
