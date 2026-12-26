import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { sveltekit } from '@sveltejs/kit/vite';
import { defineConfig } from 'vite';

const at = (path: string): string => fileURLToPath(new URL(path, import.meta.url));

// Node built-ins that libp2p's libraries import and a browser never runs (Sereus's
// docs/platforms/browser.md, "Bundling"). `crypto` is left out on purpose: needing it is a mistake.
const empty = at('./src/lib/shims/empty.ts');

// `@score/core` is linked, so its peers must come from this app. Two copies of the Sereus stack in one
// page would not recognize each other's objects.
const corePeers = Object.keys(
  (JSON.parse(readFileSync(at('../../packages/core/package.json'), 'utf8')) as { peerDependencies: Record<string, string> }).peerDependencies);

export default defineConfig({
  plugins: [sveltekit()],
  resolve: {
    alias: {
      'node:os': empty, 'node:net': empty, 'node:tls': empty, os: empty, net: empty, tls: empty,
      'node:stream': 'readable-stream', stream: 'readable-stream', 'node:buffer': 'buffer', buffer: 'buffer',
    },
    dedupe: corePeers,
  },
  define: { global: 'globalThis' },
  optimizeDeps: { include: ['buffer'] },
  // Shared packages live outside this folder, and the dev server only serves files it is allowed to.
  server: { fs: { allow: [at('../../packages')] } },
});
