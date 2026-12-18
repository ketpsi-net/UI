import { cpSync, globSync, mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import type { Plugin, UserConfig } from 'vite';

/** Copies every `.css` file under `src` into `dist`, keeping the folder structure, so `styles.css` `@import`s keep working. */
function copyCss(packageDir: string): Plugin {
  return {
    name: 'ketpsi-copy-css',
    apply: 'build',
    closeBundle() {
      const src = join(packageDir, 'src');
      for (const file of globSync('**/*.css', { cwd: src })) {
        const target = join(packageDir, 'dist', file);
        mkdirSync(dirname(target), { recursive: true });
        cpSync(join(src, file), target);
      }
    },
  };
}

/** Shared Vite library-mode config for the `@ketpsi-net/*` packages: ES modules only, `@ketpsi-net/*` kept external. */
export function libraryConfig(packageDir: string, options: { css?: boolean; entries?: Record<string, string> } = {}): UserConfig {
  // More than one entry (`index` plus a subpath such as `authoring/index`): each becomes dist/<name>.js.
  const entry = options.entries
    ? Object.fromEntries(Object.entries(options.entries).map(([name, file]) => [name, join(packageDir, file)]))
    : join(packageDir, 'src/index.ts');
  return {
    build: {
      lib: { entry, formats: ['es'], fileName: (_, name) => `${name === 'index' || !options.entries ? 'index' : name}.js` },
      outDir: join(packageDir, 'dist'),
      emptyOutDir: true,
      sourcemap: true,
      minify: false,
      rollupOptions: { external: [/^@ketpsi-net\//] },
    },
    plugins: options.css ? [copyCss(packageDir)] : [],
  };
}
