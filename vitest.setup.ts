// jsdom has <dialog> but not showModal/close. This stand-in covers what the components use: `open`,
// `returnValue`, the `close` event, and `cancel` on Escape.
if (typeof HTMLDialogElement !== 'undefined' && typeof HTMLDialogElement.prototype.showModal !== 'function') {
  Object.assign(HTMLDialogElement.prototype, {
    show(this: HTMLDialogElement) {
      this.open = true;
    },
    showModal(this: HTMLDialogElement) {
      this.open = true;
      this.querySelector<HTMLElement>('[autofocus]')?.focus();
    },
    close(this: HTMLDialogElement, returnValue?: string) {
      if (!this.open) return;
      if (returnValue !== undefined) this.returnValue = returnValue;
      this.open = false;
      this.dispatchEvent(new Event('close'));
    },
  });
  document.addEventListener('keydown', event => {
    if (event.key !== 'Escape') return;
    const dialog = [...document.querySelectorAll('dialog[open]')].at(-1) as HTMLDialogElement | undefined;
    if (dialog && dialog.dispatchEvent(new Event('cancel', { cancelable: true }))) dialog.close();
  });
}

// jsdom's default stylesheet hides `[popover]` until `:popover-open`, but jsdom has no `showPopover`, so a popover could
// never open and nothing in it could take focus. The components fall back to the `hidden` attribute there, as in a
// browser without the Popover API; this rule makes jsdom treat such a popover the way those browsers do.
const popoverFallback = document.createElement('style');
popoverFallback.textContent = '[popover]:not([hidden]) { display: block; }';
document.head.append(popoverFallback);
