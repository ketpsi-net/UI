import { KetPsiUI } from '../plugins/ketpsi-ui';
import { defineTheme, getTheme, getThemes, onThemeChange, setTheme } from './theme';

const sheets = () => [...document.adoptedStyleSheets, ...document.querySelectorAll('style[data-kp-theme]')];

afterEach(() => setTheme(null));

describe('themes', () => {
  it('registers a theme as a plugin and switches between themes, running and undoing their setup', () => {
    const cleanup = vi.fn();
    const setup = vi.fn(() => cleanup);
    const dark = defineTheme({ id: 'test-dark', css: '@layer kp.theme { :root { --kp-color-primary: black; } }', setup });
    const light = defineTheme({ id: 'test-light', label: 'Light', css: ':root { --kp-color-primary: white; }' });
    KetPsiUI.use(dark).use(light);
    expect(getThemes().map(theme => theme.id)).toEqual(expect.arrayContaining(['test-dark', 'test-light']));
    expect(dark.label).toBe('test-dark');

    const changes = vi.fn();
    onThemeChange(changes);
    KetPsiUI.theme = 'test-dark';
    expect(getTheme()).toBe(dark);
    expect(document.documentElement.dataset['kpTheme']).toBe('test-dark');
    expect(setup).toHaveBeenCalledWith(document);
    expect(sheets()).toHaveLength(1);

    KetPsiUI.theme = light;
    expect(cleanup).toHaveBeenCalledOnce();
    expect(document.documentElement.dataset['kpTheme']).toBe('test-light');
    expect(sheets()).toHaveLength(1);

    KetPsiUI.theme = null;
    expect(getTheme()).toBeNull();
    expect(document.documentElement.hasAttribute('data-kp-theme')).toBe(false);
    expect(sheets()).toHaveLength(0);
    expect(changes).toHaveBeenCalledTimes(3);
  });

  it('ignores an unknown id with a warning', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    setTheme('missing');
    expect(getTheme()).toBeNull();
    expect(warn).toHaveBeenCalled();
    warn.mockRestore();
  });
});
