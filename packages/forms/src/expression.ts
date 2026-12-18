/**
 * A small, safe expression language for form attributes (`data-compute`, `data-show-if`, `data-set` …).
 * It never runs JavaScript: it parses the text into a tree once and evaluates that tree against a scope.
 *
 * - Values: numbers (`12.5`), strings (`'text'` or `"text"`), `true`, `false`, `null`.
 * - Names: a field name (`amount`), or a path into an object (`response.rate`, `query.id`). A name may hold letters,
 *   digits, `_` and `$` (not `-`, which is minus); a missing name is `null`.
 * - Operators, lowest first: `?:`, `||`, `&&`, `== !=`, `< <= > >=`, `+ -`, `* / %`, unary `! -`, and `( )`.
 *   `==` and `!=` compare loosely between numbers and numeric text (`'2' == 2`), and treat `null` and `''` alike.
 *   `+` adds numbers, and joins when either side is text.
 * - Functions: `round(x, digits?)`, `floor`, `ceil`, `abs`, `min(…)`, `max(…)`, `sum(list)`, `len(x)`, `empty(x)`,
 *   `number(x)`, `text(x)`, `today()`.
 */

type Node =
  | { kind: 'literal'; value: unknown }
  | { kind: 'name'; path: string }
  | { kind: 'unary'; operator: '!' | '-'; operand: Node }
  | { kind: 'binary'; operator: string; left: Node; right: Node }
  | { kind: 'conditional'; test: Node; then: Node; otherwise: Node }
  | { kind: 'call'; name: string; args: Node[] };

interface Token {
  readonly type: 'number' | 'string' | 'name' | 'operator' | 'end';
  readonly text: string;
  readonly value?: unknown;
  readonly at: number;
}

/** Thrown for text that is not a valid expression; says where. */
export class KpExpressionError extends Error {
  /** What is wrong, without the place (`Unknown function "x"`), for an editor that underlines the place itself. */
  readonly reason: string;

  constructor(
    message: string,
    /** The expression's text. */
    readonly source: string,
    /** Where in `source` the problem is, 0-based. */
    readonly at: number,
  ) {
    super(`${message} at ${at + 1} in "${source}"`);
    this.name = 'KpExpressionError';
    this.reason = message;
  }
}

const OPERATORS = ['==', '!=', '<=', '>=', '&&', '||', '<', '>', '+', '-', '*', '/', '%', '!', '(', ')', ',', '?', ':'];

function tokenize(source: string): Token[] {
  const tokens: Token[] = [];
  let at = 0;
  while (at < source.length) {
    const char = source[at]!;
    if (/\s/.test(char)) {
      at += 1;
      continue;
    }
    if (/[0-9]/.test(char) || (char === '.' && /[0-9]/.test(source[at + 1] ?? ''))) {
      const match = /^[0-9]*\.?[0-9]+(?:[eE][+-]?[0-9]+)?/.exec(source.slice(at))!;
      tokens.push({ type: 'number', text: match[0], value: Number(match[0]), at });
      at += match[0].length;
      continue;
    }
    if (char === "'" || char === '"') {
      let end = at + 1;
      let text = '';
      while (end < source.length && source[end] !== char) {
        if (source[end] === '\\' && end + 1 < source.length) end += 1;
        text += source[end];
        end += 1;
      }
      if (end >= source.length) throw new KpExpressionError('Unclosed text', source, at);
      tokens.push({ type: 'string', text: source.slice(at, end + 1), value: text, at });
      at = end + 1;
      continue;
    }
    if (/[\p{L}_$]/u.test(char)) {
      const match = /^[\p{L}_$][\p{L}\p{N}_$]*(?:\.[\p{L}_$][\p{L}\p{N}_$]*)*/u.exec(source.slice(at))!;
      tokens.push({ type: 'name', text: match[0], at });
      at += match[0].length;
      continue;
    }
    const operator = OPERATORS.find(candidate => source.startsWith(candidate, at));
    if (!operator) throw new KpExpressionError(`Unexpected "${char}"`, source, at);
    tokens.push({ type: 'operator', text: operator, at });
    at += operator.length;
  }
  tokens.push({ type: 'end', text: '', at: source.length });
  return tokens;
}

