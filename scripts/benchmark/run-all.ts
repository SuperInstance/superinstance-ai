#!/usr/bin/env node
/**
 * Benchmark Runner - Run All Benchmarks
 *
 * Executes all performance benchmarks and collects results.
 * Supports filtering by category, parallel execution, and result persistence.
 *
 * Usage:
 *   npx tsx scripts/benchmark/run-all.ts
 *   npx tsx scripts/benchmark/run-all.ts --filter workers
 *   npx tsx scripts/benchmark/run-all.ts --filter database --verbose
 */

import { execSync } from 'child_process';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'fs';
import { join, dirname } from 'path';
import { fileURLToPath } from 'url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const ROOT_DIR = join(__dirname, '../..');
const BENCHMARKS_DIR = join(ROOT_DIR, 'benchmarks');
const RESULTS_DIR = join(ROOT_DIR, 'benchmark-results');

interface BenchmarkConfig {
  name: string;
  pattern: string;
  description: string;
}

interface BenchmarkResult {
  name: string;
  category: string;
  status: 'passed' | 'failed';
  duration: number;
  results?: unknown;
}

/**
 * Benchmark categories
 */
const BENCHMARK_CATEGORIES: Record<string, BenchmarkConfig> = {
  workers: {
    name: 'Worker Benchmarks',
    pattern: 'benchmarks/workers/**/*.bench.ts',
    description: 'Worker latency and throughput tests',
  },
  database: {
    name: 'Database Benchmarks',
    pattern: 'benchmarks/database/**/*.bench.ts',
    description: 'D1, KV, R2, Vectorize performance tests',
  },
  wasm: {
    name: 'WASM Benchmarks',
    pattern: 'benchmarks/wasm/**/*.bench.ts',
    description: 'WASM vs JS performance comparisons',
  },
  router: {
    name: 'Router Benchmarks',
    pattern: 'benchmarks/router/**/*.bench.ts',
    description: 'Go vs Node.js router comparison',
  },
  memory: {
    name: 'Memory Benchmarks',
    pattern: 'benchmarks/memory/**/*.bench.ts',
    description: 'Memory consolidation performance',
  },
  batch: {
    name: 'Batch Processing Benchmarks',
    pattern: 'benchmarks/batch/**/*.bench.ts',
    description: 'Batch operation efficiency tests',
  },
  escalation: {
    name: 'Escalation Benchmarks',
    pattern: 'benchmarks/escalation/**/*.bench.ts',
    description: 'Escalation routing performance',
  },
  all: {
    name: 'All Benchmarks',
    pattern: 'benchmarks/**/*.bench.ts',
    description: 'Run all benchmark suites',
  },
};

/**
 * Parse command line arguments
 */
function parseArgs(): {
  filter: string;
  verbose: boolean;
  parallel: boolean;
  save: boolean;
  compare: string | null;
} {
  const args = process.argv.slice(2);
  const config = {
    filter: 'all',
    verbose: false,
    parallel: false,
    save: true,
    compare: null as string | null,
  };

  for (const arg of args) {
    if (arg.startsWith('--filter=') || arg.startsWith('-f=')) {
      config.filter = arg.split('=')[1];
    } else if (arg === '--verbose' || arg === '-v') {
      config.verbose = true;
    } else if (arg === '--parallel' || arg === '-p') {
      config.parallel = true;
    } else if (arg === '--no-save') {
      config.save = false;
    } else if (arg.startsWith('--compare=')) {
      config.compare = arg.split('=')[1];
    } else if (!arg.startsWith('-')) {
      config.filter = arg;
    }
  }

  return config;
}

/**
 * Ensure results directory exists
 */
function ensureResultsDir(): void {
  if (!existsSync(RESULTS_DIR)) {
    mkdirSync(RESULTS_DIR, { recursive: true });
  }
}

/**
 * Get list of benchmark files for a category
 */
