import { reflectBooleanAttribute } from './reflect-attribute';

describe('reflectBooleanAttribute', () => {
  it('turns a property set before the call into the attribute, and reflects later assignments', () => {
    const list = document.createElement('ul') as HTMLUListElement & { multiple?: boolean };
    list.multiple = true; // what React does with `multiple` on any element
    const controller = new AbortController();
    reflectBooleanAttribute(list, 'multiple', controller.signal);
    expect(list.hasAttribute('multiple')).toBe(true);
    list.multiple = false;
    expect(list.hasAttribute('multiple')).toBe(false);
    list.setAttribute('multiple', '');
    expect(list.multiple).toBe(true);
    controller.abort();
    expect(Object.getOwnPropertyDescriptor(list, 'multiple')).toBeUndefined();
    expect(list.hasAttribute('multiple')).toBe(true);
  });

  it('leaves an element that already has the property natively alone', () => {
    const select = document.createElement('select');
    reflectBooleanAttribute(select, 'multiple', new AbortController().signal);
    expect(Object.getOwnPropertyDescriptor(select, 'multiple')).toBeUndefined();
  });
});