const PRECEDENCE: Record<string, number> = {
  '||': 1,
  '&&': 2,
  '==': 3,
  '!=': 3,
  '<': 4,
  '<=': 4,
  '>': 4,
  '>=': 4,
  '+': 5,
  '-': 5,
  '*': 6,
  '/': 6,
  '%': 6,
};

function parse(source: string): Node {
  const tokens = tokenize(source);
  let position = 0;
  const peek = () => tokens[position]!;
  const next = () => tokens[position++]!;
  const expect = (text: string) => {
    const token = next();
    if (token.text !== text || token.type !== 'operator') throw new KpExpressionError(`Expected "${text}"`, source, token.at);
  };

  const primary = (): Node => {
    const token = next();
    if (token.type === 'number' || token.type === 'string') return { kind: 'literal', value: token.value };
    if (token.type === 'name') {
      if (token.text === 'true') return { kind: 'literal', value: true };
      if (token.text === 'false') return { kind: 'literal', value: false };
      if (token.text === 'null') return { kind: 'literal', value: null };
      if (peek().text === '(' && peek().type === 'operator') {
        if (!(token.text in FUNCTIONS)) throw new KpExpressionError(`Unknown function "${token.text}"`, source, token.at);
        next();
        const args: Node[] = [];
        if (peek().text !== ')') {
          do args.push(conditional());
          while (peek().text === ',' && next());
        }
        expect(')');
        return { kind: 'call', name: token.text, args };
      }
      return { kind: 'name', path: token.text };
    }
    if (token.type === 'operator' && token.text === '(') {
      const inner = conditional();
      expect(')');
      return inner;
    }
    if (token.type === 'operator' && (token.text === '!' || token.text === '-')) return { kind: 'unary', operator: token.text, operand: primary() };
    throw new KpExpressionError(token.type === 'end' ? 'Unexpected end' : `Unexpected "${token.text}"`, source, token.at);
  };

  const binary = (minimum: number): Node => {
    let left = primary();
    for (;;) {
      const token = peek();
      const precedence = token.type === 'operator' ? PRECEDENCE[token.text] : undefined;
      if (precedence === undefined || precedence < minimum) return left;
      next();
      left = { kind: 'binary', operator: token.text, left, right: binary(precedence + 1) };
    }
  };

  const conditional = (): Node => {
    const test = binary(1);
    if (peek().text !== '?' || peek().type !== 'operator') return test;
    next();
    const then = conditional();
    expect(':');
    return { kind: 'conditional', test, then, otherwise: conditional() };
  };

  const tree = conditional();
  const rest = peek();
  if (rest.type !== 'end') throw new KpExpressionError(`Unexpected "${rest.text}"`, source, rest.at);
  return tree;
}

const toNumber = (value: unknown): number => {
  if (typeof value === 'number') return value;
  if (typeof value === 'boolean') return value ? 1 : 0;
  if (value === null || value === undefined || value === '') return 0;
  const number = Number(value);
  return Number.isNaN(number) ? 0 : number;
};

const isEmpty = (value: unknown) => value === null || value === undefined || value === '' || (Array.isArray(value) && value.length === 0);

const truthy = (value: unknown) => !isEmpty(value) && value !== false && value !== 0;

function looseEqual(left: unknown, right: unknown): boolean {
  if (isEmpty(left) && isEmpty(right)) return true;
  if (typeof left === 'number' || typeof right === 'number') {
    const a = typeof left === 'number' ? left : Number(left);
    const b = typeof right === 'number' ? right : Number(right);
    if (!Number.isNaN(a) && !Number.isNaN(b)) return a === b;
  }
  if (typeof left === 'boolean' || typeof right === 'boolean') return truthy(left) === truthy(right);
  return String(left ?? '') === String(right ?? '');
}

