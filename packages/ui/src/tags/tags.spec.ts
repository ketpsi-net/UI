import { defineBehavior, en, flushBehaviors, getBehavior, getFormValue, setLocale } from '@ketpsi/ui-core';
import { fa } from '@ketpsi/ui-locale-fa';
import { KpField } from '../field/field';
import { KpTags } from './tags';

beforeAll(() => {
  defineBehavior(KpField);
  defineBehavior(KpTags);
});
beforeEach(() => setLocale(en));
afterEach(() => {
  setLocale(en);
  document.body.replaceChildren();
  flushBehaviors();
});

const tick = () => new Promise(resolve => setTimeout(resolve));

function render(attributes = '', options = '<option value="Y" selected>Y</option>') {
  document.body.innerHTML = `
    <form>
      <div kp-field>
        <label>Fare classes</label>
        <select multiple kp-tags name="fares" ${attributes}>${options}</select>
      </div>
    </form>`;
  flushBehaviors();
  const select = document.querySelector('select')!;
  const box = document.querySelector<HTMLElement>('[kp-tags-box]')!;
  const input = box.querySelector<HTMLInputElement>('[kp-tags-input]')!;
  const chips = () => [...box.querySelectorAll('[kp-tag-text]')].map(chip => chip.textContent);
  const key = (name: string) => input.dispatchEvent(new KeyboardEvent('keydown', { key: name, bubbles: true, cancelable: true }));
  const type = (text: string) => {
    input.value = text;
    input.dispatchEvent(new Event('input', { bubbles: true }));
  };
  const enter = (text: string) => {
    input.value = text;
    return key('Enter');
  };
  return { form: document.querySelector('form')!, field: document.querySelector<HTMLElement>('[kp-field]')!, select, box, input, chips, key, type, enter, tags: getBehavior(select, KpTags)! };
}

