import { getCustomError, setCustomError } from './custom-error';

describe('setCustomError', () => {
  it('keeps one message per source and shows the first one set', () => {
    const input = document.createElement('input');
    setCustomError(input, 'range', 'Too small');
    setCustomError(input, 'server', 'Already exists');
    expect(input.validationMessage).toBe('Too small');

    setCustomError(input, 'range', '');
    expect(input.validationMessage).toBe('Already exists');
    expect(getCustomError(input, 'server')).toBe('Already exists');

    // A source keeps its place: setting it again still comes first.
    setCustomError(input, 'range', 'Too big');
    expect(input.validationMessage).toBe('Too big');

    setCustomError(input, 'range', '');
    setCustomError(input, 'server', '');
    expect(input.validity.valid).toBe(true);
  });

  it('clearing a source that never wrote clears the message, like setCustomValidity', () => {
    const input = document.createElement('input');
    input.setCustomValidity('Set directly');
    setCustomError(input, 'range', '');
    expect(input.validity.valid).toBe(true);
    expect(getCustomError(input, 'range')).toBe('');
  });
});
