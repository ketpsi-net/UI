import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vitest/config';

const src = (pkg: string) => fileURLToPath(new URL(`./packages/${pkg}/src/index.ts`, import.meta.url));

export default defineConfig({
  resolve: {
    alias: {
      '@ketpsi/ui-core': src('core'),
      '@ketpsi/ui-locale-fa': src('locale-fa'),
      '@ketpsi/ui-locale-ar': src('locale-ar'),
      '@ketpsi/ui-theme-base': src('theme-base'),
      '@ketpsi/ui-theme-bootstrap': src('theme-bootstrap'),
      '@ketpsi/ui-theme-fluent': src('theme-fluent'),
      '@ketpsi/ui-theme-material': src('theme-material'),
      '@ketpsi/ui': src('ui'),
      '@ketpsi/ui-charts': src('charts'),
      '@ketpsi/ui-flow': src('flow'),
      // The subpaths before @ketpsi/ui-code, which would otherwise take their prefix.
      '@ketpsi/ui-code/web': fileURLToPath(new URL('packages/code/src/web/index.ts', import.meta.url)),
      '@ketpsi/ui-code/json': fileURLToPath(new URL('packages/code/src/json/index.ts', import.meta.url)),
      '@ketpsi/ui-code/csharp': fileURLToPath(new URL('packages/code/src/csharp/index.ts', import.meta.url)),
      '@ketpsi/ui-code': src('code'),
      // Before @ketpsi/ui-forms, which would otherwise take its prefix.
      '@ketpsi/ui-forms/authoring': fileURLToPath(new URL('packages/forms/src/authoring/index.ts', import.meta.url)),
      '@ketpsi/ui-forms': src('forms'),
    },
  },
  test: {
    globals: true,
    environment: 'jsdom',
    include: ['packages/*/src/**/*.spec.ts'],
    setupFiles: ['./vitest.setup.ts'],
  },
});