function getBenchmarkFiles(category: string): string[] {
  const config = BENCHMARK_CATEGORIES[category];
  if (!config) {
    console.error(`Unknown category: ${category}`);
    console.error(`Available categories: ${Object.keys(BENCHMARK_CATEGORIES).join(', ')}`);
    process.exit(1);
  }

  try {
    // Use find to get all matching files
    const pattern = join(ROOT_DIR, config.pattern);
    const files = execSync(`find ${pattern.replace(/ /g, '\\ ')} -type f 2>/dev/null || true`, {
      encoding: 'utf-8',
    })
      .trim()
      .split('\n')
      .filter((f) => f.endsWith('.bench.ts'));

    return files;
  } catch {
    return [];
  }
}

/**
 * Run a single benchmark file
 */
function runBenchmark(file: string, verbose = false): BenchmarkResult {
  const startTime = Date.now();
  const category = file.split(/[/\\]/).slice(-2)[0];

  console.log(`\n${'='.repeat(60)}`);
  console.log(`Running: ${file.replace(ROOT_DIR, '')}`);
  console.log(`${'='.repeat(60)}`);

  try {
    const vitestArgs = [
      'vitest',
      'bench',
      file,
      '--reporter=verbose',
      '--no-coverage',
      '--run',
    ];

    if (verbose) {
      vitestArgs.push('--reporter=verbose');
    }

    execSync(vitestArgs.join(' '), {
      cwd: ROOT_DIR,
      stdio: 'inherit',
      timeout: 600000, // 10 minutes max
    });

    return {
      name: file,
      category,
      status: 'passed',
      duration: Date.now() - startTime,
    };
  } catch (error) {
    return {
      name: file,
      category,
      status: 'failed',
      duration: Date.now() - startTime,
    };
  }
}

/**
 * Run all benchmarks in a category
 */
function runCategory(category: string, options: ReturnType<typeof parseArgs>): BenchmarkResult[] {
  const files = getBenchmarkFiles(category);

  if (files.length === 0) {
    console.log(`No benchmark files found for category: ${category}`);
    return [];
  }

  console.log(`\n${'='.repeat(60)}`);
  console.log(`Running ${BENCHMARK_CATEGORIES[category].name}`);
  console.log(`Found ${files.length} benchmark file(s)`);
  console.log(`${'='.repeat(60)}`);

  const results: BenchmarkResult[] = [];

  for (const file of files) {
    results.push(runBenchmark(file, options.verbose));
  }

  return results;
}

/**
 * Generate summary report
 */
function generateSummary(results: BenchmarkResult[]): void {
  const passed = results.filter((r) => r.status === 'passed').length;
  const failed = results.filter((r) => r.status === 'failed').length;
  const totalDuration = results.reduce((sum, r) => sum + r.duration, 0);

  console.log(`\n${'='.repeat(60)}`);
  console.log('BENCHMARK SUMMARY');
  console.log(`${'='.repeat(60)}`);
  console.log(`Total: ${results.length} benchmark file(s)`);
  console.log(`Passed: ${passed}`);
  console.log(`Failed: ${failed}`);
  console.log(`Total Duration: ${(totalDuration / 1000).toFixed(2)}s`);

  if (failed > 0) {
    console.log('\nFailed benchmarks:');
    for (const result of results.filter((r) => r.status === 'failed')) {
      console.log(`  - ${result.name}`);
    }
  }

  console.log(`${'='.repeat(60)}\n`);
}

/**
 * Save results to file
 */
function saveResults(results: BenchmarkResult[], category: string): void {
  ensureResultsDir();

  const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
  const filename = `benchmark-${category}-${timestamp}.json`;
  const filepath = join(RESULTS_DIR, filename);

  writeFileSync(filepath, JSON.stringify({
    timestamp: new Date().toISOString(),
    category,
    results,
    summary: {
      total: results.length,
      passed: results.filter((r) => r.status === 'passed').length,
      failed: results.filter((r) => r.status === 'failed').length,
      duration: results.reduce((sum, r) => sum + r.duration, 0),
    },
  }, null, 2));

  console.log(`Results saved to: ${filepath}`);
}

