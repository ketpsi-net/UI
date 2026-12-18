/**
 * What a form designer offers: the components it can place (its palette), the markup each one adds, and the settings
 * each one has (its properties panel). The checker uses the same list to know which attributes are expected, so the
 * designer and the checker always agree.
 */

/** How a setting is edited, and checked. */
export type KpPropertyKind =
  /** Free text. */
  | 'text'
  /** A number. */
  | 'number'
  /** Present or absent (`required`, `multiple`). */
  | 'boolean'
  /** One of `choices`. */
  | 'choice'
  /** A formula of the expression language (`data-compute`, `data-show-if`). */
  | 'expression'
  /** `target = formula; …` (`data-set`, `data-load-set`). */
  | 'assignments'
  /** A URL with `{field}` placeholders (`data-url`). */
  | 'url'
  /** One field's name (`name`, `for`). */
  | 'field'
  /** A comma list of field names (`data-clear-on`). */
  | 'fields'
  /** An action: `kp.request`, …, or one of the module's actions. */
  | 'action'
  /** A comma list of actions (`data-then`). */
  | 'actions'
  /** One of the module's rules (`data-validate`). */
  | 'rule'
  /** An icon name. */
  | 'icon'
  /** A registered lookup name. */
  | 'lookup'
  /** A registered mask name, or a pattern. */
  | 'mask';

export interface KpPropertySpec {
  /** The attribute it writes. */
  readonly attribute: string;
  /** Its label in a properties panel (English; a designer may translate it). */
  readonly label: string;
  readonly kind: KpPropertyKind;
  /** For `choice`: the allowed values. */
  readonly choices?: readonly string[];
  /** The value the component uses when the attribute is absent, when there is one. */
  readonly default?: string;
  /** One line on what it does. */
  readonly description?: string;
  /**
   * Which element of the item carries it: `control` (the input, select, … inside a field) or `host` (the item's own
   * root element). Default `host`.
   */
  readonly on?: 'host' | 'control';
}

/** Which element an item's root is, so a designer can tell which item a piece of markup belongs to. */
export interface KpCatalogMatch {
  /** The element's tag, lower case. */
  readonly element: string;
  /** An attribute the element must have (`kp-number`). */
  readonly attribute?: string;
  /** For `input`: its `type`. */
  readonly type?: string;
}

export type KpCatalogCategory = 'field' | 'choice' | 'layout' | 'action' | 'display';

export interface KpCatalogItem {
  /** Stable id (`number`, `lookup`, `grid`). */
  readonly id: string;
  /** Its name in a palette (English). */
  readonly label: string;
  readonly category: KpCatalogCategory;
  /** One line on what it is for. */
  readonly description: string;
  /**
   * The markup the designer inserts. `{name}` and `{id}` stand for a field name and an id the designer makes unique;
   * `{label}` for the label text.
   */
  readonly snippet: string;
  /**
   * For field items, which are a `kp-field` wrapper around a label and a control: what the control is. The item's root
   * (`kp-field`) is matched by `match`; the control by `control`.
   */
  readonly control?: KpCatalogMatch;
  readonly match: KpCatalogMatch;
  /** Its own settings. The settings every field has (`behaviorProperties`) are not repeated. */
  readonly properties: readonly KpPropertySpec[];
}

/** Settings every field or section has, from @ketpsi-net/ui-forms: conditions, formulas, actions. */
export const behaviorProperties: readonly KpPropertySpec[] = [
  { attribute: 'data-show-if', label: 'Show when', kind: 'expression', description: 'Shown only while the formula is true; hidden fields are disabled and not sent.' },
  { attribute: 'data-enable-if', label: 'Enabled when', kind: 'expression', description: 'Enabled only while the formula is true.' },
  { attribute: 'data-required-if', label: 'Required when', kind: 'expression', on: 'control', description: 'Required only while the formula is true.' },
  { attribute: 'data-compute', label: 'Computed as', kind: 'expression', on: 'control', description: 'Kept equal to the formula as other fields change.' },
  { attribute: 'data-valid-if', label: 'Valid when', kind: 'expression', on: 'control', description: 'Invalid while the formula is false.' },
  { attribute: 'data-message', label: 'Message when invalid', kind: 'text', on: 'control', description: 'The message for Valid when.' },
  { attribute: 'data-validate', label: 'Rule', kind: 'rule', on: 'control', description: "One of the form module's rules." },
  { attribute: 'data-clear-on', label: 'Clear when these change', kind: 'fields', on: 'control' },
  ...actionProperties('control'),
];

