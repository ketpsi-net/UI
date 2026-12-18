import { defineBehavior, en, flushBehaviors, getBehavior, setLocale } from '@ketpsi-net/ui-core';
import { fa } from '@ketpsi-net/ui-locale-fa';
import { KpSkeleton } from './skeleton';

beforeAll(() => defineBehavior(KpSkeleton));
afterEach(() => {
  setLocale(en);
  document.body.replaceChildren();
  flushBehaviors();
});

function render(attributes: string) {
  document.body.innerHTML = `<form kp-skeleton ${attributes}><input name="name"><button>Save</button></form>`;
  flushBehaviors();
  const form = document.querySelector('form')!;
  return { form, skeleton: getBehavior(form, KpSkeleton)! };
}

const tick = () => Promise.resolve();

describe('kp-skeleton', () => {
  it('makes the group inert and busy while loading, and announces it before the group', async () => {
    const { form, skeleton } = render('loading');
    await tick();
    expect(skeleton.loading).toBe(true);
    expect(form.hasAttribute('inert')).toBe(true);
    expect(form.getAttribute('aria-busy')).toBe('true');
    const status = form.previousElementSibling as HTMLElement;
    expect(status.matches('[kp-skeleton-status][role="status"]')).toBe(true);
    expect(status.textContent).toBe(en.text.loading);

    setLocale(fa);
    expect(status.textContent).toBe(fa.text.loading);
  });

  it('shows the content again when loading is removed or set to "false"', async () => {
    const { form, skeleton } = render('loading');
    form.setAttribute('loading', 'false');
    flushBehaviors();
    expect(skeleton.loading).toBe(false);
    expect(form.hasAttribute('inert')).toBe(false);
    expect(form.hasAttribute('aria-busy')).toBe(false);
    expect(form.previousElementSibling!.textContent).toBe('');

    skeleton.loading = true;
    flushBehaviors();
    await tick();
    expect(form.getAttribute('loading')).toBe('');
    expect(form.hasAttribute('inert')).toBe(true);

    skeleton.loading = false;
    flushBehaviors();
    expect(form.hasAttribute('loading')).toBe(false);
    expect(form.hasAttribute('inert')).toBe(false);
  });

  it("doesn't touch the group without loading, and leaves the author's own inert and aria-busy", () => {
    const { form } = render('');
    expect(form.hasAttribute('inert')).toBe(false);
    expect(form.previousElementSibling).toBeNull();

    document.body.innerHTML = '<div kp-skeleton loading inert aria-busy="true"></div>';
    flushBehaviors();
    const group = document.querySelector<HTMLElement>('[kp-skeleton]')!;
    group.removeAttribute('loading');
    flushBehaviors();
    expect(group.hasAttribute('inert')).toBe(true);
    expect(group.getAttribute('aria-busy')).toBe('true');
  });

  it('removes its status and state when the behavior goes away', () => {
    const { form } = render('loading');
    form.removeAttribute('kp-skeleton');
    flushBehaviors();
    expect(form.hasAttribute('inert')).toBe(false);
    expect(form.hasAttribute('aria-busy')).toBe(false);
    expect(document.querySelector('[kp-skeleton-status]')).toBeNull();
  });
});
