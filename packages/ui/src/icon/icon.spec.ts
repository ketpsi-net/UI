import { flushBehaviors, getIcon, KetPsiUI } from '@ketpsi-net/ui-core';
import { basicIcons } from './basic-icons';
import { KpIcon } from './icon';

describe('kp-icon', () => {
  beforeAll(() => {
    KetPsiUI.define(KpIcon);
    KetPsiUI.icons(basicIcons);
  });

  afterEach(() => {
    document.body.innerHTML = '';
  });

  const render = (html: string) => {
    document.body.innerHTML = html;
    flushBehaviors();
    return document.body.firstElementChild as HTMLElement;
  };

  it('paints the registered icon as a mask and hides it from assistive technology', () => {
    const icon = render('<span kp-icon="search"></span>');
    expect(icon.style.getPropertyValue('--_icon')).toBe(getIcon('search')!.url);
    expect(icon.getAttribute('aria-hidden')).toBe('true');
    expect(icon.hasAttribute('data-mirror')).toBe(false);
  });

  it('is an image when labelled, and marks icons that point somewhere for mirroring', () => {
    const icon = render('<span kp-icon="arrow-end" aria-label="Next"></span>');
    expect(icon.getAttribute('role')).toBe('img');
    expect(icon.hasAttribute('aria-hidden')).toBe(false);
    expect(icon.hasAttribute('data-mirror')).toBe(true);
  });

  it('follows a changed name, and shows an icon registered later', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const icon = render('<span kp-icon="later-icon"></span>');
    expect(icon.hasAttribute('data-missing')).toBe(true);
    KetPsiUI.icons({ 'later-icon': '<path d="M0 0h24"/>' });
    expect(icon.hasAttribute('data-missing')).toBe(false);
    expect(icon.style.getPropertyValue('--_icon')).toBe(getIcon('later-icon')!.url);

    icon.setAttribute('kp-icon', 'close');
    flushBehaviors();
    expect(icon.style.getPropertyValue('--_icon')).toBe(getIcon('close')!.url);
    await new Promise(resolve => setTimeout(resolve));
    expect(warn).not.toHaveBeenCalled();
    warn.mockRestore();
  });

  it('warns once about a name that is still missing after startup', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    render('<span kp-icon="nope"></span><span kp-icon="nope"></span>');
    await new Promise(resolve => setTimeout(resolve));
    expect(warn).toHaveBeenCalledTimes(1);
    warn.mockRestore();
  });

  it('removes only what it added when detached', () => {
    const icon = render('<span kp-icon="plus" aria-hidden="false"></span>');
    icon.removeAttribute('kp-icon');
    flushBehaviors();
    expect(icon.style.getPropertyValue('--_icon')).toBe('');
    expect(icon.getAttribute('aria-hidden')).toBe('false');
  });
});
