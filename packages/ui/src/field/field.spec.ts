import { defineBehavior, en, flushBehaviors, getBehavior, getFormValue, setLocale } from '@ketpsi/ui-core';
import { fa } from '@ketpsi/ui-locale-fa';
import { KpRating } from '../rating/rating';
import { KpField } from './field';

beforeAll(() => defineBehavior(KpField));
afterEach(() => {
  vi.useRealTimers();
  setLocale(en);
  document.body.replaceChildren();
  flushBehaviors();
});

function render(html: string) {
  document.body.innerHTML = html;
  flushBehaviors();
  const host = document.querySelector<HTMLElement>('[kp-field]')!;
  return {
    host,
    field: getBehavior(host, KpField)!,
    input: host.querySelector('input')!,
    error: () => host.querySelector<HTMLElement>('[kp-error]')!,
  };
}

describe('kp-field', () => {
  describe('hint bubble', () => {
    const open = (hint: HTMLElement) => !hint.hidden;

    it('shows the hint above the control while it has focus, and keeps it as the description', () => {
      const { host, input } = render(`
        <div kp-field>
          <label>Code</label>
          <input name="code">
          <small kp-hint>Digits only</small>
        </div>`);
      const hint = host.querySelector<HTMLElement>('[kp-hint]')!;
      expect(host.hasAttribute('data-hint-bubble')).toBe(true);
      expect(hint.getAttribute('popover')).toBe('manual');
      expect(input.getAttribute('aria-describedby')).toContain(hint.id);
      expect(open(hint)).toBe(false);

      input.dispatchEvent(new FocusEvent('focusin', { bubbles: true }));
      expect(open(hint)).toBe(true);
      expect(['top', 'bottom']).toContain(hint.dataset['placement']);

      input.dispatchEvent(new FocusEvent('focusout', { bubbles: true }));
      expect(open(hint)).toBe(false);
    });

    it('shows on mouse hover after a short delay and hides when the pointer leaves', () => {
      vi.useFakeTimers();
      const { host } = render('<div kp-field><label>Code</label><input name="code"><small kp-hint>Digits</small></div>');
      const hint = host.querySelector<HTMLElement>('[kp-hint]')!;
      host.dispatchEvent(new PointerEvent('pointerenter', { pointerType: 'mouse' }));
      expect(open(hint)).toBe(false);
      vi.advanceTimersByTime(300);
      expect(open(hint)).toBe(true);
      host.dispatchEvent(new PointerEvent('pointerleave', { pointerType: 'mouse' }));
      expect(open(hint)).toBe(false);
      vi.useRealTimers();
    });

    it('keeps the hint as a line with hint-display="inline" on the field or around it, and restores it on disconnect', () => {
      render('<form hint-display="inline"><div kp-field><label>Code</label><input name="code"><small kp-hint>Digits</small></div></form>');
      expect(document.querySelector('[kp-hint]')!.hasAttribute('popover')).toBe(false);
      expect(document.querySelector('[kp-field]')!.hasAttribute('data-hint-bubble')).toBe(false);

      document.body.innerHTML = '<div kp-field><label>Code</label><input name="code"><small kp-hint>Digits</small></div>';
      flushBehaviors();
      const field = document.querySelector('[kp-field]')!;
      expect(field.querySelector('[kp-hint]')!.hasAttribute('popover')).toBe(true);
      field.removeAttribute('kp-field');
      flushBehaviors();
      expect(field.querySelector('[kp-hint]')!.hasAttribute('popover')).toBe(false);
      expect(field.hasAttribute('data-hint-bubble')).toBe(false);
    });
  });

  describe('error bubble', () => {
    const open = (message: HTMLElement) => !message.hidden;

    it('keeps the error up while it is there, over the hint, and shows the hint again once the value is valid', () => {
      const { host, input, field, error } = render(`
        <div kp-field>
          <label>Code</label>
          <input name="code" required>
          <small kp-hint>Digits only</small>
        </div>`);
      const hint = host.querySelector<HTMLElement>('[kp-hint]')!;
      expect(host.hasAttribute('data-error-bubble')).toBe(true);
      expect(error().getAttribute('popover')).toBe('manual');
      expect(open(error())).toBe(false);

      field.validate();
      expect(error().textContent).toBe(en.text.required);
      expect(open(error())).toBe(true); // no hover or focus needed

      input.dispatchEvent(new FocusEvent('focusin', { bubbles: true }));
      expect(open(error())).toBe(true);
      expect(open(hint)).toBe(false);

      input.value = '12';
      input.dispatchEvent(new Event('input', { bubbles: true }));
      expect(open(error())).toBe(false);
      expect(open(hint)).toBe(true);

      input.dispatchEvent(new FocusEvent('focusout', { bubbles: true }));
      expect(open(hint)).toBe(false);
    });

    it('hides an error bubble that would cover another, giving way to the field the user is at', () => {
      document.body.innerHTML = `
        <div kp-field><label>A</label><input name="a" required></div>
        <div kp-field><label>B</label><input name="b" required></div>`;
      flushBehaviors();
      // No layout in jsdom: make every bubble take the same place, as when one flips onto the next field's.
      const rect = vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(function (this: HTMLElement) {
        return this.hasAttribute('kp-error') ? new DOMRect(10, 10, 120, 24) : new DOMRect(0, 0, 0, 0);
      });
      const [a, b] = [...document.querySelectorAll<HTMLElement>('[kp-field]')].map(host => ({
        field: getBehavior(host, KpField)!,
        input: host.querySelector('input')!,
        error: host.querySelector<HTMLElement>('[kp-error]')!,
      }));
      a!.field.validate();
      b!.field.validate();
      expect([a!.error.hasAttribute('data-covered'), b!.error.hasAttribute('data-covered')]).toEqual([false, true]); // the earlier field
      expect(b!.error.style.visibility).toBe('hidden');

      b!.input.dispatchEvent(new FocusEvent('focusin', { bubbles: true }));
      expect([a!.error.hasAttribute('data-covered'), b!.error.hasAttribute('data-covered')]).toEqual([true, false]);

      b!.input.value = 'x';
      b!.input.dispatchEvent(new Event('input', { bubbles: true }));
      expect(a!.error.hasAttribute('data-covered')).toBe(false); // nothing covers it any more
      expect(a!.error.style.visibility).toBe('');
      rect.mockRestore();
    });

    it('puts a standing error away with Escape in the field until the field is used again', () => {
      const { host, input, field, error } = render('<div kp-field><label>Code</label><input name="code" required></div>');
      const other = document.createElement('input');
      document.body.append(other);
      field.validate();
      expect(open(error())).toBe(true);

      other.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
      expect(open(error())).toBe(true); // Escape outside the field leaves it

      input.dispatchEvent(new FocusEvent('focusin', { bubbles: true }));
      input.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
      expect(open(error())).toBe(false);
      input.dispatchEvent(new FocusEvent('focusout', { bubbles: true }));
      expect(open(error())).toBe(false);

      host.dispatchEvent(new FocusEvent('focusin'));
      expect(open(error())).toBe(true);
    });

    it('shows the error only on hover and focus with error-display="hover", also without a hint', () => {
      vi.useFakeTimers();
      render('<form error-display="hover"><div kp-field><label>Code</label><input name="code" required></div></form>');
      const host = document.querySelector<HTMLElement>('[kp-field]')!;
      const error = host.querySelector<HTMLElement>('[kp-error]')!;
      getBehavior(host, KpField)!.validate();
      expect(open(error)).toBe(false);
      host.dispatchEvent(new PointerEvent('pointerenter', { pointerType: 'mouse' }));
      vi.advanceTimersByTime(300);
      expect(open(error)).toBe(true);
      host.dispatchEvent(new PointerEvent('pointerleave', { pointerType: 'mouse' }));
      expect(open(error)).toBe(false);
    });

    it('keeps the error as a line with error-display="inline", and restores it on disconnect', () => {
      render('<form error-display="inline"><div kp-field><label>Code</label><input name="code" required><small kp-hint>Digits</small></div></form>');
      const host = document.querySelector<HTMLElement>('[kp-field]')!;
      expect(host.hasAttribute('data-error-bubble')).toBe(false);
      expect(host.querySelector('[kp-error]')!.hasAttribute('popover')).toBe(false);
      expect(host.hasAttribute('data-hint-bubble')).toBe(true);

      document.body.innerHTML = '<div kp-field><label>Code</label><input name="code"><small kp-error></small></div>';
      flushBehaviors();
      const field = document.querySelector<HTMLElement>('[kp-field]')!;
      const authored = field.querySelector<HTMLElement>('[kp-error]')!;
      expect(authored.hasAttribute('popover')).toBe(true);
      field.removeAttribute('kp-field');
      flushBehaviors();
      expect(authored.hasAttribute('popover')).toBe(false);
      expect(authored.hidden).toBe(false);
      expect(field.hasAttribute('data-error-bubble')).toBe(false);
    });
  });

  it('links the label, hint and error to the control', () => {
    const { host, input } = render(`
      <div kp-field>
        <label>Name</label>
        <input name="name">
        <small kp-hint>Your full name</small>
      </div>`);

    const label = host.querySelector('label')!;
    const hint = host.querySelector('[kp-hint]')!;
    const error = host.querySelector('[kp-error]')!;
    expect(label.htmlFor).toBe(input.id);
    expect(input.getAttribute('aria-describedby')).toBe(`${hint.id} ${error.id}`);
    expect(error.getAttribute('aria-live')).toBe('polite');
  });

  it('shows no error before the user interacts', () => {
    const { host, error } = render('<div kp-field><label>Name</label><input required></div>');
    expect(host.hasAttribute('data-invalid')).toBe(false);
    expect(error().textContent).toBe('');
  });

  it('shows a localized message after blur and clears it when the value becomes valid', () => {
    const { host, input, error } = render('<div kp-field><label>Name</label><input required></div>');

    input.dispatchEvent(new FocusEvent('focusout', { bubbles: true }));
    expect(host.hasAttribute('data-invalid')).toBe(true);
    expect(input.getAttribute('aria-invalid')).toBe('true');
    expect(error().textContent).toBe(en.text.required);

    setLocale(fa);
    expect(error().textContent).toBe(fa.text.required);

    input.value = 'Ali';
    input.dispatchEvent(new Event('input'));
    expect(host.hasAttribute('data-invalid')).toBe(false);
    expect(error().textContent).toBe('');
  });

  it('shows errors when the form is validated and hides them after reset', async () => {
    document.body.innerHTML = '<form><div kp-field><label>Name</label><input required></div></form>';
    flushBehaviors();
    const form = document.querySelector('form')!;
    const host = document.querySelector('[kp-field]')!;

    expect(form.checkValidity()).toBe(false);
    expect(host.hasAttribute('data-invalid')).toBe(true);

    form.reset();
    await new Promise(resolve => setTimeout(resolve)); // the reset handler runs once the values are back
    expect(host.hasAttribute('data-invalid')).toBe(false);
  });

  it('removes the error element it created when the attribute is removed', () => {
    const { host } = render('<div kp-field><label>Name</label><input required></div>');
    expect(host.querySelector('[kp-error]')).not.toBeNull();

    host.removeAttribute('kp-field');
    flushBehaviors();

    expect(host.querySelector('[kp-error]')).toBeNull();
  });

  it('uses a custom validity message as is', () => {
    const { input, field, error } = render('<div kp-field><label>Code</label><input></div>');
    input.setCustomValidity('Code already exists');

    expect(field.validate()).toBe(false);
    expect(error().textContent).toBe('Code already exists');
  });

  describe('prefix and suffix', () => {
    it('shows text set on the control and reads it with the field', async () => {
      const { host, input } = render(`
        <div kp-field>
          <label>Amount</label>
          <input name="amount" kp-suffix="Rial">
        </div>`);
      const suffix = host.querySelector<HTMLElement>('span[kp-suffix]')!;
      expect(suffix.textContent).toBe('Rial');
      expect(host.hasAttribute('data-adorned')).toBe(true);
      expect(input.getAttribute('aria-describedby')!.split(' ')).toContain(suffix.id);

      input.setAttribute('kp-suffix', 'Dollar');
      input.setAttribute('kp-prefix', '$');
      await Promise.resolve(); // mutation observer
      expect(suffix.textContent).toBe('Dollar');
      expect(host.querySelector('span[kp-prefix]')!.textContent).toBe('$');

      input.removeAttribute('kp-suffix');
      input.removeAttribute('kp-prefix');
      await Promise.resolve();
      expect(host.querySelector('[kp-suffix]:not(input), [kp-prefix]:not(input)')).toBeNull();
      expect(input.getAttribute('aria-describedby')!.split(' ')).not.toContain(suffix.id);
      expect(host.hasAttribute('data-adorned')).toBe(false);
    });

    it('marks the field for element pieces, also added later, and cleans up when detached', async () => {
      const { host } = render(`
        <div kp-field>
          <label>Bank</label>
          <input name="bank">
        </div>`);
      expect(host.hasAttribute('data-adorned')).toBe(false);
      const button = document.createElement('button');
      button.setAttribute('kp-suffix', '');
      host.append(button);
      await Promise.resolve();
      expect(host.hasAttribute('data-adorned')).toBe(true);

      host.querySelector('input')!.setAttribute('kp-prefix', 'IR');
      await Promise.resolve();
      host.removeAttribute('kp-field');
      flushBehaviors();
      expect(host.hasAttribute('data-adorned')).toBe(false);
      expect(host.querySelector('span[kp-prefix]')).toBeNull();
      expect(host.querySelector('input')!.getAttribute('aria-describedby') ?? '').not.toMatch(/kp-prefix/);
      expect(button.isConnected).toBe(true);
    });
  });
});

