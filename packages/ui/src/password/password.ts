import { ensureId, getLocale, KpBehavior, onFormReset, onLocaleChange } from '@ketpsi-net/ui-core';

/**
 * A password input with a button that shows and hides what was typed: `<input type="password" kp-password>`, best
 * inside a `kp-field`, where the button sits at the end of the box as a suffix.
 *
 * - The button (`button[kp-suffix][kp-password-toggle]`) is a toggle: `aria-pressed` tells whether the text shows,
 *   its name is the localized `showPassword`, and it shows an eye (hidden) or a struck-out eye (shown).
 * - Pressing it keeps the focus and the caret in the input.
 * - The text hides again when the form submits or resets, so the browser never stores it as plain text.
 * - The button is disabled with the input.
 */
export class KpPassword extends KpBehavior<HTMLInputElement> {
  static readonly attribute = 'kp-password';
  static readonly hosts = ['input'];

  #button: HTMLButtonElement | undefined;

  /** Whether the text shows. Setting it shows or hides it. */
  get revealed(): boolean {
    return this.host.type === 'text';
  }

  set revealed(revealed: boolean) {
    this.host.type = revealed ? 'text' : 'password';
    this.#render();
  }

  override connected(): void {
    const input = this.host;
    if (input.type !== 'password' && input.type !== 'text') input.type = 'password';
    ensureId(input, 'kp-password');
    const button = document.createElement('button');
    button.type = 'button';
    button.setAttribute('kp-suffix', '');
    button.setAttribute('kp-password-toggle', '');
    button.setAttribute('aria-controls', input.id);
    input.after(button);
    this.#button = button;

    const options = { signal: this.signal };
    // Keep the focus (and the caret) in the input: the button only switches what it shows.
    button.addEventListener('pointerdown', event => event.preventDefault(), options);
    button.addEventListener('mousedown', event => event.preventDefault(), options);
    button.addEventListener('click', () => (this.revealed = !this.revealed), options);
    // Hidden again before the form is sent, so a browser saving it never sees plain text.
    document.addEventListener('submit', event => event.target === input.form && (this.revealed = false), { ...options, capture: true });
    onFormReset(input, () => (this.revealed = false), this.signal);
    onLocaleChange(() => this.#render(), this.signal);
    const observer = new MutationObserver(() => this.#render());
    observer.observe(input, { attributes: true, attributeFilter: ['disabled'] });
    this.signal.addEventListener('abort', () => observer.disconnect(), { once: true });
    this.#render();
  }

  override disconnected(): void {
    this.#button?.remove();
    this.#button = undefined;
    if (this.host.type === 'text') this.host.type = 'password';
  }

  #render(): void {
    const button = this.#button;
    if (!button) return;
    const revealed = this.revealed;
    button.setAttribute('aria-pressed', String(revealed));
    button.setAttribute('aria-label', getLocale().text.showPassword);
    button.disabled = this.host.disabled;
  }
}
