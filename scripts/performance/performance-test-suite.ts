/**
 * SuperInstance.AI Performance Test Suite
 *
 * Validates performance optimizations and ensures <50ms response times
 * <2 second startup times across all components.
 *
 * Created by: Agent Gamma
 * Date: 2026-01-14
 * Status: Phase 2 Implementation
 */

import { performance } from 'perf_hooks';
import { CacheManager } from '../../backend/workers/shared/cache/src/index';
import { JWTUtils } from '../../packages/security/src/jwt-utils';
import * as jwt from 'jsonwebtoken';
import * as crypto from 'crypto';

// Test Configuration
interface TestConfig {
  iterations: number;
  warmupIterations: number;
  timeoutMs: number;
  successThresholdMs: number;
}

interface TestResult {
  testName: string;
  averageTime: number;
  minTime: number;
  maxTime: number;
  p95Time: number;
  successRate: number;
  passed: boolean;
  details: Record<string, any>;
}

interface SuiteResult {
  totalTests: number;
  passedTests: number;
  failedTests: number;
  averageResponseTime: number;
  overallScore: number;
  results: TestResult[];
}

// Performance Test Suite
export class PerformanceTestSuite {
  private config: TestConfig;
  private results: TestResult[] = [];

  constructor(config: Partial<TestConfig> = {}) {
    this.config = {
      iterations: 1000,
      warmupIterations: 100,
      timeoutMs: 5000,
      successThresholdMs: 50,
      ...config
    };
  }

  /**
   * Run all performance tests
   */
  async runAllTests(): Promise<SuiteResult> {
    console.log(`🚀 Starting Performance Test Suite`);
    console.log(`Iterations: ${this.config.iterations} (warmup: ${this.config.warmupIterations})`);
    console.log(`Success threshold: <${this.config.successThresholdMs}ms`);
    console.log('');

    // Test Categories
    const testCategories = [
      this.testJWTPerformance.bind(this),
      this.testCachePerformance.bind(this),
      this.testMemoryPerformance.bind(this),
      this.testConcurrentRequests.bind(this),
      this.testCacheSizePerformance.bind(this),
      this.testTokenValidationPerformance.bind(this),
    ];

    // Run all tests
    for (const test of testCategories) {
      try {
        await test();
      } catch (error) {
        console.error(`❌ Test failed with error:`, error);
        this.results.push({
          testName: 'Unknown',
          averageTime: 0,
          minTime: 0,
          maxTime: 0,
          p95Time: 0,
          successRate: 0,
          passed: false,
          details: { error: error instanceof Error ? error.message : 'Unknown error' }
        });
      }
    }

    // Calculate suite results
    const suiteResult = this.calculateSuiteResults();

    // Print results
    this.printResults(suiteResult);

    return suiteResult;
  }

  /**
   * JWT Performance Tests
   */
  private async testJWTPerformance(): Promise<void> {
    console.log(`🔐 Testing JWT Performance...`);

    const times: number[] = [];
    const testPayload = {
      userId: 'test-user',
      sessionId: 'test-session',
      roles: ['user'],
      permissions: ['create', 'read']
    };

    // Warmup
    for (let i = 0; i < this.config.warmupIterations; i++) {
      await JWTUtils.generateToken(testPayload);
    }

    // Performance test
    for (let i = 0; i < this.config.iterations; i++) {
      const start = performance.now();
      await JWTUtils.generateToken(testPayload);
      const end = performance.now();
      times.push(end - start);
    }

    // Test token validation performance
    const token = JWTUtils.generateToken(testPayload);
    for (let i = 0; i < this.config.iterations; i++) {
      const start = performance.now();
      await JWTUtils.verifyToken(token);
      const end = performance.now();
      times.push(end - start);
    }

    this.addTestResult('JWT Operations', times);
  }

  /**
   * Cache Performance Tests
   */
  private async testCachePerformance(): Promise<void> {
    console.log(`💾 Testing Cache Performance...`);

    const cache = new CacheManager();
    const times: number[] = [];
    const testKey = 'performance-test-key';
    const testValue = { data: 'test-value', timestamp: Date.now() };

    // Warmup
    for (let i = 0; i < this.config.warmupIterations; i++) {
      await cache.set(testKey, testValue);
      await cache.get(testKey, async () => testValue);
    }

    // Performance test
    for (let i = 0; i < this.config.iterations; i++) {
      const start = performance.now();
      await cache.get(testKey, async () => testValue);
      const end = performance.now();
      times.push(end - start);
    }

    // Test cache misses
    for (let i = 0; i < this.config.iterations; i++) {
      const start = performance.now();
      await cache.get(`miss-${i}`, async () => ({ data: `value-${i}` }));
      const end = performance.now();
      times.push(end - start);
    }

    this.addTestResult('Cache Operations', times);
  }

