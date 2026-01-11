/**
 * Integration Test Runner
 *
 * Main entry point for running integration tests.
 * Handles test environment setup, execution, and teardown.
 *
 * Usage:
 *   tsx scripts/test/run-integration.ts
 *   tsx scripts/test/run-integration.ts --filter session
 *   tsx scripts/test/run-integration.ts --watch
 */

import { execSync } from 'child_process';
import { readFileSync, existsSync } from 'fs';
import { join } from 'path';

const ROOT_DIR = '/mnt/c/cognitivemill';
const INTEGRATION_TEST_DIR = join(ROOT_DIR, 'tests/integration');

interface RunOptions {
  filter?: string;
  watch?: boolean;
  coverage?: boolean;
  verbose?: boolean;
}

/**
 * Parse command line arguments
 */
function parseArgs(): RunOptions {
  const args = process.argv.slice(2);
  const options: RunOptions = {};

  for (let i = 0; i < args.length; i++) {
    const arg = args[i];
    switch (arg) {
      case '--filter':
      case '-f':
        options.filter = args[++i];
        break;
      case '--watch':
      case '-w':
        options.watch = true;
        break;
      case '--coverage':
      case '-c':
        options.coverage = true;
        break;
      case '--verbose':
      case '-v':
        options.verbose = true;
        break;
      case '--help':
      case '-h':
        printHelp();
        process.exit(0);
    }
  }

  return options;
}

/**
 * Print help message
 */
function printHelp(): void {
  console.log(`
Integration Test Runner
======================

Usage: tsx scripts/test/run-integration.ts [options]

Options:
  -f, --filter <pattern>   Run tests matching pattern
  -w, --watch              Run tests in watch mode
  -c, --coverage           Generate coverage report
  -v, --verbose            Enable verbose output
  -h, --help               Show this help message

Examples:
  tsx scripts/test/run-integration.ts                    # Run all integration tests
  tsx scripts/test/run-integration.ts -f session         # Run session tests only
  tsx scripts/test/run-integration.ts -f "escalation|memory"  # Run multiple patterns
  tsx scripts/test/run-integration.ts -c                  # Run with coverage
  tsx scripts/test/run-integration.ts -w                  # Watch mode

Test Files:
  tests/integration/session.spec.ts       - Session lifecycle tests
  tests/integration/escalation.spec.ts     - Escalation flow tests
  tests/integration/memory.spec.ts         - Memory system tests
  tests/integration/agents.spec.ts          - Agent orchestration tests
  tests/integration/assets.spec.ts         - Asset pipeline tests
  tests/integration/bazaar.spec.ts         - Marketplace tests
  tests/integration/cross-product.spec.ts  - Cross-product tests
  tests/integration/performance.spec.ts    - Performance benchmarks
  tests/integration/load/scenarios.spec.ts - Load testing scenarios
`);
}

/**
 * Check if test directory exists
 */
function checkTestEnvironment(): boolean {
  if (!existsSync(INTEGRATION_TEST_DIR)) {
    console.error(`Error: Integration test directory not found: ${INTEGRATION_TEST_DIR}`);
    console.error('Please ensure the integration tests have been created.');
    return false;
  }

  return true;
}

/**
 * Build vitest command
 */
function buildVitestCommand(options: RunOptions): string {
  let cmd = 'vitest run';

  // Test files
  cmd += ' tests/integration/**/*.spec.ts';

  // Filter pattern
  if (options.filter) {
    cmd += ` --testNamePattern="${options.filter}"`;
  }

  // Watch mode
  if (options.watch) {
    cmd = 'vitest tests/integration/**/*.spec.ts --watch';
  }

  // Coverage
  if (options.coverage) {
    cmd += ' --coverage';
  }

  // Verbose
  if (options.verbose) {
    cmd += ' --reporter=verbose';
  }

  // Config file
  const configPath = join(ROOT_DIR, 'tests/integration/vitest.config.ts');
  if (existsSync(configPath)) {
    cmd += ` --config=${configPath}`;
  }

  return cmd;
}

/**
 * Run integration tests
 */
function runTests(options: RunOptions): number {
  console.log('🧪 Running Integration Tests');
  console.log('='.repeat(50));
  console.log('');

  const startTime = Date.now();

  try {
    const cmd = buildVitestCommand(options);

    if (options.verbose) {
      console.log(`Command: ${cmd}`);
      console.log('');
    }

    execSync(cmd, {
      cwd: ROOT_DIR,
      stdio: 'inherit',
      env: {
        ...process.env,
        NODE_ENV: 'test',
        INTEGRATION_TEST: 'true',
      },
    });

    const duration = Date.now() - startTime;
    console.log('');
    console.log('✅ Integration tests passed');
    console.log(`⏱️  Duration: ${duration}ms`);
    return 0;
  } catch (error) {
    const duration = Date.now() - startTime;
    console.log('');
    console.log('❌ Integration tests failed');
    console.log(`⏱️  Duration: ${duration}ms`);
    return 1;
  }
}

/**
 * Print test summary
 */
function printSummary(): void {
  console.log('');
  console.log('Integration Test Summary');
  console.log('='.repeat(50));

  const testFiles = [
    { name: 'Session Lifecycle', file: 'session.spec.ts' },
    { name: 'Escalation Flow', file: 'escalation.spec.ts' },
    { name: 'Memory System', file: 'memory.spec.ts' },
    { name: 'Agent Orchestration', file: 'agents.spec.ts' },
    { name: 'Asset Pipeline', file: 'assets.spec.ts' },
    { name: 'Marketplace', file: 'bazaar.spec.ts' },
    { name: 'Cross-Product', file: 'cross-product.spec.ts' },
    { name: 'Performance', file: 'performance.spec.ts' },
    { name: 'Load Testing', file: 'load/scenarios.spec.ts' },
  ];

  testFiles.forEach(({ name, file }) => {
    const filePath = join(INTEGRATION_TEST_DIR, file);
    const exists = existsSync(filePath);
    const status = exists ? '✅' : '❌';
    console.log(`  ${status} ${name.padEnd(25)} (${file})`);
  });

  console.log('');
}

/**
 * Main entry point
 */
function main(): number {
  const options = parseArgs();

  if (!checkTestEnvironment()) {
    return 1;
  }

  printSummary();
  console.log('');

  return runTests(options);
}

// Run if executed directly
if (require.main === module) {
  process.exit(main());
}

export { main, runTests, buildVitestCommand };
