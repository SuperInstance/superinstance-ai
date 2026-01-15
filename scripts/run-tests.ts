#!/usr/bin/env tsx

/**
 * SuperInstance.AI - Test Runner Script
 *
 * Comprehensive test runner with:
 * - Unit tests
 * - Integration tests
 * - E2E tests
 * - Performance benchmarks
 * - Coverage reporting
 * - Parallel execution
 * - Result aggregation
 *
 * Usage:
 *   tsx scripts/run-tests.ts                    # Run all tests
 *   tsx scripts/run-tests.ts --unit             # Run unit tests only
 *   tsx scripts/run-tests.ts --integration      # Run integration tests only
 *   tsx scripts/run-tests.ts --coverage         # Generate coverage report
 *   tsx scripts/run-tests.ts --watch            # Watch mode
 */

import { execSync } from 'child_process';
import { existsSync, mkdirSync } from 'fs';
import { join } from 'path';

// ============================================================================
// Type Definitions
// ============================================================================

interface TestConfig {
  name: string;
  pattern: string;
  config: string;
  priority: number;
}

interface TestResult {
  name: string;
  passed: number;
  failed: number;
  duration: number;
  coverage?: CoverageMetrics;
}

interface CoverageMetrics {
  lines: { total: number; covered: number; percentage: number };
  functions: { total: number; covered: number; percentage: number };
  branches: { total: number; covered: number; percentage: number };
  statements: { total: number; covered: number; percentage: number };
}

// ============================================================================
// Configuration
// ============================================================================

const TEST_CONFIGS: TestConfig[] = [
  {
    name: 'Unit Tests',
    pattern: '**/*.test.ts',
    config: 'vitest.config.ts',
    priority: 1,
  },
  {
    name: 'Integration Tests',
    pattern: '**/*.integration.test.ts',
    config: 'tests/integration/vitest.config.ts',
    priority: 2,
  },
  {
    name: 'Backend Workers',
    pattern: 'backend/workers/**/*.test.ts',
    config: 'backend/workers/shared/vitest.config.ts',
    priority: 1,
  },
  {
    name: 'Packages',
    pattern: 'packages/**/*.test.ts',
    config: 'vitest.config.ts',
    priority: 1,
  },
];

// ============================================================================
// Utility Functions
// ============================================================================

function log(message: string, level: 'info' | 'success' | 'error' | 'warning' = 'info'): void {
  const colors = {
    info: '\x1b[36m',    // Cyan
    success: '\x1b[32m', // Green
    error: '\x1b[31m',   // Red
    warning: '\x1b[33m', // Yellow
    reset: '\x1b[0m',
  };

  const color = colors[level];
  console.log(`${color}${message}${colors.reset}`);
}

function runCommand(command: string, cwd?: string): string {
  try {
    return execSync(command, {
      cwd,
      encoding: 'utf-8',
      stdio: 'pipe',
    });
  } catch (error: unknown) {
    if (error instanceof Error && 'stdout' in error) {
      throw error;
    }
    throw new Error(`Command failed: ${command}`);
  }
}

function ensureDirectory(dir: string): void {
  if (!existsSync(dir)) {
    mkdirSync(dir, { recursive: true });
  }
}

// ============================================================================
// Test Execution
// ============================================================================

async function runTests(
  config: TestConfig,
  options: TestOptions
): Promise<TestResult> {
  const { coverage, watch, verbose } = options;

  log(`\n🧪 Running ${config.name}...`, 'info');

  const vitestArgs = [
    'run',
    `--config ${config.config}`,
    coverage ? '--coverage' : '',
    watch ? '--watch' : '',
    verbose ? '--verbose' : '',
    '--reporter=verbose',
  ].filter(Boolean).join(' ');

  const startTime = Date.now();

  try {
    const output = runCommand(`pnpm vitest ${vitestArgs}`);
    const duration = Date.now() - startTime;

    // Parse output for test results
    const passedMatch = output.match(/(\d+) pass/);
    const failedMatch = output.match(/(\d+) fail/);

    const passed = passedMatch ? parseInt(passedMatch[1], 10) : 0;
    const failed = failedMatch ? parseInt(failedMatch[1], 10) : 0;

    log(`✅ ${config.name} completed: ${passed} passed, ${failed} failed (${duration}ms)`, 'success');

    return {
      name: config.name,
      passed,
      failed,
      duration,
    };
  } catch (error: unknown) {
    const duration = Date.now() - startTime;

    if (error instanceof Error && 'stdout' in error) {
      const output = error.stdout as string;
      const passedMatch = output.match(/(\d+) pass/);
      const failedMatch = output.match(/(\d+) fail/);

      const passed = passedMatch ? parseInt(passedMatch[1], 10) : 0;
      const failed = failedMatch ? parseInt(failedMatch[1], 10) : 0;

      log(`❌ ${config.name} failed: ${passed} passed, ${failed} failed (${duration}ms)`, 'error');

      return {
        name: config.name,
        passed,
        failed,
        duration,
      };
    }

    log(`❌ ${config.name} failed with unknown error (${duration}ms)`, 'error');

    return {
      name: config.name,
      passed: 0,
      failed: 1,
      duration,
    };
  }
}

