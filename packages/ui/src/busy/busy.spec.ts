import { defineBehavior, flushBehaviors } from '@ketpsi/ui-core';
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

  it('disables the element while busy and gives it back, leaving an element the page disabled alone', () => {
    render('<div><article id="card" kp-busy>Card</article><button id="save" kp-busy>Save</button><button id="off" disabled kp-busy>Off</button><input id="search" kp-busy kp-busy-interactive></div>');
    const byId = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
    expect(byId('card').inert).toBe(true);
    expect(byId('card').hasAttribute('data-kp-busy-blocked')).toBe(true);
    expect(byId<HTMLButtonElement>('save').disabled).toBe(true);
    expect(byId<HTMLInputElement>('search').disabled).toBe(false);
    for (const id of ['card', 'save', 'off', 'search']) byId(id).removeAttribute('kp-busy');
    flushBehaviors();
    expect(byId('card').inert).toBe(false);
    expect(byId('card').hasAttribute('data-kp-busy-blocked')).toBe(false);
    expect(byId<HTMLButtonElement>('save').disabled).toBe(false);
    expect(byId<HTMLButtonElement>('off').disabled).toBe(true);
  });

  it('keeps the element usable when markBusy is asked to', () => {
    render('<div><input></div>');
    const input = document.querySelector('input')!;
    const release = markBusy(input, { interactive: true });
    flushBehaviors();
    expect(input.hasAttribute('kp-busy-interactive')).toBe(true);
    expect(input.disabled).toBe(false);
    release();
    flushBehaviors();
    expect(input.hasAttribute('kp-busy-interactive')).toBe(false);
    const block = markBusy(input);
    flushBehaviors();
    expect(input.disabled).toBe(true);
    block();
    flushBehaviors();
    expect(input.disabled).toBe(false);
  });
});
