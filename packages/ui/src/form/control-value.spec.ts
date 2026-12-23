import { defineBehavior, flushBehaviors } from '@ketpsi/ui-core';
import { KpList } from '../list/list';
import { KpNumber } from '../number/number';
import { KpTriStateCheckbox } from '../tristate/tristate';
import { hasLateKpItems, readKpValue, sameKpValue, writeKpValue } from './control-value';

beforeAll(() => [KpNumber, KpList, KpTriStateCheckbox].forEach(defineBehavior));
afterEach(() => document.body.replaceChildren());

describe('control values', () => {
  it('reads and writes typed values through the components', () => {
    document.body.innerHTML = `<input id="n" kp-number group-separator=","><ul id="l" kp-list multiple><li data-value="a">A</li><li data-value="b">B</li></ul><input id="t" type="checkbox" kp-tristate>`;
    flushBehaviors();
    const [number, list, tri] = ['n', 'l', 't'].map(id => document.getElementById(id)!);
    writeKpValue(number!, 2500);
    writeKpValue(list!, ['b']);
    writeKpValue(tri!, null);
    expect((number as HTMLInputElement).value).toBe('2,500');
    expect([readKpValue(number!), readKpValue(list!), readKpValue(tri!)]).toEqual([2500, ['b'], null]);
    expect([hasLateKpItems(list!), hasLateKpItems(number!)]).toEqual([true, false]);
  });

  it('reads and writes plain inputs, checkboxes and multiple selects', () => {
    document.body.innerHTML = '<input id="a"><input id="b" type="checkbox"><select id="c" multiple><option>x</option><option>y</option></select><div id="d"></div>';
    const [text, check, select, div] = ['a', 'b', 'c', 'd'].map(id => document.getElementById(id)!);
    writeKpValue(text!, 'hello');
    writeKpValue(check!, true);
    writeKpValue(select!, ['y']);
    expect([readKpValue(text!), readKpValue(check!), readKpValue(select!)]).toEqual(['hello', true, ['y']]);
    expect(readKpValue(div!)).toBeUndefined();
  });

  it('compares arrays by item and dates by time', () => {
    expect(sameKpValue(['a', 'b'], ['a', 'b'])).toBe(true);
    expect(sameKpValue(['a'], ['a', 'b'])).toBe(false);
    expect(sameKpValue(new Date(5), new Date(5))).toBe(true);
    expect(sameKpValue(1, '1')).toBe(false);
  });
});
