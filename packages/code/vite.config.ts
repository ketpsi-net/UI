import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vite';
import { libraryConfig } from '../../vite.lib.ts';

// The block and tokenizer, plus one entry per language group, so an app loads only the languages it imports.
export default defineConfig(
  libraryConfig(fileURLToPath(new URL('.', import.meta.url)), {
    css: true,
    entries: {
      index: 'src/index.ts',
      'web/index': 'src/web/index.ts',
      'json/index': 'src/json/index.ts',
      'csharp/index': 'src/csharp/index.ts',
    },
  }),
);
