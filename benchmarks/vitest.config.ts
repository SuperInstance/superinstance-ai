/**
 * Vitest Configuration for Benchmarks
 *
 * Benchmark configuration for performance testing across all components.
 */

import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    globals: true,
    environment: 'node',
    include: ['**/*.bench.ts'],
    exclude: ['node_modules', 'lib', 'dist'],
    benchmark: {
      // Number of times to run each benchmark
      iterations: 100,
      // Warmup iterations (not counted in results)
      warmupIterations: 10,
      // Time in milliseconds to run each benchmark
      time: 5000,
      // Output format for results
      reporter: ['default', 'json'],
      // Include samples in output
      includeSamples: true,
    },
    coverage: {
      provider: 'v8',
      // Don't collect coverage for benchmarks
      enabled: false,
    },
  },
});
