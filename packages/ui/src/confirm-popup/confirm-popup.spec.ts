import { defineBehavior, flushBehaviors } from '@ketpsi-net/ui-core';
import { afterEach, beforeAll, describe, expect, it } from 'vitest';
import { KpOverlay } from '../overlay/overlay';
import { confirmPopup } from './confirm-popup';

beforeAll(() => defineBehavior(KpOverlay));
afterEach(() => {
  document.body.replaceChildren();
  flushBehaviors();
});

function anchor(): HTMLButtonElement {
  document.body.innerHTML = '<button id="delete">Delete</button><button id="outside">Outside</button>';
  return document.getElementById('delete') as HTMLButtonElement;
}

const panel = () => document.querySelector<HTMLElement>('[kp-confirm-popup]');
const buttons = () => [...panel()!.querySelectorAll<HTMLButtonElement>('[kp-confirm-popup-actions] button')];
const settle = () => new Promise(resolve => setTimeout(resolve));

describe('confirmPopup', () => {
  it('opens a kp-overlay panel with the question and Yes focused, and resolves true for Yes', async () => {
    const button = anchor();
    const answer = confirmPopup(button, 'Delete this gateway?', { type: 'danger' });
    const element = panel()!;
    expect(element.hasAttribute('kp-overlay')).toBe(true);
    expect(element.getAttribute('role')).toBe('alertdialog');
    expect(element.hidden).toBe(false);
    expect(document.getElementById(element.getAttribute('aria-describedby')!)!.textContent).toBe('Delete this gateway?');
    const [no, yes] = buttons();
    expect(no!.textContent).toBe('No');
    expect(yes!.getAttribute('color')).toBe('danger');
    expect(document.activeElement).toBe(yes);
    yes!.click();
    await expect(answer).resolves.toBe(true);
    expect(panel()).toBeNull();
    expect(document.activeElement).toBe(button);
  });

  it('resolves false for No, Escape and a click outside', async () => {
    const button = anchor();
    let answer = confirmPopup(button, 'Sure?', { defaultButton: 'no', yes: 'Remove', no: 'Keep' });
    expect(document.activeElement!.textContent).toBe('Keep');
    buttons()[0]!.click();
    await expect(answer).resolves.toBe(false);

    answer = confirmPopup(button, 'Sure?');
    document.activeElement!.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }));
    await settle();
    await expect(answer).resolves.toBe(false);
    expect(panel()).toBeNull();
    expect(document.activeElement).toBe(button);

    answer = confirmPopup(button, 'Sure?');
    document.getElementById('outside')!.dispatchEvent(new Event('pointerdown', { bubbles: true }));
    await settle();
    await expect(answer).resolves.toBe(false);
    expect(panel()).toBeNull();
  });

  it('answers No to the open one when another opens', async () => {
    const button = anchor();
    const first = confirmPopup(button, 'First?');
    const second = confirmPopup(button, 'Second?');
    await expect(first).resolves.toBe(false);
    expect(document.querySelectorAll('[kp-confirm-popup]')).toHaveLength(1);
    buttons()[1]!.click();
    await expect(second).resolves.toBe(true);
  });
});
