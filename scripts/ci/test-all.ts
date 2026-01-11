#!/usr/bin/env tsx
/**
 * ═══════════════════════════════════════════════════════════════════════════════
 * Test All Script
 * ═══════════════════════════════════════════════════════════════════════════════
 *
 * Orchestrates running all tests in the monorepo with parallel execution,
 * coverage collection, and comprehensive reporting.
 *
 * Usage:
 *   tsx scripts/ci/test-all.ts [options]
 *
 * Options:
 *   --coverage     Generate coverage reports
 *   --watch        Watch mode
 *   --filter       Run only specific tests
 *   --type         Test type: unit, integration, e2e, all
 *   --parallel     Number of parallel test runs (default: CPU count)
 *   --verbose      Verbose output
 *
 * ═══════════════════════════════════════════════════════════════════════════════
 */

import { execSync, spawn } from 'child_process';
import { existsSync, readFileSync, writeFileSync, mkdirSync } from 'fs';
import { dirname, join } from 'path';
import { fileURLToPath } from 'url';
import { promisify } from 'util';

const execAsync = promisify(execSync);

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);
const ROOT = join(__dirname, '../..');

// ═══════════════════════════════════════════════════════════════════════════════
// Types
// ═══════════════════════════════════════════════════════════════════════════════

interface TestOptions {
  coverage: boolean;
  watch: boolean;
  filter?: string;
  type: 'unit' | 'integration' | 'e2e' | 'all';
  parallel: number;
  verbose: boolean;
  ci: boolean;
}

interface PackageJson {
  name: string;
  scripts?: Record<string, string>;
}

interface TestSuite {
  name: string;
  path: string;
  command: string;
  type: 'unit' | 'integration' | 'e2e';
  hasTests: boolean;
}

interface TestResult {
  name: string;
  type: string;
  success: boolean;
  duration: number;
  coverage?: {
    lines: number;
    functions: number;
    branches: number;
    statements: number;
  };
  error?: Error;
}

interface TestReport {
  total: number;
  passed: number;
  failed: number;
  skipped: number;
  duration: number;
  suites: TestResult[];
}

// ═══════════════════════════════════════════════════════════════════════════════
// Configuration
// ═══════════════════════════════════════════════════════════════════════════════

const DEFAULT_OPTIONS: TestOptions = {
  coverage: process.env.COVERAGE === 'true',
  watch: process.env.WATCH === 'true',
  type: 'all',
  parallel: process.env.CPUS ? parseInt(process.env.CPUS) : Math.max(2, (require('os').cpus() || { length: 2 }).length - 1),
  verbose: process.env.VERBOSE === 'true',
  ci: process.env.CI === 'true',
};

const TEST_PATTERNS = {
  unit: [
    { pattern: '**/*.test.ts', type: 'unit' as const },
    { pattern: '**/*.test.tsx', type: 'unit' as const },
    { pattern: '**/*.spec.ts', type: 'unit' as const },
    { pattern: '**/*.spec.tsx', type: 'unit' as const },
  ],
  integration: [
    { pattern: 'tests/integration/**/*.test.ts', type: 'integration' as const },
    { pattern: '**/integration/**/*.test.ts', type: 'integration' as const },
  ],
  e2e: [
    { pattern: 'tests/e2e/**/*.test.ts', type: 'e2e' as const },
    { pattern: '**/e2e/**/*.test.ts', type: 'e2e' as const },
    { pattern: '**/*.e2e.ts', type: 'e2e' as const },
  ],
};

// ═══════════════════════════════════════════════════════════════════════════════
// Utilities
// ═══════════════════════════════════════════════════════════════════════════════

function log(message: string, level: 'info' | 'warn' | 'error' | 'success' = 'info'): void {
  const timestamp = new Date().toISOString();
  const prefix = {
    info: '\x1b[36m[INFO]\x1b[0m',
    warn: '\x1b[33m[WARN]\x1b[0m',
    error: '\x1b[31m[ERROR]\x1b[0m',
    success: '\x1b[32m[SUCCESS]\x1b[0m',
  }[level];
  console.log(`${timestamp} ${prefix} ${message}`);
}

