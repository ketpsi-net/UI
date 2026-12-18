import { getBehavior, KpBehavior, setCustomError } from '@ketpsi-net/ui-core';
import { KpField, KpForm, markBusy, toast } from '@ketpsi-net/ui';
import { compileAssignments, compileExpression, fillTemplate, type KpExpression } from './expression';
import { getFormModule, onFormModuleRegistered, type KpFormAction, type KpFormContext, type KpFormModule } from './form-module';
import { formRequest, KpRequestError, type KpFormRequest } from './request';
import { controlsNamed, readValues, sameValue, writeValue } from './values';

type Control = HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement;

const isControl = (element: unknown): element is Control =>
  element instanceof HTMLInputElement || element instanceof HTMLSelectElement || element instanceof HTMLTextAreaElement;

const SERVER = 'kp-forms-server';
const RULE = 'kp-forms-rule';
/** Marks controls the runtime disabled for `data-show-if` or `data-enable-if`, so it only re-enables those. */
const DISABLED_BY = 'data-kp-disabled-by';

/**
 * `<form kp-form-module="name">`: runs a form from its markup and, when one is registered under `name`, its code.
 *
 * In the markup, with no code at all:
 * - `data-compute="amount * rate"` on a field keeps it equal to the expression;
 * - `data-show-if` and `data-enable-if` (on a field or a section) and `data-required-if` (on a field) follow an expression;
 * - `data-valid-if="end >= start"` with `data-message`, or `data-validate="rule"` (a module rule), check a field;
 * - `data-clear-on="currency"` empties a field when another one is changed;
 * - `data-action="name"` runs an action: on click for a button, on change for a field. Built in: `kp.request`,
 *   `kp.submit`, `kp.load`, `kp.set`, `kp.reset`, set up with `data-url`, `data-method`, `data-body`, `data-set`,
 *   `data-then`, `data-success` and `data-error`;
 * - `data-load-url` on the form fills it from a web API once it is on the page; `data-submit-url` sends it on submit.
 */
export class KpFormRuntime extends KpBehavior<HTMLFormElement> {
  static readonly attribute = 'kp-form-module';
  static readonly hosts = ['form'];

  #module: KpFormModule | undefined;
  #refreshing = false;
  #running = new WeakSet<HTMLElement>();
  #context!: KpFormContext;
  #setUp = false;

  /** The form's code, or `undefined` while none is registered under the attribute's name. */
  get module(): KpFormModule | undefined {
    return this.#module;
  }

  get context(): KpFormContext {
    return this.#context;
  }

  override connected(): void {
    // On a builder's canvas (design mode), the form is drawn but doesn't run.
    if (this.host.closest('[kp-design]')) return;
    const form = this.host;
    const signal = this.signal;
    this.#context = this.#createContext();

    // Capture: rules and computed fields are up to date before kp-field (on the way down to the field) shows a message.
    form.addEventListener('input', event => this.#onEdit(event), { signal, capture: true });
    form.addEventListener('change', event => this.#onEdit(event), { signal, capture: true });
    form.addEventListener('click', event => this.#onClick(event), { signal });
    form.addEventListener('submit', event => this.#onSubmit(event), { signal });
    form.addEventListener('reset', () => queueMicrotask(() => this.refresh()), { signal });

    const name = form.getAttribute(KpFormRuntime.attribute) ?? '';
    this.#module = name ? getFormModule(name) : undefined;
    if (name) {
      onFormModuleRegistered(
        name,
        () => {
          this.#module = getFormModule(name);
          if (!this.#setUp) this.#start();
        },
        signal,
      );
    }
    // A module named but not registered yet starts when it is registered; the markup alone starts now.
    if (!name || this.#module) this.#start();
    else this.refresh();
  }

  #start(): void {
    this.#setUp = true;
    try {
      this.#module?.setup?.(this.#context);
    } catch (error) {
      console.error('kp-form-module: setup failed', error);
    }
    this.refresh();
    const url = this.host.getAttribute('data-load-url');
    if (url) void this.#run('kp.load', this.host, undefined);
  }

  // ---- context --------------------------------------------------------------------------------------------------

  #createContext(): KpFormContext {
    const form = this.host;
    return {
      form,
      signal: this.signal,
      values: () => readValues(form),
      get: name => readValues(form)[name] ?? null,
      set: (name, value) => {
        this.#write(name, value);
        this.refresh();
      },
      setValues: values => {
        for (const [name, value] of Object.entries(values)) this.#write(name, value);
        this.refresh();
      },
      setError: (name, message) => void this.#setError(name, message),
      request: <T>(request: KpFormRequest) => formRequest<T>({ ...request, signal: request.signal ?? this.signal }),
      run: (action, trigger, event) => this.#run(action, trigger, event),
      refresh: () => this.refresh(),
    };
  }

  #write(name: string, value: unknown): void {
    const was = this.#refreshing;
    this.#refreshing = true; // the input and change events it fires are not user edits
    try {
      writeValue(this.host, name, value);
    } finally {
      this.#refreshing = was;
    }
  }

  /** The scope expressions read: the form's values, the page's query string, and any extra names. */
  #scope(extra: Record<string, unknown> = {}): Record<string, unknown> {
    const query = Object.fromEntries(new URLSearchParams(globalThis.location?.search ?? ''));
    return { query, ...readValues(this.host), ...extra };
  }

  #expression(element: Element, attribute: string): KpExpression | undefined {
    const source = element.getAttribute(attribute);
    if (!source) return undefined;
    try {
      return compileExpression(source);
    } catch (error) {
      console.error(`kp-form-module: ${attribute} is not valid`, element, error);
      return undefined;
    }
  }

  // ---- reacting to edits ----------------------------------------------------------------------------------------

  #onEdit(event: Event): void {
    if (this.#refreshing || !isControl(event.target)) return;
    const control = event.target;
    // A server's message holds until the field changes.
    if (control.name) for (const named of controlsNamed(this.host, control.name)) setCustomError(named, SERVER, '');
    if (event.type === 'change' && control.name) this.#clearDependents(control.name);
    this.refresh();
    if (event.type === 'change') {
      const action = control.getAttribute('data-action');
      if (action && (control.getAttribute('data-action-on') ?? 'change') === 'change') void this.#run(action, control, event);
    } else if (control.getAttribute('data-action-on') === 'input') {
      void this.#run(control.getAttribute('data-action')!, control, event);
    }
  }

  /** `data-clear-on`: fields that depend on the one just changed start over. */
  #clearDependents(changed: string): void {
    for (const control of this.host.querySelectorAll<Control>('[data-clear-on]')) {
      if (!control.name || control.name === changed) continue;
      const sources = control.getAttribute('data-clear-on')!.split(',').map(name => name.trim());
      if (sources.includes(changed)) this.#write(control.name, null);
    }
  }

