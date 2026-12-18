import { findCatalogItem, formCatalog, type KpCatalogMatch } from './catalog';

const parse = (snippet: string) => new DOMParser().parseFromString(snippet, 'text/html').body;

const fits = (element: Element, match: KpCatalogMatch) =>
  element.tagName.toLowerCase() === match.element &&
  (!match.attribute || element.hasAttribute(match.attribute)) &&
  (!match.type || (element.getAttribute('type') ?? 'text').toLowerCase() === match.type);

const root = (html: string) => {
  const element = parse(html).firstElementChild!;
  return { tag: element.tagName.toLowerCase(), attributes: new Map([...element.attributes].map(attribute => [attribute.name, attribute.value])) };
};

describe('formCatalog', () => {
  it('has unique ids', () => {
    const ids = formCatalog.map(item => item.id);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it.each(formCatalog.map(item => [item.id, item] as const))('%s: its snippet is markup that matches the item', (_id, item) => {
    const body = parse(item.snippet);
    const first = body.firstElementChild;
    expect(first, 'the snippet has an element').not.toBeNull();
    expect(fits(first!, item.match), `${item.id}: first element is <${first!.tagName.toLowerCase()}>`).toBe(true);
    if (item.control) {
      const control = item.control;
      expect([...body.querySelectorAll('*')].some(element => fits(element, control)), `${item.id}: has its control`).toBe(true);
    }
  });

  it('gives every wrapper of a field item a label for its control', () => {
    for (const item of formCatalog.filter(entry => entry.match.attribute === 'kp-field')) {
      const body = parse(item.snippet);
      expect(body.querySelector('label[for="{id}"]'), item.id).not.toBeNull();
      expect(item.control, item.id).toBeDefined();
    }
  });

  it('gives every choice property its choices', () => {
    for (const item of formCatalog) {
      for (const property of item.properties) {
        if (property.kind === 'choice') {
          expect(property.choices?.length, `${item.id}.${property.attribute}`).toBeGreaterThan(0);
          if (property.default !== undefined) expect(property.choices, `${item.id}.${property.attribute}`).toContain(property.default);
        }
      }
    }
  });

  it('writes every property attribute in lower case', () => {
    for (const item of formCatalog) {
      for (const property of item.properties) expect(property.attribute, item.id).toBe(property.attribute.toLowerCase());
    }
  });

  it('keeps the categories in palette order', () => {
    const order = ['field', 'choice', 'layout', 'action', 'display'];
    const indexes = formCatalog.map(item => order.indexOf(item.category));
    expect(indexes.every(index => index >= 0)).toBe(true);
    expect(indexes).toEqual([...indexes].sort((a, b) => a - b));
  });
});

describe('findCatalogItem', () => {
  it('finds the most specific item', () => {
    expect(findCatalogItem(root('<input type="text" kp-number name="a">'))?.id).toBe('number');
    expect(findCatalogItem(root('<input name="a">'))?.id).toBe('text');
    expect(findCatalogItem(root('<input type="password" kp-password>'))?.id).toBe('password');
    expect(findCatalogItem(root('<select name="a"></select>'))?.id).toBe('select');
    expect(findCatalogItem(root('<select kp-lookup="x"></select>'))?.id).toBe('lookup');
    expect(findCatalogItem(root('<select multiple kp-tags></select>'))?.id).toBe('tags');
    expect(findCatalogItem(root('<textarea kp-autosize></textarea>'))?.id).toBe('textarea');
    expect(findCatalogItem(root('<input type="checkbox" kp-switch>'))?.id).toBe('switch');
    expect(findCatalogItem(root('<input type="checkbox" kp-checkbox kp-tristate>'))?.id).toBe('tristate');
    expect(findCatalogItem(root('<fieldset kp-fieldset kp-date-range></fieldset>'))?.id).toBe('date-range');
    expect(findCatalogItem(root('<div span="6"></div>'))?.id).toBe('grid-cell');
    expect(findCatalogItem(root('<progress kp-progress></progress>'))?.id).toBe('progress');
  });

  it('knows nothing of other elements', () => {
    expect(findCatalogItem(root('<section></section>'))).toBeUndefined();
  });

  it('offers grid rows and alignment on the grid and on every grid child', () => {
    const item = (id: string) => formCatalog.find(entry => entry.id === id)!;
    const attributes = (id: string) => item(id).properties.map(spec => spec.attribute);
    expect(attributes('grid')).toEqual(expect.arrayContaining(['rows', 'justify-items', 'align-items', 'span', 'row']));
    for (const id of ['text', 'number', 'radio-group', 'grid-cell', 'fieldset', 'card']) {
      expect(attributes(id)).toEqual(expect.arrayContaining(['span', 'start', 'row', 'row-span', 'justify-self', 'align-self']));
    }
    expect(attributes('text')).toContain('text-align');
    expect(item('text').properties.find(spec => spec.attribute === 'text-align')!.on ?? 'host').toBe('host');
    expect(item('fieldset').snippet).toContain('<div kp-grid>');
  });

  it('offers readonly where the runtime honors it, on the element it reads', () => {
    const where = (id: string) => {
      const spec = formCatalog.find(entry => entry.id === id)!.properties.find(item => item.attribute === 'readonly');
      return spec ? (spec.on ?? 'host') : undefined;
    };
    for (const id of ['select', 'lookup', 'tags', 'checkbox', 'switch', 'tristate', 'list', 'slider', 'otp', 'file', 'pick-list']) expect(where(id)).toBe('control');
    for (const id of ['date-range', 'radio-group', 'checkbox-group', 'segmented', 'range-slider']) expect(where(id)).toBe('host');
  });
});
