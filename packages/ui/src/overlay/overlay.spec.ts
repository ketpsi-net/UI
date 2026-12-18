import { defineBehavior, flushBehaviors, getBehavior } from '@ketpsi-net/ui-core';
import { afterEach, beforeAll, describe, expect, it } from 'vitest';
import { KpOverlay } from './overlay';

beforeAll(() => defineBehavior(KpOverlay));
afterEach(() => {
  document.body.replaceChildren();
  flushBehaviors();
});

function render(content = '<input name="year"><button type="button">Go</button>') {
  document.body.innerHTML = `
    <button id="open" kp-overlay-trigger="jump">Jump</button>
    <div kp-overlay id="jump" aria-label="Jump to month">${content}</div>
    <div popover="manual" id="other"><button id="inner">x</button></div>
    <button id="outside">Outside</button>`;
  flushBehaviors();
  const panel = document.getElementById('jump')!;
  const trigger = document.getElementById('open') as HTMLButtonElement;
  return { panel, trigger, overlay: getBehavior(panel, KpOverlay)! };
}

const pointerdown = (target: Element) => target.dispatchEvent(new Event('pointerdown', { bubbles: true }));

describe('kp-overlay', () => {
  it('is a hidden dialog popover and decorates its trigger', () => {
    const { panel, trigger } = render();
    expect(panel.getAttribute('role')).toBe('dialog');
    expect(panel.getAttribute('popover')).toBe('manual');
    expect(panel.hidden).toBe(true);
    expect(trigger.getAttribute('aria-haspopup')).toBe('dialog');
    expect(trigger.getAttribute('aria-controls')).toBe('jump');
    expect(trigger.getAttribute('aria-expanded')).toBe('false');
    expect(trigger.type).toBe('button');
  });

  it('opens from its trigger, focuses its first control and closes on Escape back to the trigger', () => {
    const { panel, trigger, overlay } = render();
    trigger.click();
    expect(overlay.isOpen).toBe(true);
    expect(panel.hidden).toBe(false);
    expect(trigger.getAttribute('aria-expanded')).toBe('true');
    expect(document.activeElement).toBe(panel.querySelector('input'));
    panel.querySelector('input')!.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }));
    expect(overlay.isOpen).toBe(false);
    expect(trigger.getAttribute('aria-expanded')).toBe('false');
    expect(document.activeElement).toBe(trigger);
    trigger.click();
    trigger.click();
    expect(overlay.isOpen).toBe(false);
  });

  it('closes on a click outside, but not in itself or in another open popup', () => {
    const { panel, trigger, overlay } = render();
    trigger.click();
    pointerdown(panel.querySelector('button')!);
    expect(overlay.isOpen).toBe(true);
    const other = document.getElementById('other')!;
    other.hidden = false;
    other.showPopover?.();
    if (other.matches(':popover-open')) {
      pointerdown(document.getElementById('inner')!);
      expect(overlay.isOpen).toBe(true);
    }
    pointerdown(document.getElementById('outside')!);
    expect(overlay.isOpen).toBe(false);
  });

  it('focuses itself when it has no control and closes when focus leaves', () => {
    const { panel, overlay } = render('<p>Nothing to press</p>');
    overlay.open();
    expect(document.activeElement).toBe(panel);
    panel.dispatchEvent(new FocusEvent('focusout', { relatedTarget: document.getElementById('outside') }));
    expect(overlay.isOpen).toBe(false);
    panel.removeAttribute('kp-overlay');
    flushBehaviors();
    expect(panel.hasAttribute('role')).toBe(false);
    expect(panel.hasAttribute('tabindex')).toBe(false);
  });
});
