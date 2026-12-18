import { defineBehavior, flushBehaviors, getBehavior } from '@ketpsi-net/ui-core';
import { KpDesign, type KpDesignSelectDetail } from './design';

beforeAll(() => defineBehavior(KpDesign));

afterEach(() => {
  document.body.replaceChildren();
  flushBehaviors();
});

function render() {
  document.body.innerHTML = `
    <div kp-design>
      <form>
        <div kp-field><label for="a">Amount</label><input id="a" name="amount" type="number"></div>
        <input name="title" placeholder="Own placeholder">
        <textarea name="note"></textarea>
        <label><input type="checkbox" name="done"> Done</label>
        <a href="#elsewhere">Link</a>
        <button type="submit">Save</button>
      </form>
    </div>`;
  flushBehaviors();
  const surface = document.querySelector<HTMLElement>('[kp-design]')!;
  return { surface, design: getBehavior(surface, KpDesign)!, form: surface.querySelector('form')! };
}

describe('kp-design', () => {
  it('lets nothing be used: no toggling, typing, submitting or following links', () => {
    const { surface, form } = render();
    const box = surface.querySelector<HTMLInputElement>('[name="done"]')!;
    const submitted = vi.fn();
    const inner = vi.fn();
    form.addEventListener('submit', submitted);
    box.addEventListener('click', inner);

    box.click();
    surface.querySelector('label:not([for])')!.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true }));
    surface.querySelector<HTMLButtonElement>('button')!.click();
    const link = new MouseEvent('click', { bubbles: true, cancelable: true });
    surface.querySelector('a')!.dispatchEvent(link);
    const key = new KeyboardEvent('keydown', { key: 'a', bubbles: true, cancelable: true });
    surface.querySelector('[name="title"]')!.dispatchEvent(key);

    expect(box.checked).toBe(false);
    expect(inner).not.toHaveBeenCalled();
    expect(submitted).not.toHaveBeenCalled();
    expect([link.defaultPrevented, key.defaultPrevented]).toEqual([true, true]);
  });

  it('selects what is clicked or tabbed to, unless the builder cancels', () => {
    const { surface, design } = render();
    const chosen: Element[] = [];
    surface.addEventListener('kp-design-select', event => chosen.push((event as CustomEvent<KpDesignSelectDetail>).detail.element));

    const amount = surface.querySelector('#a')!;
    amount.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true }));
    expect(design.selected).toBe(amount);
    expect(amount.hasAttribute('data-kp-design-selected')).toBe(true);

    const note = surface.querySelector<HTMLTextAreaElement>('textarea')!;
    note.focus(); // Tab
    expect(design.selected).toBe(note);
    expect(amount.hasAttribute('data-kp-design-selected')).toBe(false);
    expect(chosen).toEqual([amount, note]);

    surface.addEventListener('kp-design-select', event => event.preventDefault(), { once: true });
    surface.querySelector('button')!.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true }));
    expect(design.selected).toBe(note);
  });

  it('shows samples in empty fields, keeps the form own placeholders, and removes the samples when it ends', () => {
    const { surface } = render();
    const placeholders = () => [...surface.querySelectorAll('input:not([type="checkbox"]), textarea')].map(field => field.getAttribute('placeholder'));
    expect(placeholders()).toEqual(['0', 'Own placeholder', 'Text']);

    surface.removeAttribute('kp-design');
    flushBehaviors();
    expect(placeholders()).toEqual([null, 'Own placeholder', null]);
  });
});
