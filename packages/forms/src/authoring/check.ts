/**
 * Checks a form's HTML before it is used or opened in a designer: that it reads cleanly, holds one form, uses only
 * markup a form needs (no scripts, frames or `on…` handlers, no `javascript:` URLs), and that its formulas, URLs,
 * actions and field names make sense. Each problem comes with its line. It needs no DOM, so a server can check a form
 * it receives before storing or serving it.
 */
import { compileAssignments, compileExpression, KpExpressionError } from '../expression';
import { actionProperties, behaviorProperties, findCatalogItem, formCatalog, formProperties, type KpPropertySpec } from './catalog';
import type { KpFormIssue } from './issues';
import { parseFormHtml } from './parse';
import { attributeMap, getAttribute, walkElements, type KpHtmlAttribute, type KpHtmlElement, type KpHtmlNode } from './tree';

export interface KpFormCheckOptions {
  /** The names of the form module's actions; when given, other names in `data-action` and `data-then` are reported. */
  readonly actions?: readonly string[];
  /** The names of the form module's rules; when given, other names in `data-validate` are reported. */
  readonly rules?: readonly string[];
  /** The registered lookup names; when given, other names in `kp-lookup` are reported. */
  readonly lookups?: readonly string[];
  /**
   * The web addresses the form may call (`data-url`, `data-load-url`, `data-submit-url`, `action`): each a prefix
   * (`/api/`, `https://api.example.com/`) or a pattern. When given, any other address is an error, so a stored form
   * cannot send its values elsewhere. The part before the first `{` is what is compared to a prefix.
   */
  readonly urls?: readonly (string | RegExp)[];
}

/** A field of the form: a control with a `name`. Radios and checkboxes of one name are one field. */
export interface KpFormField {
  readonly name: string;
  /** The control (the first one, for a group). */
  readonly element: KpHtmlElement;
  /** The catalog item it is, when the catalog knows it (`number`, `lookup`). */
  readonly item?: string;
}

/** What the form is made of, for a designer's suggestions (field names in a formula box, actions in a list). */
export interface KpFormOutline {
  readonly form?: KpHtmlElement;
  readonly fields: readonly KpFormField[];
  readonly ids: ReadonlySet<string>;
  /** Module actions used in `data-action` and `data-then` (not the built-in `kp.…` ones). */
  readonly actions: ReadonlySet<string>;
  /** Module rules used in `data-validate`. */
  readonly rules: ReadonlySet<string>;
}

export interface KpFormCheck {
  /** No errors (warnings are allowed). */
  readonly ok: boolean;
  /** Errors first, then warnings, each in source order. */
  readonly issues: readonly KpFormIssue[];
  readonly nodes: KpHtmlNode[];
  readonly outline: KpFormOutline;
}

/** The built-in actions of `kp-form-module`. */
export const BUILT_IN_ACTIONS: readonly string[] = ['kp.request', 'kp.submit', 'kp.load', 'kp.set', 'kp.reset'];

/** Elements a form may hold. Anything else is an error: the designer could not show or edit it. */
const ALLOWED_ELEMENTS: ReadonlySet<string> = new Set([
  'form', 'div', 'span', 'section', 'article', 'header', 'footer', 'aside', 'nav', 'main', 'menu',
  'fieldset', 'legend', 'label', 'input', 'select', 'option', 'optgroup', 'textarea', 'button', 'output', 'datalist',
  'p', 'h1', 'h2', 'h3', 'h4', 'h5', 'h6', 'small', 'strong', 'b', 'i', 'em', 'u', 's', 'mark', 'code', 'kbd', 'sub', 'sup', 'abbr', 'time', 'bdi', 'bdo', 'br', 'wbr', 'hr', 'pre', 'blockquote', 'q',
  'ul', 'ol', 'li', 'dl', 'dt', 'dd',
  'table', 'caption', 'colgroup', 'col', 'thead', 'tbody', 'tfoot', 'tr', 'th', 'td',
  'details', 'summary', 'figure', 'figcaption', 'a', 'img', 'progress', 'meter', 'dialog',
]);

