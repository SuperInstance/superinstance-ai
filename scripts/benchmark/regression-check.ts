#!/usr/bin/env node
/**
 * Benchmark Regression Check
 *
 * Automatically checks for performance regressions by comparing
 * current benchmark results against a baseline.
 *
 * Usage:
 *   npx tsx scripts/benchmark/regression-check.ts
 *   npx tsx scripts/benchmark/regression-check.ts --threshold 15
 *   npx tsx scripts/benchmark/regression-check.ts --category workers
 */

import { readFileSync, existsSync, readdirSync } from 'fs';
import { join, dirname } from 'path';
import { fileURLToPath } from 'url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const ROOT_DIR = join(__dirname, '../..');
const RESULTS_DIR = join(ROOT_DIR, 'benchmark-results');

interface BenchmarkMetric {
  name: string;
  mean: number;
  p95: number;
  p99: number;
}

interface BenchmarkFileResult {
  name: string;
  category: string;
  status: 'passed' | 'failed';
  duration: number;
  metrics?: BenchmarkMetric[];
}

interface BenchmarkRun {
  timestamp: string;
  category: string;
  results: BenchmarkFileResult[];
  summary: {
    total: number;
    passed: number;
    failed: number;
    duration: number;
  };
}

interface RegressionCheckOptions {
  threshold: number; // Percentage change considered regression
  category: string;
  baseline?: string;
  current?: string;
  strict: boolean; // Fail on any regression
}

interface RegressionResult {
  benchmark: string;
  metric: string;
  baseline: number;
  current: number;
  change: number;
  percentChange: number;
  severity: 'minor' | 'moderate' | 'severe';
}

interface CheckResult {
  hasRegressions: boolean;
  regressions: RegressionResult[];
  summary: {
    total: number;
    passed: number;
    regressed: number;
  };
}

/**
 * Parse command line arguments
 */
function parseArgs(): RegressionCheckOptions {
  const args = process.argv.slice(2);
  const options: RegressionCheckOptions = {
    threshold: 10, // Default 10% threshold
    category: 'all',
    strict: false,
  };

  for (let i = 0; i < args.length; i++) {
    const arg = args[i];

    if (arg === '--threshold' || arg === '-t') {
      options.threshold = parseFloat(args[++i]) || 10;
    } else if (arg === '--category' || arg === '-c') {
      options.category = args[++i];
    } else if (arg === '--baseline') {
      options.baseline = args[++i];
    } else if (arg === '--current') {
      options.current = args[++i];
    } else if (arg === '--strict') {
      options.strict = true;
    } else if (!arg.startsWith('-')) {
      options.category = arg;
    }
  }

  return options;
}

/**
 * Find baseline file
 */
function findBaseline(category: string): string | null {
  const baselineName = `baseline-${category}.json`;

  if (existsSync(join(RESULTS_DIR, baselineName))) {
    return baselineName;
  }

  // Look for any baseline file
  const files = readdirSync(RESULTS_DIR);
  const baseline = files.find((f) => f.startsWith('baseline-') && f.includes(category));

  return baseline || null;
}

/**
 * Find current results file
 */
function findCurrent(category: string): string | null {
  const latestName = `latest-${category}.json`;

  if (existsSync(join(RESULTS_DIR, latestName))) {
    return latestName;
  }

  // Look for most recent file for category
  const files = readdirSync(RESULTS_DIR)
    .filter((f) => f.includes(category) && f.endsWith('.json'))
    .sort()
    .reverse();

  return files[0] || null;
}

/**
 * Load results from file
 */
function loadResults(filepath: string): BenchmarkRun | null {
  const fullPath = join(RESULTS_DIR, filepath);

  if (!existsSync(fullPath)) {
    return null;
  }

  try {
    return JSON.parse(readFileSync(fullPath, 'utf-8'));
  } catch {
    return null;
  }
}

/**
 * Compare metrics for regression
 */
function checkRegressions(
  baseline: BenchmarkRun,
  current: BenchmarkRun,
  threshold: number
): CheckResult {
  const regressions: RegressionResult[] = [];

  // Create a map of baseline results
  const baselineMap = new Map<string, BenchmarkFileResult>();
  for (const result of baseline.results) {
    baselineMap.set(result.name, result);
  }

  // Check each current result against baseline
  for (const currentResult of current.results) {
    const baselineResult = baselineMap.get(currentResult.name);

    if (!baselineResult || !currentResult.metrics || !baselineResult.metrics) {
      continue;
    }

    // Compare each metric
    for (const currentMetric of currentResult.metrics) {
      const baselineMetric = baselineResult.metrics.find((m) => m.name === currentMetric.name);

      if (!baselineMetric) {
        continue;
      }

      const change = currentMetric.mean - baselineMetric.mean;
      const percentChange = baselineMetric.mean > 0
        ? (change / baselineMetric.mean) * 100
        : 0;

      // Check for regression (performance got worse)
      if (percentChange > threshold) {
        let severity: 'minor' | 'moderate' | 'severe' = 'minor';

        if (percentChange > threshold * 3) {
          severity = 'severe';
        } else if (percentChange > threshold * 2) {
          severity = 'moderate';
        }

        regressions.push({
          benchmark: currentResult.name,
          metric: currentMetric.name,
          baseline: baselineMetric.mean,
          current: currentMetric.mean,
          change,
          percentChange,
          severity,
        });
      }
    }
  }

  return {
    hasRegressions: regressions.length > 0,
    regressions,
    summary: {
      total: current.results.length,
      passed: current.results.filter((r) => r.status === 'passed').length,
      regressed: regressions.length,
    },
  };
}

/**
 * Print regression results
 */