/** Settings of anything that runs an action: a field (on change) or a button (on click). */
export function actionProperties(on: 'host' | 'control'): KpPropertySpec[] {
  return [
    { attribute: 'data-action', label: 'Action', kind: 'action', on },
    { attribute: 'data-action-on', label: 'Run on', kind: 'choice', choices: ['change', 'input'], default: 'change', on, description: 'For a field: after a change, or on every keystroke.' },
    { attribute: 'data-url', label: 'URL', kind: 'url', on },
    { attribute: 'data-method', label: 'Method', kind: 'choice', choices: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE'], on },
    { attribute: 'data-body', label: 'Send', kind: 'text', on, description: '`form` (all values), `none`, or a comma list of field names.' },
    { attribute: 'data-set', label: 'Write from the answer', kind: 'assignments', on, description: '`field = response.x; …`' },
    { attribute: 'data-then', label: 'Then run', kind: 'actions', on },
    { attribute: 'data-success', label: 'Success message', kind: 'text', on },
    { attribute: 'data-error', label: 'Error message', kind: 'text', on, description: '`none` shows no message.' },
  ];
}

/** Settings of the form itself. */
export const formProperties: readonly KpPropertySpec[] = [
  { attribute: 'kp-form-module', label: 'Module', kind: 'text', description: 'The name the form.ts module is registered under.' },
  { attribute: 'aria-label', label: 'Title (for screen readers)', kind: 'text' },
  { attribute: 'data-load-url', label: 'Load from', kind: 'url' },
  { attribute: 'data-load-set', label: 'Write when loaded', kind: 'assignments' },
  { attribute: 'data-submit-url', label: 'Submit to', kind: 'url' },
  { attribute: 'data-submit-method', label: 'Submit method', kind: 'choice', choices: ['POST', 'PUT', 'PATCH'], default: 'POST' },
];

const spec = (attribute: string, label: string, kind: KpPropertyKind, more: Partial<KpPropertySpec> = {}): KpPropertySpec => ({ attribute, label, kind, ...more });
const flag = (attribute: string, label: string, description?: string): KpPropertySpec => (description ? spec(attribute, label, 'boolean', { description }) : spec(attribute, label, 'boolean'));
/** The same settings, placed on the control inside a field. */
const onControl = (specs: readonly KpPropertySpec[]): KpPropertySpec[] => specs.map(item => ({ ...item, on: 'control' as const }));
const numbers = (from: number, to: number): string[] => Array.from({ length: to - from + 1 }, (_, index) => String(from + index));
const indent = (markup: string, by: string): string => markup.split('\n').map(line => by + line).join('\n');

const nameSetting = spec('name', 'Name', 'field', { description: 'The key the value is sent and read under.' });
const requiredSetting = flag('required', 'Required');
const readonlySetting = flag('readonly', 'Read only', "Shown and sent, but the user can't reach or change it.");
const disabledSetting = flag('disabled', 'Disabled');
const placeholderSetting = spec('placeholder', 'Placeholder', 'text');
const digitsSetting = spec('digits', 'Digits', 'text', { description: '`latn` keeps Latin digits; by default the digits of the page.' });
const transformSetting = spec('transform', 'Letter case', 'choice', { choices: ['upper', 'lower'] });
/** The attributes of a plain text box. */
const textBoxSettings: KpPropertySpec[] = [
  requiredSetting,
  readonlySetting,
  disabledSetting,
  placeholderSetting,
  spec('minlength', 'Minimum length', 'number'),
  spec('maxlength', 'Maximum length', 'number'),
  spec('pattern', 'Pattern', 'text', { description: 'A regular expression the whole value must match.' }),
  spec('autocomplete', 'Autocomplete', 'text', { description: 'The browser autofill hint (`off`, `email`, `new-password`, …).' }),
];
const adornmentSettings: KpPropertySpec[] = [
  spec('kp-prefix', 'Prefix', 'text', { description: 'Text shown inside the box before the value.' }),
  spec('kp-suffix', 'Suffix', 'text', { description: 'Text shown inside the box after the value.' }),
];
const spanChoices = [...numbers(1, 12), 'full'];
const alignChoices = ['start', 'center', 'end', 'stretch'];
/** Where an element sits in the grid around it: columns, rows and its own alignment in its cell. */
const gridChildSettings: KpPropertySpec[] = [
  spec('span', 'Columns', 'choice', { choices: spanChoices, description: 'Columns taken in a grid.' }),
  spec('span-sm', 'Columns (small)', 'choice', { choices: spanChoices, description: 'From a grid 36rem wide.' }),
  spec('span-md', 'Columns (medium)', 'choice', { choices: spanChoices, description: 'From a grid 48rem wide.' }),
  spec('span-lg', 'Columns (large)', 'choice', { choices: spanChoices, description: 'From a grid 64rem wide.' }),
  spec('span-xl', 'Columns (extra large)', 'choice', { choices: spanChoices, description: 'From a grid 80rem wide.' }),
  spec('start', 'Start column', 'choice', { choices: numbers(1, 12) }),
  spec('row', 'Row', 'choice', { choices: numbers(1, 12), description: 'The grid row it starts in.' }),
  spec('row-span', 'Rows', 'choice', { choices: numbers(1, 12), description: 'Rows taken in a grid.' }),
  spec('justify-self', 'Horizontal alignment', 'choice', { choices: alignChoices, description: "Across its cell; overrides the grid's." }),
  spec('align-self', 'Vertical alignment', 'choice', { choices: alignChoices, description: "Down its cell; overrides the grid's." }),
];
const textAlignSetting = spec('text-align', 'Text alignment', 'choice', { choices: ['start', 'center', 'end'], description: 'Where the text sits inside the box. Start and end follow the page direction.' });
/** What the field wrapper itself has: its place in a grid and where its hint and error show. */
const fieldHostSettings: KpPropertySpec[] = [
  ...gridChildSettings,
  spec('hint-display', 'Hint display', 'choice', { choices: ['inline'], description: 'By default the hint is a bubble; `inline` keeps it as a line under the control.' }),
  spec('error-display', 'Error display', 'choice', { choices: ['hover', 'inline'], description: 'By default the error stays in a bubble; `hover` shows it only on hover and focus, `inline` as a line under the control.' }),
  spec('label-position', 'Label position', 'choice', { choices: ['above'], description: 'Keeps the label above the box in themes with floating labels.' }),
];

interface FieldConfig {
  readonly id: string;
  readonly label: string;
  readonly description: string;
  readonly category?: KpCatalogCategory;
  /** The control's markup, with `{id}` and `{name}`. */
  readonly markup: string;
  readonly control: KpCatalogMatch;
  /** The control's own settings (the name is added). */
  readonly settings: readonly KpPropertySpec[];
  /** False when the control has no `name` of its own (a range slider's two inputs have theirs). */
  readonly named?: boolean;
  /** Settings of the `kp-field` wrapper itself, before its grid and display settings. */
  readonly hostSettings?: readonly KpPropertySpec[];
}

/** A `kp-field` wrapper around a label and a control. */
function fieldItem(config: FieldConfig): KpCatalogItem {
  return {
    id: config.id,
    label: config.label,
    category: config.category ?? 'field',
    description: config.description,
    snippet: `<div kp-field>\n  <label for="{id}">{label}</label>\n${indent(config.markup, '  ')}\n</div>`,
    match: { element: 'div', attribute: 'kp-field' },
    control: config.control,
    properties: [...onControl(config.named === false ? config.settings : [nameSetting, ...config.settings]), ...(config.hostSettings ?? []), textAlignSetting, ...fieldHostSettings],
  };
}

const colorChoices = ['neutral', 'danger', 'success', 'warning'];
const toneChoices = ['primary', 'success', 'warning', 'danger', 'neutral'];

/**
 * Every component a designer can place, in palette order. Field items are a `kp-field` wrapper with a label and a
 * control; their `snippet` is the whole wrapper.
 */
export const formCatalog: readonly KpCatalogItem[] = [
  // Fields
  fieldItem({
    id: 'text',
    label: 'Text',
    description: 'A single line of text.',
    markup: '<input type="text" id="{id}" name="{name}">',
    control: { element: 'input', type: 'text' },
    settings: [...textBoxSettings, ...adornmentSettings],
  }),
  fieldItem({
    id: 'textarea',
    label: 'Text area',
    description: 'Several lines of text; its height follows the text.',
    markup: '<textarea kp-autosize rows="2" id="{id}" name="{name}"></textarea>',
    control: { element: 'textarea' },
    settings: [
      flag('kp-autosize', 'Grow with the text'),
      spec('rows', 'Minimum rows', 'number'),
      spec('max-rows', 'Maximum rows', 'number', { description: 'Past this many rows the text area scrolls.' }),
      ...textBoxSettings.filter(item => item.attribute !== 'pattern'),
    ],
  }),
  fieldItem({
    id: 'number',
    label: 'Number',
    description: 'A number typed in the digits of the page, with optional grouping and decimals.',
    markup: '<input type="text" kp-number id="{id}" name="{name}">',
    control: { element: 'input', type: 'text', attribute: 'kp-number' },
    settings: [
      flag('kp-number', 'Number input'),
      spec('precision', 'Decimal places', 'number', { default: '0' }),
      spec('decimal-separator', 'Decimal separator', 'text', { description: 'Default: the locale decimal separator.' }),
      spec('group-separator', 'Group separator', 'text', { description: 'Turns thousands grouping on; empty means `,`.' }),
      spec('group-size', 'Group size', 'number', { default: '3' }),
      spec('min', 'Minimum', 'number'),
      spec('max', 'Maximum', 'number'),
      flag('negative', 'Allow negative', 'Allows a leading minus.'),
      digitsSetting,
      requiredSetting,
      readonlySetting,
      disabledSetting,
      placeholderSetting,
      ...adornmentSettings,
    ],
  }),
  fieldItem({
    id: 'date',
    label: 'Date',
    description: 'A date in the calendar of the page, with a calendar popup; the value is an ISO date.',
    markup: '<input type="text" kp-date id="{id}" name="{name}">',
    control: { element: 'input', type: 'text', attribute: 'kp-date' },
    settings: [
      flag('kp-date', 'Date input'),
      spec('min', 'Earliest', 'text', { description: 'An ISO date (`2024-03-20`), or a date-time with Time.' }),
      spec('max', 'Latest', 'text', { description: 'An ISO date (`2024-03-20`), or a date-time with Time.' }),
      spec('calendar', 'Calendar', 'text', { description: 'A registered calendar id: `gregory`, `persian`, `islamic`. Default: the locale calendar.' }),
      spec('time', 'Time', 'text', { description: 'Present: a date and time; `seconds` adds seconds.' }),
      digitsSetting,
      requiredSetting,
      readonlySetting,
      disabledSetting,
      placeholderSetting,
    ],
  }),
  {
    id: 'date-range',
    label: 'Date range',
    category: 'field',
    description: 'A from and to date pair; the end cannot be before the start.',
    snippet: [
      '<fieldset kp-fieldset kp-date-range>',
      '  <legend>{label}</legend>',
      '  <div kp-field>',
      '    <label for="{id}_from">From</label>',
      '    <input type="text" kp-date id="{id}_from" name="{name}_from">',
      '  </div>',
      '  <div kp-field>',
      '    <label for="{id}_to">To</label>',
      '    <input type="text" kp-date id="{id}_to" name="{name}_to">',
      '  </div>',
      '</fieldset>',
    ].join('\n'),
    match: { element: 'fieldset', attribute: 'kp-date-range' },
    properties: [
      spec('presets', 'Quick picks', 'text', { description: 'Shows quick picks after the inputs. Empty: all of `today week month last-month year`; or a list such as `month last-month`.' }),
      readonlySetting,
      disabledSetting,
      ...fieldHostSettings,
    ],
  },
  fieldItem({
    id: 'time',
    label: 'Time',
    description: 'A time of day, typed 24-hour; the value is `HH:mm`.',
    markup: '<input type="text" kp-time id="{id}" name="{name}">',
    control: { element: 'input', type: 'text', attribute: 'kp-time' },
    settings: [
      flag('kp-time', 'Time input'),
      spec('value', 'Starting time', 'text', { description: '`HH:mm` or `HH:mm:ss`.' }),
      spec('min', 'Earliest', 'text', { description: '`HH:mm` or `HH:mm:ss`.' }),
      spec('max', 'Latest', 'text', { description: '`HH:mm` or `HH:mm:ss`.' }),
      spec('step', 'Step (seconds)', 'number', { description: 'How far the arrow keys move the minute (`900` is 15 minutes).' }),
      flag('seconds', 'With seconds', 'Value `HH:mm:ss` instead of `HH:mm`.'),
      digitsSetting,
      requiredSetting,
      readonlySetting,
      disabledSetting,
      placeholderSetting,
    ],
  }),
  fieldItem({
    id: 'mask',
    label: 'Mask',
    description: 'A text input that follows a pattern, such as a card number or a code.',
    markup: '<input type="text" kp-mask="aaa-9999" id="{id}" name="{name}">',
    control: { element: 'input', type: 'text', attribute: 'kp-mask' },
    settings: [
      spec('kp-mask', 'Mask', 'mask', { description: 'The name of a registered mask, or a pattern written in place.' }),
      transformSetting,
      requiredSetting,
      readonlySetting,
      disabledSetting,
      placeholderSetting,
      ...adornmentSettings,
    ],
  }),
  fieldItem({
    id: 'password',
    label: 'Password',
    description: 'A password with a button that shows and hides what was typed.',
    markup: '<input type="password" kp-password id="{id}" name="{name}">',
    control: { element: 'input', type: 'password', attribute: 'kp-password' },
    settings: [flag('kp-password', 'Show / hide button'), ...textBoxSettings],
  }),
  fieldItem({
    id: 'lookup',
    label: 'Lookup',
    description: 'A select filled from a registered lookup, with a searchable popup.',
    markup: '<select kp-lookup="" id="{id}" name="{name}"></select>',
    control: { element: 'select', attribute: 'kp-lookup' },
    settings: [
      spec('kp-lookup', 'Lookup', 'lookup', { description: 'The registered lookup that fills the list.' }),
      spec('lookup-params', 'Lookup parameters', 'text', { description: 'JSON passed to the lookup; a change reloads.' }),
      spec('all-value', 'Value of "All"', 'text', { description: 'Adds an "All" option with this value (`-1` gives the number -1).' }),
      flag('no-empty', 'No empty option', 'By default there is a leading empty option.'),
      flag('searchable', 'Searchable', 'Forces the search popup; it is on when the lookup has search fields.'),
      flag('multiple', 'Several items', 'Several items can be chosen; the value is an array.'),
      spec('selectable', 'Selectable (tree)', 'choice', { choices: ['any', 'leaf'], default: 'any', description: 'For a tree lookup: which items can be chosen.' }),
      flag('show-path', 'Show path (tree)', 'For a tree lookup: shows the path of the chosen item.'),
      flag('expand-all', 'Expand all (tree)', 'For a tree lookup: the popup opens with every parent expanded.'),
      requiredSetting,
      readonlySetting,
      disabledSetting,
    ],
  }),
  fieldItem({
    id: 'select',
    label: 'Select',
    description: 'A native drop-down list.',
    markup: '<select id="{id}" name="{name}">\n  <option value=""></option>\n</select>',
    control: { element: 'select' },
    settings: [requiredSetting, readonlySetting, disabledSetting],
  }),
  fieldItem({
    id: 'tags',
    label: 'Tags',
    description: 'A list of typed values shown as chips.',
    markup: '<select multiple kp-tags id="{id}" name="{name}"></select>',
    control: { element: 'select', attribute: 'kp-tags' },
    settings: [
      flag('kp-tags', 'Tag input'),
      spec('separator', 'Separator', 'text', { description: 'Characters that end a tag as it is typed or pasted, such as `,`.' }),
      spec('add-on-blur', 'Add on blur', 'choice', { choices: ['false'], description: 'Typed text becomes a tag when focus leaves, unless this is `false`.' }),
      flag('duplicates', 'Allow duplicates'),
      transformSetting,
      spec('pattern', 'Tag pattern', 'text', { description: 'A regular expression the whole tag must match.' }),
      spec('max', 'Maximum tags', 'number'),
      placeholderSetting,
      spec('suggestions', 'Suggestions', 'text', { description: 'The id of a `datalist` whose values the text box offers.' }),
      requiredSetting,
      readonlySetting,
      disabledSetting,
    ],
  }),
  fieldItem({
    id: 'file',
    label: 'File',
    description: 'A file chooser with drop support and size and type checks.',
    markup: '<input type="file" kp-file id="{id}" name="{name}">',
    control: { element: 'input', type: 'file', attribute: 'kp-file' },
    settings: [
      flag('kp-file', 'File box'),
      spec('accept', 'Accepted types', 'text', { description: 'As on a file input: `image/*,.pdf`.' }),
      spec('max-size', 'Largest file', 'text', { description: 'Such as `5MB`.' }),
      spec('max-files', 'Most files', 'number', { description: 'With several files.' }),
      flag('multiple', 'Several files'),
      flag('preview', 'Image preview', 'Shows a thumbnail for an image.'),
      requiredSetting,
      readonlySetting,
      disabledSetting,
    ],
  }),
  fieldItem({
    id: 'otp',
    label: 'One-time code',
    description: 'A verification code with one box per character.',
    markup: '<input type="text" kp-otp length="6" id="{id}" name="{name}">',
    control: { element: 'input', type: 'text', attribute: 'kp-otp' },
    settings: [
      flag('kp-otp', 'Code boxes'),
      spec('length', 'Length', 'number', { default: '6', description: 'Number of characters, at most 32.' }),
      spec('kind', 'Characters', 'choice', { choices: ['numeric', 'alphanumeric', 'letters'], default: 'numeric' }),
      transformSetting,
      requiredSetting,
      readonlySetting,
      disabledSetting,
    ],
  }),
  fieldItem({
    id: 'autocomplete',
    label: 'Autocomplete',
    description: 'A text input that suggests the items of a registered lookup; any text is allowed.',
    markup: '<input type="text" kp-autocomplete="" id="{id}" name="{name}">',
    control: { element: 'input', type: 'text', attribute: 'kp-autocomplete' },
    settings: [
      spec('kp-autocomplete', 'Lookup', 'lookup', { description: 'The registered lookup that supplies the suggestions.' }),
      spec('min-length', 'Characters before suggesting', 'number', { default: '1', description: '`0` also shows suggestions on focus.' }),
      spec('lookup-params', 'Lookup parameters', 'text', { description: 'JSON passed to the lookup.' }),
      flag('server-search', 'Search on the server', 'Asks the lookup again after each pause in typing.'),
      requiredSetting,
      readonlySetting,
      disabledSetting,
      placeholderSetting,
      spec('maxlength', 'Maximum length', 'number'),
    ],
  }),
  fieldItem({
    id: 'slider',
    label: 'Slider',
    description: 'A single value on a track.',
    markup: '<input type="range" kp-slider id="{id}" name="{name}">\n<output for="{id}"></output>',
    control: { element: 'input', type: 'range', attribute: 'kp-slider' },
    settings: [
      flag('kp-slider', 'Themed slider'),
      spec('min', 'Minimum', 'number', { default: '0' }),
      spec('max', 'Maximum', 'number', { default: '100' }),
      spec('step', 'Step', 'number', { default: '1' }),
      spec('value', 'Starting value', 'number'),
      flag('show-value', 'Show value', 'A bubble over the thumb shows the value.'),
      flag('ticks', 'Tick marks', 'Marks at every step, when there are 1 to 50 steps.'),
      readonlySetting,
      disabledSetting,
    ],
  }),
  fieldItem({
    id: 'range-slider',
    label: 'Range slider',
    description: 'A from and to range with two thumbs on one track.',
    markup: '<div kp-range-slider>\n  <input type="range" id="{id}" name="{name}_from">\n  <input type="range" name="{name}_to">\n</div>',
    control: { element: 'div', attribute: 'kp-range-slider' },
    named: false,
    hostSettings: [readonlySetting],
    settings: [
      flag('kp-range-slider', 'Range slider'),
      spec('min', 'Minimum', 'number', { default: '0' }),
      spec('max', 'Maximum', 'number', { default: '100' }),
      spec('step', 'Step', 'number', { default: '1' }),
      spec('min-gap', 'Smallest distance', 'number', { default: '0', description: 'The smallest distance between the two values.' }),
      flag('show-value', 'Show values', 'A bubble over each thumb shows its value.'),
      flag('ticks', 'Tick marks', 'Marks at every step, when there are 1 to 50 steps.'),
      disabledSetting,
      spec('aria-labelledby', 'Label id', 'text', { description: 'The id of the element that names the pair.' }),
    ],
  }),

  // Choices
  {
    id: 'checkbox',
    label: 'Checkbox',
    category: 'choice',
    description: 'A yes or no choice.',
    snippet: '<label><input type="checkbox" kp-checkbox id="{id}" name="{name}"> {label}</label>',
    match: { element: 'label' },
    control: { element: 'input', type: 'checkbox' },
    properties: onControl([
      nameSetting,
      flag('kp-checkbox', 'Styled checkbox'),
      spec('value', 'Value when checked', 'text'),
      flag('checked', 'Checked at first'),
      requiredSetting,
      readonlySetting,
      disabledSetting,
    ]),
  },
  {
    id: 'switch',
    label: 'Switch',
    category: 'choice',
    description: 'An on or off choice, shown as a switch.',
    snippet: '<label><input type="checkbox" kp-switch id="{id}" name="{name}"> {label}</label>',
    match: { element: 'label' },
    control: { element: 'input', type: 'checkbox', attribute: 'kp-switch' },
    properties: onControl([nameSetting, spec('value', 'Value when on', 'text'), flag('checked', 'On at first'), requiredSetting, readonlySetting, disabledSetting]),
  },
  {
    id: 'tristate',
    label: 'Tri-state checkbox',
    category: 'choice',
    description: 'A checkbox with a third state: yes, no or either.',
    snippet: '<label><input type="checkbox" kp-checkbox kp-tristate id="{id}" name="{name}"> {label}</label>',
    match: { element: 'label' },
    control: { element: 'input', type: 'checkbox', attribute: 'kp-tristate' },
    properties: onControl([
      nameSetting,
      flag('kp-checkbox', 'Styled checkbox'),
      spec('state', 'Starting state', 'choice', { choices: ['true', 'false'], description: 'Anything else (or none) is "either".' }),
      readonlySetting,
      disabledSetting,
    ]),
  },
  {
    id: 'radio-group',
    label: 'Radio group',
    category: 'choice',
    description: 'One choice among a few options.',
    snippet: [
      '<fieldset kp-field kp-radio-group>',
      '  <legend>{label}</legend>',
      '  <label><input type="radio" kp-radio name="{name}" value="1"> 1</label>',
      '  <label><input type="radio" kp-radio name="{name}" value="2"> 2</label>',
      '</fieldset>',
    ].join('\n'),
    match: { element: 'fieldset', attribute: 'kp-radio-group' },
    properties: [spec('orientation', 'Direction', 'choice', { choices: ['horizontal'], description: 'Lays the options out in a row.' }), readonlySetting, disabledSetting, ...fieldHostSettings],
  },
  {
    id: 'checkbox-group',
    label: 'Checkbox group',
    category: 'choice',
    description: 'Several choices among a few options.',
    snippet: [
      '<fieldset kp-field kp-checkbox-group>',
      '  <legend>{label}</legend>',
      '  <label><input type="checkbox" kp-checkbox name="{name}" value="1"> 1</label>',
      '  <label><input type="checkbox" kp-checkbox name="{name}" value="2"> 2</label>',
      '</fieldset>',
    ].join('\n'),
    match: { element: 'fieldset', attribute: 'kp-checkbox-group' },
    properties: [spec('orientation', 'Direction', 'choice', { choices: ['horizontal'], description: 'Lays the options out in a row.' }), readonlySetting, disabledSetting, ...fieldHostSettings],
  },
  {
    id: 'segmented',
    label: 'Segmented',
    category: 'choice',
    description: 'The options of a radio or checkbox group shown as joined buttons.',
    snippet: [
      '<fieldset kp-field kp-segmented>',
      '  <legend>{label}</legend>',
      '  <label><input type="radio" name="{name}" value="1"> 1</label>',
      '  <label><input type="radio" name="{name}" value="2"> 2</label>',
      '</fieldset>',
    ].join('\n'),
    match: { element: 'fieldset', attribute: 'kp-segmented' },
    properties: [
      requiredSetting,
      spec('size', 'Size', 'choice', { choices: ['sm'] }),
      flag('stretch', 'Stretch', 'As wide as its container, with equal buttons.'),
      readonlySetting,
      disabledSetting,
      ...fieldHostSettings,
    ],
  },
  {
    id: 'rating',
    label: 'Rating',
    category: 'choice',
    description: 'A score of 1 to a maximum, shown as stars.',
    snippet: '<fieldset kp-field kp-rating name="{name}" max="5">\n  <legend>{label}</legend>\n</fieldset>',
    match: { element: 'fieldset', attribute: 'kp-rating' },
    properties: [
      nameSetting,
      spec('max', 'Stars', 'number', { default: '5', description: '1 to 20.' }),
      spec('value', 'Starting value', 'number'),
      requiredSetting,
      readonlySetting,
      disabledSetting,
      spec('size', 'Size', 'choice', { choices: ['sm'] }),
      ...fieldHostSettings,
    ],
  },
  fieldItem({
    id: 'list',
    label: 'List',
    category: 'choice',
    description: 'A selectable list of visible items, with single or multiple choice.',
    markup: '<ul kp-list id="{id}" name="{name}"></ul>',
    control: { element: 'ul', attribute: 'kp-list' },
    settings: [
      flag('kp-list', 'Selectable list'),
      flag('multiple', 'Several items', 'Several items can be chosen.'),
      requiredSetting,
      readonlySetting,
      spec('virtual', 'Windowing', 'choice', { choices: ['off'], description: 'A flat list of more than 200 items draws only what is on screen; `off` stops it.' }),
      spec('virtual-threshold', 'Windowing from', 'number', { default: '200', description: 'The number of items from which the list is windowed.' }),
      spec('aria-label', 'Accessible name', 'text'),
    ],
  }),
  fieldItem({
    id: 'pick-list',
    label: 'Pick list',
    category: 'choice',
    description: 'Two lists, the options to choose from and the chosen ones, with buttons to move options between them.',
    markup: '<select multiple kp-pick-list id="{id}" name="{name}"></select>',
    control: { element: 'select', attribute: 'kp-pick-list' },
    settings: [
      flag('kp-pick-list', 'Pick list'),
      spec('source-label', 'Title of the available list', 'text'),
      spec('target-label', 'Title of the chosen list', 'text'),
      flag('ordered', 'Ordered', 'The chosen list keeps the order the user gives it.'),
      spec('filter', 'Search boxes', 'choice', { choices: ['false'], description: '`false` removes the search boxes.' }),
      requiredSetting,
      readonlySetting,
      disabledSetting,
    ],
  }),
  {
    id: 'order-list',
    label: 'Order list',
    category: 'choice',
    description: 'A list the user puts in order; the form gets one entry per item, in order.',
    snippet: '<ol kp-order-list name="{name}" aria-label="{label}"></ol>',
    match: { element: 'ol', attribute: 'kp-order-list' },
    properties: [
      nameSetting,
      spec('aria-label', 'Accessible name', 'text'),
      spec('aria-disabled', 'Disabled', 'choice', { choices: ['true'], description: '`true` stops every move.' }),
    ],
  },

  // Layout
  {
    id: 'grid',
    label: 'Grid',
    category: 'layout',
    description: 'A 12-column grid for forms and pages.',
    snippet: '<div kp-grid>\n</div>',
    match: { element: 'div', attribute: 'kp-grid' },
    properties: [
      spec('kp-grid', 'Columns', 'choice', { choices: [...numbers(1, 12), 'auto'], description: 'A number of columns, or `auto` to fit as many as the width allows. Empty is 12.' }),
      spec('gap', 'Gap', 'choice', { choices: ['none', 'xs', 'sm', 'md', 'lg', 'xl'], default: 'md' }),
      spec('rows', 'Rows', 'choice', { choices: numbers(1, 12), description: 'A number of rows, each as tall as its content. Empty: as many as the children need.' }),
      spec('justify-items', 'Align items horizontally', 'choice', { choices: alignChoices, default: 'stretch', description: 'Where each child sits across its cell.' }),
      spec('align-items', 'Align items vertically', 'choice', { choices: alignChoices, default: 'stretch', description: 'Where each child sits down its cell.' }),
      ...gridChildSettings,
    ],
  },
  {
    id: 'grid-cell',
    label: 'Grid cell',
    category: 'layout',
    description: 'A cell of a grid, with the columns and rows it takes.',
    snippet: '<div span="12">\n</div>',
    match: { element: 'div', attribute: 'span' },
    properties: gridChildSettings,
  },
  {
    id: 'fieldset',
    label: 'Fieldset',
    category: 'layout',
    description: 'A group box with a title (its legend), holding a grid of fields.',
    snippet: '<fieldset kp-fieldset span="full">\n  <legend>{label}</legend>\n  <div kp-grid>\n  </div>\n</fieldset>',
    match: { element: 'fieldset', attribute: 'kp-fieldset' },
    properties: [flag('disabled', 'Disabled', 'Disables every field inside.'), ...gridChildSettings],
  },
  {
    id: 'card',
    label: 'Card',
    category: 'layout',
    description: 'A bordered surface with a header and a body.',
    snippet: '<article kp-card>\n  <header kp-card-header><h2>{label}</h2></header>\n  <div kp-card-body>\n  </div>\n</article>',
    match: { element: 'article', attribute: 'kp-card' },
    properties: [
      spec('variant', 'Variant', 'choice', { choices: ['outlined', 'elevated', 'filled'] }),
      spec('color', 'Accent', 'choice', { choices: toneChoices, description: 'Makes the start border 4px in that color.' }),
      ...gridChildSettings,
    ],
  },
  {
    id: 'tabs',
    label: 'Tabs',
    category: 'layout',
    description: 'Tabs over panels.',
    snippet: '<div kp-tabs>\n  <div kp-tab-list>\n    <button kp-tab type="button">{label}</button>\n  </div>\n  <section kp-tab-panel>\n  </section>\n</div>',
    match: { element: 'div', attribute: 'kp-tabs' },
    properties: [
      spec('orientation', 'Orientation', 'choice', { choices: ['horizontal', 'vertical'], default: 'horizontal' }),
      spec('activation', 'Activation', 'choice', { choices: ['manual'], description: 'By default the arrow keys select a tab; `manual` only moves the focus.' }),
    ],
  },
  {
    id: 'divider',
    label: 'Divider',
    category: 'layout',
    description: 'A line between parts of a page.',
    snippet: '<hr kp-divider>',
    match: { element: 'hr', attribute: 'kp-divider' },
    properties: [
      spec('variant', 'Line', 'choice', { choices: ['dashed', 'dotted'], description: 'Default: solid.' }),
      spec('orientation', 'Orientation', 'choice', { choices: ['vertical'], description: 'A vertical line in a flex row.' }),
    ],
  },

  // Actions
  {
    id: 'button',
    label: 'Button',
    category: 'action',
    description: 'A button that submits the form, resets it or runs an action.',
    snippet: '<button kp-button type="button">{label}</button>',
    match: { element: 'button', attribute: 'kp-button' },
    properties: [
      spec('type', 'Type', 'choice', { choices: ['submit', 'button', 'reset'] }),
      spec('color', 'Color', 'choice', { choices: colorChoices, description: 'Default: primary.' }),
      spec('variant', 'Variant', 'choice', { choices: ['outlined', 'text'], description: 'Default: filled.' }),
      spec('size', 'Size', 'choice', { choices: ['sm', 'lg'], description: 'Default: medium.' }),
      spec('loading', 'Loading', 'choice', { choices: ['spinner'], description: 'Present: busy, the ring runs around the button; `spinner` shows a spinner inside instead.' }),
      disabledSetting,
      ...actionProperties('host'),
    ],
  },
  {
    id: 'split-button',
    label: 'Split button',
    category: 'action',
    description: 'A main button joined to a button that opens a menu of related actions.',
    snippet: [
      '<div kp-split-button menu="{id}-menu">',
      '  <button kp-button type="button">{label}</button>',
      '</div>',
      '<menu kp-menu id="{id}-menu">',
      '  <li><button type="button">{label}</button></li>',
      '</menu>',
    ].join('\n'),
    match: { element: 'div', attribute: 'kp-split-button' },
    properties: [spec('menu', 'Menu id', 'text', { description: 'The id of the `kp-menu`.' }), disabledSetting],
  },

  // Display
  {
    id: 'alert',
    label: 'Alert',
    category: 'display',
    description: 'An inline message.',
    snippet: '<div kp-alert type="info">{label}</div>',
    match: { element: 'div', attribute: 'kp-alert' },
    properties: [
      spec('type', 'Type', 'choice', { choices: ['info', 'success', 'warning', 'danger'], default: 'info' }),
      flag('dismissible', 'Dismissible', 'Adds a close button.'),
    ],
  },
  {
    id: 'badge',
    label: 'Badge',
    category: 'display',
    description: 'A small count or status label.',
    snippet: '<span kp-badge>{label}</span>',
    match: { element: 'span', attribute: 'kp-badge' },
    properties: [
      spec('color', 'Color', 'choice', { choices: toneChoices, default: 'primary' }),
      spec('variant', 'Variant', 'choice', { choices: ['soft'], description: 'The color container instead of the solid color.' }),
      flag('dot', 'Dot', 'A text-free status mark; give it an accessible name.'),
      spec('aria-label', 'Accessible name', 'text'),
    ],
  },
  {
    id: 'heading',
    label: 'Heading',
    category: 'display',
    description: 'A section heading.',
    snippet: '<h2>{label}</h2>',
    match: { element: 'h2' },
    properties: [],
  },
  {
    id: 'subheading',
    label: 'Subheading',
    category: 'display',
    description: 'A smaller heading.',
    snippet: '<h3>{label}</h3>',
    match: { element: 'h3' },
    properties: [],
  },
  {
    id: 'paragraph',
    label: 'Paragraph',
    category: 'display',
    description: 'A paragraph of text.',
    snippet: '<p>{label}</p>',
    match: { element: 'p' },
    properties: [],
  },
  {
    id: 'icon',
    label: 'Icon',
    category: 'display',
    description: 'An icon from the registry, in the text color.',
    snippet: '<span kp-icon="info"></span>',
    match: { element: 'span', attribute: 'kp-icon' },
    properties: [
      spec('kp-icon', 'Icon', 'icon'),
      spec('size', 'Size', 'choice', { choices: ['sm', 'lg'], description: 'Default: 1.25em.' }),
      spec('aria-label', 'Accessible name', 'text', { description: 'Without one the icon is decoration.' }),
    ],
  },
  {
    id: 'progress',
    label: 'Progress',
    category: 'display',
    description: 'A progress bar.',
    snippet: '<progress kp-progress value="0" max="100" aria-label="{label}"></progress>',
    match: { element: 'progress', attribute: 'kp-progress' },
    properties: [
      spec('value', 'Value', 'number', { description: 'Without a value the bar is indeterminate.' }),
      spec('max', 'Maximum', 'number'),
      spec('color', 'Color', 'choice', { choices: toneChoices, default: 'primary' }),
      spec('aria-label', 'Accessible name', 'text'),
    ],
  },
  {
    id: 'avatar',
    label: 'Avatar',
    category: 'display',
    description: 'A picture or the initials of a name, in a circle.',
    snippet: '<span kp-avatar name="{label}"></span>',
    match: { element: 'span', attribute: 'kp-avatar' },
    properties: [
      spec('name', 'Name', 'text', { description: 'Gives the initials and the accessible name.' }),
      spec('color', 'Color', 'choice', { choices: toneChoices, description: 'Default: picked from the name.' }),
      spec('size', 'Size', 'choice', { choices: ['sm', 'md', 'lg', 'xl'], default: 'md' }),
      spec('shape', 'Shape', 'choice', { choices: ['square'], description: 'Default: a circle.' }),
    ],
  },
];


/** The catalog item an element is the root of, if any; `control` items are matched on the control inside a field. */
export function findCatalogItem(element: { tag: string; attributes: ReadonlyMap<string, string> }): KpCatalogItem | undefined {
  const fits = (match: KpCatalogMatch) =>
    match.element === element.tag &&
    (!match.attribute || element.attributes.has(match.attribute)) &&
    (!match.type || (element.attributes.get('type') ?? 'text').toLowerCase() === match.type);
  // The most specific first: an item that names an attribute or a type beats a bare element.
  const score = (match: KpCatalogMatch) => (match.attribute ? 2 : 0) + (match.type ? 1 : 0);
  let best: KpCatalogItem | undefined;
  for (const item of formCatalog) {
    const match = item.control ?? item.match;
    if (fits(match) && (!best || score(match) > score(best.control ?? best.match))) best = item;
  }
  return best;
}
