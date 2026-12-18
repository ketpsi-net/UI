import { defineBehavior, flushBehaviors, getBehavior } from '@ketpsi-net/ui-core';
import { KpAutosize } from './autosize';

beforeAll(() => defineBehavior(KpAutosize));
afterEach(() => {
  document.body.replaceChildren();
  flushBehaviors();
  vi.restoreAllMocks();
});

function render(attrs = '') {
  document.body.innerHTML = `<form><textarea kp-autosize ${attrs}></textarea></form>`;
  flushBehaviors();
  const textarea = document.querySelector('textarea')!;
  return { textarea, form: document.querySelector('form')!, autosize: getBehavior(textarea, KpAutosize)! };
}

function fakeScrollHeight(textarea: HTMLTextAreaElement) {
  Object.defineProperty(textarea, 'scrollHeight', { configurable: true, get: () => 20 * textarea.value.split('\n').length });
}

describe('kp-autosize', () => {
  it('passes max-rows on as a custom property and follows changes', async () => {
    const { textarea } = render('max-rows="5"');
    expect(textarea.style.getPropertyValue('--_max-rows')).toBe('5');
    textarea.setAttribute('max-rows', '8');
    await Promise.resolve();
    expect(textarea.style.getPropertyValue('--_max-rows')).toBe('8');
    textarea.removeAttribute('max-rows');
    await Promise.resolve();
    expect(textarea.style.getPropertyValue('--_max-rows')).toBe('');
  });

  it('leaves the height to the browser when field-sizing is supported', () => {
    vi.spyOn(KpAutosize, 'native', 'get').mockReturnValue(true);
    const { textarea } = render();
    textarea.value = 'a\nb\nc';
    textarea.dispatchEvent(new Event('input'));
    expect(textarea.style.blockSize).toBe('');
    expect(textarea.hasAttribute('data-kp-autosize-script')).toBe(false);
  });

  it('sets the height on input, on value set from code and on form reset', async () => {
    vi.spyOn(KpAutosize, 'native', 'get').mockReturnValue(false);
    const { textarea, form } = render();
    fakeScrollHeight(textarea);
    expect(textarea.hasAttribute('data-kp-autosize-script')).toBe(true);

    textarea.value = 'a\nb';
    expect(textarea.style.blockSize).toBe('40px');
    textarea.value = 'a\nb\nc';
    textarea.dispatchEvent(new Event('input'));
    expect(textarea.style.blockSize).toBe('60px');
    form.reset();
    await new Promise(resolve => setTimeout(resolve));
    expect(textarea.style.blockSize).toBe('20px');
  });

  it('cleans up when removed', () => {
    vi.spyOn(KpAutosize, 'native', 'get').mockReturnValue(false);
    const { textarea } = render('max-rows="3"');
    textarea.removeAttribute('kp-autosize');
    flushBehaviors();
    expect(textarea.style.blockSize).toBe('');
    expect(textarea.style.getPropertyValue('--_max-rows')).toBe('');
    expect(textarea.hasAttribute('data-kp-autosize-script')).toBe(false);
  });
});
