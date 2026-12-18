import { ancestorsOf } from './edit';
import { getAttribute, hasAttribute, textContent, walkElements, type KpHtmlElement, type KpHtmlNode } from './tree';

/**
 * The type of a field's submitted value (as `getFormValue` gives it), for a server to check:
 * - `string`: text, a radio group, a static select, a masked or a free-text field;
 * - `number`: `kp-number`, `type="number"`, a range, a rating;
 * - `boolean`: a lone checkbox (`nullable` for `kp-tristate`);
 * - `date` `YYYY-MM-DD`, `datetime` `YYYY-MM-DDTHH:mm`, `time` `HH:mm` (`kp-date`, `kp-date time`, `kp-time`);
 * - `file`: with `upload`, the reference the uploader returned; without, the file itself (a multipart part);
 * - `lookup`: the value of an item of the lookup `lookup` (its type is the lookup's own).
 * With `multiple`, an array of those.
 */
export type KpFieldValueType = 'string' | 'number' | 'boolean' | 'date' | 'datetime' | 'time' | 'file' | 'lookup';

/** A rule the manifest can't state as a fixed fact, because it depends on other fields or on code. */
export interface KpFieldCondition {
  /**
   * - `required-if`, `valid-if` (with `message`), `compute`: on the field, an expression;
   * - `show-if`, `enable-if`: on the field or a section around it (`from: 'section'`); a hidden or disabled field isn't
   *   sent, so its `required`, `min` and the rest only hold while the condition does;
   * - `validate`: a rule of the form module (`expression` is its name), run in the browser.
   */
  readonly rule: 'required-if' | 'valid-if' | 'show-if' | 'enable-if' | 'validate' | 'compute';
  readonly expression: string;
  readonly message?: string;
  readonly from: 'field' | 'section';
}

export interface KpFieldManifest {
  readonly name: string;
  readonly type: KpFieldValueType;
  /** An array of values: `multiple`, several checkboxes with one name, tags, a multiple list. */
  readonly multiple: boolean;
  /** Only for a tri-state checkbox: `null` is a valid answer ("either"). */
  readonly nullable?: boolean;
  /**
   * `required` with nothing that can turn it off: no `show-if` or `enable-if` on the field or around it. A required field
   * under such a condition is `false` here and its conditions are listed; the server then needs the form's own logic.
   */
  readonly required: boolean;
  /** `required` under a `show-if` or `enable-if`: required while those conditions hold (the field is shown and enabled). */
  readonly requiredWhenShown?: boolean;
  /** `min` / `max`: numbers for `number` fields, the ISO text for dates and times. */
  readonly min?: number | string;
  readonly max?: number | string;
  readonly minLength?: number;
  readonly maxLength?: number;
  /** The native `pattern`, matched against the whole value (`^(?:…)$`). */
  readonly pattern?: string;
  /** A `kp-mask` pattern or registered mask name; the value is the bare text without the mask's literals. */
  readonly mask?: string;
  readonly lookup?: string;
  /** The values a static select, a radio group or a checkbox group can send. */
  readonly options?: readonly string[];
  /** With `kp-file`: the `accept`, `max-size` and `max-files` limits, as written. */
  readonly accept?: string;
  readonly maxSize?: string;
  readonly maxFiles?: number;
  /**
   * `readonly`: shown and sent, but the user can't reach or change it; a computed field is usually `readonly` too. Set
   * when every control has `readonly` (each option of a group), or the field or a section around it does.
   */
  readonly readonly?: boolean;
  /** Always `disabled`: never sent. */
  readonly disabled?: boolean;
  readonly conditions: readonly KpFieldCondition[];
}

export interface KpFormManifest {
  readonly fields: readonly KpFieldManifest[];
}

const isList = (element: KpHtmlElement) =>
  (element.tag === 'ul' || element.tag === 'ol' || element.tag === 'div') && (hasAttribute(element, 'kp-list') || hasAttribute(element, 'kp-order-list'));
const isControl = (element: KpHtmlElement) => ['input', 'select', 'textarea'].includes(element.tag) || isList(element);
const NOT_SENT = new Set(['button', 'submit', 'reset', 'image']);

/**
 * The fields a form sends and the fixed rules on each, for a server to check a submission against: name, value type,
 * `required`, `min` / `max`, lengths, `pattern`, lookup and `multiple`. Rules that depend on other fields or on code
 * (`data-required-if`, `data-valid-if`, `data-show-if` and `data-enable-if` on the field or a section around it,
 * `data-validate`, `data-compute`) are listed as `conditions`; where they can turn `required` off it is `false` and
 * `requiredWhenShown` is set.
 * Plain JSON: send it next to the form's HTML. Run it on a form that passed `checkFormTree`.
 */
export function formManifest(nodes: readonly KpHtmlNode[]): KpFormManifest {
  const groups = new Map<string, KpHtmlElement[]>();
  for (const { element } of walkElements(nodes)) {
    const name = getAttribute(element, 'name');
    if (!name || !isControl(element) || (element.tag === 'input' && NOT_SENT.has((getAttribute(element, 'type') ?? '').toLowerCase()))) continue;
    const group = groups.get(name);
    if (group) group.push(element);
    else groups.set(name, [element]);
  }
  return { fields: [...groups].map(([name, controls]) => describe(nodes, name, controls)) };
}

