# expression.ts
[Source](../src/expression.ts) · Package: @ketpsi-net/ui-forms

## Purpose
A small, safe expression language for form attributes (`data-compute`, `data-show-if`, `data-set`, the `{…}` placeholders in `data-url` and so on). It parses text into a tree once and evaluates the tree against a scope (an object of names and values). It never runs JavaScript.

## Usage
```ts
const expression = compileExpression('round(amount * rate, 2)');
expression.evaluate({ amount: 10, rate: 1.234 }); // 12.34
expression.names;                                 // Set { 'amount', 'rate' }
compileExpression('total > 1000').test({ total: 5 }); // false

compileAssignments('rate = response.rate; total = amount * rate');
fillTemplate('/api/rates/{currency}', { currency: 'EUR' }); // '/api/rates/EUR'
```

## Syntax
- Values: numbers (`12.5`, `.5`, `1e3`), strings (`'text'` or `"text"`, `\` escapes the next character), `true`, `false`, `null`.
- Names: a field name (`amount`) or a path into an object (`response.rate`, `query.id`). A name holds letters (any script), digits, `_` and `$`, and does not start with a digit. It cannot contain `-`, which is minus. A name that is missing is `null`.
- Operators, lowest precedence first: `?:`, `||`, `&&`, `==` `!=`, `<` `<=` `>` `>=`, `+` `-`, `*` `/` `%`, unary `!` and `-`, and `( )`.
- `&&` and `||` return one of their operands (not a boolean) and skip the right side when the left decides.
- `==` and `!=` compare loosely: `'2' == 2` is true, and `null`, `''` and an empty list are alike.
- `<`, `<=`, `>`, `>=` compare as numbers, or as text when both sides are text and at least one is not numeric.
- `+` adds numbers and joins when either side is text. `/` and `%` by 0 give `null`.
- In arithmetic, `null`, empty text and text that is not a number count as 0, `true` as 1.
- Yes or no (`test`, `!`, `?:`, `&&`, `||`): `null`, `''`, `0`, `false` and an empty list are no; everything else is yes.

## Functions
| Function | Returns |
|---|---|
| `round(x, digits?)` | `x` rounded to `digits` decimals (default 0) |
| `floor(x)`, `ceil(x)`, `abs(x)` | As in `Math` |
| `min(…)`, `max(…)` | The smallest or largest of the arguments; lists are flattened |
| `sum(list)` | The total of the numbers in the arguments or lists |
| `len(x)` | The length of a list, or of the text |
| `empty(x)` | Whether `x` is `null`, `''` or an empty list |
| `number(x)` | `x` as a number, `null` when empty |
| `text(x)` | `x` as text, `''` for `null` |
| `today()` | Today's date in the local time zone as `YYYY-MM-DD` |

An unknown function name is an error when the expression is compiled.

`expressionFunctions` lists the same functions as data (`name`, `signature`, `description`, in English), exported from the package root, for an editor's suggestions. It is a separate list from the one the evaluator calls, so a new function must be added to both.

## API
| Member | Meaning |
|---|---|
| `compileExpression(source)` | Parses and returns a `KpExpression`, cached by its text. Throws `KpExpressionError` (with the position) for invalid text |
| `KpExpression.evaluate(scope)` | The value |
| `KpExpression.test(scope)` | The value as yes or no |
| `KpExpression.names` | The names it reads, and the first part of each path (`response.rate` adds `response.rate` and `response`) |
| `compileAssignments(source)` | `field = expression` pairs separated by `;`, as `{ target, expression }[]`; throws when a part has no `=` |
| `fillTemplate(template, scope)` | Replaces each `{expression}` in a URL with its value, URL-encoded (`null` gives nothing); `{{` and `}}` are literal braces |
| `KpExpressionError` | `message` (with the place: `... at 5 in "source"`), `reason` (the message without the place, for an editor that underlines the place itself), `source` (the expression's text), `at` (the 0-based position in `source`) |
| `expressionFunctions` | The functions an expression can call, as `{ name, signature, description }[]` |

## Decisions and why
- **Parsed, never `eval`'d.** The tree has only literals, names, operators, a fixed list of functions and conditionals, so an attribute cannot reach the page's code or globals. This is what lets markup stay free of code; see the security model in [index](index.md).
- **The whole name is looked up first**, then as a path, so a field may itself be called `a.b`. A path only follows own properties (`Object.hasOwn`).
- **Loose, forgiving values.** Form values are often text from inputs and `null` when empty, so a missing name is `null`, empty things are equal and text counts as a number where it can. A division by zero gives `null`.
- **No `-` in names**, because `-` is minus and `a-b` reads as a subtraction.
- **Compiled expressions are cached by text**, because the runtime evaluates the same attributes on every change.
- **`names` is exposed** to know which fields an expression depends on (its doc comment).

## Related
[form-runtime](form-runtime.md) · [Package README](README.md)
