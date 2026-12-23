import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vite';
import { libraryConfig } from '../../vite.lib.ts';

// Like every @ketpsi package, plus Vue kept external: the app brings its own Vue.
const config = libraryConfig(fileURLToPath(new URL('.', import.meta.url)));
config.build!.rollupOptions = { external: [/^@ketpsi\//, /^vue$/, /^@vue\//] };

export default defineConfig(config);
