import type { KpHtmlElement, KpSourcePosition } from './tree';

/** A problem found in a form's files. */
export interface KpFormIssue {
  /**
   * `error`: the form must not be used as it is (unsafe, unreadable, or it would fail at run time).
   * `warning`: it works, but probably not as meant (a name no field has, an attribute no component reads).
   */
  readonly severity: 'error' | 'warning';
  /** A stable kind, for filtering and tests: `syntax`, `element`, `script`, `url`, `expression`, … */
  readonly code: string;
  /** What is wrong, in one sentence (English). */
  readonly message: string;
  /** Where in the file; absent for markup a designer added, which has no place in a file yet. */
  readonly at?: KpSourcePosition;
  /** The element it is about, so a designer can select it even when it has no place in a file. Absent for syntax issues. */
  readonly element?: KpHtmlElement;
  /** The attribute it is about, when it is one. */
  readonly attribute?: string;
  /**
   * For a formula, URL or assignment: where in the attribute's value the problem is (0-based `start`, `end` exclusive),
   * so an editor can underline it.
   */
  readonly range?: { readonly start: number; readonly end: number };
}
