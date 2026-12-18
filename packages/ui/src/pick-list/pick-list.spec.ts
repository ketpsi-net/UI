import { defineBehavior, en, flushBehaviors, getBehavior, getFormValue, setLocale } from '@ketpsi-net/ui-core';
import { fa } from '@ketpsi-net/ui-locale-fa';
import { KpField } from '../field/field';
import { KpPickList } from './pick-list';

beforeAll(() => {
  defineBehavior(KpField);
  defineBehavior(KpPickList);
});
beforeEach(() => setLocale(en));
afterEach(() => {
  setLocale(en);
  document.body.replaceChildren();
  flushBehaviors();
});

const tick = () => new Promise(resolve => setTimeout(resolve));

function render(attributes = '') {
  document.body.innerHTML = `
    <form>
      <div kp-field>
        <label>Roles</label>
        <select multiple kp-pick-list name="roles" ${attributes}>
          <option value="1">Admin</option>
          <option value="2" selected data-description="Reads reports">Analyst</option>
          <option value="3">Agent</option>
          <option value="4" disabled>Locked</option>
        </select>
      </div>
    </form>`;
  flushBehaviors();
  const select = document.querySelector('select')!;
  const panel = document.querySelector<HTMLElement>('[kp-pick-list-panel]')!;
  const pane = (side: 'source' | 'target') => panel.querySelector<HTMLElement>(`[kp-pick-list-pane="${side}"]`)!;
  const list = (side: 'source' | 'target') => pane(side).querySelector<HTMLUListElement>('[kp-pick-list-items]')!;
  const texts = (side: 'source' | 'target') => [...list(side).querySelectorAll<HTMLLIElement>('li[role="option"]')].filter(li => !li.hidden).map(li => li.querySelector('[kp-pick-list-text]')!.textContent);
  const item = (side: 'source' | 'target', text: string) => [...list(side).querySelectorAll<HTMLLIElement>('li[role="option"]')].find(li => li.textContent!.startsWith(text))!;
  const button = (command: string) => panel.querySelector<HTMLButtonElement>(`[kp-pick-list-command="${command}"]`)!;
  const key = (target: Element, name: string, init: KeyboardEventInit = {}) => target.dispatchEvent(new KeyboardEvent('keydown', { key: name, bubbles: true, cancelable: true, ...init }));
  return { form: document.querySelector('form')!, select, panel, pane, list, texts, item, button, key, pick: getBehavior(select, KpPickList)! };
}

