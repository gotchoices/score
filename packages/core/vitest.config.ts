import { defineConfig } from 'vitest/config';

// Live tests run real nodes: joining and first sync take seconds, not milliseconds.
export default defineConfig({ test: { testTimeout: 60_000, hookTimeout: 120_000 } });