describe('kp-tags', () => {
  it('shows the selected options as chips in a box after the hidden select, with a text box', () => {
    const { select, box, input, chips } = render('placeholder="Type a class"');
    expect(select.nextElementSibling).toBe(box);
    expect(select.hasAttribute('data-kp-enhanced')).toBe(true);
    expect(chips()).toEqual(['Y']);
    expect(input.placeholder).toBe('Type a class');
    expect(input.hasAttribute('data-kp-bare')).toBe(true);
    expect(input.getAttribute('aria-label')).toBe('Fare classes, Y');
    expect(box.querySelector('[kp-tag-remove]')!.getAttribute('aria-label')).toBe('Remove Y');
  });

  it('adds on Enter and fires change; the form gets one value per tag', () => {
    const { form, select, input, chips, enter } = render();
    let changes = 0;
    select.addEventListener('change', () => changes++);
    expect(enter('  m  ')).toBe(false); // handled: Enter doesn't reach the form
    expect(chips()).toEqual(['Y', 'm']);
    expect(input.value).toBe('');
    expect(changes).toBe(1);
    expect(getFormValue(form)['fares']).toEqual(['Y', 'm']);
    expect(new FormData(form).getAll('fares')).toEqual(['Y', 'm']);
    // An empty box leaves Enter alone.
    expect(enter('')).toBe(true);
  });

  it('splits on the separator and on pasted lines, keeping the unfinished rest', () => {
    const { input, chips, type } = render('separator=","');
    type('B,C، D');
    expect(chips()).toEqual(['Y', 'B', 'C']);
    expect(input.value).toBe(' D');
    const paste = new Event('paste', { bubbles: true, cancelable: true });
    Object.defineProperty(paste, 'clipboardData', { value: { getData: () => 'E\nF\n' } });
    input.value = '';
    input.dispatchEvent(paste);
    expect(chips()).toEqual(['Y', 'B', 'C', 'E', 'F']);
    expect(input.value).toBe('');
  });

  it('refuses duplicates, applies transform and Latin digits, and lets kp-tag-add change or refuse a tag', () => {
    const { select, chips, enter, input } = render('transform="upper"');
    enter('y');
    expect(chips()).toEqual(['Y']);
    expect(input.value).toBe('');
    enter('ab۱۲');
    expect(chips()).toEqual(['Y', 'AB12']);
    select.addEventListener('kp-tag-add', event => {
      const { detail } = event as CustomEvent<{ value: string }>;
      if (detail.value === 'NO') event.preventDefault();
      detail.value = detail.value.replace(/-/g, '');
    });
    enter('no');
    expect(chips()).toEqual(['Y', 'AB12']);
    enter('c-d');
    expect(chips()).toEqual(['Y', 'AB12', 'CD']);
  });

  it('shows the pattern and max errors in the field and keeps the text', async () => {
    const { field, input, chips, enter, type } = render('pattern="[A-Z]" max="2"');
    enter('ab');
    expect(chips()).toEqual(['Y']);
    expect(input.value).toBe('ab');
    expect(field.hasAttribute('data-invalid')).toBe(true);
    expect(field.querySelector('[kp-error]')!.textContent).toBe('"ab" is not valid');
    type('B');
    expect(field.hasAttribute('data-invalid')).toBe(false);
    enter('B');
    enter('C');
    expect(chips()).toEqual(['Y', 'B']);
    expect(field.querySelector('[kp-error]')!.textContent).toBe('At most 2 items');
  });

  it('names a refused tag, not "required", in an empty required field', () => {
    const { field, chips, enter } = render('required pattern="[A-Z0-9]{6}"', '');
    enter('test');
    expect(chips()).toEqual([]);
    expect(field.querySelector('[kp-error]')!.textContent).toBe('"test" is not valid');
    enter('ABC123');
    expect(chips()).toEqual(['ABC123']);
    expect(field.hasAttribute('data-invalid')).toBe(false);
  });

  it('removes with the chip button and with two Backspaces', () => {
    const { box, chips, key, enter } = render();
    enter('A');
    enter('B');
    (box.querySelector('[kp-tag-remove]') as HTMLButtonElement).click();
    expect(chips()).toEqual(['A', 'B']);
    key('Backspace');
    expect(box.querySelector('[kp-tag][data-armed]')!.textContent).toBe('B');
    key('Backspace');
    expect(chips()).toEqual(['A']);
  });

  it('adds the typed text when leaving the box, unless add-on-blur="false"', () => {
    const { input, chips } = render();
    input.value = 'Q';
    input.dispatchEvent(new FocusEvent('blur'));
    expect(chips()).toEqual(['Y', 'Q']);
    const second = render('add-on-blur="false"');
    second.input.value = 'Q';
    second.input.dispatchEvent(new FocusEvent('blur'));
    expect(second.chips()).toEqual(['Y']);
  });

  it('follows code, required, disabled, the locale and a form reset', async () => {
    const { form, select, input, chips, tags, enter, box } = render('required');
    tags.tags = ['P', 'Y'];
    expect(chips()).toEqual(['P', 'Y']);
    expect(tags.tags).toEqual(['P', 'Y']);
    [...select.options].find(option => option.value === 'Y')!.selected = false; // from the markup
    await tick();
    expect(chips()).toEqual(['P']);
    tags.tags = [];
    expect(select.validity.valueMissing).toBe(true);
    expect(input.getAttribute('aria-required')).toBe('true');
    enter('Z');
    form.reset();
    await tick();
    expect(chips()).toEqual(['Y']);
    expect([...select.options].map(option => option.value)).toEqual(['Y']);
    select.disabled = true;
    await tick();
    expect(input.disabled).toBe(true);
    expect(box.hasAttribute('data-disabled')).toBe(true);
    setLocale(fa);
    expect(box.querySelector('[kp-tag-remove]')!.getAttribute('aria-label')).toBe('حذف Y');
    expect(input.getAttribute('aria-label')).toBe('Fare classes، Y');
  });

  it('removes its box and puts the select back when removed', () => {
    const { select } = render();
    select.removeAttribute('kp-tags');
    flushBehaviors();
    expect(document.querySelector('[kp-tags-box]')).toBeNull();
    expect(select.hasAttribute('data-kp-enhanced')).toBe(false);
  });
});