describe('kp-pick-list', () => {
  it('shows the unselected options and the selected ones as two lists after the hidden select', () => {
    const { select, panel, pane, list, texts, item } = render();
    expect(select.nextElementSibling).toBe(panel);
    expect(select.hasAttribute('data-kp-enhanced')).toBe(true);
    expect(select.closest('[kp-field]')!.getAttribute('label-position')).toBe('above');
    expect(texts('source')).toEqual(['Admin', 'Agent', 'Locked']);
    expect(texts('target')).toEqual(['Analyst']);
    expect(item('target', 'Analyst').querySelector('small')!.textContent).toBe('Reads reports');
    expect(item('source', 'Admin').querySelector('small')!.hidden).toBe(true);
    expect(item('source', 'Locked').getAttribute('aria-disabled')).toBe('true');
    expect(pane('source').querySelector('[kp-pick-list-header]')!.textContent).toBe('Available');
    expect(list('target').getAttribute('role')).toBe('listbox');
    expect(list('target').getAttribute('aria-labelledby')!.split(' ')).toHaveLength(2);
  });

  it('moves picked items with the buttons and fires change; the form gets the selected values', () => {
    const { form, select, texts, item, button } = render();
    const changes: string[] = [];
    select.addEventListener('change', () => changes.push([...select.selectedOptions].map(option => option.value).join()));
    expect(button('to-target').disabled).toBe(true);
    item('source', 'Admin').click();
    item('source', 'Agent').dispatchEvent(new MouseEvent('click', { bubbles: true, ctrlKey: true }));
    expect(button('to-target').disabled).toBe(false);
    button('to-target').click();
    expect(texts('target')).toEqual(['Admin', 'Analyst', 'Agent']);
    expect(changes).toEqual(['1,2,3']);
    expect(getFormValue(form)['roles']).toEqual(['1', '2', '3']);
    // Disabled options never move.
    button('all-to-target').click();
    expect(texts('source')).toEqual(['Locked']);
    button('all-to-source').click();
    expect(texts('target')).toEqual([]);
    expect(texts('source')).toEqual(['Admin', 'Analyst', 'Agent', 'Locked']);
  });

  it('keeps the chosen order with ordered, and moves picked items up, down, to the top and bottom', () => {
    const { select, texts, item, button, list, key } = render('ordered');
    item('source', 'Agent').click();
    button('to-target').click();
    // The item clicked twice is still the one in the page when the double click arrives.
    const admin = item('source', 'Admin');
    admin.click();
    admin.click();
    admin.dispatchEvent(new MouseEvent('dblclick', { bubbles: true }));
    expect(texts('target')).toEqual(['Analyst', 'Agent', 'Admin']);
    expect([...select.selectedOptions].map(option => option.value)).toEqual(['2', '3', '1']);
    item('target', 'Admin').click();
    button('top').click();
    expect(texts('target')).toEqual(['Admin', 'Analyst', 'Agent']);
    expect(button('up').disabled).toBe(true);
    button('down').click();
    expect(texts('target')).toEqual(['Analyst', 'Admin', 'Agent']);
    key(list('target'), 'ArrowDown', { altKey: true });
    expect(texts('target')).toEqual(['Analyst', 'Agent', 'Admin']);
    // Back in the available list, options keep their first order.
    button('all-to-source').click();
    expect(texts('source')).toEqual(['Admin', 'Analyst', 'Agent', 'Locked']);
  });

  it('works from the keyboard: arrows, Shift, Space, Ctrl+A and Enter', () => {
    const { list, texts, key } = render();
    const source = list('source');
    key(source, 'ArrowDown');
    expect(source.getAttribute('aria-activedescendant')).toBe(source.querySelector('li')!.id);
    key(source, 'ArrowDown', { shiftKey: true });
    key(source, 'Enter');
    expect(texts('target')).toEqual(['Admin', 'Analyst', 'Agent']);
    const target = list('target');
    key(target, 'a', { ctrlKey: true });
    key(target, 'Enter');
    expect(texts('target')).toEqual([]);
    // The moved items stay selected in the list they went to; Space on the first one unselects it.
    key(source, 'Home');
    key(source, ' ');
    expect([...source.querySelectorAll('li[aria-selected="true"] [kp-pick-list-text]')].map(span => span.textContent)).toEqual(['Analyst', 'Agent']);
  });

  it('filters each list', () => {
    const { pane, texts } = render();
    const filter = pane('source').querySelector<HTMLInputElement>('[kp-pick-list-filter]')!;
    expect(filter.getAttribute('aria-label')).toBe('Search Available');
    filter.value = 'ag';
    filter.dispatchEvent(new Event('input', { bubbles: true }));
    expect(texts('source')).toEqual(['Agent']);
    filter.value = 'zzz';
    filter.dispatchEvent(new Event('input', { bubbles: true }));
    expect(pane('source').querySelector('[kp-pick-list-empty]')!.textContent).toBe('No results');
  });

  it('follows selection set by code, required, disabled, the locale and a form reset', async () => {
    const { form, select, panel, texts, list, button, pane } = render('required');
    select.options[0]!.selected = true;
    await tick();
    expect(texts('target')).toEqual(['Admin', 'Analyst']);
    expect(list('target').getAttribute('aria-required')).toBe('true');
    for (const option of select.options) option.selected = false;
    await tick();
    expect(select.validity.valueMissing).toBe(true);
    form.reset();
    await new Promise(resolve => setTimeout(resolve));
    expect(texts('target')).toEqual(['Analyst']);
    select.disabled = true;
    await tick();
    expect(panel.hasAttribute('data-disabled')).toBe(true);
    expect(button('all-to-target').disabled).toBe(true);
    expect(list('source').tabIndex).toBe(-1);
    setLocale(fa);
    expect(pane('target').querySelector('[kp-pick-list-header]')!.textContent).toBe('انتخاب‌شده');
  });

  it('moves dragged items between the lists and to a place in an ordered list', () => {
    const { texts, item, list } = render('ordered');
    const drag = (type: string, target: Element) => target.dispatchEvent(new Event(type, { bubbles: true, cancelable: true }));
    drag('dragstart', item('source', 'Agent'));
    drag('dragover', list('target'));
    drag('drop', item('target', 'Analyst'));
    expect(texts('target')).toEqual(['Agent', 'Analyst']);
    drag('dragstart', item('target', 'Analyst'));
    drag('drop', list('source'));
    expect(texts('target')).toEqual(['Agent']);
  });

  it('removes its lists and puts the select back when removed', () => {
    const { select } = render();
    select.removeAttribute('kp-pick-list');
    flushBehaviors();
    expect(document.querySelector('[kp-pick-list-panel]')).toBeNull();
    expect(select.hasAttribute('data-kp-enhanced')).toBe(false);
    expect(select.closest('[kp-field]')!.hasAttribute('label-position')).toBe(false);
  });
});
