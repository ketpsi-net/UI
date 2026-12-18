import { installRipple, materialRipple } from './ripple';

describe('installRipple', () => {
  let stop: () => void;

  beforeEach(() => {
    document.body.innerHTML = `
      <button kp-button id="ok">OK</button>
      <button kp-button id="off" disabled>Off</button>
      <menu kp-menu><li><button role="menuitem" id="item">Copy</button></li></menu>
      <button id="plain">Plain</button>
      <label id="check-label"><input type="checkbox" kp-checkbox id="check"> Active</label>
      <ul kp-list aria-disabled="true"><li role="option" id="off-option">Off</li></ul>
      <ul kp-list><li role="option" id="option">On</li></ul>`;
    stop = installRipple();
  });

  afterEach(() => stop());

  const press = (id: string, init: PointerEventInit = {}) =>
    document.getElementById(id)!.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, button: 0, ...init }));

  it('marks a pressed button with the press point, and fades it on release', () => {
    const button = document.getElementById('ok')!;
    vi.spyOn(button, 'getBoundingClientRect').mockReturnValue(new DOMRect(10, 20, 100, 40));
    press('ok', { clientX: 30, clientY: 30 });
    expect(button.dataset['kpRipple']).toBe('in');
    expect(button.style.getPropertyValue('--_md-ripple-x')).toBe('20px');
    expect(button.style.getPropertyValue('--_md-ripple-y')).toBe('10px');
    // Farthest corner from (20, 10) in a 100×40 box is (100, 40): hypot(80, 30).
    expect(button.style.getPropertyValue('--_md-ripple-size')).toBe(`${Math.hypot(80, 30)}px`);
    document.dispatchEvent(new PointerEvent('pointerup', { bubbles: true }));
    expect(button.dataset['kpRipple']).toBe('out');
  });

  it('ripples menu items, and from the center on Enter or Space', () => {
    const item = document.getElementById('item')!;
    vi.spyOn(item, 'getBoundingClientRect').mockReturnValue(new DOMRect(0, 0, 80, 20));
    item.dispatchEvent(new KeyboardEvent('keydown', { bubbles: true, key: ' ' }));
    expect(item.dataset['kpRipple']).toBe('in');
    expect(item.style.getPropertyValue('--_md-ripple-x')).toBe('40px');
    item.dispatchEvent(new KeyboardEvent('keyup', { bubbles: true, key: ' ' }));
    expect(item.dataset['kpRipple']).toBe('out');
  });

  it('skips disabled buttons, other elements and secondary buttons', () => {
    press('off');
    press('plain');
    press('ok', { button: 2 });
    expect(document.querySelectorAll('[data-kp-ripple]')).toHaveLength(0);
  });

  it('ripples a checkbox when it or its label is pressed', () => {
    press('check-label');
    expect(document.getElementById('check')!.dataset['kpRipple']).toBe('in');
    expect(document.getElementById('check-label')!.hasAttribute('data-kp-ripple')).toBe(false);
  });

  it('ripples list options, but not inside something disabled', () => {
    press('option');
    press('off-option');
    expect(document.getElementById('option')!.dataset['kpRipple']).toBe('in');
    expect(document.getElementById('off-option')!.hasAttribute('data-kp-ripple')).toBe(false);
  });

  it('stops when the returned function is called', () => {
    stop();
    press('ok');
    expect(document.getElementById('ok')!.hasAttribute('data-kp-ripple')).toBe(false);
  });

  it('is a plugin with a name', () => {
    expect(materialRipple.name).toBe('material-ripple');
  });
});