async function exec(
  command: string,
  options: { cwd: string; env?: Record<string, string>; silent?: boolean } = { cwd: ROOT }
): Promise<{ stdout: string; stderr: string }> {
  const { cwd, env = {}, silent = false } = options;

  if (DEFAULT_OPTIONS.verbose || !silent) {
    log(`Executing: ${command} (in ${cwd})`);
  }

  return new Promise((resolve, reject) => {
    const proc = spawn(command, {
      cwd,
      shell: true,
      stdio: silent ? 'pipe' : 'inherit',
      env: { ...process.env, ...env },
    });

    let stdout = '';
    let stderr = '';

    if (silent) {
      proc.stdout?.on('data', (data) => {
        stdout += data.toString();
      });
      proc.stderr?.on('data', (data) => {
        stderr += data.toString();
      });
    }

    proc.on('close', (code) => {
      if (code === 0) {
        resolve({ stdout, stderr });
      } else {
        reject(new Error(`Command failed with exit code ${code}: ${command}\n${stderr}`));
      }
    });

    proc.on('error', (error) => {
      reject(error);
    });
  });
}

function findTestFiles(root: string, type: 'unit' | 'integration' | 'e2e'): string[] {
  const { globSync } = require('glob');
  const patterns = TEST_PATTERNS[type].map(p => join(root, p.pattern));
  const files = globSync(patterns, {
    ignore: '**/node_modules/**',
    ignore: '**/dist/**',
    ignore: '**/lib/**',
    ignore: '**/build/**',
  });
  return files;
}

function findPackagesWithTests(root: string): string[] {
  const { globSync } = require('glob');
  const patterns = [
    join(root, 'packages/*/package.json'),
    join(root, 'backend/workers/*/package.json'),
    join(root, 'apps/*/package.json'),
    join(root, 'apps/theia-ide/extensions/*/package.json'),
  ];
  const files = globSync(patterns, { ignore: '**/node_modules/**' });
  return files;
}

// ═══════════════════════════════════════════════════════════════════════════════
// Test Discovery
// ═══════════════════════════════════════════════════════════════════════════════

function discoverTestSuites(root: string, options: TestOptions): TestSuite[] {
  const suites: TestSuite[] = [];
  const packagePaths = findPackagesWithTests(root);

  for (const pkgPath of packagePaths) {
    const pkgDir = dirname(pkgPath);
    const pkgJson: PackageJson = JSON.parse(readFileSync(pkgPath, 'utf-8'));

    // Check for test scripts
    const testScripts = Object.keys(pkgJson.scripts || {}).filter(s =>
      s.startsWith('test') || s.startsWith('spec')
    );

    if (testScripts.length === 0) {
      // Check for test files
      for (const type of ['unit', 'integration', 'e2e'] as const) {
        if (options.type !== 'all' && options.type !== type) continue;

        const testFiles = findTestFiles(pkgDir, type);
        if (testFiles.length > 0) {
          suites.push({
            name: pkgJson.name,
            path: pkgDir,
            command: `pnpm test`,
            type,
            hasTests: true,
          });
          break;
        }
      }
    } else {
      // Add based on scripts
      for (const script of testScripts) {
        let type: 'unit' | 'integration' | 'e2e' = 'unit';
        if (script.includes('integration')) type = 'integration';
        else if (script.includes('e2e')) type = 'e2e';

        if (options.type !== 'all' && options.type !== type) continue;

        suites.push({
          name: `${pkgJson.name}:${script}`,
          path: pkgDir,
          command: `pnpm run ${script}`,
          type,
          hasTests: true,
        });
      }
    }
  }

  // Also check root tests directory
  const rootTestsDir = join(root, 'tests');
  if (existsSync(rootTestsDir)) {
    const testFiles = findTestFiles(rootTestsDir, options.type);
    if (testFiles.length > 0) {
      suites.push({
        name: 'root-tests',
        path: rootTestsDir,
        command: 'pnpm test',
        type: options.type === 'e2e' ? 'e2e' : 'unit',
        hasTests: true,
      });
    }
  }

  return suites;
}

// ═══════════════════════════════════════════════════════════════════════════════
// Test Execution
// ═══════════════════════════════════════════════════════════════════════════════