async function runCoverage(config: TestConfig): Promise<CoverageMetrics | undefined> {
  log(`\n📊 Generating coverage for ${config.name}...`, 'info');

  const vitestArgs = [
    'run',
    `--config ${config.config}`,
    '--coverage',
    '--reporter=json',
    '--reporter=verbose',
  ].join(' ');

  try {
    runCommand(`pnpm vitest ${vitestArgs}`);

    // Read coverage report
    const coveragePath = join(process.cwd(), 'coverage', 'coverage-final.json');
    if (!existsSync(coveragePath)) {
      return undefined;
    }

    const coverageData = JSON.parse(
      require('fs').readFileSync(coveragePath, 'utf-8')
    );

    // Aggregate coverage metrics
    let totalLines = 0;
    let coveredLines = 0;
    let totalFunctions = 0;
    let coveredFunctions = 0;
    let totalBranches = 0;
    let coveredBranches = 0;
    let totalStatements = 0;
    let coveredStatements = 0;

    for (const file of Object.values(coverageData) as any) {
      totalLines += (file.l?.total || 0);
      coveredLines += (file.l?.covered || 0);
      totalFunctions += (file.f?.total || 0);
      coveredFunctions += (file.f?.covered || 0);
      totalBranches += (file.b?.total || 0);
      coveredBranches += (file.b?.covered || 0);
      totalStatements += (file.s?.total || 0);
      coveredStatements += (file.s?.covered || 0);
    }

    return {
      lines: {
        total: totalLines,
        covered: coveredLines,
        percentage: totalLines > 0 ? (coveredLines / totalLines) * 100 : 0,
      },
      functions: {
        total: totalFunctions,
        covered: coveredFunctions,
        percentage: totalFunctions > 0 ? (coveredFunctions / totalFunctions) * 100 : 0,
      },
      branches: {
        total: totalBranches,
        covered: coveredBranches,
        percentage: totalBranches > 0 ? (coveredBranches / totalBranches) * 100 : 0,
      },
      statements: {
        total: totalStatements,
        covered: coveredStatements,
        percentage: totalStatements > 0 ? (coveredStatements / totalStatements) * 100 : 0,
      },
    };
  } catch (error) {
    log(`⚠️  Coverage generation failed for ${config.name}`, 'warning');
    return undefined;
  }
}

// ============================================================================
// Result Aggregation
// ============================================================================

