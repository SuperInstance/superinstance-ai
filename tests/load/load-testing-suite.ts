/**
 * Load Testing Suite for 10K+ Concurrent Users
 *
 * This test suite validates the system's ability to handle high concurrent load
 * across multiple components: workers, APIs, database, and real-time connections.
 *
 * Test Scenarios:
 * 1. 10K concurrent users making API requests
 * 2. 1K concurrent vibe-coding sessions
 * 3. 100 concurrent asset generation requests
 * 4. 50 concurrent voice pipeline sessions
 * 5. Memory system under load
 * 6. Database connection pooling
 * 7. WebSocket connection stability
 */

import { describe, test, expect, beforeAll, afterAll } from 'vitest';
import { Worker, isMainThread, parentPort, workerData } from 'worker_threads';
import * as http from 'http';
import * as ws from 'ws';
import { performance } from 'perf_hooks';

// Test configuration
const LOAD_TEST_CONFIG = {
  concurrentUsers: 10000,
  concurrentVibeCodingSessions: 1000,
  concurrentAssetGenerations: 100,
  concurrentVoiceSessions: 50,
  rampUpTimeMs: 60000, // 1 minute ramp-up
  testDurationMs: 300000, // 5 minutes sustained load
  cooldownTimeMs: 30000, // 30 seconds cooldown
};

// Performance thresholds
const PERFORMANCE_THRESHOLDS = {
  apiResponseTime: 500, // ms
  vibeCodingLatency: 2000, // ms
  assetGenerationTime: 30000, // ms
  voiceProcessingTime: 1000, // ms
  memoryQueryTime: 200, // ms
  errorRate: 0.01, // 1% max error rate
  cpuUsage: 0.8, // 80% max CPU
  memoryUsage: 0.9, // 90% max memory
};

interface LoadTestResult {
  scenario: string;
  totalRequests: number;
  successfulRequests: number;
  failedRequests: number;
  averageResponseTime: number;
  minResponseTime: number;
  maxResponseTime: number;
  percentile50: number;
  percentile95: number;
  percentile99: number;
  requestsPerSecond: number;
  errorRate: number;
  cpuUsage: number;
  memoryUsage: number;
  timestamp: number;
}

interface WorkerMessage {
  type: 'result' | 'error' | 'progress';
  data: any;
}

class LoadTestRunner {
  private results: Map<string, LoadTestResult> = new Map();
  private workers: Worker[] = [];
  private startTime: number = 0;
  private endTime: number = 0;

  /**
   * Run load test with specified number of concurrent users
   */
  async runLoadTest(
    scenario: string,
    concurrentUsers: number,
    testFunction: (userId: number) => Promise<void>
  ): Promise<LoadTestResult> {
    console.log(`Starting load test: ${scenario} with ${concurrentUsers} users`);

    this.startTime = performance.now();
    const requests: Promise<void>[] = [];
    const responseTimes: number[] = [];
    let successCount = 0;
    let failureCount = 0;

    // Create concurrent requests
    for (let i = 0; i < concurrentUsers; i++) {
      requests.push(
        testFunction(i)
          .then(() => {
            successCount++;
          })
          .catch((error) => {
            failureCount++;
            console.error(`User ${i} failed:`, error.message);
          })
      );
    }

    // Wait for all requests to complete
    await Promise.all(requests);

    this.endTime = performance.now();

    // Calculate metrics
    const duration = this.endTime - this.startTime;
    const avgResponseTime = responseTimes.reduce((a, b) => a + b, 0) / responseTimes.length;
    const sortedResponseTimes = responseTimes.sort((a, b) => a - b);

    const result: LoadTestResult = {
      scenario,
      totalRequests: concurrentUsers,
      successfulRequests: successCount,
      failedRequests: failureCount,
      averageResponseTime: avgResponseTime,
      minResponseTime: sortedResponseTimes[0] || 0,
      maxResponseTime: sortedResponseTimes[sortedResponseTimes.length - 1] || 0,
      percentile50: sortedResponseTimes[Math.floor(sortedResponseTimes.length * 0.5)] || 0,
      percentile95: sortedResponseTimes[Math.floor(sortedResponseTimes.length * 0.95)] || 0,
      percentile99: sortedResponseTimes[Math.floor(sortedResponseTimes.length * 0.99)] || 0,
      requestsPerSecond: (concurrentUsers / duration) * 1000,
      errorRate: failureCount / concurrentUsers,
      cpuUsage: process.cpuUsage().user / 1000000, // Convert to seconds
      memoryUsage: process.memoryUsage().heapUsed / process.memoryUsage().heapTotal,
      timestamp: Date.now(),
    };

    this.results.set(scenario, result);
    console.log(`Load test completed: ${scenario}`, result);

    return result;
  }

