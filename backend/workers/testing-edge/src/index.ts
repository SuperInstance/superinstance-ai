/**
 * Edge-Native Testing Infrastructure
 *
 * Complete testing framework for edge-native architecture components
 * providing comprehensive coverage for performance, load, and reliability
 */

export { TestRunner } from './TestRunner.js';
export { EdgeNativeTestSuite } from './EdgeNativeTestSuite.js';
export { PerformanceMonitor } from './PerformanceMonitor.js';

export * from './types.js';

// Configuration factory
export function createTestConfiguration(
  environment: 'development' | 'staging' | 'production' = 'development'
): TestConfiguration {
  return {
    environment,
    timeout: environment === 'production' ? 30000 : 10000,
    retryCount: environment === 'production' ? 3 : 1,
    parallelism: environment === 'production' ? 4 : 2,
    reportFormat: 'json',
    performanceThresholds: {
      hotReload: 100,
      deviceStartup: 50,
      messageThroughput: 100,
      memoryUsage: 512 * 1024 * 1024
    },
    coverage: {
      minimumPercentage: 80,
      criticalPaths: ['memory-bridge', 'device-worker', 'performance-monitor']
    }
  };
}

// Easy test runner entry point
export async function runEdgeNativeTests(
  configuration?: Partial<TestConfiguration>
): Promise<Map<string, TestResult[]>> {
  const config = createTestConfiguration();
  const testRunner = new TestRunner({ ...config, ...configuration });

  console.log('🚀 Starting edge-native test suite...');
  console.log(`📋 Configuration: ${JSON.stringify({ ...config, ...configuration }, null, 2)}`);
  console.log('');

  try {
    const results = await testRunner.runAllTests();

    console.log('');
    console.log('✅ Test execution completed');
    console.log('');
    console.log(testRunner.getPerformanceReport());

    return results;
  } catch (error) {
    console.error('❌ Test execution failed:', error);
    throw error;
  }
}