function printRegressions(result: CheckResult, options: RegressionCheckOptions): void {
  console.log('\n' + '='.repeat(70));
  console.log('REGRESSION CHECK RESULTS');
  console.log('='.repeat(70) + '\n');

  console.log(`Threshold: ${options.threshold}%`);
  console.log(`Category: ${options.category}`);
  console.log('');

  if (result.regressions.length === 0) {
    console.log('✅ No regressions detected!');
    console.log('');
    console.log(`Summary: ${result.summary.total} benchmarks checked`);
    console.log('='.repeat(70) + '\n');
    return;
  }

  // Group by severity
  const bySeverity = {
    severe: result.regressions.filter((r) => r.severity === 'severe'),
    moderate: result.regressions.filter((r) => r.severity === 'moderate'),
    minor: result.regressions.filter((r) => r.severity === 'minor'),
  };

  // Print severe regressions
  if (bySeverity.severe.length > 0) {
    console.log('🔴 SEVERE REGRESSIONS:');
    console.log('-'.repeat(70));
    for (const reg of bySeverity.severe) {
      console.log(`  ${reg.benchmark} > ${reg.metric}`);
      console.log(`    Baseline: ${reg.baseline.toFixed(2)}ms`);
      console.log(`    Current:  ${reg.current.toFixed(2)}ms`);
      console.log(`    Change:   +${reg.percentChange.toFixed(1)}%`);
    }
    console.log('');
  }

  // Print moderate regressions
  if (bySeverity.moderate.length > 0) {
    console.log('🟡 MODERATE REGRESSIONS:');
    console.log('-'.repeat(70));
    for (const reg of bySeverity.moderate) {
      console.log(`  ${reg.benchmark} > ${reg.metric}`);
      console.log(`    Baseline: ${reg.baseline.toFixed(2)}ms`);
      console.log(`    Current:  ${reg.current.toFixed(2)}ms`);
      console.log(`    Change:   +${reg.percentChange.toFixed(1)}%`);
    }
    console.log('');
  }

  // Print minor regressions
  if (bySeverity.minor.length > 0) {
    console.log('🟠 MINOR REGRESSIONS:');
    console.log('-'.repeat(70));
    for (const reg of bySeverity.minor) {
      console.log(`  ${reg.benchmark} > ${reg.metric}`);
      console.log(`    Change: +${reg.percentChange.toFixed(1)}%`);
    }
    console.log('');
  }

  // Summary
  console.log('='.repeat(70));
  console.log('SUMMARY:');
  console.log(`  Total Checked: ${result.summary.total}`);
  console.log(`  Regressions: ${result.summary.regressed} (${bySeverity.severe.length} severe, ${bySeverity.moderate.length} moderate, ${bySeverity.minor.length} minor)`);
  console.log('='.repeat(70) + '\n');
}

/**
 * Save regression check results
 */
function saveRegressionResults(result: CheckResult, category: string): void {
  const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
  const filename = `regression-${category}-${timestamp}.json`;
  const filepath = join(RESULTS_DIR, filename);

  writeFileSync(
    filepath,
    JSON.stringify(
      {
        timestamp: new Date().toISOString(),
        category,
        result,
      },
      null,
      2
    ),
    'utf-8'
  );

  console.log(`Results saved to: ${filepath}`);
}

/**
 * Main execution
 */
function main(): void {
  const options = parseArgs();

  console.log('\n' + '='.repeat(70));
  console.log('SUPERINSTANCE.AI - BENCHMARK REGRESSION CHECK');
  console.log('='.repeat(70));

  // Determine baseline file
  const baselineFile = options.baseline || findBaseline(options.category);
  if (!baselineFile) {
    console.error(`\n❌ Error: No baseline found for category "${options.category}"`);
    console.error('\nTo create a baseline, run:');
    console.error(`  npx tsx scripts/benchmark/run-all.ts ${options.category}`);
    console.error(`  mv benchmark-results/latest-${options.category}.json benchmark-results/baseline-${options.category}.json\n`);
    process.exit(1);
  }

  // Determine current file
  const currentFile = options.current || findCurrent(options.category);
  if (!currentFile) {
    console.error(`\n❌ Error: No current results found for category "${options.category}"`);
    console.error('\nTo generate results, run:');
    console.error(`  npx tsx scripts/benchmark/run-all.ts ${options.category}\n`);
    process.exit(1);
  }

  console.log(`Baseline: ${baselineFile}`);
  console.log(`Current: ${currentFile}`);

  // Load results
  const baseline = loadResults(baselineFile);
  const current = loadResults(currentFile);

  if (!baseline) {
    console.error(`\n❌ Error: Failed to load baseline from ${baselineFile}`);
    process.exit(1);
  }

  if (!current) {
    console.error(`\n❌ Error: Failed to load current results from ${currentFile}`);
    process.exit(1);
  }

  // Check for regressions
  const result = checkRegressions(baseline, current, options.threshold);

  // Print results
  printRegressions(result, options);

  // Save results
  saveRegressionResults(result, options.category);

  // Exit with appropriate code
  if (result.hasRegressions) {
    if (options.strict) {
      console.log('❌ Regressions detected! Exiting with error code (--strict mode).\n');
      process.exit(1);
    }

    const hasSevere = result.regressions.some((r) => r.severity === 'severe');
    if (hasSevere) {
      console.log('❌ Severe regressions detected! Exiting with error code.\n');
      process.exit(1);
    }

    console.log('⚠️ Regressions detected but not severe. Exiting with success code.\n');
    process.exit(0);
  }

  console.log('✅ All checks passed!\n');
  process.exit(0);
}

// Run if executed directly
if (import.meta.url === `file://${process.argv[1]}`) {
  main();
}

export { checkRegressions, printRegressions };
