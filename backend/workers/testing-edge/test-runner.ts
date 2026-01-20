#!/usr/bin/env node

/**
 * Edge-Native Test Runner
 *
 * Command-line interface for running edge-native tests
 */

import { runEdgeNativeTests, createTestConfiguration } from './src/index.js';
import type { TestConfiguration } from './src/types.js';

async function main() {
  try {
    // Parse command line arguments
    const args = process.argv.slice(2);
    const environment = args[0] || 'development';

    // Create configuration
    const config = createTestConfiguration(environment as 'development' | 'staging' | 'production');

    // Override with environment variables if present
    if (process.env.TEST_TIMEOUT) {
      config.timeout = parseInt(process.env.TEST_TIMEOUT, 10);
    }
    if (process.env.TEST_PARALLELISM) {
      config.parallelism = parseInt(process.env.TEST_PARALLELISM, 10);
    }
    if (process.env.TEST_REPORT_FORMAT) {
      config.reportFormat = process.env.TEST_REPORT_FORMAT as 'json' | 'html' | 'markdown';
    }

    console.log('🚀 SuperInstance.AI - Edge-Native Test Runner');
    console.log('='.repeat(50));
    console.log(`Environment: ${environment}`);
    console.log(`Configuration: ${JSON.stringify(config, null, 2)}`);
    console.log('');

    // Run tests
    const startTime = Date.now();
    const results = await runEdgeNativeTests(config);
    const endTime = Date.now();

    // Calculate summary statistics
    let totalTests = 0;
    let passedTests = 0;
    let failedTests = 0;
    let suiteCount = 0;

    for (const suiteResults of results.values()) {
      suiteCount++;
      for (const result of suiteResults) {
        totalTests++;
        if (result.status === 'passed') passedTests++;
        else failedTests++;
      }
    }

    const passRate = totalTests > 0 ? (passedTests / totalTests) * 100 : 0;
    const duration = (endTime - startTime) / 1000;

    // Final summary
    console.log('='.repeat(50));
    console.log('📊 TEST SUMMARY');
    console.log('='.repeat(50));
    console.log(`Total Suites: ${suiteCount}`);
    console.log(`Total Tests: ${totalTests}`);
    console.log(`Passed: ${passedTests}`);
    console.log(`Failed: ${failedTests}`);
    console.log(`Pass Rate: ${passRate.toFixed(1)}%`);
    console.log(`Duration: ${duration.toFixed(2)}s`);
    console.log('='.repeat(50));

    // Exit with appropriate code
    if (failedTests > 0) {
      process.exit(1); // Exit with error if any tests failed
    } else {
      process.exit(0); // Success
    }

  } catch (error) {
    console.error('❌ Test runner failed:', error);
    process.exit(1);
  }
}

// Handle unhandled rejections
process.on('unhandledRejection', (reason, promise) => {
  console.error('Unhandled Rejection at:', promise, 'reason:', reason);
  process.exit(1);
});

// Run the test runner
main();