describe('kp-field digits', () => {
  it('shows the digits of a plain text input in the locale digits, and keeps its form value in Latin digits', () => {
    setLocale(fa);
    const { input } = render('<form><div kp-field><label>Doc</label><input name="doc" value="1403-125"></div></form>');
    const form = input.form!;
    expect(input.value).toBe('۱۴۰۳-۱۲۵');
    input.value = 'سند 77'; // from code
    expect(input.value).toBe('سند ۷۷');
    expect(getFormValue(form)).toEqual({ doc: 'سند 77' });
    // The submitted FormData gets the Latin text through the `formdata` event, which jsdom doesn't fire (browsers do).

    setLocale(en);
    expect(input.value).toBe('سند 77');
  });

  it('keeps the caret while typing, and leaves digits="latn", email and kp-number inputs alone', () => {
    setLocale(fa);
    document.body.innerHTML = `
      <div kp-field id="typed"><label>A</label><input></div>
      <div kp-field id="code"><label>B</label><input digits="latn"></div>
      <div kp-field id="mail"><label>C</label><input type="email"></div>`;
    flushBehaviors();
    const [typed, code, mail] = ['typed', 'code', 'mail'].map(id => document.querySelector<HTMLInputElement>(`#${id} input`)!);
    typed!.focus();
    typed!.value = '';
    for (const [text, caret] of [['12', 2], ['1۲3', 3]] as const) {
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(typed, text); // as typing does
      typed!.setSelectionRange(caret, caret);
      typed!.dispatchEvent(new Event('input', { bubbles: true }));
    }
    expect(typed!.value).toBe('۱۲۳');
    expect(typed!.selectionStart).toBe(3);

    code!.value = 'AB-12';
    expect(code!.value).toBe('AB-12');
    mail!.value = 'a1@b.c';
    expect(mail!.value).toBe('a1@b.c');
  });
});

