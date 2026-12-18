import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vite';
import { libraryConfig } from '../../vite.lib.ts';

// Two entries: the runtime, and the authoring tools (parser, checker, writer, catalog) that apps showing forms never load.
export default defineConfig(
  libraryConfig(fileURLToPath(new URL('.', import.meta.url)), {
    entries: { index: 'src/index.ts', 'authoring/index': 'src/authoring/index.ts' },
  }),
);
