import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vite';
import { libraryConfig } from '../../vite.lib.ts';

// Like every @ketpsi package, plus React kept external: the app brings its own React.
const config = libraryConfig(fileURLToPath(new URL('.', import.meta.url)));
config.build!.rollupOptions = { external: [/^@ketpsi\//, /^react($|\/)/, /^react-dom($|\/)/] };

export default defineConfig(config);