/** Elements that run code, load other pages or escape the form's markup. */
const UNSAFE_ELEMENTS: ReadonlySet<string> = new Set(['script', 'style', 'iframe', 'frame', 'frameset', 'object', 'embed', 'applet', 'link', 'meta', 'base', 'template', 'svg', 'math', 'noscript', 'portal', 'slot']);

/** Attributes that hold a URL the browser may load or follow. */
const URL_ATTRIBUTES: ReadonlySet<string> = new Set(['href', 'src', 'action', 'formaction', 'poster', 'cite', 'background', 'ping', 'xlink:href', 'srcset']);

/** Attributes every element may have. */
const GLOBAL_ATTRIBUTES: ReadonlySet<string> = new Set(['id', 'class', 'title', 'lang', 'dir', 'hidden', 'tabindex', 'role', 'translate', 'inert', 'accesskey', 'autofocus', 'spellcheck', 'style', 'inputmode', 'enterkeyhint', 'autocapitalize', 'popover', 'popovertarget', 'popovertargetaction', 'draggable']);

/** Native attributes per element. */
const NATIVE_ATTRIBUTES: Readonly<Record<string, readonly string[]>> = {
  form: ['action', 'method', 'enctype', 'novalidate', 'autocomplete', 'target', 'name', 'accept-charset', 'rel'],
  input: ['type', 'name', 'value', 'placeholder', 'required', 'readonly', 'disabled', 'min', 'max', 'step', 'minlength', 'maxlength', 'pattern', 'autocomplete', 'multiple', 'checked', 'accept', 'list', 'size', 'dirname', 'form', 'capture', 'alt', 'src', 'width', 'height', 'formaction', 'formmethod', 'formnovalidate', 'formtarget', 'formenctype'],
  select: ['name', 'required', 'disabled', 'multiple', 'size', 'autocomplete', 'form'],
  option: ['value', 'selected', 'disabled', 'label'],
  optgroup: ['label', 'disabled'],
  textarea: ['name', 'rows', 'cols', 'required', 'readonly', 'disabled', 'placeholder', 'minlength', 'maxlength', 'wrap', 'autocomplete', 'dirname', 'form'],
  button: ['type', 'name', 'value', 'disabled', 'form', 'formaction', 'formmethod', 'formnovalidate', 'formtarget', 'formenctype'],
  label: ['for'],
  fieldset: ['disabled', 'name', 'form'],
  output: ['for', 'name', 'form'],
  a: ['href', 'target', 'rel', 'download', 'hreflang', 'type', 'referrerpolicy'],
  img: ['src', 'alt', 'width', 'height', 'loading', 'decoding', 'srcset', 'sizes', 'referrerpolicy'],
  td: ['colspan', 'rowspan', 'headers'],
  th: ['colspan', 'rowspan', 'headers', 'scope', 'abbr'],
  col: ['span'],
  colgroup: ['span'],
  ol: ['start', 'reversed', 'type'],
  li: ['value'],
  time: ['datetime'],
  progress: ['value', 'max'],
  meter: ['value', 'min', 'max', 'low', 'high', 'optimum'],
  details: ['open', 'name'],
  dialog: ['open'],
  blockquote: ['cite'],
  q: ['cite'],
};

/** `kp-` attributes the library reads that the catalog does not list as an item's own (parts of components). */
const KNOWN_KP_ATTRIBUTES: ReadonlySet<string> = new Set([
  'kp-size', 'kp-span', 'kp-form', 'kp-form-module', 'kp-field', 'kp-grid', 'kp-card', 'kp-card-header', 'kp-card-body', 'kp-card-footer', 'kp-icon', 'kp-badge', 'kp-divider',
  'kp-tooltip', 'kp-busy', 'kp-loading', 'kp-skeleton', 'kp-toolbar', 'kp-autosize', 'kp-tristate', 'kp-checkbox', 'kp-radio', 'kp-switch',
  'kp-timeline', 'kp-timeline-marker', 'kp-timeline-opposite', 'kp-order-list-label', 'kp-overlay', 'kp-overlay-trigger', 'kp-menu', 'kp-tabs', 'kp-tab-list', 'kp-tab', 'kp-tab-panel',
]);