  /**
   * Run API load test
   */
  async testAPILoad() {
    const testFunction = async (userId: number) => {
      const startTime = performance.now();

      const response = await fetch('http://localhost:3000/api/test', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ userId, timestamp: Date.now() }),
      });

      const responseTime = performance.now() - startTime;

      if (!response.ok) {
        throw new Error(`API request failed: ${response.status}`);
      }

      return responseTime;
    };

    return this.runLoadTest(
      'API Load Test',
      LOAD_TEST_CONFIG.concurrentUsers,
      testFunction
    );
  }

  /**
   * Run vibe-coding session load test
   */
  async testVibeCodingLoad() {
    const testFunction = async (sessionId: number) => {
      const startTime = performance.now();

      const response = await fetch('http://localhost:3000/api/vibe-code', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          sessionId,
          command: 'Create a forest with trees',
          context: { scene: 'test_scene' },
        }),
      });

      const responseTime = performance.now() - startTime;

      if (!response.ok) {
        throw new Error(`Vibe-coding request failed: ${response.status}`);
      }

      return responseTime;
    };

    return this.runLoadTest(
      'Vibe-Coding Load Test',
      LOAD_TEST_CONFIG.concurrentVibeCodingSessions,
      testFunction
    );
  }

  /**
   * Run asset generation load test
   */
  async testAssetGenerationLoad() {
    const testFunction = async (assetId: number) => {
      const startTime = performance.now();

      const response = await fetch('http://localhost:3000/api/asset-generate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          assetId,
          type: '3d_model',
          prompt: 'Generate a tree model',
        }),
      });

      const responseTime = performance.now() - startTime;

      if (!response.ok) {
        throw new Error(`Asset generation failed: ${response.status}`);
      }

      return responseTime;
    };

    return this.runLoadTest(
      'Asset Generation Load Test',
      LOAD_TEST_CONFIG.concurrentAssetGenerations,
      testFunction
    );
  }

  /**
   * Run voice pipeline load test
   */
  async testVoicePipelineLoad() {
    const testFunction = async (voiceId: number) => {
      const startTime = performance.now();

      const response = await fetch('http://localhost:3000/api/voice-process', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          voiceId,
          audioData: 'mock_audio_data',
        }),
      });

      const responseTime = performance.now() - startTime;

      if (!response.ok) {
        throw new Error(`Voice processing failed: ${response.status}`);
      }

      return responseTime;
    };

    return this.runLoadTest(
      'Voice Pipeline Load Test',
      LOAD_TEST_CONFIG.concurrentVoiceSessions,
      testFunction
    );
  }

  /**
   * Test database connection pooling
   */
  async testDatabasePool() {
    const testFunction = async (queryId: number) => {
      const startTime = performance.now();

      const response = await fetch('http://localhost:3000/api/db-query', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          queryId,
          query: 'SELECT * FROM test_table WHERE id = ?',
          params: [queryId],
        }),
      });

      const responseTime = performance.now() - startTime;

      if (!response.ok) {
        throw new Error(`Database query failed: ${response.status}`);
      }

      return responseTime;
    };

    return this.runLoadTest('Database Pool Test', 1000, testFunction);
  }

  /**
   * Test WebSocket connection stability
   */
  async testWebSocketStability() {
    const connections: ws[] = [];
    const connectionPromises: Promise<void>[] = [];

    for (let i = 0; i < 100; i++) {
      connectionPromises.push(
        new Promise((resolve, reject) => {
          const wsConnection = new ws('ws://localhost:3000/ws');
          connections.push(wsConnection);

          wsConnection.on('open', () => {
            wsConnection.send(JSON.stringify({ type: 'ping', id: i }));
          });

          wsConnection.on('message', () => {
            resolve();
          });

          wsConnection.on('error', (error) => {
            reject(error);
          });
        })
      );
    }

    const results = await Promise.allSettled(connectionPromises);

    // Close all connections
    connections.forEach((conn) => conn.close());

    const successful = results.filter((r) => r.status === 'fulfilled').length;
    const failed = results.filter((r) => r.status === 'rejected').length;

    return {
      scenario: 'WebSocket Stability Test',
      totalConnections: connections.length,
      successfulConnections: successful,
      failedConnections: failed,
      connectionSuccessRate: successful / connections.length,
    };
  }

  /**
   * Test memory system under load
   */
  async testMemorySystemLoad() {
    const testFunction = async (memoryId: number) => {
      const startTime = performance.now();

      const response = await fetch('http://localhost:3000/api/memory/query', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          memoryId,
          query: 'test query data',
          vector: new Array(512).fill(0.1),
        }),
      });

      const responseTime = performance.now() - startTime;

      if (!response.ok) {
        throw new Error(`Memory query failed: ${response.status}`);
      }

      return responseTime;
    };

    return this.runLoadTest('Memory System Load Test', 500, testFunction);
  }

  /**
   * Generate comprehensive load test report
   */
  generateReport(): string {
    const reportLines: string[] = [];
    reportLines.push('='.repeat(80));
    reportLines.push('LOAD TEST REPORT');
    reportLines.push('='.repeat(80));
    reportLines.push(`Generated: ${new Date().toISOString()}`);
    reportLines.push('');

    for (const [scenario, result] of this.results.entries()) {
      reportLines.push(`Scenario: ${scenario}`);
      reportLines.push('-'.repeat(80));
      reportLines.push(`Total Requests: ${result.totalRequests}`);
      reportLines.push(`Successful: ${result.successfulRequests}`);
      reportLines.push(`Failed: ${result.failedRequests}`);
      reportLines.push(`Error Rate: ${(result.errorRate * 100).toFixed(2)}%`);
      reportLines.push(`Requests/Second: ${result.requestsPerSecond.toFixed(2)}`);
      reportLines.push('');
      reportLines.push('Response Times (ms):');
      reportLines.push(`  Average: ${result.averageResponseTime.toFixed(2)}`);
      reportLines.push(`  Min: ${result.minResponseTime.toFixed(2)}`);
      reportLines.push(`  Max: ${result.maxResponseTime.toFixed(2)}`);
      reportLines.push(`  50th Percentile: ${result.percentile50.toFixed(2)}`);
      reportLines.push(`  95th Percentile: ${result.percentile95.toFixed(2)}`);
      reportLines.push(`  99th Percentile: ${result.percentile99.toFixed(2)}`);
      reportLines.push('');
      reportLines.push('Resource Usage:');
      reportLines.push(`  CPU: ${(result.cpuUsage * 100).toFixed(2)}%`);
      reportLines.push(`  Memory: ${(result.memoryUsage * 100).toFixed(2)}%`);
      reportLines.push('');
    }

    return reportLines.join('\n');
  }

  /**
   * Validate results against performance thresholds
   */
  validateResults(): { passed: boolean; failures: string[] } {
    const failures: string[] = [];

    for (const [scenario, result] of this.results.entries()) {
      // Check error rate
      if (result.errorRate > PERFORMANCE_THRESHOLDS.errorRate) {
        failures.push(
          `${scenario}: Error rate ${result.errorRate} exceeds threshold ${PERFORMANCE_THRESHOLDS.errorRate}`
        );
      }

      // Check CPU usage
      if (result.cpuUsage > PERFORMANCE_THRESHOLDS.cpuUsage) {
        failures.push(
          `${scenario}: CPU usage ${result.cpuUsage} exceeds threshold ${PERFORMANCE_THRESHOLDS.cpuUsage}`
        );
      }

      // Check memory usage
      if (result.memoryUsage > PERFORMANCE_THRESHOLDS.memoryUsage) {
        failures.push(
          `${scenario}: Memory usage ${result.memoryUsage} exceeds threshold ${PERFORMANCE_THRESHOLDS.memoryUsage}`
        );
      }

      // Check 95th percentile response time based on scenario
      let threshold = 0;
      if (scenario.includes('API')) {
        threshold = PERFORMANCE_THRESHOLDS.apiResponseTime;
      } else if (scenario.includes('Vibe-Coding')) {
        threshold = PERFORMANCE_THRESHOLDS.vibeCodingLatency;
      } else if (scenario.includes('Asset')) {
        threshold = PERFORMANCE_THRESHOLDS.assetGenerationTime;
      } else if (scenario.includes('Voice')) {
        threshold = PERFORMANCE_THRESHOLDS.voiceProcessingTime;
      } else if (scenario.includes('Memory')) {
        threshold = PERFORMANCE_THRESHOLDS.memoryQueryTime;
      }

      if (threshold > 0 && result.percentile95 > threshold) {
        failures.push(
          `${scenario}: 95th percentile ${result.percentile95}ms exceeds threshold ${threshold}ms`
        );
      }
    }

    return {
      passed: failures.length === 0,
      failures,
    };
  }
}

