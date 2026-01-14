import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    environment: 'miniflare',
    environmentOptions: {
      modules: true,
      bindings: {
        DB: {},
        STORAGE: {},
        VECTOR_INDEX: {},
        ENVIRONMENT: 'test',
      },
    },
  },
});