  #onClick(event: MouseEvent): void {
    const trigger = (event.target as Element | null)?.closest<HTMLElement>('[data-action]');
    if (!trigger || !this.host.contains(trigger) || isControl(trigger)) return;
    // A submit button with an action runs the action instead of submitting.
    event.preventDefault();
    void this.#run(trigger.getAttribute('data-action')!, trigger, event);
  }

  #onSubmit(event: SubmitEvent): void {
    if (!this.host.hasAttribute('data-submit-url')) return;
    event.preventDefault();
    void this.#run('kp.submit', (event.submitter as HTMLElement | null) ?? this.host, event);
  }

  /**
   * Recomputes `data-compute` fields (until nothing changes, at most five passes), then applies `data-show-if`,
   * `data-enable-if`, `data-required-if`, `data-valid-if` and `data-validate`.
   */
  refresh(): void {
    if (this.#refreshing) return;
    this.#refreshing = true;
    try {
      const form = this.host;
      const computed = [...form.querySelectorAll<Control>('[data-compute]')].filter(control => control.name);
      for (let pass = 0; pass < 5; pass += 1) {
        let changed = false;
        for (const control of computed) {
          const expression = this.#expression(control, 'data-compute');
          if (!expression) continue;
          const scope = this.#scope();
          const value = expression.evaluate(scope);
          if (!sameValue(value, scope[control.name])) {
            writeValue(form, control.name, value);
            changed = true;
          }
        }
        if (!changed) break;
      }

      for (const element of form.querySelectorAll<HTMLElement>('[data-show-if]')) {
        const shown = this.#expression(element, 'data-show-if')?.test(this.#scope()) ?? true;
        element.hidden = !shown;
        this.#disableWithin(element, !shown, 'show');
      }
      for (const element of form.querySelectorAll<HTMLElement>('[data-enable-if]')) {
        const enabled = this.#expression(element, 'data-enable-if')?.test(this.#scope()) ?? true;
        this.#disableWithin(element, !enabled, 'enable');
      }
      const scope = this.#scope();
      for (const control of form.querySelectorAll<Control>('[data-required-if]')) {
        if (!isControl(control)) continue;
        const required = this.#expression(control, 'data-required-if')?.test(scope) ?? false;
        if (control.required !== required) control.required = required;
      }
      for (const control of form.querySelectorAll<Control>('[data-valid-if], [data-validate]')) {
        if (!isControl(control)) continue;
        const before = control.validationMessage;
        setCustomError(control, RULE, control.disabled ? '' : this.#ruleMessage(control, scope));
        // A rule can change with another field: its kp-field shows (or drops) the message without an edit of its own.
        if (control.validationMessage !== before) {
          const field = control.closest<HTMLElement>('[kp-field]');
          if (field) getBehavior(field, KpField)?.refresh();
        }
      }
    } finally {
      this.#refreshing = false;
    }
  }

  #ruleMessage(control: Control, scope: Record<string, unknown>): string {
    const empty = control.value === '';
    const expression = this.#expression(control, 'data-valid-if');
    if (expression && !empty && !expression.test(scope)) return control.getAttribute('data-message') || control.validationMessage || 'Invalid';
    const ruleName = control.getAttribute('data-validate');
    const rule = ruleName ? this.#module?.rules?.[ruleName] : undefined;
    if (rule) {
      try {
        return rule(this.#context, control) || '';
      } catch (error) {
        console.error(`kp-form-module: rule "${ruleName}" failed`, error);
      }
    }
    return '';
  }

  /** Disables (or re-enables) the controls in an element, remembering which ones it disabled and why. */
  #disableWithin(element: HTMLElement, disable: boolean, reason: string): void {
    const controls = isControl(element) || element instanceof HTMLFieldSetElement || element instanceof HTMLButtonElement ? [element] : [...element.querySelectorAll<HTMLElement>('input, select, textarea, button, fieldset')];
    for (const control of controls as (Control | HTMLFieldSetElement | HTMLButtonElement)[]) {
      const reasons = new Set((control.getAttribute(DISABLED_BY) ?? '').split(' ').filter(Boolean));
      if (disable) {
        if (!control.disabled || reasons.size) {
          reasons.add(reason);
          control.disabled = true;
        }
      } else if (reasons.delete(reason) && !reasons.size) {
        control.disabled = false;
      }
      if (reasons.size) control.setAttribute(DISABLED_BY, [...reasons].join(' '));
      else control.removeAttribute(DISABLED_BY);
    }
  }

  /** Returns whether the field can show the message: a read-only or missing field cannot. */
  #setError(name: string, message: string): boolean {
    const controls = controlsNamed(this.host, name);
    for (const control of controls) setCustomError(control, SERVER, message);
    // Shown at once, as kp-field shows a field the user has left.
    if (message) controls[0]?.checkValidity();
    return controls.some(control => control.willValidate);
  }

  // ---- actions --------------------------------------------------------------------------------------------------

  /** Runs an action; one running from a trigger keeps it busy and ignores repeats until it ends. */
  async #run(name: string, trigger: HTMLElement | undefined, event: Event | undefined): Promise<unknown> {
    const action: KpFormAction | undefined = name.startsWith('kp.') ? BUILT_IN[name.slice(3)] : this.#module?.actions?.[name];
    if (!action) {
      console.warn(`kp-form-module: no action "${name}"`, trigger);
      return undefined;
    }
    if (trigger && this.#running.has(trigger)) return undefined;
    let result: unknown;
    try {
      result = action(this.#context, trigger, event);
    } catch (error) {
      this.#report(error, trigger);
      return undefined;
    }
    if (!(result instanceof Promise)) {
      try {
        await this.#then(trigger);
      } catch (error) {
        this.#report(error, trigger);
      }
      return result;
    }
    if (trigger) this.#running.add(trigger);
    const release = trigger && trigger !== this.host && !isControl(trigger) ? markBusy(trigger) : undefined;
    try {
      const value = await result;
      await this.#then(trigger);
      return value;
    } catch (error) {
      this.#report(error, trigger);
      return undefined;
    } finally {
      release?.();
      if (trigger) this.#running.delete(trigger);
    }
  }

  /** `data-then`: the actions to run next, in order, after one succeeds. */
  async #then(trigger: HTMLElement | undefined): Promise<void> {
    const next = trigger?.getAttribute('data-then');
    if (!next) return;
    for (const name of next.split(',').map(part => part.trim()).filter(Boolean)) {
      const action: KpFormAction | undefined = name.startsWith('kp.') ? BUILT_IN[name.slice(3)] : this.#module?.actions?.[name];
      if (!action) {
        console.warn(`kp-form-module: no action "${name}"`, trigger);
        continue;
      }
      await action(this.#context, trigger, undefined);
    }
  }

  /** A failed action: field messages from the server under their fields, and a toast. */
  #report(error: unknown, trigger: HTMLElement | undefined): void {
    if (error instanceof DOMException && error.name === 'AbortError') return;
    // Field messages go under their fields; those no field can show (read-only, or not in the form) go in the toast.
    const unshown: string[] = [];
    if (error instanceof KpRequestError) for (const [name, message] of Object.entries(error.fieldErrors)) if (!this.#setError(name, message)) unshown.push(message);
    const custom = trigger?.getAttribute('data-error');
    if (custom === 'none') return;
    const title = custom || (error instanceof Error ? error.message : String(error));
    if (!unshown.length) toast.danger(title);
    else {
      const lines = document.createElement('div');
      for (const text of [title, ...unshown]) lines.append(Object.assign(document.createElement('div'), { textContent: text }));
      toast.danger(lines);
    }
    if (!(error instanceof KpRequestError)) console.error('kp-form-module: action failed', error);
  }
}

