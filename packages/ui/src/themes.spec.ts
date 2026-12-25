import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';

// Vitest runs from the repository root (under jsdom, import.meta.url is not a file URL).
const packages = join(process.cwd(), 'packages');
const themes = ['theme-base', 'theme-material', 'theme-bootstrap', 'theme-fluent'];
const LAYERS = '@layer kp.tokens, kp.components, kp.theme;';
/** Set by components or apps, not by a theme: the toast's countdown, the data table's height and cell padding. */
const notThemeTokens = new Set(['--kp-toast-duration', '--kp-data-table-height', '--kp-data-table-cell-padding', '--kp-grid-min', '--kp-pick-list-height']);

function cssFiles(dir: string): string[] {
  return readdirSync(dir).flatMap(name => {
    const path = join(dir, name);
    return statSync(path).isDirectory() ? cssFiles(path) : path.endsWith('.css') ? [path] : [];
  });
}

const used = new Set(cssFiles(join(packages, 'ui', 'src')).flatMap(file => [...readFileSync(file, 'utf8').matchAll(/var\((--kp-[a-z0-9-]+)/g)].map(match => match[1]!)));
const defined = (theme: string) => new Set([...readFileSync(join(packages, theme, 'src', 'theme.css'), 'utf8').matchAll(/^\s*(--kp-[a-z0-9-]+):/gm)].map(match => match[1]!));

describe('themes', () => {
  it('the components use tokens', () => {
    expect(used.size).toBeGreaterThan(30);
  });

  it.each(themes)('%s defines every token the components use', theme => {
    const tokens = defined(theme);
    expect([...used].filter(token => !notThemeTokens.has(token) && !tokens.has(token))).toEqual([]);
  });

  it.each(themes)('%s defines the same tokens as the base theme, and no others', theme => {
    expect([...defined(theme)].sort()).toEqual([...defined('theme-base')].sort());
  });

  it.each(themes)('%s declares the layer order and keeps everything in kp.theme', theme => {
    const css = readFileSync(join(packages, theme, 'src', 'theme.css'), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
    expect(css.trimStart().startsWith(LAYERS)).toBe(true);
    const rest = css.trimStart().slice(LAYERS.length).trim();
    expect(rest.startsWith('@layer kp.theme {')).toBe(true);
    expect(rest.endsWith('}')).toBe(true);
    // Exactly one top-level block: the braces close only at the very end.
    let depth = 0;
    const body = rest.slice('@layer kp.theme '.length);
    for (let index = 0; index < body.length; index += 1) {
      if (body[index] === '{') depth += 1;
      if (body[index] === '}') depth -= 1;
      if (depth === 0) expect(index).toBe(body.length - 1);
    }
  });

  it('the components carry the base theme\'s tokens as defaults, in kp.tokens', () => {
    const tokens = readFileSync(join(packages, 'ui', 'src', 'tokens.css'), 'utf8');
    const base = readFileSync(join(packages, 'theme-base', 'src', 'theme.css'), 'utf8');
    const body = (css: string, layer: string) => css.slice(css.indexOf(`@layer ${layer} {`) + `@layer ${layer} {`.length);
    expect(body(tokens, 'kp.tokens')).toBe(body(base, 'kp.theme'));
    const styles = readFileSync(join(packages, 'ui', 'src', 'styles.css'), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '').trimStart();
    expect(styles.startsWith(LAYERS)).toBe(true);
  });
});