describe('kp-field with a control made after it starts', () => {
  it('sets up when kp-rating on the same fieldset makes its radios, without a warning', async () => {
    defineBehavior(KpRating); // defined after kp-field, so it starts after it on the same element
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    document.body.innerHTML = '<form><fieldset kp-field kp-rating name="score" max="5" required><legend>Score</legend></fieldset></form>';
    flushBehaviors();
    await Promise.resolve();
    const host = document.querySelector<HTMLFieldSetElement>('fieldset')!;
    const field = getBehavior(host, KpField)!;
    expect(field.control).toBe(host.querySelector('input'));
    expect(host.querySelector('[kp-error]')).not.toBeNull();
    expect(warn).not.toHaveBeenCalled();
    warn.mockRestore();
  });

  it('sets up when a framework renders the control later, and warns when none comes', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    document.body.innerHTML = '<div kp-field id="late"><label>Name</label></div><div kp-field id="none"><progress></progress></div>';
    flushBehaviors();
    await Promise.resolve();
    expect(warn).toHaveBeenCalledTimes(2);
    const late = document.getElementById('late')!;
    late.append(Object.assign(document.createElement('input'), { required: true }));
    await new Promise(resolve => setTimeout(resolve));
    expect(getBehavior(late, KpField)!.control).toBe(late.querySelector('input'));
    expect(late.querySelector('label')!.htmlFor).toBe(late.querySelector('input')!.id);
    warn.mockRestore();
  });
});
