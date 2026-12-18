import { afterEach, describe, expect, it } from 'vitest';
import { onFormReset } from './form-reset';

describe('onFormReset', () => {
  afterEach(() => document.body.replaceChildren());

  it('runs after the form put the default values back, and stops when aborted', async () => {
    const form = document.createElement('form');
    const input = document.createElement('input');
    input.defaultValue = 'default';
    form.append(input);
    document.body.append(form);
    input.value = 'typed';

    const seen: string[] = [];
    const controller = new AbortController();
    onFormReset(input, () => seen.push(input.value), controller.signal);

    form.reset();
    await new Promise(resolve => setTimeout(resolve));
    expect(seen).toEqual(['default']);

    controller.abort();
    form.reset();
    await new Promise(resolve => setTimeout(resolve));
    expect(seen).toEqual(['default']);
  });

  it('ignores resets of other forms', async () => {
    const form = document.createElement('form');
    const other = document.createElement('form');
    const input = document.createElement('input');
    form.append(input);
    document.body.append(form, other);

    let calls = 0;
    onFormReset(input, () => (calls += 1), new AbortController().signal);
    other.reset();
    await new Promise(resolve => setTimeout(resolve));
    expect(calls).toBe(0);
  });
});