async function runTestSuite(suite: TestSuite, options: TestOptions): Promise<TestResult> {
  const startTime = Date.now();

  try {
    const env: Record<string, string> = {
      NODE_ENV: 'test',
    };

    if (options.coverage) {
      env.COVERAGE = 'true';
      env.VITE_COVERAGE = 'true';
    }

    const command = options.coverage
      ? suite.command.replace('test', 'test --coverage')
      : suite.command;

    if (options.watch) {
      env.WATCH = 'true';
    }

    await exec(command, {
      cwd: suite.path,
      env,
      silent: !options.verbose,
    });

    const duration = Date.now() - startTime;

    // Try to read coverage if available
    let coverage;
    if (options.coverage) {
      try {
        const coverageFile = join(suite.path, 'coverage', 'coverage-summary.json');
        if (existsSync(coverageFile)) {
          const data = JSON.parse(readFileSync(coverageFile, 'utf-8'));
          coverage = data.total;
        }
      } catch {
        // Coverage not available
      }
    }

    return {
      name: suite.name,
      type: suite.type,
      success: true,
      duration,
      coverage,
    };
  } catch (error: any) {
    return {
      name: suite.name,
      type: suite.type,
      success: false,
      duration: Date.now() - startTime,
      error,
    };
  }
}

async function runTestsParallel(suites: TestSuite[], options: TestOptions): Promise<TestResult[]> {
  const results: TestResult[] = [];
  const maxConcurrency = options.parallel;
  let currentIndex = 0;

  const runNext = async (): Promise<void> => {
    if (currentIndex >= suites.length) return;

    const suite = suites[currentIndex++];
    const result = await runTestSuite(suite, options);
    results.push(result);

    if (result.success) {
      log(`✓ ${suite.name} (${result.duration}ms)`, 'success');
    } else {
      log(`✗ ${suite.name} failed: ${result.error?.message}`, 'error');
    }

    await runNext();
  };

  const workers = Array.from({ length: Math.min(maxConcurrency, suites.length) }, () =>
    runNext().catch(err => log(`Worker error: ${err.message}`, 'error'))
  );

  await Promise.all(workers);
  return results;
}

async function runTestsSequential(suites: TestSuite[], options: TestOptions): Promise<TestResult[]> {
  const results: TestResult[] = [];

  for (const suite of suites) {
    log(`Running ${suite.name}...`, 'info');
    const result = await runTestSuite(suite, options);
    results.push(result);

    if (result.success) {
      log(`✓ ${suite.name} (${result.duration}ms)`, 'success');
    } else {
      log(`✗ ${suite.name} failed`, 'error');
      if (!options.ci) {
        // Stop on failure in non-CI mode
        break;
      }
    }
  }

  return results;
}

// ═══════════════════════════════════════════════════════════════════════════════
// Reporting
// ═══════════════════════════════════════════════════════════════════════════════

function generateReport(results: TestResult[]): TestReport {
  const passed = results.filter(r => r.success).length;
  const failed = results.filter(r => !r.success).length;
  const duration = results.reduce((sum, r) => sum + r.duration, 0);

  return {
    total: results.length,
    passed,
    failed,
    skipped: 0,
    duration,
    suites: results,
  };
}

function printReport(report: TestReport, options: TestOptions): void {
  log('', 'info');
  log('Test Report', 'info');
  log('═══════════════════════════════════════════════════', 'info');
  log(`Total: ${report.total} suites`, 'info');
  log(`Passed: ${report.passed}`, report.failed === 0 ? 'success' : 'info');
  log(`Failed: ${report.failed}`, report.failed > 0 ? 'error' : 'info');
  log(`Duration: ${report.duration}ms`, 'info');

  if (options.coverage) {
    log('', 'info');
    log('Coverage Summary', 'info');
    log('────────────────', 'info');

    const totalCoverage = report.suites.reduce(
      (acc, s) => {
        if (s.coverage) {
          return {
            lines: acc.lines + (s.coverage.lines || 0),
            functions: acc.functions + (s.coverage.functions || 0),
            branches: acc.branches + (s.coverage.branches || 0),
            statements: acc.statements + (s.coverage.statements || 0),
          };
        }
        return acc;
      },
      { lines: 0, functions: 0, branches: 0, statements: 0 }
    );

    const withCoverage = report.suites.filter(s => s.coverage).length;
    if (withCoverage > 0) {
      log(`Lines: ${(totalCoverage.lines / withCoverage).toFixed(2)}%`, 'info');
      log(`Functions: ${(totalCoverage.functions / withCoverage).toFixed(2)}%`, 'info');
      log(`Branches: ${(totalCoverage.branches / withCoverage).toFixed(2)}%`, 'info');
      log(`Statements: ${(totalCoverage.statements / withCoverage).toFixed(2)}%`, 'info');
    }
  }

  if (report.failed > 0) {
    log('', 'error');
    log('Failed Suites:', 'error');
    for (const suite of report.suites.filter(s => !s.success)) {
      log(`  - ${suite.name}`, 'error');
      if (suite.error) {
        log(`    ${suite.error.message}`, 'error');
      }
    }
  }
}

