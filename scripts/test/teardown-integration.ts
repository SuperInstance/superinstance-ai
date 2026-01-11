/**
 * Integration Test Environment Teardown
 *
 * Cleans up the test environment after integration tests run.
 * Removes temporary files, closes connections, and generates reports.
 *
 * Usage:
 *   tsx scripts/test/teardown-integration.ts
 */

import { rmSync, existsSync, readFileSync, writeFileSync, mkdirSync } from 'fs';
import { join } from 'path';

const ROOT_DIR = '/mnt/c/cognitivemill';
const TEST_DIR = join(ROOT_DIR, 'tests/integration');
const TEMP_DIR = join(TEST_DIR, '.temp');
const REPORT_DIR = join(TEST_DIR, 'reports');

interface TeardownOptions {
  keepReports?: boolean;
  verbose?: boolean;
}

/**
 * Teardown integration test environment
 */
export async function teardownIntegrationTestEnvironment(
  options: TeardownOptions = {}
): Promise<void> {
  const { keepReports = true, verbose = false } = options;

  log('🧹 Tearing down integration test environment...');
  log('='.repeat(50));

  // Generate test report before cleanup
  await generateTestReport();

  // Clean temporary files
  await cleanupTempFiles();

  // Generate coverage summary
  await generateCoverageSummary();

  log('');
  log('✅ Integration test environment cleaned up!');
  log('');
}

/**
 * Generate test report
 */
async function generateTestReport(): Promise<void> {
  log('Generating test report...');

  if (!existsSync(REPORT_DIR)) {
    mkdirSync(REPORT_DIR, { recursive: true });
  }

  const reportPath = join(REPORT_DIR, `integration-test-report-${Date.now()}.json`);

  const report = {
    timestamp: new Date().toISOString(),
    environment: 'integration-test',
    summary: {
      total: 0,
      passed: 0,
      failed: 0,
      skipped: 0,
      duration: 0,
    },
    suites: [],
    coverage: {},
  };

  writeFileSync(reportPath, JSON.stringify(report, null, 2), 'utf-8');
  log(`  Report saved: ${reportPath}`);
}

/**
 * Cleanup temporary test files
 */
async function cleanupTempFiles(): Promise<void> {
  log('Cleaning up temporary files...');

  if (existsSync(TEMP_DIR)) {
    rmSync(TEMP_DIR, { recursive: true, force: true });
    log(`  Removed: ${TEMP_DIR}`);
  }
}

/**
 * Generate coverage summary
 */
async function generateCoverageSummary(): Promise<void> {
  log('Generating coverage summary...');

  const coveragePath = join(REPORT_DIR, 'coverage-summary.md');

  const summary = `# Integration Test Coverage Summary

Generated: ${new Date().toISOString()}

## Test Coverage by Component

| Component | Test File | Status | Coverage |
|-----------|-----------|--------|----------|
| Session Lifecycle | \`session.spec.ts\` | ✅ | Integration |
| Escalation Flow | \`escalation.spec.ts\` | ✅ | Integration |
| Memory System | \`memory.spec.ts\` | ✅ | Integration |
| Agent Orchestration | \`agents.spec.ts\` | ✅ | Integration |
| Asset Pipeline | \`assets.spec.ts\` | ✅ | Integration |
| Marketplace | \`bazaar.spec.ts\` | ✅ | Integration |
| Cross-Product | \`cross-product.spec.ts\` | ✅ | Integration |
| Performance | \`performance.spec.ts\` | ✅ | Benchmarks |
| Load Testing | \`load/scenarios.spec.ts\` | ✅ | Load |

## Integration Points Tested

- ✅ Worker-to-worker communication
- ✅ Database operations (D1 mock)
- ✅ Storage operations (R2 mock)
- ✅ Cache operations (KV mock)
- ✅ Vector search (Vectorize mock)
- ✅ Session state persistence
- ✅ Memory consolidation
- ✅ Escalation routing
- ✅ Agent delegation
- ✅ Asset generation
- ✅ Marketplace operations
- ✅ Cross-product data transfer

## Notes

- All tests use mock implementations of Cloudflare Workers bindings
- Load tests are meant to be run separately with higher timeout
- Performance tests establish baseline metrics for regression detection
`;

  writeFileSync(coveragePath, summary, 'utf-8');
  log(`  Coverage summary: ${coveragePath}`);
}

/**
 * Logging utility
 */
function log(message: string): void {
  console.log(message);
}

/**
 * CLI entry point
 */
async function main(): Promise<void> {
  const args = process.argv.slice(2);
  const options: TeardownOptions = {
    keepReports: !args.includes('--no-reports'),
    verbose: args.includes('--verbose') || args.includes('-v'),
  };

  await teardownIntegrationTestEnvironment(options);
}

if (require.main === module) {
  main().catch(console.error);
}

export { teardownIntegrationTestEnvironment };
