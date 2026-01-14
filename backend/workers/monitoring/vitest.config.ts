/// <reference types="vitest" />
/// <reference types="@cloudflare/vitest-workers" />

import { defineConfig } from 'vitest/config'

export default defineConfig({
  test: {
    globals: true,
    environment: 'happy-dom',
    include: ['src/**/*.test.{js,ts,tsx}'],
    coverage: {
      reporter: ['text', 'json', 'html'],
      exclude: [
        'node_modules/',
        'dist/',
        'coverage/',
        '**/*.d.ts'
      ]
    }
  },
  resolve: {
    alias: {
      '@superinstance/monitoring': './shared/src'
    }
  }
})
