import { layoutFlow } from './layout';

const box = (id: string, kind?: string) => ({ id, width: 100, height: 40, ...(kind ? { kind } : {}) });

describe('layoutFlow', () => {
  it('puts each node in a column by its longest distance from the start', () => {
    const points = layoutFlow([box('end', 'end'), box('a'), box('start', 'start'), box('b')], [
      { from: 'start', to: 'a' },
      { from: 'a', to: 'b' },
      { from: 'start', to: 'b' },
      { from: 'b', to: 'end' },
    ]);
    const x = (id: string) => points.get(id)!.x;
    expect(x('start')).toBe(0);
    expect(x('a')).toBe(164);
    expect(x('b')).toBe(328); // after a, not next to it, though start connects to it too
    expect(x('end')).toBe(492);
  });

  it('stacks the nodes of a column and centers shorter columns', () => {
    const points = layoutFlow([box('s', 'start'), box('yes'), box('no')], [
      { from: 's', to: 'yes' },
      { from: 's', to: 'no' },
    ]);
    expect(points.get('yes')!.y).toBe(0);
    expect(points.get('no')!.y).toBe(72);
    expect(points.get('s')!.y).toBe(36);
  });

  it('keeps loops from moving their target forward', () => {
    const points = layoutFlow([box('s', 'start'), box('fix'), box('check')], [
      { from: 's', to: 'check' },
      { from: 'check', to: 'fix' },
      { from: 'fix', to: 'check' },
    ]);
    expect(points.get('check')!.x).toBeLessThan(points.get('fix')!.x);
  });

  it('runs right to left, and top to bottom', () => {
    const edges = [{ from: 's', to: 'e' }];
    const rtl = layoutFlow([box('s', 'start'), box('e')], edges, { rtl: true });
    expect(rtl.get('s')!.x).toBeGreaterThan(rtl.get('e')!.x);
    expect(rtl.get('e')!.x).toBe(0);
    const vertical = layoutFlow([box('s', 'start'), box('e')], edges, { direction: 'vertical' });
    expect(vertical.get('e')!.y).toBe(40 + 64);
    expect(vertical.get('e')!.x).toBe(0);
  });

  it('places nodes that nothing reaches, and works without a start kind', () => {
    const points = layoutFlow([box('a'), box('b'), box('lonely')], [{ from: 'a', to: 'b' }]);
    expect(points.size).toBe(3);
    expect(points.get('a')!.x).toBe(0);
    expect(points.get('b')!.x).toBe(164);
  });
});