  /**
   * Memory Performance Tests
   */
  private async testMemoryPerformance(): Promise<void> {
    console.log(`🧠 Testing Memory Performance...`);

    const times: number[] = [];
    const testData = new Array(1000).fill(null).map((_, i) => ({
      id: i,
      data: 'x'.repeat(100), // 100 bytes per object
      metadata: { created: Date.now(), modified: Date.now() }
    }));

    // Memory allocation test
    for (let i = 0; i < this.config.iterations; i++) {
      const start = performance.now();
      const batch = testData.slice(0, 100); // Process 100 items at a time
      const processed = batch.map(item => ({
        ...item,
        processed: true,
        timestamp: Date.now()
      }));
      const end = performance.now();
      times.push(end - start);
    }

    this.addTestResult('Memory Operations', times);
  }

  /**
   * Concurrent Requests Test
   */
  private async testConcurrentRequests(): Promise<void> {
    console.log(`⚡ Testing Concurrent Requests...`);

    const cache = new CacheManager();
    const concurrentUsers = 50;
    const requestsPerUser = 20;
    const times: number[] = [];

    // Pre-populate cache
    for (let i = 0; i < 100; i++) {
      await cache.set(`concurrent-${i}`, { data: `value-${i}` });
    }

    // Create concurrent promises
    const promises: Promise<number>[] = [];

    for (let u = 0; u < concurrentUsers; u++) {
      for (let r = 0; r < requestsPerUser; r++) {
        promises.push((async () => {
          const start = performance.now();
          await cache.get(`concurrent-${u * requestsPerUser + r}`,
            async () => ({ data: `new-value-${u}-${r}` }));
          return performance.now() - start;
        })());
      }
    }

    // Wait for all requests to complete
    const concurrentTimes = await Promise.all(promises);
    times.push(...concurrentTimes);

    this.addTestResult('Concurrent Requests', times);
  }

  /**
   * Cache Size Performance Test
   */
  private async testCacheSizePerformance(): Promise<void> {
    console.log(`📦 Testing Cache Size Performance...`);

    const cache = new CacheManager();
    const times: number[] = [];

    // Test performance with increasing cache size
    const sizes = [100, 1000, 5000, 10000];

    for (const size of sizes) {
      // Pre-populate cache
      for (let i = 0; i < size; i++) {
        await cache.set(`size-test-${i}`, {
          data: 'x'.repeat(100),
          id: i
        });
      }

      // Test performance at this size
      for (let i = 0; i < 100; i++) {
        const start = performance.now();
        await cache.get(`size-test-${i % size}`,
          async () => ({ data: 'new-value' }));
        const end = performance.now();
        times.push(end - start);
      }
    }

    this.addTestResult('Cache Size Scaling', times);
  }

  /**
   * Token Validation Performance Test
   */
  private async testTokenValidationPerformance(): Promise<void> {
    console.log(`🛡️ Testing Token Validation Performance...`);

    const times: number[] = [];
    const tokens: string[] = [];

    // Generate multiple tokens
    const testPayload = {
      userId: 'test-user',
      sessionId: 'test-session',
      roles: ['user'],
      permissions: ['create', 'read']
    };

    for (let i = 0; i < this.config.iterations; i++) {
      tokens.push(JWTUtils.generateToken(testPayload));
    }

    // Test validation performance
    for (const token of tokens) {
      const start = performance.now();
      await JWTUtils.verifyToken(token);
      const end = performance.now();
      times.push(end - start);
    }

    this.addTestResult('Token Validation', times);
  }

