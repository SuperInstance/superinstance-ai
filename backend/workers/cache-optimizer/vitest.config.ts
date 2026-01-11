import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    environment: 'miniflare',
    environmentOptions: {
      bindings: {
        CACHE_KV: {
          get: () => null,
          put: () => Promise.resolve(),
          delete: () => Promise.resolve(),
          list: () => ({ keys: [] }),
        },
      },
    },
    globals: true,
    coverage: {
      provider: 'v8',
      reporter: ['text', 'json', 'html'],
      exclude: ['node_modules/', '**/*.test.ts', '**/*.spec.ts'],
    },
  },
});