function saveCoverageReports(results: TestResult[], root: string): void {
  const reportsDir = join(root, 'coverage-reports');
  if (!existsSync(reportsDir)) {
    mkdirSync(reportsDir, { recursive: true });
  }

  const allCoverage: any = { suites: [] };

  for (const result of results) {
    if (result.coverage) {
      allCoverage.suites.push({
        name: result.name,
        coverage: result.coverage,
      });
    }
  }

  writeFileSync(
    join(reportsDir, 'coverage-summary.json'),
    JSON.stringify(allCoverage, null, 2)
  );

  log(`Coverage reports saved to ${reportsDir}`, 'info');
}

// ═══════════════════════════════════════════════════════════════════════════════
// Main
// ═══════════════════════════════════════════════════════════════════════════════

async function main(): Promise<void> {
  // Parse arguments
  const args = process.argv.slice(2);
  const options: TestOptions = { ...DEFAULT_OPTIONS };

  for (let i = 0; i < args.length; i++) {
    const arg = args[i];
    switch (arg) {
      case '--coverage':
      case '-c':
        options.coverage = true;
        break;
      case '--watch':
      case '-w':
        options.watch = true;
        break;
      case '--filter':
      case '-f':
        options.filter = args[++i];
        break;
      case '--type':
      case '-t':
        options.type = args[++i] as any;
        break;
      case '--parallel':
      case '-p':
        options.parallel = parseInt(args[++i]);
        break;
      case '--verbose':
      case '-v':
        options.verbose = true;
        break;
      case '--ci':
        options.ci = true;
        break;
      case '--help':
      case '-h':
        console.log(`
Test All - Monorepo Test Orchestrator

Usage: tsx scripts/ci/test-all.ts [options]

Options:
  --coverage, -c    Generate coverage reports
  --watch, -w       Watch mode
  --filter <name>   Run only specific test suite
  --type <type>     Test type: unit, integration, e2e, all (default: all)
  --parallel <n>    Number of parallel test runs
  --verbose, -v     Verbose output
  --ci              CI mode (continue on failure)
  --help, -h        Show this help message
        `);
        process.exit(0);
    }
  }

  log('Starting test execution...', 'info');

  // Discover test suites
  const suites = discoverTestSuites(ROOT, options);

  // Filter if requested
  let filteredSuites = suites;
  if (options.filter) {
    filteredSuites = suites.filter(s =>
      s.name.includes(options.filter!) ||
      s.path.includes(options.filter!)
    );
    log(`Filtering to ${filteredSuites.length} suites matching "${options.filter}"`, 'info');
  }

  if (filteredSuites.length === 0) {
    log('No test suites found', 'warn');
    process.exit(0);
  }

  log(`Found ${filteredSuites.length} test suites`, 'info');

  // Run tests
  const startTime = Date.now();
  let results: TestResult[];

  if (options.watch) {
    // Watch mode - run in foreground
    log('Watch mode: starting test watcher...', 'info');
    results = await runTestsSequential(filteredSuites, options);
  } else if (options.parallel > 1 && !options.watch) {
    // Parallel execution
    results = await runTestsParallel(filteredSuites, options);
  } else {
    // Sequential execution
    results = await runTestsSequential(filteredSuites, options);
  }

  const duration = Date.now() - startTime;

  // Generate and print report
  const report = generateReport(results);
  report.duration = duration;
  printReport(report, options);

  // Save coverage reports
  if (options.coverage) {
    saveCoverageReports(results, ROOT);
  }

  // Exit with appropriate code
  if (report.failed > 0 && !options.watch) {
    process.exit(1);
  }

  log('All tests completed!', 'success');
}

main().catch(error => {
  log(`Fatal error: ${error.message}`, 'error');
  console.error(error);
  process.exit(1);
});
