#!/usr/bin/env node
/**
 * Benchmark Comparison Tool
 *
 * Compares benchmark results between two runs to identify
 * performance improvements or regressions.
 *
 * Usage:
 *   npx tsx scripts/benchmark/compare.ts <baseline> <current>
 *   npx tsx scripts/benchmark/compare.ts baseline-workers.json latest-workers.json
 */

import { readFileSync, existsSync } from 'fs';
import { join, dirname } from 'path';
import { fileURLToPath } from 'url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const ROOT_DIR = join(__dirname, '../..');
const RESULTS_DIR = join(ROOT_DIR, 'benchmark-results');

interface BenchmarkMetric {
  name: string;
  mean: number;
  min: number;
  max: number;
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

interface ComparisonResult {
  name: string;
  baseline?: BenchmarkMetric;
  current?: BenchmarkMetric;
  change?: number;
  percentChange?: number;
  status: 'improved' | 'regressed' | 'stable' | 'new' | 'removed';
}

/**
 * Load benchmark results from file
 */
function loadResults(filepath: string): BenchmarkRun | null {
  const fullPath = filepath.startsWith('/') ? filepath : join(RESULTS_DIR, filepath);

  if (!existsSync(fullPath)) {
    console.error(`File not found: ${fullPath}`);
    return null;
  }

  try {
    return JSON.parse(readFileSync(fullPath, 'utf-8'));
  } catch (error) {
    console.error(`Failed to parse file: ${fullPath}`);
    console.error(error);
    return null;
  }
}

/**
 * Find result by name
 */
function findResult(results: BenchmarkFileResult[], name: string): BenchmarkFileResult | undefined {
  return results.find((r) => r.name === name || r.name.endsWith(name));
}

/**
 * Compare metric values
 */
function compareMetrics(
  baseline?: BenchmarkMetric,
  current?: BenchmarkMetric
): { change: number; percentChange: number } | null {
  if (!baseline || !current) {
    return null;
  }

  const change = current.mean - baseline.mean;
  const percentChange = baseline.mean > 0 ? (change / baseline.mean) * 100 : 0;

  return { change, percentChange };
}

/**
 * Determine status from comparison
 */
function getStatus(
  baselineExists: boolean,
  currentExists: boolean,
  percentChange?: number
): 'improved' | 'regressed' | 'stable' | 'new' | 'removed' {
  if (!baselineExists && currentExists) return 'new';
  if (baselineExists && !currentExists) return 'removed';
  if (percentChange === undefined) return 'stable';
  if (percentChange < -10) return 'improved';
  if (percentChange > 10) return 'regressed';
  return 'stable';
}

/**
 * Compare two benchmark runs
 */
function compareRuns(baseline: BenchmarkRun, current: BenchmarkRun): ComparisonResult[] {
  const comparisons: ComparisonResult[] = [];
  const processedNames = new Set<string>();

  // Process current results
  for (const currentResult of current.results) {
    const baselineResult = findResult(baseline.results, currentResult.name);

    let metricComparison: ComparisonResult;

    if (baselineResult?.metrics && currentResult.metrics) {
      // Compare detailed metrics
      for (const currentMetric of currentResult.metrics) {
        const baselineMetric = baselineResult.metrics.find((m) => m.name === currentMetric.name);

        const comparison = compareMetrics(baselineMetric, currentMetric);
        const status = getStatus(
          !!baselineMetric,
          true,
          comparison?.percentChange
        );

        comparisons.push({
          name: `${currentResult.name} > ${currentMetric.name}`,
          baseline: baselineMetric,
          current: currentMetric,
          change: comparison?.change,
          percentChange: comparison?.percentChange,
          status,
        });
      }

      processedNames.add(currentResult.name);
    } else {
      // No detailed metrics, compare overall duration
      const baselineDuration = baselineResult?.duration;
      const currentDuration = currentResult.duration;
      const percentChange = baselineDuration
        ? ((currentDuration - baselineDuration) / baselineDuration) * 100
        : 0;

      comparisons.push({
        name: currentResult.name,
        status: getStatus(!!baselineResult, true, percentChange),
      });
    }

    processedNames.add(currentResult.name);
  }

  // Find removed benchmarks
  for (const baselineResult of baseline.results) {
    if (!processedNames.has(baselineResult.name)) {
      comparisons.push({
        name: baselineResult.name,
        status: 'removed',
      });
    }
  }

  return comparisons;
}

/**
 * Format status for display
 */
function formatStatus(status: ComparisonResult['status']): string {
  switch (status) {
    case 'improved':
      return '✅ IMPROVED';
    case 'regressed':
      return '❌ REGRESSED';
    case 'stable':
      return '➡️ STABLE';
    case 'new':
      return '🆕 NEW';
    case 'removed':
      return '🗑️ REMOVED';
    default:
      return '❓ UNKNOWN';
  }
}

/**
 * Print comparison results
 */
function printComparison(comparisons: ComparisonResult[]): void {
  console.log('\n' + '='.repeat(80));
  console.log('BENCHMARK COMPARISON RESULTS');
  console.log('='.repeat(80) + '\n');

  // Group by status
  const grouped = {
    regressed: comparisons.filter((c) => c.status === 'regressed'),
    improved: comparisons.filter((c) => c.status === 'improved'),
    stable: comparisons.filter((c) => c.status === 'stable'),
    new: comparisons.filter((c) => c.status === 'new'),
    removed: comparisons.filter((c) => c.status === 'removed'),
  };

  // Print regressions first (most important)
  if (grouped.regressed.length > 0) {
    console.log('❌ REGRESSIONS (performance got worse):');
    console.log('-'.repeat(80));
    for (const comp of grouped.regressed) {
      console.log(`  ${comp.name}`);
      if (comp.percentChange !== undefined) {
        console.log(`    Baseline: ${comp.baseline?.mean.toFixed(2)}ms`);
        console.log(`    Current:  ${comp.current?.mean.toFixed(2)}ms`);
        console.log(`    Change:   +${comp.percentChange.toFixed(1)}%`);
      }
    }
    console.log('');
  }

  // Print improvements
  if (grouped.improved.length > 0) {
    console.log('✅ IMPROVEMENTS (performance got better):');
    console.log('-'.repeat(80));
    for (const comp of grouped.improved) {
      console.log(`  ${comp.name}`);
      if (comp.percentChange !== undefined) {
        console.log(`    Baseline: ${comp.baseline?.mean.toFixed(2)}ms`);
        console.log(`    Current:  ${comp.current?.mean.toFixed(2)}ms`);
        console.log(`    Change:   ${comp.percentChange.toFixed(1)}%`);
      }
    }
    console.log('');
  }

  // Print new benchmarks
  if (grouped.new.length > 0) {
    console.log('🆕 NEW BENCHMARKS:');
    console.log('-'.repeat(80));
    for (const comp of grouped.new) {
      console.log(`  ${comp.name}`);
      if (comp.current?.mean !== undefined) {
        console.log(`    Time: ${comp.current.mean.toFixed(2)}ms`);
      }
    }
    console.log('');
  }

  // Print removed benchmarks
  if (grouped.removed.length > 0) {
    console.log('🗑️ REMOVED BENCHMARKS:');
    console.log('-'.repeat(80));
    for (const comp of grouped.removed) {
      console.log(`  ${comp.name}`);
    }
    console.log('');
  }

  // Print stable count
  if (grouped.stable.length > 0) {
    console.log(`➡️ STABLE: ${grouped.stable.length} benchmark(s) with no significant change`);
    console.log('');
  }

  // Summary
  console.log('='.repeat(80));
  console.log('SUMMARY:');
  console.log(`  Regressed: ${grouped.regressed.length}`);
  console.log(`  Improved:  ${grouped.improved.length}`);
  console.log(`  Stable:    ${grouped.stable.length}`);
  console.log(`  New:       ${grouped.new.length}`);
  console.log(`  Removed:   ${grouped.removed.length}`);
  console.log('='.repeat(80) + '\n');
}

/**
 * Generate comparison report as markdown
 */
function generateMarkdownReport(
  baseline: BenchmarkRun,
  current: BenchmarkRun,
  comparisons: ComparisonResult[]
): string {
  const lines: string[] = [];

  lines.push('# Benchmark Comparison Report');
  lines.push('');
  lines.push(`**Baseline:** ${baseline.timestamp}`);
  lines.push(`**Current:** ${current.timestamp}`);
  lines.push('');

  const grouped = {
    regressed: comparisons.filter((c) => c.status === 'regressed'),
    improved: comparisons.filter((c) => c.status === 'improved'),
    stable: comparisons.filter((c) => c.status === 'stable'),
    new: comparisons.filter((c) => c.status === 'new'),
    removed: comparisons.filter((c) => c.status === 'removed'),
  };

  if (grouped.regressed.length > 0) {
    lines.push('## Regressions');
    lines.push('');
    for (const comp of grouped.regressed) {
      lines.push(`### ${comp.name}`);
      if (comp.percentChange !== undefined) {
        lines.push(`- Baseline: ${comp.baseline?.mean.toFixed(2)}ms`);
        lines.push(`- Current: ${comp.current?.mean.toFixed(2)}ms`);
        lines.push(`- Change: +${comp.percentChange.toFixed(1)}%`);
      }
      lines.push('');
    }
  }

  if (grouped.improved.length > 0) {
    lines.push('## Improvements');
    lines.push('');
    for (const comp of grouped.improved) {
      lines.push(`### ${comp.name}`);
      if (comp.percentChange !== undefined) {
        lines.push(`- Baseline: ${comp.baseline?.mean.toFixed(2)}ms`);
        lines.push(`- Current: ${comp.current?.mean.toFixed(2)}ms`);
        lines.push(`- Change: ${comp.percentChange.toFixed(1)}%`);
      }
      lines.push('');
    }
  }

  lines.push('## Summary');
  lines.push('');
  lines.push('| Status | Count |');
  lines.push('|--------|-------|');
  lines.push(`| Regressed | ${grouped.regressed.length} |`);
  lines.push(`| Improved | ${grouped.improved.length} |`);
  lines.push(`| Stable | ${grouped.stable.length} |`);
  lines.push(`| New | ${grouped.new.length} |`);
  lines.push(`| Removed | ${grouped.removed.length} |`);

  return lines.join('\n');
}

/**
 * Main execution
 */
function main(): void {
  const args = process.argv.slice(2);

  if (args.length < 2) {
    console.log('Usage: npx tsx scripts/benchmark/compare.ts <baseline> <current>');
    console.log('');
    console.log('Examples:');
    console.log('  npx tsx scripts/benchmark/compare.ts baseline-workers.json latest-workers.json');
    console.log('  npx tsx scripts/benchmark/compare.ts baseline-all.json latest-all.json --output report.md');
    process.exit(1);
  }

  const baselineFile = args[0];
  const currentFile = args[1];
  const outputFile = args.includes('--output') ? args[args.indexOf('--output') + 1] : null;

  // Load results
  const baseline = loadResults(baselineFile);
  const current = loadResults(currentFile);

  if (!baseline || !current) {
    process.exit(1);
  }

  // Compare
  const comparisons = compareRuns(baseline, current);

  // Print comparison
  printComparison(comparisons);

  // Generate report if requested
  if (outputFile) {
    const report = generateMarkdownReport(baseline, current, comparisons);
    const { writeFileSync } = require('fs');
    writeFileSync(outputFile, report, 'utf-8');
    console.log(`Report saved to: ${outputFile}`);
  }

  // Exit with error code if there are regressions
  const hasRegressions = comparisons.some((c) => c.status === 'regressed');
  process.exit(hasRegressions ? 1 : 0);
}

// Run if executed directly
if (import.meta.url === `file://${process.argv[1]}`) {
  main();
}

export { compareRuns, printComparison, generateMarkdownReport };
