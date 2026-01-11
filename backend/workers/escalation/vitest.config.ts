import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    environment: 'miniflare',
    environmentOptions: {
      bindings: {
        DB: {
          prepare: () => ({
            bind: () => ({
              first: () => ({}),
              all: () => ({ results: [] }),
              run: () => ({ success: true, meta: { changes: 0 } }),
            }),
          }),
        },
        THRESHOLDS_CACHE: {
          get: () => null,
          put: () => Promise.resolve(),
          delete: () => Promise.resolve(),
        },
      },
    },
  },
});