// ---- built-in actions ---------------------------------------------------------------------------------------------

const runtimeOf = (context: KpFormContext) => getBehavior(context.form, KpFormRuntime)!;

/** Reads the request a trigger describes; the form's `data-*-url` attributes fill in what the trigger leaves out. */
function describe(context: KpFormContext, trigger: HTMLElement | undefined, defaults: { url?: string | null; method: string; body: 'form' | 'none' }): KpFormRequest & { readonly set?: string } {
  const attribute = (name: string) => (trigger && trigger !== context.form ? trigger.getAttribute(name) : null);
  const template = attribute('data-url') ?? defaults.url;
  if (!template) throw new Error('kp-form-module: the action has no data-url');
  const scope = { query: Object.fromEntries(new URLSearchParams(globalThis.location?.search ?? '')), ...context.values() };
  const method = (attribute('data-method') ?? defaults.method).toUpperCase();
  const bodySpec = attribute('data-body') ?? (method === 'GET' || method === 'HEAD' ? 'none' : defaults.body);
  const values = context.values();
  const body =
    bodySpec === 'none' ? undefined : bodySpec === 'form' ? values : Object.fromEntries(bodySpec.split(',').map(name => [name.trim(), values[name.trim()] ?? null]));
  const set = attribute('data-set');
  return { url: fillTemplate(template, scope), method, ...(body === undefined ? {} : { body }), ...(set ? { set } : {}) };
}