function generateReport(results: TestResult[]): void {
  log('\n' + '='.repeat(80), 'info');
  log('📋 TEST RESULTS SUMMARY', 'info');
  log('='.repeat(80), 'info');

  const totalPassed = results.reduce((sum, r) => sum + r.passed, 0);
  const totalFailed = results.reduce((sum, r) => sum + r.failed, 0);
  const totalDuration = results.reduce((sum, r) => sum + r.duration, 0);

  results.forEach(result => {
    const status = result.failed === 0 ? '✅' : '❌';
    log(`${status} ${result.name}:`, result.failed === 0 ? 'success' : 'error');
    log(`   Passed: ${result.passed}, Failed: ${result.failed}, Duration: ${result.duration}ms`, 'info');
  });

  log('\n' + '-'.repeat(80), 'info');
  log('TOTAL:', 'info');
  log(`  Passed: ${totalPassed}`, 'success');
  log(`  Failed: ${totalFailed}`, totalFailed === 0 ? 'success' : 'error');
  log(`  Duration: ${totalDuration}ms`, 'info');
  log('='.repeat(80) + '\n', 'info');

  // Generate coverage report if available
  const coverageResults = results.filter(r => r.coverage);
  if (coverageResults.length > 0) {
    log('📊 COVERAGE SUMMARY', 'info');
    log('-'.repeat(80), 'info');

    const aggregated = {
      lines: { total: 0, covered: 0, percentage: 0 },
      functions: { total: 0, covered: 0, percentage: 0 },
      branches: { total: 0, covered: 0, percentage: 0 },
      statements: { total: 0, covered: 0, percentage: 0 },
    };

    coverageResults.forEach(result => {
      if (result.coverage) {
        aggregated.lines.total += result.coverage.lines.total;
        aggregated.lines.covered += result.coverage.lines.covered;
        aggregated.functions.total += result.coverage.functions.total;
        aggregated.functions.covered += result.coverage.functions.covered;
        aggregated.branches.total += result.coverage.branches.total;
        aggregated.branches.covered += result.coverage.branches.covered;
        aggregated.statements.total += result.coverage.statements.total;
        aggregated.statements.covered += result.coverage.statements.covered;
      }
    });

    aggregated.lines.percentage = (aggregated.lines.covered / aggregated.lines.total) * 100;
    aggregated.functions.percentage = (aggregated.functions.covered / aggregated.functions.total) * 100;
    aggregated.branches.percentage = (aggregated.branches.covered / aggregated.branches.total) * 100;
    aggregated.statements.percentage = (aggregated.statements.covered / aggregated.statements.total) * 100;

    log(`  Lines:      ${aggregated.lines.percentage.toFixed(2)}%`, 'info');
    log(`  Functions:  ${aggregated.functions.percentage.toFixed(2)}%`, 'info');
    log(`  Branches:   ${aggregated.branches.percentage.toFixed(2)}%`, 'info');
    log(`  Statements: ${aggregated.statements.percentage.toFixed(2)}%`, 'info');
    log('='.repeat(80) + '\n', 'info');
  }
}

function generateMarkdownReport(results: TestResult[]): void {
  const reportDir = join(process.cwd(), 'test-reports');
  ensureDirectory(reportDir);

  const reportPath = join(reportDir, 'test-results.md');
  const timestamp = new Date().toISOString();

  let markdown = `# SuperInstance.AI - Test Results Report\n\n`;
  markdown += `**Generated**: ${timestamp}\n\n`;
  markdown += `## Summary\n\n`;

  const totalPassed = results.reduce((sum, r) => sum + r.passed, 0);
  const totalFailed = results.reduce((sum, r) => sum + r.failed, 0);
  const totalDuration = results.reduce((sum, r) => sum + r.duration, 0);

  markdown += `| Metric | Value |\n`;
  markdown += `|--------|-------|\n`;
  markdown += `| Total Tests | ${totalPassed + totalFailed} |\n`;
  markdown += `| Passed | ${totalPassed} ✅ |\n`;
  markdown += `| Failed | ${totalFailed} ${totalFailed === 0 ? '✅' : '❌'} |\n`;
  markdown += `| Duration | ${totalDuration}ms |\n`;
  markdown += `| Success Rate | ${((totalPassed / (totalPassed + totalFailed)) * 100).toFixed(2)}% |\n\n`;

  markdown += `## Results by Test Suite\n\n`;
  markdown += `| Test Suite | Passed | Failed | Duration |\n`;
  markdown += `|------------|--------|--------|----------|\n`;

  results.forEach(result => {
    const status = result.failed === 0 ? '✅' : '❌';
    markdown += `| ${status} ${result.name} | ${result.passed} | ${result.failed} | ${result.duration}ms |\n`;
  });

  markdown += `\n## Coverage\n\n`;

  const coverageResults = results.filter(r => r.coverage);
  if (coverageResults.length > 0) {
    const aggregated = {
      lines: { total: 0, covered: 0, percentage: 0 },
      functions: { total: 0, covered: 0, percentage: 0 },
      branches: { total: 0, covered: 0, percentage: 0 },
      statements: { total: 0, covered: 0, percentage: 0 },
    };

    coverageResults.forEach(result => {
      if (result.coverage) {
        aggregated.lines.total += result.coverage.lines.total;
        aggregated.lines.covered += result.coverage.lines.covered;
        aggregated.functions.total += result.coverage.functions.total;
        aggregated.functions.covered += result.coverage.functions.covered;
        aggregated.branches.total += result.coverage.branches.total;
        aggregated.branches.covered += result.coverage.branches.covered;
        aggregated.statements.total += result.coverage.statements.total;
        aggregated.statements.covered += result.coverage.statements.covered;
      }
    });

    aggregated.lines.percentage = (aggregated.lines.covered / aggregated.lines.total) * 100;
    aggregated.functions.percentage = (aggregated.functions.covered / aggregated.functions.total) * 100;
    aggregated.branches.percentage = (aggregated.branches.covered / aggregated.branches.total) * 100;
    aggregated.statements.percentage = (aggregated.statements.covered / aggregated.statements.total) * 100;

    markdown += `| Metric | Covered | Total | Percentage |\n`;
    markdown += `|--------|---------|-------|------------|\n`;
    markdown += `| Lines | ${aggregated.lines.covered} | ${aggregated.lines.total} | ${aggregated.lines.percentage.toFixed(2)}% |\n`;
    markdown += `| Functions | ${aggregated.functions.covered} | ${aggregated.functions.total} | ${aggregated.functions.percentage.toFixed(2)}% |\n`;
    markdown += `| Branches | ${aggregated.branches.covered} | ${aggregated.branches.total} | ${aggregated.branches.percentage.toFixed(2)}% |\n`;
    markdown += `| Statements | ${aggregated.statements.covered} | ${aggregated.statements.total} | ${aggregated.statements.percentage.toFixed(2)}% |\n`;
  } else {
    markdown += `No coverage data available.\n`;
  }

  require('fs').writeFileSync(reportPath, markdown);

  log(`📝 Markdown report generated: ${reportPath}`, 'success');
}

