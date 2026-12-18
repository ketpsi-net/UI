import { getIcon, onIconsRegistered, registerIcons } from './icons';

describe('registerIcons', () => {
  it('stores shapes as a 24×24 SVG data URL, with the namespace', () => {
    registerIcons({ dot: '<circle cx="12" cy="12" r="4"/>' });
    const icon = getIcon('dot')!;
    expect(icon.mirror).toBe(false);
    const svg = decodeURIComponent(icon.url.slice('url("data:image/svg+xml,'.length, -2));
    expect(svg).toBe('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"><circle cx="12" cy="12" r="4"/></svg>');
  });

  it('keeps a whole SVG document, adds a missing namespace once, and keeps mirror', () => {
    registerIcons({
      back: { svg: '<svg viewBox="0 0 16 16"><path d="M10 3 5 8l5 5"/></svg>', mirror: true },
      own: '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 8 8"><path d="M0 0h8"/></svg>',
    });
    const back = decodeURIComponent(getIcon('back')!.url);
    expect(back).toContain('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 16 16">');
    expect(getIcon('back')!.mirror).toBe(true);
    expect(decodeURIComponent(getIcon('own')!.url).match(/xmlns=/g)).toHaveLength(1);
  });

  it('tells listeners, and a later registration replaces a name', () => {
    const controller = new AbortController();
    const listener = vi.fn();
    onIconsRegistered(listener, controller.signal);
    registerIcons({ dot: '<circle cx="12" cy="12" r="6"/>' });
    expect(listener).toHaveBeenCalledTimes(1);
    expect(decodeURIComponent(getIcon('dot')!.url)).toContain('r="6"');
    controller.abort();
    registerIcons({ dot: '<circle cx="12" cy="12" r="2"/>' });
    expect(listener).toHaveBeenCalledTimes(1);
  });
});
