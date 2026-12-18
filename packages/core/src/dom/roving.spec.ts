import { nextRovingIndex } from './roving';

describe('nextRovingIndex', () => {
  it('moves with arrows, wraps, and follows RTL', () => {
    expect(nextRovingIndex('ArrowRight', 0, 3, { rtl: false })).toBe(1);
    expect(nextRovingIndex('ArrowRight', 0, 3, { rtl: true })).toBe(2);
    expect(nextRovingIndex('ArrowLeft', 2, 3, { rtl: true })).toBe(0);
    expect(nextRovingIndex('ArrowDown', 0, 3)).toBeNull();
    expect(nextRovingIndex('ArrowDown', 2, 3, { orientation: 'vertical' })).toBe(0);
    expect(nextRovingIndex('ArrowDown', 2, 3, { orientation: 'vertical', loop: false })).toBeNull();
  });

  it('skips disabled items and handles Home/End', () => {
    const disabled = (index: number) => index === 0 || index === 3;
    expect(nextRovingIndex('Home', 2, 4, {}, disabled)).toBe(1);
    expect(nextRovingIndex('End', 1, 4, {}, disabled)).toBe(2);
    expect(nextRovingIndex('ArrowRight', 2, 4, { rtl: false }, disabled)).toBe(1);
    expect(nextRovingIndex('a', 0, 4)).toBeNull();
  });
});
