import { defineBehavior, en, flushBehaviors, getBehavior, setLocale } from '@ketpsi-net/ui-core';
import { fa } from '@ketpsi-net/ui-locale-fa';
import { KpField } from '../field/field';
import { KpPassword } from './password';

beforeAll(() => {
  defineBehavior(KpField);
  defineBehavior(KpPassword);
});
beforeEach(() => setLocale(en));
afterEach(() => {
  setLocale(en);
  document.body.replaceChildren();
  flushBehaviors();
});

function render() {
  document.body.innerHTML = `
    <form>
      <div kp-field><label>Password</label><input type="password" kp-password name="password" value="secret1"></div>
      <button type="submit">Save</button>
    </form>`;
  flushBehaviors();
  const input = document.querySelector<HTMLInputElement>('input[kp-password]')!;
  const button = document.querySelector<HTMLButtonElement>('[kp-password-toggle]')!;
  return { form: document.querySelector('form')!, input, button, password: getBehavior(input, KpPassword)! };
}

describe('kp-password', () => {
  it('adds a toggle button as the field suffix that shows and hides the text', () => {
    const { input, button, password } = render();
    expect(button.parentElement!.matches('[kp-field]')).toBe(true);
    expect(button.previousElementSibling).toBe(input);
    expect(button.hasAttribute('kp-suffix')).toBe(true);
    expect(button.getAttribute('aria-controls')).toBe(input.id);
    expect(button.getAttribute('aria-label')).toBe('Show password');
    expect(button.getAttribute('aria-pressed')).toBe('false');

    button.click();
    expect(input.type).toBe('text');
    expect(password.revealed).toBe(true);
    expect(button.getAttribute('aria-pressed')).toBe('true');
    expect(input.value).toBe('secret1');
    button.click();
    expect(input.type).toBe('password');
  });

  it('keeps the focus in the input when the button is pressed', () => {
    const { button } = render();
    const down = new MouseEvent('mousedown', { bubbles: true, cancelable: true });
    button.dispatchEvent(down);
    expect(down.defaultPrevented).toBe(true);
  });

  it('hides the text again on submit and reset', async () => {
    const { form, input, password } = render();
    form.addEventListener('submit', event => event.preventDefault());
    password.revealed = true;
    form.requestSubmit();
    expect(input.type).toBe('password');
    password.revealed = true;
    form.reset();
    await new Promise(resolve => setTimeout(resolve));
    expect(input.type).toBe('password');
  });

  it('follows disabled and the locale, and cleans up when removed', async () => {
    const { input, button } = render();
    input.disabled = true;
    await Promise.resolve();
    expect(button.disabled).toBe(true);
    setLocale(fa);
    expect(button.getAttribute('aria-label')).toBe('نمایش رمز عبور');

    input.type = 'text';
    input.removeAttribute('kp-password');
    flushBehaviors();
    expect(document.querySelector('[kp-password-toggle]')).toBeNull();
    expect(input.type).toBe('password');
  });
});
