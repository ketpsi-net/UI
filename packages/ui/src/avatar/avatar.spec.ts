import { defineBehavior, flushBehaviors } from '@ketpsi-net/ui-core';
import { afterEach, beforeAll, describe, expect, it } from 'vitest';
import { initialsOf, KpAvatar } from './avatar';

beforeAll(() => defineBehavior(KpAvatar));
afterEach(() => {
  document.body.replaceChildren();
  flushBehaviors();
});

const settle = () => new Promise(resolve => setTimeout(resolve));

function render(html: string): HTMLElement {
  document.body.innerHTML = html;
  flushBehaviors();
  return document.querySelector<HTMLElement>('[kp-avatar]')!;
}

describe('kp-avatar', () => {
  it('makes initials of the first two words, kept apart', () => {
    expect(initialsOf('مریم احمدی')).toBe('م‌ا');
    expect(initialsOf('  jane  van doe ')).toBe('J‌V');
    expect(initialsOf('Mellat')).toBe('M');
    expect(initialsOf('')).toBe('');
  });

  it('shows the initials of its name, names itself and picks a lasting color', () => {
    const avatar = render('<span kp-avatar name="مریم احمدی"></span>');
    expect(avatar.querySelector('[kp-avatar-initials]')!.textContent).toBe('م‌ا');
    expect(avatar.querySelector('[kp-avatar-initials]')!.getAttribute('aria-hidden')).toBe('true');
    expect(avatar.hasAttribute('data-fallback')).toBe(true);
    expect(avatar.getAttribute('role')).toBe('img');
    expect(avatar.getAttribute('aria-label')).toBe('مریم احمدی');
    const color = avatar.getAttribute('data-color');
    expect(['primary', 'success', 'warning', 'danger', 'neutral']).toContain(color);
    expect(render('<span kp-avatar name="مریم احمدی"></span>').getAttribute('data-color')).toBe(color);
    expect(render('<span kp-avatar name="مریم احمدی" color="danger"></span>').hasAttribute('data-color')).toBe(false);
  });

  it('shows the picture once it loads and falls back when it fails or has no source', async () => {
    const avatar = render('<span kp-avatar name="بانک ملت"><img src="/logo.png" alt=""></span>');
    const image = avatar.querySelector('img')!;
    expect(avatar.hasAttribute('data-fallback')).toBe(true); // not loaded yet
    image.dispatchEvent(new Event('load'));
    expect(avatar.hasAttribute('data-fallback')).toBe(false);
    image.dispatchEvent(new Event('error'));
    expect(avatar.hasAttribute('data-fallback')).toBe(true);

    image.dispatchEvent(new Event('load'));
    image.setAttribute('src', '');
    await settle();
    expect(avatar.hasAttribute('data-fallback')).toBe(true);
    image.setAttribute('src', '/other.png');
    await settle();
    expect(avatar.hasAttribute('data-fallback')).toBe(true); // waits for the new picture
    image.dispatchEvent(new Event('load'));
    expect(avatar.hasAttribute('data-fallback')).toBe(false);
  });

  it('keeps its own text and label, and follows name changes', async () => {
    const avatar = render('<span kp-avatar name="Jane Doe" aria-label="Owner">JD</span>');
    expect(avatar.querySelector('[kp-avatar-initials]')).toBeNull();
    expect(avatar.hasAttribute('data-text')).toBe(true);
    expect(avatar.getAttribute('aria-label')).toBe('Owner');
    expect(avatar.hasAttribute('role')).toBe(false);

    const other = render('<span kp-avatar name="Jane Doe"></span>');
    other.setAttribute('name', 'Ali Rezaei');
    await settle();
    expect(other.querySelector('[kp-avatar-initials]')!.textContent).toBe('A‌R');
    expect(other.getAttribute('aria-label')).toBe('Ali Rezaei');
    other.removeAttribute('name');
    await settle();
    expect(other.querySelector('[kp-avatar-initials]')).toBeNull();
    expect(other.hasAttribute('aria-label')).toBe(false);
    expect(other.hasAttribute('role')).toBe(false);
  });

  it('cleans up when removed', () => {
    const avatar = render('<span kp-avatar name="Jane Doe"></span>');
    avatar.removeAttribute('kp-avatar');
    flushBehaviors();
    expect(avatar.attributes.length).toBe(1); // only name
    expect(avatar.childNodes.length).toBe(0);
  });
});