/** Attributes whose value is an expression of the expression language. */
const EXPRESSION_ATTRIBUTES: ReadonlySet<string> = new Set(['data-compute', 'data-show-if', 'data-enable-if', 'data-required-if', 'data-valid-if']);
const ASSIGNMENT_ATTRIBUTES: ReadonlySet<string> = new Set(['data-set', 'data-load-set']);
const TEMPLATE_ATTRIBUTES: ReadonlySet<string> = new Set(['data-url', 'data-load-url', 'data-submit-url']);

/** Whether an element is left out of a designer's canvas and refused by the checker. */
export function isUnsafeElement(tag: string): boolean {
  return UNSAFE_ELEMENTS.has(tag) || tag.includes('-');
}

/** Whether a URL would run code or embed a document: `javascript:`, `vbscript:`, and `data:` other than an image. */
function isUnsafeUrl(tag: string, name: string, value: string): boolean {
  // Browsers ignore control characters and spaces inside a scheme ("java\tscript:"), so the check does too.
  const scheme = /^([a-z][a-z0-9+.-]*):/i.exec(value.replace(/[\u0000- ]/g, ''))?.[1]?.toLowerCase();
  if (scheme === 'javascript' || scheme === 'vbscript') return true;
  if (scheme === 'data') return !(tag === 'img' && name === 'src' && /^\s*data:image\/(png|jpe?g|gif|webp|avif);/i.test(value));
  return false;
}

/**
 * Whether a URL template is allowed: its fixed start (up to the first `{`) begins with an allowed prefix, or the whole
 * template fits an allowed pattern. A prefix ending without `/` must still end at a path boundary, so `/api` allows
 * `/api/x` and `/api?x` but not `/apix`. A relative prefix allows only same-site addresses.
 */
