import { observeProperty, setPropertySilently } from './observe-property';

describe('observeProperty', () => {
  it('reports assignments by code with the assigned value, and lets several observers share an element', () => {
    const input = document.createElement('input');
    const first = vi.fn();
    const second = vi.fn();
    const a = new AbortController();
    const b = new AbortController();
    observeProperty(input, 'value', first, a.signal);
    observeProperty(input, 'value', second, b.signal);

    input.value = 'x';
    expect(input.value).toBe('x');
    expect(first).toHaveBeenCalledWith('x');
    expect(second).toHaveBeenCalledWith('x');

    a.abort();
    input.value = 'y';
    expect(first).toHaveBeenCalledTimes(1);
    expect(second).toHaveBeenCalledTimes(2);

    b.abort();
    expect(Object.getOwnPropertyDescriptor(input, 'value')).toBeUndefined();
  });

  it('can set a value without notifying', () => {
    const input = document.createElement('input');
    const listener = vi.fn();
    observeProperty(input, 'value', listener, new AbortController().signal);
    setPropertySilently(input, 'value', 'quiet');
    expect(input.value).toBe('quiet');
    expect(listener).not.toHaveBeenCalled();
  });

  it('observes checked', () => {
    const box = document.createElement('input');
    box.type = 'checkbox';
    const listener = vi.fn();
    observeProperty(box, 'checked', listener, new AbortController().signal);
    box.checked = true;
    expect(box.checked).toBe(true);
    expect(listener).toHaveBeenCalledWith(true);
  });
});