const FUNCTIONS: Record<string, (...args: unknown[]) => unknown> = {
  round: (value, digits = 0) => {
    const factor = 10 ** toNumber(digits);
    return Math.round(toNumber(value) * factor) / factor;
  },
  floor: value => Math.floor(toNumber(value)),
  ceil: value => Math.ceil(toNumber(value)),
  abs: value => Math.abs(toNumber(value)),
  min: (...values) => Math.min(...values.flat().map(toNumber)),
  max: (...values) => Math.max(...values.flat().map(toNumber)),
  sum: (...values) => values.flat().reduce<number>((total, value) => total + toNumber(value), 0),
  len: value => (Array.isArray(value) ? value.length : String(value ?? '').length),
  empty: value => isEmpty(value),
  number: value => (isEmpty(value) ? null : toNumber(value)),
  text: value => (value === null || value === undefined ? '' : String(value)),
  today: () => {
    const now = new Date();
    return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
  },
};

/** The functions an expression can call, for an editor's suggestions. */
export const expressionFunctions: readonly { readonly name: string; readonly signature: string; readonly description: string }[] = [
  { name: 'round', signature: 'round(x, digits?)', description: 'x rounded, to `digits` decimals (default 0).' },
  { name: 'floor', signature: 'floor(x)', description: 'x rounded down.' },
  { name: 'ceil', signature: 'ceil(x)', description: 'x rounded up.' },
  { name: 'abs', signature: 'abs(x)', description: 'x without its sign.' },
  { name: 'min', signature: 'min(a, b, …)', description: 'The smallest of the values (lists are opened).' },
  { name: 'max', signature: 'max(a, b, …)', description: 'The largest of the values (lists are opened).' },
  { name: 'sum', signature: 'sum(list)', description: 'The values added up.' },
  { name: 'len', signature: 'len(x)', description: 'The number of items in a list, or of characters in text.' },
  { name: 'empty', signature: 'empty(x)', description: 'Whether x is null, empty text or an empty list.' },
  { name: 'number', signature: 'number(x)', description: 'x as a number; empty stays null.' },
  { name: 'text', signature: 'text(x)', description: 'x as text; null is empty text.' },
  { name: 'today', signature: 'today()', description: "Today's date as YYYY-MM-DD." },
];

/** Looks a name up: the whole name first (a field may be called `a.b`), then as a path through objects. */
function resolve(scope: Record<string, unknown>, path: string): unknown {
  if (path in scope) return scope[path] ?? null;
  let value: unknown = scope;
  for (const part of path.split('.')) {
    if (value === null || typeof value !== 'object' || !Object.hasOwn(value, part)) return null;
    value = (value as Record<string, unknown>)[part];
  }
  return value ?? null;
}

