import { defineBehavior, flushBehaviors, getBehavior, getFormValue } from '@ketpsi/ui-core';
import { afterEach, beforeAll, describe, expect, it } from 'vitest';
import { KpTriStateCheckbox } from './tristate';

beforeAll(() => defineBehavior(KpTriStateCheckbox));
afterEach(() => {
  document.body.replaceChildren();
  flushBehaviors();
});

const settle = () => new Promise(resolve => setTimeout(resolve));

/** The form's data as a browser builds it: jsdom doesn't fire `formdata`, so it is fired here. */
function entries(form: HTMLFormElement): [string, FormDataEntryValue][] {
  const formData = new FormData(form);
  form.dispatchEvent(Object.assign(new Event('formdata'), { formData }));
  return [...formData];
}

function render(attributes = '') {
  document.body.innerHTML = `<form><label><input type="checkbox" kp-tristate name="hasChange" ${attributes}> Has changes</label></form>`;
  flushBehaviors();
  const box = document.querySelector('input')!;
  return { form: document.querySelector('form')!, box, tri: getBehavior(box, KpTriStateCheckbox)! };
}

describe('kp-tristate', () => {
  it('starts at either and cycles either → yes → no → either on click', () => {
    const { box, tri } = render();
    expect(tri.state).toBeNull();
    expect(box.indeterminate).toBe(true);
    const states: unknown[] = [];
    box.addEventListener('change', () => states.push(tri.state));
    box.click();
    expect([tri.state, box.checked, box.indeterminate]).toEqual([true, true, false]);
    box.click();
    expect([tri.state, box.checked, box.indeterminate]).toEqual([false, false, false]);
    box.click();
    expect([tri.state, box.checked, box.indeterminate]).toEqual([null, false, true]);
    expect(states).toEqual([true, false, null]);
  });

  it('gives the form true, false or nothing', () => {
    const { form, tri } = render();
    expect(entries(form)).toEqual([]);
    tri.state = true;
    expect(entries(form)).toEqual([['hasChange', 'true']]);
    tri.state = false;
    expect(entries(form)).toEqual([['hasChange', 'false']]);
  });

  it('gives getFormValue true, false or null for either', () => {
    const { form, tri } = render();
    expect(getFormValue(form)).toEqual({ hasChange: null });
    tri.state = true;
    expect(getFormValue(form)).toEqual({ hasChange: true });
    tri.state = false;
    expect(getFormValue(form)).toEqual({ hasChange: false });
  });

  it('starts from checked or the state attribute, follows it, and goes back on reset', async () => {
    expect(render('checked').tri.state).toBe(true);
    const { form, box, tri } = render('state="false"');
    expect(tri.state).toBe(false);
    box.setAttribute('state', 'true');
    await settle();
    expect(tri.state).toBe(true);
    box.click();
    form.reset();
    await settle();
    expect(tri.state).toBe(false);
  });

  it('keeps its own value and cleans up', () => {
    const { form, box, tri } = render('value="yes"');
    tri.state = true;
    expect(entries(form)).toEqual([['hasChange', 'yes']]);
    const plain = render().box;
    plain.removeAttribute('kp-tristate');
    flushBehaviors();
    expect(plain.indeterminate).toBe(false);
    expect(plain.hasAttribute('value')).toBe(false);
    expect(box.isConnected).toBe(false);
  });
});
