import { en, flushBehaviors, setLocale } from '@ketpsi-net/ui-core';
import { fa } from '@ketpsi-net/ui-locale-fa';
import { messageBox } from '../message-box/message-box';
import { openDialog } from './dialog';

afterEach(() => {
  setLocale(en);
  document.body.replaceChildren();
  flushBehaviors();
});

const pressEscape = () => document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
const footerButtons = () => [...document.querySelectorAll<HTMLButtonElement>('dialog [kp-dialog-footer] button')];

describe('openDialog', () => {
  it('opens a named modal with text content and resolves with the chosen button value', async () => {
    const ref = openDialog({
      title: 'Delete',
      content: '<b>not html</b>',
      buttons: [
        { label: 'Cancel', value: false, variant: 'outlined', color: 'neutral' },
        { label: 'Delete', value: true, color: 'danger', autofocus: true },
      ],
    });
    const dialog = ref.element;
    expect(dialog.open).toBe(true);
    expect(dialog.getAttribute('aria-labelledby')).toBe(dialog.querySelector('[kp-dialog-title]')!.id);
    expect(ref.body.textContent).toBe('<b>not html</b>');
    expect(document.activeElement).toBe(footerButtons()[1]);
    expect(footerButtons()[0]!.getAttribute('variant')).toBe('outlined');

    footerButtons()[1]!.click();
    await expect(ref.closed).resolves.toBe(true);
    expect(dialog.isConnected).toBe(false);
  });

  it('resolves undefined on Escape and on the localized × button', async () => {
    setLocale(fa);
    const first = openDialog({ title: 'A' });
    const close = first.element.querySelector<HTMLButtonElement>('[kp-dialog-close]')!;
    expect(close.getAttribute('aria-label')).toBe(fa.text.close);
    close.click();
    await expect(first.closed).resolves.toBeUndefined();

    const second = openDialog({ content: 'B', label: 'Second' });
    expect(second.element.querySelector('[kp-dialog-header] [kp-dialog-title]')).toBeNull();
    pressEscape();
    await expect(second.closed).resolves.toBeUndefined();
  });

  it('ignores Escape when persistent', () => {
    const ref = openDialog({ title: 'Busy', persistent: true });
    pressEscape();
    expect(ref.element.open).toBe(true);
    ref.close();
  });
});

describe('<dialog kp-dialog> in markup', () => {
  it('closes with the value of a kp-dialog-close button', () => {
    document.body.innerHTML = `
      <dialog kp-dialog>
        <header kp-dialog-header><h2 kp-dialog-title>Edit</h2></header>
        <footer kp-dialog-footer><button kp-dialog-close="saved">Save</button></footer>
      </dialog>`;
    flushBehaviors();
    const dialog = document.querySelector('dialog')!;
    dialog.showModal();
    dialog.querySelector('button')!.click();
    expect(dialog.open).toBe(false);
    expect(dialog.returnValue).toBe('saved');
  });
});

describe('messageBox', () => {
  it('confirm shows No then Yes, focuses Yes, and resolves true for Yes', async () => {
    const answer = messageBox.confirm('Delete it?', { title: 'Delete', type: 'danger' });
    const dialog = document.querySelector('dialog')!;
    expect(dialog.getAttribute('role')).toBe('alertdialog');
    expect(dialog.getAttribute('kp-message-box')).toBe('danger');
    expect(footerButtons().map(button => button.textContent)).toEqual([en.text.no, en.text.yes]);
    expect(document.activeElement).toBe(footerButtons()[1]);
    expect(footerButtons()[1]!.getAttribute('color')).toBe('danger');
    expect(document.getElementById(dialog.getAttribute('aria-describedby')!)!.textContent).toBe('Delete it?');

    footerButtons()[1]!.click();
    await expect(answer).resolves.toBe(true);
  });

  it('ask treats Escape as cancel and a message without title names the box', async () => {
    const answer = messageBox.ask('Save changes?');
    const dialog = document.querySelector('dialog')!;
    expect(dialog.getAttribute('aria-labelledby')).toBe(dialog.getAttribute('aria-describedby'));
    expect(footerButtons()).toHaveLength(3);
    pressEscape();
    await expect(answer).resolves.toBe('cancel');
  });

  it('honors defaultButton and Escape in a yes/no box means no', async () => {
    const answer = messageBox.show({ message: 'Overwrite?', buttons: 'yes-no', defaultButton: 'no' });
    expect(document.activeElement).toBe(footerButtons()[0]);
    pressEscape();
    await expect(answer).resolves.toBe('no');
  });
});

describe('backdrop clicks', () => {
  it('close on a pointer click outside the box, but not on a keyboard click or when disabled', async () => {
    const ref = openDialog({ title: 'A' });
    ref.element.getBoundingClientRect = () => ({ left: 100, top: 100, right: 300, bottom: 300 }) as DOMRect;
    ref.element.dispatchEvent(new MouseEvent('click', { bubbles: true, detail: 0, clientX: 0, clientY: 0 }));
    expect(ref.element.open).toBe(true);
    ref.element.dispatchEvent(new MouseEvent('click', { bubbles: true, detail: 1, clientX: 0, clientY: 0 }));
    await expect(ref.closed).resolves.toBeUndefined();

    const kept = openDialog({ title: 'B', closeOnBackdrop: false });
    kept.element.dispatchEvent(new MouseEvent('click', { bubbles: true, detail: 1, clientX: 0, clientY: 0 }));
    expect(kept.element.open).toBe(true);
    kept.close();
  });
});
