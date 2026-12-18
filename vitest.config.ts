import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vitest/config';

const src = (pkg: string) => fileURLToPath(new URL(`./packages/${pkg}/src/index.ts`, import.meta.url));

export default defineConfig({
  resolve: {
    alias: {
      '@ketpsi-net/ui-core': src('core'),
      '@ketpsi-net/ui-locale-fa': src('locale-fa'),
      '@ketpsi-net/ui-locale-ar': src('locale-ar'),
      '@ketpsi-net/ui-theme-base': src('theme-base'),
      '@ketpsi-net/ui-theme-bootstrap': src('theme-bootstrap'),
      '@ketpsi-net/ui-theme-fluent': src('theme-fluent'),
      '@ketpsi-net/ui-theme-material': src('theme-material'),
      '@ketpsi-net/ui': src('ui'),
      '@ketpsi-net/ui-charts': src('charts'),
      '@ketpsi-net/ui-flow': src('flow'),
      // Before @ketpsi-net/ui-forms, which would otherwise take its prefix.
      '@ketpsi-net/ui-forms/authoring': fileURLToPath(new URL('packages/forms/src/authoring/index.ts', import.meta.url)),
      '@ketpsi-net/ui-forms': src('forms'),
    },
  },
  test: {
    globals: true,
    environment: 'jsdom',
    include: ['packages/*/src/**/*.spec.ts'],
    setupFiles: ['./vitest.setup.ts'],
  },
});
