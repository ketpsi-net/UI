import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vite';
import { libraryConfig } from '../../vite.lib.ts';

export default defineConfig(libraryConfig(fileURLToPath(new URL('.', import.meta.url)), { css: true }));