// ============================================================================
// CLI Interface
// ============================================================================

interface TestOptions {
  unit?: boolean;
  integration?: boolean;
  e2e?: boolean;
  coverage?: boolean;
  watch?: boolean;
  verbose?: boolean;
  parallel?: boolean;
}

function parseArgs(): TestOptions {
  const args = process.argv.slice(2);
  const options: TestOptions = {};

  for (const arg of args) {
    switch (arg) {
      case '--unit':
        options.unit = true;
        break;
      case '--integration':
        options.integration = true;
        break;
      case '--e2e':
        options.e2e = true;
        break;
      case '--coverage':
        options.coverage = true;
        break;
      case '--watch':
        options.watch = true;
        break;
      case '--verbose':
        options.verbose = true;
        break;
      case '--parallel':
        options.parallel = true;
        break;
    }
  }

  return options;
}

async function main(): Promise<void> {
  const options = parseArgs();

  log('\n🚀 SuperInstance.AI - Test Runner', 'info');
  log('='.repeat(80), 'info');

  // Filter configs based on options
  let configs = TEST_CONFIGS;
  if (options.unit) {
    configs = configs.filter(c => c.name === 'Unit Tests');
  } else if (options.integration) {
    configs = configs.filter(c => c.name === 'Integration Tests');
  }

  // Sort by priority
  configs.sort((a, b) => a.priority - b.priority);

  const results: TestResult[] = [];

  if (options.parallel) {
    // Run tests in parallel
    log('⚡ Running tests in parallel...', 'info');
    const promises = configs.map(config => runTests(config, options));
    results.push(...await Promise.all(promises));
  } else {
    // Run tests sequentially
    for (const config of configs) {
      const result = await runTests(config, options);
      results.push(result);

      if (options.coverage) {
        result.coverage = await runCoverage(config);
      }
    }
  }

  // Generate reports
  generateReport(results);
  generateMarkdownReport(results);

  // Exit with error code if any tests failed
  const totalFailed = results.reduce((sum, r) => sum + r.failed, 0);
  if (totalFailed > 0) {
    process.exit(1);
  }
}

// ============================================================================
// Execute
// ============================================================================

main().catch(error => {
  log(`❌ Fatal error: ${error.message}`, 'error');
  process.exit(1);
});