function describe(nodes: readonly KpHtmlNode[], name: string, controls: KpHtmlElement[]): KpFieldManifest {
  const first = controls[0]!;
  const type = (getAttribute(first, 'type') ?? 'text').toLowerCase();
  const has = (attribute: string) => controls.some(control => hasAttribute(control, attribute));
  const attr = (attribute: string) => getAttribute(first, attribute);

  let valueType: KpFieldValueType = 'string';
  let multiple = false;
  let nullable = false;
  let options: string[] | undefined;
  const lookup = attr('kp-lookup');

  if (first.tag === 'select') {
    multiple = hasAttribute(first, 'multiple');
    if (lookup !== null) valueType = 'lookup';
    else options = optionValues(first);
  } else if (isList(first)) {
    multiple = hasAttribute(first, 'multiple') || hasAttribute(first, 'kp-order-list');
    options = listValues(first);
  } else if (first.tag === 'input') {
    if (type === 'radio') {
      options = controls.map(control => getAttribute(control, 'value') ?? 'on');
      if (hasAttribute(first, 'kp-rating')) valueType = 'number';
    } else if (type === 'checkbox') {
      if (controls.length > 1) {
        multiple = true;
        options = controls.map(control => getAttribute(control, 'value') ?? 'on');
      } else {
        valueType = 'boolean';
        nullable = hasAttribute(first, 'kp-tristate');
      }
    } else if (type === 'file') {
      valueType = 'file';
      multiple = hasAttribute(first, 'multiple');
    } else if (type === 'number' || type === 'range' || hasAttribute(first, 'kp-number')) valueType = 'number';
    else if (hasAttribute(first, 'kp-date')) valueType = attr('time') !== null ? 'datetime' : 'date';
    else if (hasAttribute(first, 'kp-time') || type === 'time') valueType = 'time';
    else if (type === 'date') valueType = 'date';
    else if (type === 'datetime-local') valueType = 'datetime';
    if (hasAttribute(first, 'kp-tags')) multiple = true;
  }

  const conditions: KpFieldCondition[] = [];
  const own = (rule: KpFieldCondition['rule'], attribute: string) => {
    for (const control of controls) {
      const expression = getAttribute(control, attribute);
      if (expression === null || expression.trim() === '') continue;
      const message = rule === 'valid-if' ? getAttribute(control, 'data-message') : null;
      conditions.push(message ? { rule, expression, message, from: 'field' } : { rule, expression, from: 'field' });
      return;
    }
  };
  own('show-if', 'data-show-if');
  own('enable-if', 'data-enable-if');
  own('required-if', 'data-required-if');
  own('valid-if', 'data-valid-if');
  own('validate', 'data-validate');
  own('compute', 'data-compute');
  // Sections around the field (a kp-field wrapper, a fieldset, a card), up to the form.
  let readonlySection = false;
  for (const ancestor of ancestorsOf(nodes as KpHtmlNode[], first)) {
    if (ancestor.tag === 'form') break;
    if (hasAttribute(ancestor, 'readonly')) readonlySection = true;
    for (const [rule, attribute] of [['show-if', 'data-show-if'], ['enable-if', 'data-enable-if']] as const) {
      const expression = getAttribute(ancestor, attribute);
      if (expression !== null && expression.trim() !== '') conditions.push({ rule, expression, from: 'section' });
    }
  }
  const switchable = conditions.some(condition => condition.rule === 'show-if' || condition.rule === 'enable-if');

  const field: Record<string, unknown> = { name, type: valueType, multiple };
  if (nullable) field['nullable'] = true;
  field['required'] = has('required') && !switchable && !(type === 'checkbox' && controls.length > 1);
  if (has('required') && switchable) field['requiredWhenShown'] = true;
  const bound = (attribute: 'min' | 'max') => {
    const value = attr(attribute);
    if (value === null || value.trim() === '') return;
    const number = Number(value);
    field[attribute] = valueType === 'number' && Number.isFinite(number) ? number : value.trim();
  };
  bound('min');
  bound('max');
  for (const [attribute, key] of [['minlength', 'minLength'], ['maxlength', 'maxLength'], ['max-files', 'maxFiles']] as const) {
    const value = Number(attr(attribute));
    if (attr(attribute) !== null && Number.isInteger(value) && value >= 0) field[key] = value;
  }
  if (attr('pattern')) field['pattern'] = attr('pattern');
  if (attr('kp-mask')) field['mask'] = attr('kp-mask');
  if (lookup) field['lookup'] = lookup;
  if (options) field['options'] = options;
  if (valueType === 'file') {
    if (attr('accept')) field['accept'] = attr('accept');
    if (attr('max-size')) field['maxSize'] = attr('max-size');
  }
  // As at runtime: every control (each option of a group) is read-only, or the field or a section around it is.
  if (readonlySection || controls.every(control => hasAttribute(control, 'readonly'))) field['readonly'] = true;
  if (controls.every(control => hasAttribute(control, 'disabled'))) field['disabled'] = true;
  field['conditions'] = conditions;
  return field as unknown as KpFieldManifest;
}

/** The values of a static select's options (`value`, else the text); the empty placeholder option isn't one. */
function optionValues(select: KpHtmlElement): string[] {
  const values: string[] = [];
  for (const { element } of walkElements(select.children)) {
    if (element.tag !== 'option') continue;
    const value = getAttribute(element, 'value') ?? textContent(element).trim();
    if (value !== '') values.push(value);
  }
  return values;
}

function listValues(list: KpHtmlElement): string[] {
  const values: string[] = [];
  for (const { element } of walkElements(list.children)) {
    const value = getAttribute(element, 'data-value');
    if (element.tag === 'li' && value !== null) values.push(value);
  }
  return values;
}
