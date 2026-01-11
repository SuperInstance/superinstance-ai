/**
 * Vitest Configuration for Integration Tests
 *
 * This configuration is specifically for integration tests which test
 * the entire platform as a whole, including worker-to-worker communication,
 * database operations, and end-to-end flows.
 */

import { defineConfig } from 'vitest/config';

export default defineConfig({
  // Test environment
  test: {
    // Include integration test files
    include: [
      '**/*.spec.ts',
      '**/*.test.ts',
    ],
    // Exclude unit tests and other test files
    exclude: [
      'node_modules',
      '**/node_modules/**',
      '**/dist/**',
      '**/lib/**',
      '**/.temp/**',
      '**/helpers/**',
    ],
    // Test timeout (integration tests may take longer)
    testTimeout: 30000,
    hookTimeout: 30000,
    isolate: false, // Allow sharing state between tests in same suite
    // Maximum number of test threads
    maxConcurrency: 4,
    // Silent mode by default
    silent: false,
    // Coverage configuration
    coverage: {
      provider: 'v8',
      reporter: ['text', 'json', 'html', 'lcov'],
      // All source files
      include: [
        'backend/**/*.ts',
        'packages/**/*.ts',
        'apps/**/*.ts',
        'godot-microverse/**/*.ts',
      ],
      // Exclude from coverage
      exclude: [
        '**/*.test.ts',
        '**/*.spec.ts',
        '**/node_modules/**',
        '**/dist/**',
        '**/lib/**',
        '**/.temp/**',
        '**/tests/**',
        '**/types/**',
        '**/interface.ts',
        '**/index.ts',
        '**/*.d.ts',
        '**/mock*/**',
        '**/__tests__/**',
        'backend/workers/providers/**',
        'backend/workers/**/index.ts',
      ],
      // Coverage thresholds
      thresholds: {
        lines: 30,
        functions: 30,
        branches: 25,
        statements: 30,
      },
      // Per-file thresholds
      perFile: true,
    },
    // Setup files
    setupFiles: [],
    // Global setup files
    globalSetupFiles: [],
    // Global teardown files
    globalTeardownFiles: [],
    // Watch configuration
    watch: false,
    // Reporter configuration
    reporters: ['default'],
    // Output directory for coverage
    coverageDirectory: './tests/integration/coverage',
    // Output directory for test results
    outputFile: './tests/integration/results/test-results.json',
  },

  // Path aliases
  resolve: {
    alias: {
      '@': '/mnt/c/cognitivemill',
      '@tests': '/mnt/c/cognitivemill/tests/integration',
      '@helpers': '/mnt/c/cognitivemill/tests/integration/helpers',
      '@backend': '/mnt/c/cognitivemill/backend',
      '@apps': '/mnt/c/cognitivemill/apps',
      '@packages': '/mnt/c/cognitivemill/packages',
      '@godot': '/mnt/c/cognitivemill/godot-microverse',
    },
  },

  // Esbuild configuration for TypeScript
  esbuild: {
    target: 'ES2022',
    format: 'esm',
    sourcemap: true,
    jsx: 'preserve',
    jsxImportSource: undefined,
  },

  // Define global variables for testing
  define: {
    'process.env.NODE_ENV': '"test"',
    'process.env.INTEGRATION_TEST': '"true"',
  },
});