function evaluate(node: Node, scope: Record<string, unknown>): unknown {
  switch (node.kind) {
    case 'literal':
      return node.value;
    case 'name':
      return resolve(scope, node.path);
    case 'unary': {
      const value = evaluate(node.operand, scope);
      return node.operator === '!' ? !truthy(value) : -toNumber(value);
    }
    case 'conditional':
      return truthy(evaluate(node.test, scope)) ? evaluate(node.then, scope) : evaluate(node.otherwise, scope);
    case 'call':
      return FUNCTIONS[node.name]!(...node.args.map(arg => evaluate(arg, scope)));
    case 'binary': {
      if (node.operator === '&&') {
        const left = evaluate(node.left, scope);
        return truthy(left) ? evaluate(node.right, scope) : left;
      }
      if (node.operator === '||') {
        const left = evaluate(node.left, scope);
        return truthy(left) ? left : evaluate(node.right, scope);
      }
      const left = evaluate(node.left, scope);
      const right = evaluate(node.right, scope);
      switch (node.operator) {
        case '==':
          return looseEqual(left, right);
        case '!=':
          return !looseEqual(left, right);
        case '<':
        case '<=':
        case '>':
        case '>=': {
          const textual = typeof left === 'string' && typeof right === 'string' && (Number.isNaN(Number(left)) || Number.isNaN(Number(right)));
          const a = textual ? left : toNumber(left);
          const b = textual ? right : toNumber(right);
          return node.operator === '<' ? a < b : node.operator === '<=' ? a <= b : node.operator === '>' ? a > b : a >= b;
        }
        case '+':
          return typeof left === 'string' || typeof right === 'string' ? `${left ?? ''}${right ?? ''}` : toNumber(left) + toNumber(right);
        case '-':
          return toNumber(left) - toNumber(right);
        case '*':
          return toNumber(left) * toNumber(right);
        case '/': {
          const divisor = toNumber(right);
          return divisor === 0 ? null : toNumber(left) / divisor;
        }
        default: {
          const divisor = toNumber(right);
          return divisor === 0 ? null : toNumber(left) % divisor;
        }
      }
    }
  }
}

function collectNames(node: Node, names: Set<string>): void {
  switch (node.kind) {
    case 'name':
      names.add(node.path);
      names.add(node.path.split('.')[0]!);
      break;
    case 'unary':
      collectNames(node.operand, names);
      break;
    case 'binary':
      collectNames(node.left, names);
      collectNames(node.right, names);
      break;
    case 'conditional':
      collectNames(node.test, names);
      collectNames(node.then, names);
      collectNames(node.otherwise, names);
      break;
    case 'call':
      for (const arg of node.args) collectNames(arg, names);
      break;
    default:
      break;
  }
}

/** A parsed expression: evaluate it against a scope as often as needed. */
export interface KpExpression {
  readonly source: string;
  /** The names it reads (and the first part of each path), to know which fields it depends on. */
  readonly names: ReadonlySet<string>;
  evaluate(scope: Record<string, unknown>): unknown;
  /** The result as a yes or no: `null`, `''`, `0`, `false` and an empty list are no. */
  test(scope: Record<string, unknown>): boolean;
}

const cache = new Map<string, KpExpression>();

/** Parses an expression (cached by its text). Throws `KpExpressionError` for invalid text. */
export function compileExpression(source: string): KpExpression {
  const cached = cache.get(source);
  if (cached) return cached;
  const tree = parse(source);
  const names = new Set<string>();
  collectNames(tree, names);
  const expression: KpExpression = {
    source,
    names,
    evaluate: scope => evaluate(tree, scope),
    test: scope => truthy(evaluate(tree, scope)),
  };
  cache.set(source, expression);
  return expression;
}

/**
 * Parses assignments separated by `;`: `rate = response.rate; total = amount * rate`. Each target is a field name.
 */
export function compileAssignments(source: string): { target: string; expression: KpExpression }[] {
  return source
    .split(';')
    .map(part => part.trim())
    .filter(Boolean)
    .map(part => {
      const at = part.search(/(?<![=!<>])=(?!=)/);
      if (at <= 0) throw new KpExpressionError('Expected "field = expression"', part, 0);
      return { target: part.slice(0, at).trim(), expression: compileExpression(part.slice(at + 1).trim()) };
    });
}

/** Fills `{name}` placeholders in a URL from the scope, each value URL-encoded. `{{` and `}}` are literal braces. */
export function fillTemplate(template: string, scope: Record<string, unknown>): string {
  return template.replace(/\{\{|\}\}|\{([^{}]+)\}/g, (match, name: string | undefined) => {
    if (match === '{{') return '{';
    if (match === '}}') return '}';
    const value = compileExpression(name!.trim()).evaluate(scope);
    return value === null || value === undefined ? '' : encodeURIComponent(String(value));
  });
}
