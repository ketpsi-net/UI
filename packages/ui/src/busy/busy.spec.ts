import { defineBehavior, flushBehaviors } from '@ketpsi-net/ui-core';
import { KpBusy, markBusy, withBusy } from './busy';

beforeAll(() => defineBehavior(KpBusy));
afterEach(() => {
  document.body.replaceChildren();
  flushBehaviors();
});

function render(html: string) {
  document.body.innerHTML = html;
  flushBehaviors();
}

const ring = () => document.querySelector<HTMLElement>('[kp-busy-ring]');

describe('kp-busy', () => {
  it('draws a ring next to the element, marks it busy, and removes both', () => {
    render('<div id="parent"><input kp-busy></div>');
    const input = document.querySelector('input')!;
    expect(input.getAttribute('aria-busy')).toBe('true');
    expect(input.nextElementSibling).toBe(ring());
    expect(ring()!.hasAttribute('data-indeterminate')).toBe(true);
    expect(document.getElementById('parent')!.style.position).toBe('relative');

    input.removeAttribute('kp-busy');
    flushBehaviors();
    expect(ring()).toBeNull();
    expect(input.hasAttribute('aria-busy')).toBe(false);
    expect(document.getElementById('parent')!.style.position).toBe('');
  });

  it('fills the border to a progress value', () => {
    render('<div><button kp-busy="40">Upload</button></div>');
    const bar = ring()!.querySelector<SVGRectElement>('[data-part="bar"]')!;
    expect(ring()!.hasAttribute('data-indeterminate')).toBe(false);
    expect(bar.style.strokeDasharray).toBe('40 100');
    document.querySelector('button')!.setAttribute('kp-busy', '250');
    flushBehaviors();
    expect(bar.style.strokeDasharray).toBe('100 100');
  });

  it('goes around the button of an enhanced lookup', () => {
    render('<div><select data-kp-enhanced kp-busy></select><button kp-lookup-trigger></button></div>');
    expect(document.querySelector('[kp-lookup-trigger]')!.nextElementSibling).toBe(ring());
  });

  it('keeps the ring until the last overlapping call ends, and leaves an authored kp-busy alone', async () => {
    render('<div><article></article><section kp-busy></section></div>');
    const article = document.querySelector('article')!;
    let finish!: () => void;
    const first = withBusy(new Promise<void>(resolve => (finish = resolve)), article);
    const release = markBusy(article);
    expect(article.getAttribute('kp-busy')).toBe('');
    release();
    expect(article.hasAttribute('kp-busy')).toBe(true);
    finish();
    await first;
    expect(article.hasAttribute('kp-busy')).toBe(false);

    const section = document.querySelector('section')!;
    markBusy(section)();
    expect(section.hasAttribute('kp-busy')).toBe(true);
  });
});