/**
 * Save latest results for comparison
 */
function saveLatest(results: BenchmarkResult[], category: string): void {
  ensureResultsDir();
  const filepath = join(RESULTS_DIR, `latest-${category}.json`);
  writeFileSync(filepath, JSON.stringify({
    timestamp: new Date().toISOString(),
    category,
    results,
  }, null, 2));
}

/**
 * Load baseline results for comparison
 */
function loadBaseline(category: string): BenchmarkResult[] | null {
  const baselinePath = join(RESULTS_DIR, `baseline-${category}.json`);

  if (!existsSync(baselinePath)) {
    console.log(`No baseline found for category: ${category}`);
    console.log(`Run with --save-baseline to create one.`);
    return null;
  }

  try {
    const data = JSON.parse(readFileSync(baselinePath, 'utf-8'));
    return data.results || [];
  } catch {
    console.log(`Failed to load baseline: ${baselinePath}`);
    return null;
  }
}

/**
 * Compare results with baseline
 */
function compareWithBaseline(results: BenchmarkResult[], baseline: BenchmarkResult[]): void {
  console.log('\n' + '='.repeat(60));
  console.log('BASELINE COMPARISON');
  console.log('='.repeat(60));

  // Create lookup map for baseline
  const baselineMap = new Map(
    baseline.map((r) => [r.name, r])
  );

  for (const result of results) {
    const baselineResult = baselineMap.get(result.name);

    if (!baselineResult) {
      console.log(`  NEW: ${result.name}`);
      continue;
    }

    const durationDiff = result.duration - baselineResult.duration;
    const percentChange = baselineResult.duration > 0
      ? (durationDiff / baselineResult.duration) * 100
      : 0;

    const status =
      result.status !== baselineResult.status
        ? result.status === 'passed'
          ? 'FIXED'
          : 'REGRESSION'
        : percentChange > 10
          ? 'SLOWER'
          : percentChange < -10
            ? 'FASTER'
            : 'STABLE';

    const icon =
      status === 'FIXED'
        ? '✅'
        : status === 'REGRESSION'
          ? '❌'
          : status === 'FASTER'
            ? '🚀'
            : status === 'SLOWER'
              ? '⚠️'
              : '➡️';

    console.log(
      `  ${icon} ${result.name}: ${status} (${percentChange > 0 ? '+' : ''}${percentChange.toFixed(1)}%)`
    );
  }

  console.log('='.repeat(60) + '\n');
}

/**
 * Main execution
 */
function main(): void {
  const options = parseArgs();

  console.log('\n' + '='.repeat(60));
  console.log('SUPERINSTANCE.AI - BENCHMARK SUITE');
  console.log('='.repeat(60));
  console.log(`Category: ${options.filter}`);
  console.log(`Filter: ${BENCHMARK_CATEGORIES[options.filter]?.description || 'Unknown'}`);
  console.log(`Save Results: ${options.save}`);
  console.log(`Parallel: ${options.parallel}`);
  console.log('='.repeat(60));

  // Run benchmarks
  const allResults = runCategory(options.filter, options);

  // Generate summary
  generateSummary(allResults);

  // Save results if requested
  if (options.save) {
    saveResults(allResults, options.filter);
    saveLatest(allResults, options.filter);
  }

  // Compare with baseline if requested
  if (options.compare) {
    const baseline = loadBaseline(options.compare);
    if (baseline) {
      compareWithBaseline(allResults, baseline);
    }
  }

  // Exit with appropriate code
  const failed = allResults.filter((r) => r.status === 'failed').length;
  process.exit(failed > 0 ? 1 : 0);
}

// Run if executed directly
if (import.meta.url === `file://${process.argv[1]}`) {
  main();
}

export { runBenchmark, runCategory, generateSummary, saveResults };