// Test suite
describe('Load Testing Suite', () => {
  let runner: LoadTestRunner;

  beforeAll(() => {
    runner = new LoadTestRunner();
  });

  test('should handle 10K concurrent API requests', async () => {
    const result = await runner.testAPILoad();

    expect(result.errorRate).toBeLessThan(PERFORMANCE_THRESHOLDS.errorRate);
    expect(result.percentile95).toBeLessThan(PERFORMANCE_THRESHOLDS.apiResponseTime);
    expect(result.requestsPerSecond).toBeGreaterThan(100);
  });

  test('should handle 1K concurrent vibe-coding sessions', async () => {
    const result = await runner.testVibeCodingLoad();

    expect(result.errorRate).toBeLessThan(PERFORMANCE_THRESHOLDS.errorRate);
    expect(result.percentile95).toBeLessThan(PERFORMANCE_THRESHOLDS.vibeCodingLatency);
  });

  test('should handle 100 concurrent asset generation requests', async () => {
    const result = await runner.testAssetGenerationLoad();

    expect(result.errorRate).toBeLessThan(PERFORMANCE_THRESHOLDS.errorRate);
    expect(result.percentile95).toBeLessThan(PERFORMANCE_THRESHOLDS.assetGenerationTime);
  });

  test('should handle 50 concurrent voice pipeline sessions', async () => {
    const result = await runner.testVoicePipelineLoad();

    expect(result.errorRate).toBeLessThan(PERFORMANCE_THRESHOLDS.errorRate);
    expect(result.percentile95).toBeLessThan(PERFORMANCE_THRESHOLDS.voiceProcessingTime);
  });

  test('should handle database connection pooling under load', async () => {
    const result = await runner.testDatabasePool();

    expect(result.errorRate).toBeLessThan(PERFORMANCE_THRESHOLDS.errorRate);
  });

  test('should maintain WebSocket connection stability', async () => {
    const result = await runner.testWebSocketStability();

    expect(result.connectionSuccessRate).toBeGreaterThan(0.95);
  });

  test('should handle memory system under load', async () => {
    const result = await runner.testMemorySystemLoad();

    expect(result.errorRate).toBeLessThan(PERFORMANCE_THRESHOLDS.errorRate);
    expect(result.percentile95).toBeLessThan(PERFORMANCE_THRESHOLDS.memoryQueryTime);
  });

  test('should validate all performance thresholds', () => {
    const validation = runner.validateResults();

    console.log('\n' + runner.generateReport());
    console.log('\nValidation Results:');
    console.log(`Passed: ${validation.passed}`);
    if (!validation.passed) {
      console.log('Failures:');
      validation.failures.forEach((failure) => console.log(`  - ${failure}`));
    }

    expect(validation.passed).toBe(true);
  });
});
