import { compileAssignments, compileExpression, fillTemplate, KpExpressionError } from './expression';

const run = (source: string, scope: Record<string, unknown> = {}) => compileExpression(source).evaluate(scope);

describe('compileExpression', () => {
  it('does arithmetic with the usual precedence and parentheses', () => {
    expect(run('2 + 3 * 4')).toBe(14);
    expect(run('(2 + 3) * 4')).toBe(20);
    expect(run('-amount + 10 % 4', { amount: 5 })).toBe(-3);
    expect(run('1 / 0')).toBeNull();
  });

  it('reads fields and paths, a missing name being null', () => {
    expect(run('amount * response.rate', { amount: 2, response: { rate: 1.5 } })).toBe(3);
    expect(run('missing')).toBeNull();
    expect(run('response.missing.deeper', { response: {} })).toBeNull();
    // A field whose name has a dot is found whole.
    expect(run('customer.name', { 'customer.name': 'Ali' })).toBe('Ali');
  });

  it('compares loosely between numbers and numeric text, and treats null and empty text alike', () => {
    expect(run("kind == 'payment'", { kind: 'payment' })).toBe(true);
    expect(run("'2' == 2")).toBe(true);
    expect(run("note == ''", { note: null })).toBe(true);
    expect(run('end >= start', { start: '1403/05/01', end: '1403/05/12' })).toBe(true);
    expect(run('end >= start', { start: 10, end: 9 })).toBe(false);
  });

  it('has short-circuit logic, a conditional and joins text with +', () => {
    expect(run('a && b', { a: 0, b: 1 })).toBe(0);
    expect(run('a || b', { a: '', b: 'x' })).toBe('x');
    expect(run("amount > 100 ? 'high' : 'low'", { amount: 150 })).toBe('high');
    expect(run("'#' + code", { code: 7 })).toBe('#7');
    expect(compileExpression('!items').test({ items: [] })).toBe(true);
  });

  it('has a fixed set of functions', () => {
    expect(run('round(amount * 1.09, 2)', { amount: 10.555 })).toBe(11.5);
    expect(run('max(a, b, 3)', { a: 1, b: 7 })).toBe(7);
    expect(run('sum(items)', { items: [1, 2, '3'] })).toBe(6);
    expect(run('len(code) == 6', { code: 'AB12CD' })).toBe(true);
    expect(run('empty(note)', { note: '' })).toBe(true);
  });

  it('lists the names it reads', () => {
    expect([...compileExpression('amount * response.rate').names].sort()).toEqual(['amount', 'response', 'response.rate']);
  });

  it('refuses anything that is not an expression, saying where', () => {
    expect(() => compileExpression('alert(1)')).toThrow(KpExpressionError);
    expect(() => compileExpression('a = 1')).toThrow(/Unexpected "="/);
    expect(() => compileExpression('(1 + 2')).toThrow(/Expected "\)"/);
    expect(() => compileExpression("'open")).toThrow(/Unclosed text/);
    expect(() => compileExpression('a; b')).toThrow(/Unexpected ";"/);
    // No way to reach JavaScript: properties of objects are only their own.
    expect(run('x.constructor', { x: {} })).toBeNull();
  });
});

describe('compileAssignments and fillTemplate', () => {
  it('reads field = expression pairs', () => {
    const pairs = compileAssignments('rate = response.rate; total = amount * response.rate');
    expect(pairs.map(pair => pair.target)).toEqual(['rate', 'total']);
    expect(pairs[1]!.expression.evaluate({ amount: 2, response: { rate: 3 } })).toBe(6);
    expect(() => compileAssignments('= 1')).toThrow(KpExpressionError);
  });

  it('fills URL placeholders, encoded', () => {
    expect(fillTemplate('/api/rates/{currency}?on={date}', { currency: 'USD', date: '1403/05/12' })).toBe('/api/rates/USD?on=1403%2F05%2F12');
    expect(fillTemplate('/api/{{raw}}/{missing}', {})).toBe('/api/{raw}/');
  });
});
