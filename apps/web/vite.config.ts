import { fileURLToPath } from 'node:url';
import { sveltekit } from '@sveltejs/kit/vite';
import { defineConfig } from 'vite';

export default defineConfig({
  plugins: [sveltekit()],
  // Shared packages live outside this folder, and the dev server only serves files it is allowed to.
  server: { fs: { allow: [fileURLToPath(new URL('../../packages', import.meta.url))] } }
});