/** `data-set`: writes fields from the answer, `field = expression` pairs separated by `;`, with `response` in scope. */
function applySet(context: KpFormContext, set: string | undefined, response: unknown): void {
  if (!set) return;
  const scope = { query: Object.fromEntries(new URLSearchParams(globalThis.location?.search ?? '')), ...context.values(), response };
  const values = Object.fromEntries(compileAssignments(set).map(({ target, expression }) => [target, expression.evaluate(scope)]));
  context.setValues(values);
}

function succeed(trigger: HTMLElement | undefined): void {
  const message = trigger?.getAttribute('data-success');
  if (message) toast.success(message);
}

const BUILT_IN: Record<string, KpFormAction> = {
  /** Calls a web API; `data-set` writes fields from its answer. */
  request: async (context, trigger) => {
    const request = describe(context, trigger, { method: 'GET', body: 'form' });
    const response = await context.request(request);
    applySet(context, request.set, response);
    succeed(trigger);
    return response;
  },
  /** Checks the form, then sends it (POST by default) to the trigger's `data-url` or the form's `data-submit-url`. */
  submit: async (context, trigger) => {
    const form = context.form;
    const keyboard = getBehavior(form, KpForm);
    if (!(keyboard ? keyboard.validate() : form.checkValidity())) throw new DOMException('The form is not valid', 'AbortError'); // its fields already show why
    const request = describe(context, trigger, {
      url: form.getAttribute('data-submit-url') ?? form.getAttribute('action'),
      method: form.getAttribute('data-submit-method') ?? 'POST',
      body: 'form',
    });
    const response = await context.request(request);
    applySet(context, request.set, response);
    succeed(trigger);
    form.dispatchEvent(new CustomEvent('kp-form-submitted', { bubbles: true, detail: { response } }));
    return response;
  },
  /** Fills the form from a web API: its fields from the answer's properties, or `data-set`. */
  load: async (context, trigger) => {
    const form = context.form;
    const fromForm = !trigger || trigger === form;
    const request = describe(context, fromForm ? undefined : trigger, { url: form.getAttribute('data-load-url'), method: 'GET', body: 'none' });
    const set = fromForm ? (form.getAttribute('data-load-set') ?? undefined) : request.set;
    const response = await context.request(request);
    if (set) applySet(context, set, response);
    else if (response && typeof response === 'object') context.setValues(response as Record<string, unknown>);
    form.dispatchEvent(new CustomEvent('kp-form-loaded', { bubbles: true, detail: { response } }));
    return response;
  },
  /** Writes fields from expressions, with no request: `data-set="total = amount * rate"`. */
  set: (context, trigger) => {
    applySet(context, trigger?.getAttribute('data-set') ?? undefined, null);
  },
  /** Empties the form back to its starting values. */
  reset: context => {
    context.form.reset();
    runtimeOf(context).refresh();
  },
};