function urlAllowed(template: string, allowed: readonly (string | RegExp)[]): boolean {
  const start = template.split('{')[0]!.trim();
  // "//host" leaves the site even though it starts with "/".
  const external = /^[a-z][a-z0-9+.-]*:|^\/\//i.test(start);
  return allowed.some(rule => {
    // A copy without g or y, whose lastIndex would make the same address pass once and fail the next time.
    if (rule instanceof RegExp) return new RegExp(rule.source, rule.flags.replace(/[gy]/g, '')).test(template);
    if (!start.startsWith(rule)) return false;
    if (!/^[a-z][a-z0-9+.-]*:|^\/\//i.test(rule) && external) return false;
    const next = start[rule.length];
    return rule.endsWith('/') || next === undefined || next === '/' || next === '?' || next === '#';
  });
}

/** Whether an attribute is left out of a designer's canvas and refused by the checker. */
export function isUnsafeAttribute(tag: string, name: string, value: string): boolean {
  if (name.startsWith('on') || name === 'srcdoc' || name === 'is') return true;
  if (URL_ATTRIBUTES.has(name)) return isUnsafeUrl(tag, name, value);
  if (name === 'style') return /url\s*\(|expression\s*\(|@import|behavior\s*:|-moz-binding/i.test(value);
  return false;
}

/** Every attribute the catalog and the forms runtime know, with how each is edited. */
const knownProperties: ReadonlyMap<string, KpPropertySpec> = (() => {
  const map = new Map<string, KpPropertySpec>();
  for (const spec of [...behaviorProperties, ...actionProperties('host'), ...formProperties, ...formCatalog.flatMap(item => item.properties)]) if (!map.has(spec.attribute)) map.set(spec.attribute, spec);
  return map;
})();
/** The settings of the runtime, which mean the same on every element. */
const runtimeProperties: ReadonlyMap<string, KpPropertySpec> = new Map([...behaviorProperties, ...actionProperties('host'), ...formProperties].map(spec => [spec.attribute, spec]));

/**
 * The settings an element has as what it is: the runtime's, plus those of the catalog item it is (as the item's root or
 * as a field's control). `variant` means one thing on a button and another on a card, so values are checked this way.
 */
function propertiesOf(element: KpHtmlElement): ReadonlyMap<string, KpPropertySpec> {
  const item = findCatalogItem({ tag: element.tag, attributes: attributeMap(element) });
  if (!item) return runtimeProperties;
  const asControl = !!item.control;
  const map = new Map(runtimeProperties);
  for (const spec of item.properties) if ((spec.on === 'control') === asControl) map.set(spec.attribute, spec);
  return map;
}
const catalogRoots: ReadonlySet<string> = new Set(formCatalog.flatMap(item => [item.match.attribute, item.control?.attribute]).filter((name): name is string => !!name));

/** Checks a form's HTML file. */
export function checkFormHtml(source: string, options: KpFormCheckOptions = {}): KpFormCheck {
  const parsed = parseFormHtml(source);
  return finish(parsed.nodes, [...parsed.issues, ...checkTree(parsed.nodes, options).issues]);
}

/** Checks a tree, such as one a designer has edited, without writing it out first. */
export function checkFormTree(nodes: KpHtmlNode[], options: KpFormCheckOptions = {}): KpFormCheck {
  return finish(nodes, checkTree(nodes, options).issues);
}

function finish(nodes: KpHtmlNode[], issues: KpFormIssue[]): KpFormCheck {
  const sorted = [...issues].sort((a, b) => (a.severity === b.severity ? (a.at?.offset ?? Infinity) - (b.at?.offset ?? Infinity) : a.severity === 'error' ? -1 : 1));
  return { ok: !sorted.some(issue => issue.severity === 'error'), issues: sorted, nodes, outline: outlineOf(nodes) };
}

/** What a form is made of, without checking it. */
export function outlineForm(nodes: readonly KpHtmlNode[]): KpFormOutline {
  return outlineOf(nodes);
}

/** Elements that hold a field's value under `name`: native controls, and lists that submit through a stand-in. */
const isField = (element: KpHtmlElement) =>
  ['input', 'select', 'textarea'].includes(element.tag) || ((element.tag === 'ul' || element.tag === 'ol' || element.tag === 'div') && (getAttribute(element, 'kp-list') !== null || getAttribute(element, 'kp-order-list') !== null));

function outlineOf(nodes: readonly KpHtmlNode[]): KpFormOutline {
  const fields: KpFormField[] = [];
  const seen = new Set<string>();
  const ids = new Set<string>();
  const actions = new Set<string>();
  const rules = new Set<string>();
  let form: KpHtmlElement | undefined;
  for (const { element } of walkElements(nodes)) {
    if (element.tag === 'form' && !form) form = element;
    const id = getAttribute(element, 'id');
    if (id) ids.add(id);
    const name = getAttribute(element, 'name');
    if (name && isField(element) && !seen.has(name)) {
      seen.add(name);
      const item = findCatalogItem({ tag: element.tag, attributes: attributeMap(element) })?.id;
      fields.push(item ? { name, element, item } : { name, element });
    }
    for (const attribute of ['data-action', 'data-then']) for (const action of list(getAttribute(element, attribute))) if (!action.startsWith('kp.')) actions.add(action);
    const rule = getAttribute(element, 'data-validate');
    if (rule) rules.add(rule.trim());
  }
  return form ? { form, fields, ids, actions, rules } : { fields, ids, actions, rules };
}

const list = (value: string | null) => (value ?? '').split(',').map(part => part.trim()).filter(Boolean);

function checkTree(nodes: readonly KpHtmlNode[], options: KpFormCheckOptions): { issues: KpFormIssue[] } {
  const issues: KpFormIssue[] = [];
  /** `where` is an element, or an attribute of the element being checked (`current`). */
  let current: KpHtmlElement | undefined;
  const add = (severity: KpFormIssue['severity'], code: string, message: string, where: KpHtmlElement | KpHtmlAttribute | KpHtmlNode, range?: KpFormIssue['range']) => {
    const isAttribute = !('type' in where);
    const element = isAttribute ? current : where.type === 'element' ? where : undefined;
    issues.push({
      severity,
      code,
      message,
      ...(where.at ? { at: where.at } : {}),
      ...(element ? { element } : {}),
      ...(isAttribute ? { attribute: (where as KpHtmlAttribute).name } : {}),
      ...(range ? { range } : {}),
    });
  };

  // One form at the top; comments and spaces around it are fine.
  const top = nodes.filter(node => node.type === 'element' || (node.type === 'text' && node.text.trim()));
  if (top.length !== 1 || top[0]!.type !== 'element' || top[0]!.tag !== 'form') {
    const first = top[0];
    if (first) add('error', 'root', 'The file must hold one <form> and nothing else around it', first);
    else issues.push({ severity: 'error', code: 'root', message: 'The file must hold one <form> and nothing else around it' });
  }
  const form = top.find((node): node is KpHtmlElement => node.type === 'element' && node.tag === 'form');
  if (form && getAttribute(form, 'kp-form-module') === null) add('warning', 'module', '<form> has no kp-form-module, so its data-* attributes do nothing', form);

  const outline = outlineOf(nodes);
  const fieldNames = new Set(outline.fields.map(field => field.name));
  const ids = new Map<string, KpHtmlElement>();
  const names = new Map<string, KpHtmlElement>();

  const checkNames = (used: Iterable<string>, attribute: KpHtmlAttribute, extra: readonly string[]) => {
    for (const name of used) {
      if (name.includes('.')) continue; // a path: its first part is checked on its own
      if (!fieldNames.has(name) && !extra.includes(name)) add('warning', 'unknown-field', `${attribute.name} reads "${name}", but no field has that name`, attribute);
    }
  };
  /** `offset`: where the expression starts inside the attribute's value, to place the error's range. */
  const checkExpression = (source: string, attribute: KpHtmlAttribute, extra: readonly string[], offset = 0) => {
    try {
      checkNames(compileExpression(source).names, attribute, extra);
    } catch (error) {
      if (!(error instanceof KpExpressionError)) throw error;
      expressionError(error, attribute, offset);
    }
  };
  const expressionError = (error: KpExpressionError, attribute: KpHtmlAttribute, offset: number) => {
    const start = Math.min(offset + error.at, (attribute.value ?? '').length);
    add('error', 'expression', `${attribute.name}: ${error.message}`, attribute, { start, end: Math.max(start, Math.min(start + 1, (attribute.value ?? '').length)) });
  };
  const checkActions = (value: string, attribute: KpHtmlAttribute) => {
    for (const action of list(value)) {
      if (action.startsWith('kp.')) {
        if (!BUILT_IN_ACTIONS.includes(action)) add('error', 'action', `${attribute.name}: there is no built-in action "${action}" (${BUILT_IN_ACTIONS.join(', ')})`, attribute);
      } else if (options.actions && !options.actions.includes(action)) add('warning', 'action', `${attribute.name}: the form module has no action "${action}"`, attribute);
    }
  };

  for (const { element, parent } of walkElements(nodes)) {
    const { tag } = element;
    if (isUnsafeElement(tag)) {
      add('error', tag.includes('-') ? 'element' : 'script', tag.includes('-') ? `<${tag}> is a custom element; a form uses the library's attributes on native elements` : `<${tag}> is not allowed in a form`, element);
      continue;
    }
    if (!ALLOWED_ELEMENTS.has(tag)) add('error', 'element', `<${tag}> is not one of the elements a form may hold`, element);
    if (tag === 'form' && parent) add('error', 'element', 'A form cannot hold another <form>', element);

    current = element;
    const properties = propertiesOf(element);
    for (const attribute of element.attributes) {
      const { name } = attribute;
      const value = attribute.value ?? '';
      if (isUnsafeAttribute(tag, name, value)) {
        add('error', name.startsWith('on') || name === 'srcdoc' || name === 'is' ? 'script' : name === 'style' ? 'style' : 'url', name.startsWith('on') ? `${name} runs code; use data-action and the form module instead` : `${name}="${value.slice(0, 40)}" is not allowed`, attribute);
        continue;
      }
      const spec = properties.get(name);
      const known =
        GLOBAL_ATTRIBUTES.has(name) || name.startsWith('aria-') || name.startsWith('data-') || NATIVE_ATTRIBUTES[tag]?.includes(name) || knownProperties.has(name) || catalogRoots.has(name) || KNOWN_KP_ATTRIBUTES.has(name);
      if (!known) add('warning', 'attribute', name.startsWith('kp-') ? `${name} is not an attribute of the library` : `${name} is not an attribute <${tag}> or the library reads`, attribute);

      if (EXPRESSION_ATTRIBUTES.has(name)) checkExpression(value, attribute, ['query']);
      else if (ASSIGNMENT_ATTRIBUTES.has(name)) {
        try {
          for (const { target, expression } of compileAssignments(value)) {
            if (!fieldNames.has(target)) add('warning', 'unknown-field', `${name} writes "${target}", but no field has that name`, attribute);
            checkNames(expression.names, attribute, ['response', 'query']);
          }
        } catch (error) {
          if (!(error instanceof KpExpressionError)) throw error;
          // The error's text is the assignment's formula (or the whole part, for a missing "="): find it in the value.
          expressionError(error, attribute, Math.max(0, value.indexOf(error.source)));
        }
      } else if (TEMPLATE_ATTRIBUTES.has(name) || (name === 'action' && tag === 'form')) {
        if (isUnsafeUrl(tag, 'href', value)) add('error', 'url', `${name}="${value.slice(0, 40)}" is not allowed`, attribute);
        else if (options.urls && value && !urlAllowed(value, options.urls)) add('error', 'url-not-allowed', `${name}: "${value.slice(0, 60)}" is not one of the addresses this form may call`, attribute);
        for (const match of value.matchAll(/\{\{|\}\}|\{([^{}]+)\}/g)) {
          if (match[1]) checkExpression(match[1].trim(), attribute, ['query'], match.index! + 1 + (match[1].length - match[1].trimStart().length));
        }
      } else if (name === 'data-clear-on') checkNames(list(value), attribute, []);
      else if (name === 'data-body' && value !== 'form' && value !== 'none') checkNames(list(value), attribute, []);
      else if (name === 'data-action' || name === 'data-then') checkActions(value, attribute);
      else if (name === 'data-validate' && options.rules && !options.rules.includes(value.trim())) add('warning', 'rule', `data-validate: the form module has no rule "${value.trim()}"`, attribute);
      else if (name === 'kp-lookup' && options.lookups && value && !options.lookups.includes(value)) add('warning', 'lookup', `kp-lookup: no lookup is registered as "${value}"`, attribute);
      else if (spec?.kind === 'choice' && spec.choices && value !== '' && !spec.choices.includes(value) && !spec.choices.includes(value.toUpperCase())) {
        add(name.startsWith('data-') ? 'error' : 'warning', 'value', `${name}="${value}" is not one of ${spec.choices.join(', ')}`, attribute);
      }
    }

    const id = getAttribute(element, 'id');
    if (id) {
      if (ids.has(id)) add('error', 'duplicate-id', `id "${id}" is used twice (first on line ${ids.get(id)!.at?.line ?? '?'})`, element);
      else ids.set(id, element);
    }
    const name = getAttribute(element, 'name');
    const type = (getAttribute(element, 'type') ?? '').toLowerCase();
    if (name && isField(element) && type !== 'radio' && type !== 'checkbox') {
      const first = names.get(name);
      if (first && first !== element) add('warning', 'duplicate-name', `Two fields are named "${name}" (first on line ${first.at?.line ?? '?'}); only one of them is read`, element);
      else names.set(name, element);
    }
  }

  // A label's "for" must point at an element of the form, or the label names nothing.
  for (const { element } of walkElements(nodes)) {
    const target = element.tag === 'label' ? getAttribute(element, 'for') : null;
    if (target && !ids.has(target)) add('warning', 'label-for', `<label for="${target}"> names no element: no id "${target}"`, element);
  }
  return { issues };
}
