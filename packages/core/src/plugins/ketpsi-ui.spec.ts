import { KpBehavior } from '../behaviors/behavior';
import { flushBehaviors, getBehavior, isBehaviorDefined } from '../behaviors/registry';
import { en } from '../locale/locale';
import { fa } from '@ketpsi-net/ui-locale-fa';
import { renderTemplate } from '../dom/template';
import { addIdReference, ensureId } from '../dom/ids';
import { KetPsiUIApi, type KpPlugin } from './ketpsi-ui';

class PluginButton extends KpBehavior<HTMLButtonElement> {
  static readonly attribute = 'kp-plugin-button';
  static readonly hosts = ['button'];
}

describe('KetPsiUIApi', () => {
  it('installs a plugin once and lets it define behaviors', () => {
    const ui = new KetPsiUIApi();
    const install = vi.fn((target: KetPsiUIApi) => target.define(PluginButton));
    const plugin: KpPlugin = { name: 'test-plugin', install };

    ui.use(plugin).use(plugin);
    document.body.innerHTML = '<button kp-plugin-button></button>';
    flushBehaviors();

    expect(install).toHaveBeenCalledOnce();
    expect(ui.isInstalled('test-plugin')).toBe(true);
    expect(isBehaviorDefined('kp-plugin-button')).toBe(true);
    expect(getBehavior(document.querySelector('button')!, PluginButton)).toBeInstanceOf(PluginButton);
  });

  it('reads and sets the locale', () => {
    const ui = new KetPsiUIApi();
    ui.locale = fa;
    expect(ui.locale).toBe(fa);
    ui.locale = en;
  });
});

describe('dom helpers', () => {
  it('renders a cached template as a fresh fragment each time', () => {
    const html = '<span part="a">x</span>';
    const first = renderTemplate(html);
    const second = renderTemplate(html);
    expect(first.firstElementChild?.outerHTML).toBe('<span part="a">x</span>');
    expect(first.firstElementChild).not.toBe(second.firstElementChild);
  });

  it('assigns ids and builds id references without duplicates', () => {
    const element = document.createElement('input');
    const id = ensureId(element, 'kp-test');
    expect(ensureId(element)).toBe(id);
    addIdReference(element, 'aria-describedby', 'a');
    addIdReference(element, 'aria-describedby', 'a');
    addIdReference(element, 'aria-describedby', 'b');
    expect(element.getAttribute('aria-describedby')).toBe('a b');
  });
});
