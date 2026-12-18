import type { KpPlugin } from '../plugins/ketpsi-ui';

/**
 * A theme: CSS that sets the `--kp-*` tokens (and may restyle components in `@layer kp.theme`), plus an optional
 * script such as a press ripple. It is also a plugin: `KetPsiUI.use(theme)` registers it for switching, and
 * `KetPsiUI.theme = theme` makes it active. Without any theme the components use their own default tokens.
 */
export interface KpTheme extends KpPlugin {
  /** Short id, such as `material`; set as `data-kp-theme` on `<html>` while the theme is active. */
  readonly id: string;
  /** Label for theme pickers. */
  readonly label: string;
  /** The theme's CSS. Put rules in `@layer kp.theme` after declaring `@layer kp.tokens, kp.components, kp.theme;`. */
  readonly css: string;
  /** Runs when the theme becomes active; the function it returns runs when another theme replaces it. */
  readonly setup?: ((doc: Document) => (() => void) | void) | undefined;
}

export interface KpThemeDefinition {
  readonly id: string;
  readonly label?: string | undefined;
  readonly css: string;
  readonly setup?: ((doc: Document) => (() => void) | void) | undefined;
}

/**
 * Defines a theme. Theme packages export one (`materialTheme`), and so can an app for its own look:
 *
 * ```ts
 * import css from './brand-theme.css?inline';
 * export const brandTheme = defineTheme({ id: 'brand', label: 'Brand', css });
 * KetPsiUI.theme = brandTheme;
 * ```
 */
export function defineTheme(definition: KpThemeDefinition): KpTheme {
  const theme: KpTheme = {
    ...definition,
    label: definition.label ?? definition.id,
    name: `theme:${definition.id}`,
    install() {
      registerTheme(theme);
    },
  };
  return theme;
}

const themes = new Map<string, KpTheme>();
const events = new EventTarget();
let current: KpTheme | null = null;
let applied: { doc: Document; sheet: CSSStyleSheet | null; style: HTMLStyleElement | null; cleanup: (() => void) | void } | undefined;

/** Registers a theme by id, for theme pickers and `setTheme(id)`. */
export function registerTheme(theme: KpTheme): void {
  themes.set(theme.id, theme);
}

/** The registered themes, in the order they were registered. */
export function getThemes(): readonly KpTheme[] {
  return [...themes.values()];
}

/** The active theme, or `null` for the components' own defaults. */
export function getTheme(): KpTheme | null {
  return current;
}

/**
 * Makes a theme active (registering it), or with `null` goes back to the default tokens. A string picks a registered
 * theme by id. The theme's CSS is added to `doc` as an adopted style sheet (a `<style>` where those are missing), the
 * previous theme's CSS is removed and its cleanup runs, then the new theme's `setup` runs.
 */
export function setTheme(theme: KpTheme | string | null, doc: Document = document): void {
  const next = typeof theme === 'string' ? themes.get(theme) : theme;
  if (next === undefined) {
    console.warn(`KetPsi.UI: no theme is registered as "${String(theme)}".`);
    return;
  }
  if (next) registerTheme(next);
  if (next === current && applied?.doc === doc) return;
  remove();
  current = next;
  if (next) apply(next, doc);
  events.dispatchEvent(new Event('change'));
}

/** Calls `listener` with the new theme (or `null`) after each `setTheme`. Stops when `signal` aborts. */
export function onThemeChange(listener: (theme: KpTheme | null) => void, signal?: AbortSignal): void {
  events.addEventListener('change', () => listener(current), signal ? { signal } : undefined);
}

function apply(theme: KpTheme, doc: Document): void {
  let sheet: CSSStyleSheet | null = null;
  let style: HTMLStyleElement | null = null;
  const view = doc.defaultView;
  try {
    if (!view || !('adoptedStyleSheets' in doc)) throw new Error('no adopted style sheets');
    sheet = new view.CSSStyleSheet();
    sheet.replaceSync(theme.css);
    doc.adoptedStyleSheets = [...doc.adoptedStyleSheets, sheet];
  } catch {
    sheet = null;
    style = doc.createElement('style');
    style.dataset['kpTheme'] = theme.id;
    style.textContent = theme.css;
    doc.head.append(style);
  }
  doc.documentElement.dataset['kpTheme'] = theme.id;
  applied = { doc, sheet, style, cleanup: theme.setup?.(doc) };
}

function remove(): void {
  if (!applied) return;
  const { doc, sheet, style, cleanup } = applied;
  applied = undefined;
  if (sheet) doc.adoptedStyleSheets = doc.adoptedStyleSheets.filter(item => item !== sheet);
  style?.remove();
  delete doc.documentElement.dataset['kpTheme'];
  cleanup?.();
}