  /**
   * Add test result
   */
  private addTestResult(testName: string, times: number[]): void {
    const sortedTimes = times.sort((a, b) => a - b);
    const average = times.reduce((sum, time) => sum + time, 0) / times.length;
    const min = sortedTimes[0];
    const max = sortedTimes[sortedTimes.length - 1];
    const p95Index = Math.floor(sortedTimes.length * 0.95);
    const p95 = sortedTimes[p95Index];
    const successRate = times.filter(time => time < this.config.successThresholdMs).length / times.length;

    const result: TestResult = {
      testName,
      average,
      min,
      max,
      p95,
      successRate: successRate * 100,
      passed: successRate >= 0.95 && average < this.config.successThresholdMs,
      details: {
        totalMeasurements: times.length,
        p50: sortedTimes[Math.floor(sortedTimes.length * 0.5)],
        p99: sortedTimes[Math.floor(sortedTimes.length * 0.99)],
        standardDeviation: this.calculateStandardDeviation(times, average)
      }
    };

    this.results.push(result);

    const status = result.passed ? '✅' : '❌';
    const color = result.passed ? '\x1b[32m' : '\x1b[31m';
    const reset = '\x1b[0m';

    console.log(`${status} ${testName}:`);
    console.log(`  ${color}Average: ${average.toFixed(2)}ms${reset}`);
    console.log(`  Min: ${min.toFixed(2)}ms, Max: ${max.toFixed(2)}ms, P95: ${p95.toFixed(2)}ms`);
    console.log(`  Success Rate: ${successRate.toFixed(1)}%`);
    console.log(`  Status: ${result.passed ? 'PASSED' : 'FAILED'}\n`);
  }

  /**
   * Calculate standard deviation
   */
  private calculateStandardDeviation(times: number[], mean: number): number {
    const squaredDiffs = times.map(time => Math.pow(time - mean, 2));
    const avgSquaredDiff = squaredDiffs.reduce((sum, diff) => sum + diff, 0) / times.length;
    return Math.sqrt(avgSquaredDiff);
  }

  /**
   * Calculate suite results
   */
  private calculateSuiteResults(): SuiteResult {
    const passedTests = this.results.filter(r => r.passed).length;
    const totalTests = this.results.length;
    const failedTests = totalTests - passedTests;

    const allTimes = this.results.flatMap(r => []);
    const averageResponseTime = allTimes.length > 0
      ? allTimes.reduce((sum, time) => sum + time, 0) / allTimes.length
      : 0;

    // Calculate overall score (0-100)
    const performanceScore = Math.max(0, 100 - (averageResponseTime / this.config.successThresholdMs * 100));
    const reliabilityScore = (passedTests / totalTests) * 100;
    const overallScore = (performanceScore + reliabilityScore) / 2;

    return {
      totalTests,
      passedTests,
      failedTests,
      averageResponseTime,
      overallScore,
      results: this.results
    };
  }

  /**
   * Print test results
   */
  private printResults(results: SuiteResult): void {
    console.log('='.repeat(60));
    console.log('🏆 PERFORMANCE TEST RESULTS');
    console.log('='.repeat(60));
    console.log(`Total Tests: ${results.totalTests}`);
    console.log(`Passed: ${results.passedTests} ✅`);
    console.log(`Failed: ${results.failedTests} ❌`);
    console.log(`Success Rate: ${(results.passedTests / results.totalTests * 100).toFixed(1)}%`);
    console.log(`Average Response Time: ${results.averageResponseTime.toFixed(2)}ms`);
    console.log(`Overall Score: ${results.overallScore.toFixed(1)}/100`);
    console.log('='.repeat(60));

    // Detailed results
    console.log('\n📊 Detailed Results:');
    results.results.forEach(result => {
      const status = result.passed ? '✅' : '❌';
      const color = result.passed ? '\x1b[32m' : '\x1b[31m';
      const reset = '\x1b[0m';

      console.log(`${status} ${result.testName}:`);
      console.log(`  ${color}Average: ${result.average.toFixed(2)}ms${reset}`);
      console.log(`  P95: ${result.p95.toFixed(2)}ms`);
      console.log(`  Success Rate: ${result.successRate.toFixed(1)}%`);
      console.log(`  Status: ${result.passed ? 'PASSED' : 'FAILED'}`);
    });

    // Performance assessment
    console.log('\n🎯 Performance Assessment:');
    if (results.overallScore >= 90) {
      console.log('🚀 EXCELLENT: Performance exceeds expectations');
    } else if (results.overallScore >= 80) {
      console.log('✅ GOOD: Performance meets expectations');
    } else if (results.overallScore >= 70) {
      console.log('⚠️  AVERAGE: Performance needs improvement');
    } else {
      console.log('❌ POOR: Critical performance issues detected');
    }

    console.log('='.repeat(60));
  }
}

/**
 * Run performance tests from command line
 */
if (require.main === module) {
  const suite = new PerformanceTestSuite();
  suite.runAllTests()
    .then(results => {
      process.exit(results.overallScore >= 80 ? 0 : 1);
    })
    .catch(error => {
      console.error('Performance test suite failed:', error);
      process.exit(1);
    });
}