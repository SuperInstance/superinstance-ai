import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    environment: 'miniflare',
    environmentOptions: {
      bindings: {
        SESSION_DB: {
          prepare: () => ({
            bind: () => ({
              first: () => ({}),
              all: () => ({ results: [] }),
              run: () => ({ success: true, meta: { changes: 0 } }),
              batch: () => ({ success: true }),
            }),
          }),
        },
        SESSION_CACHE: {
          get: () => null,
          put: () => Promise.resolve(),
          delete: () => Promise.resolve(),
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
