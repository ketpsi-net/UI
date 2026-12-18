/**
 * Shows a form whose HTML comes from somewhere else (a server, a database), safely: it is checked first, and only a
 * form with no errors is drawn, through `createFormDom`, which never runs scripts. For forms edited at run time by
 * people who are not developers: give the module's action and rule names, and the addresses the form may call.
 */
import { checkFormHtml, type KpFormCheck, type KpFormCheckOptions } from './check';
import { createFormDom } from './dom';

export interface KpMountOptions extends KpFormCheckOptions {
  /** Also refuse a form with warnings. Default `false`: warnings are reported but the form is shown. */
  readonly strict?: boolean;
}

export interface KpMountResult extends KpFormCheck {
  /** Whether the form was shown: no errors, and no warnings either with `strict`. */
  readonly ok: boolean;
  /** The form now in the host; absent when it was refused. */
  readonly form?: HTMLFormElement;
}

/**
 * Checks `html` and, when it passes, replaces the host's content with the form. The behaviors (`kp-form-module` and the
 * components) start as soon as it is in the page. When it is refused, the host is left as it was and the result's
 * `issues` say why.
 */
export function mountForm(host: Element, html: string, options: KpMountOptions = {}): KpMountResult {
  const check = checkFormHtml(html, options);
  if (!check.ok || (options.strict && check.issues.length)) return { ...check, ok: false };
  const dom = createFormDom(check.nodes, host.ownerDocument);
  host.replaceChildren(dom.fragment);
  const form = host.querySelector('form');
  return form ? { ...check, form } : check;
}
