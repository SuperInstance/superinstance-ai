/**
 * Chaos Engineering and Resilience Testing Suite
 *
 * This test suite validates the system's resilience under failure conditions
 * by simulating various failure scenarios and measuring recovery capabilities.
 *
 * Test Scenarios:
 * 1. Worker process failures
 * 2. Network partition and latency
 * 3. Database connection failures
 * 4. API rate limiting
 * 5. Memory exhaustion
 * 6. CPU overload
 * 7. Disk I/O failures
 * 8. Dependency service failures
 * 9. Concurrent modification conflicts
 * 10. Graceful degradation
 */

import { describe, test, expect, beforeAll, afterAll, beforeEach } from 'vitest';
import { performance } from 'perf_hooks';
import * as http from 'http';
import * as https from 'https';

// Chaos configuration
const CHAOS_CONFIG = {
  failureInjectionRate: 0.1, // 10% failure rate
  networkLatencyMs: 5000,
  networkPartitionDurationMs: 10000,
  cpuOverloadDurationMs: 30000,
  memoryExhaustionThreshold: 0.95, // 95% memory usage
  maxRetryAttempts: 3,
  circuitBreakerThreshold: 5, // 5 consecutive failures
  recoveryTimeoutMs: 60000, // 1 minute recovery timeout
};

interface ChaosTestResult {
  scenario: string;
  injected: boolean;
  recovered: boolean;
  recoveryTime: number;
  errorsDuringChaos: number;
  requestsDuringChaos: number;
  successRateDuringChaos: number;
  degradationLevel: 'none' | 'partial' | 'full';
  gracefulShutdown: boolean;
  dataLoss: boolean;
  consistencyViolation: boolean;
}

class ChaosEngine {
  private activeChaos: Set<string> = new Set();
  private metrics: Map<string, any> = new Map();

  /**
   * Inject network latency
   */
  async injectNetworkLatency(latencyMs: number) {
    console.log(`Injecting ${latencyMs}ms network latency`);

    this.activeChaos.add('network-latency');
    this.metrics.set('network-latency-start', Date.now());

    // Simulate network latency by delaying requests
    const originalFetch = global.fetch;
    global.fetch = async (...args) => {
      await this.delay(latencyMs);
      return originalFetch(...args);
    };
  }

  /**
   * Inject network partition
   */
  async injectNetworkPartition(durationMs: number) {
    console.log(`Injecting network partition for ${durationMs}ms`);

    this.activeChaos.add('network-partition');
    this.metrics.set('network-partition-start', Date.now());

    // Simulate network partition by failing requests
    const originalFetch = global.fetch;
    global.fetch = async (...args) => {
      throw new Error('Network partition simulated');
    };

    // Restore after duration
    setTimeout(() => {
      this.healNetworkPartition(originalFetch);
    }, durationMs);
  }

  /**
   * Heal network partition
   */
  private async healNetworkPartition(originalFetch: any) {
    console.log('Healing network partition');
    global.fetch = originalFetch;
    this.activeChaos.delete('network-partition');
    this.metrics.set('network-partition-end', Date.now());
  }

  /**
   * Inject worker failure
   */
  async injectWorkerFailure(workerName: string) {
    console.log(`Injecting worker failure: ${workerName}`);

    this.activeChaos.add(`worker-failure-${workerName}`);

    // Simulate worker failure
    await fetch(`http://localhost:3000/api/workers/${workerName}/kill`, {
      method: 'POST',
    });
  }

  /**
   * Inject database connection failure
   */
  async injectDatabaseFailure() {
    console.log('Injecting database connection failure');

    this.activeChaos.add('database-failure');
    this.metrics.set('database-failure-start', Date.now());

    // Block database connections
    await fetch('http://localhost:3000/api/database/simulate-failure', {
      method: 'POST',
      body: JSON.stringify({ type: 'connection-refused' }),
    });
  }

  /**
   * Inject API rate limiting
   */
  async injectRateLimit(requestsPerMinute: number) {
    console.log(`Injecting rate limit: ${requestsPerMinute} requests/minute`);

    this.activeChaos.add('rate-limit');
    this.metrics.set('rate-limit', requestsPerMinute);

    await fetch('http://localhost:3000/api/rate-limit/set', {
      method: 'POST',
      body: JSON.stringify({ requestsPerMinute }),
    });
  }

  /**
   * Inject memory exhaustion
   */
  async injectMemoryExhaustion() {
    console.log('Injecting memory exhaustion');

    this.activeChaos.add('memory-exhaustion');
    this.metrics.set('memory-exhaustion-start', Date.now());

    // Allocate memory to simulate exhaustion
    const memoryHog = [];
    const chunkSize = 1024 * 1024; // 1MB chunks

    try {
      while (process.memoryUsage().heapUsed / process.memoryUsage().heapTotal < CHAOS_CONFIG.memoryExhaustionThreshold) {
        memoryHog.push(new Buffer(chunkSize));
      }
    } catch (error) {
      console.log('Memory exhaustion reached');
    }

    this.metrics.set('memory-hog', memoryHog);
  }

  /**
   * Inject CPU overload
   */
  async injectCPUOverload(durationMs: number) {
    console.log(`Injecting CPU overload for ${durationMs}ms`);

    this.activeChaos.add('cpu-overload');
    this.metrics.set('cpu-overload-start', Date.now());

    const startTime = Date.now();
    while (Date.now() - startTime < durationMs) {
      // CPU-intensive computation
      Math.sqrt(Math.random() * 1000000);
    }

    this.activeChaos.delete('cpu-overload');
    this.metrics.set('cpu-overload-end', Date.now());
  }

  /**
   * Inject disk I/O failure
   */
  async injectDiskIOFailure() {
    console.log('Injecting disk I/O failure');

    this.activeChaos.add('disk-io-failure');
    this.metrics.set('disk-io-failure-start', Date.now());

    await fetch('http://localhost:3000/api/disk/simulate-failure', {
      method: 'POST',
      body: JSON.stringify({ type: 'no-space-left' }),
    });
  }

  /**
   * Inject dependency service failure
   */
  async injectDependencyFailure(serviceName: string) {
    console.log(`Injecting dependency failure: ${serviceName}`);

    this.activeChaos.add(`dependency-failure-${serviceName}`);

    await fetch(`http://localhost:3000/api/services/${serviceName}/kill`, {
      method: 'POST',
    });
  }

  /**
   * Recover from all chaos scenarios
   */
  async recoverFromChaos() {
    console.log('Recovering from all chaos scenarios');

    // Clear all active chaos
    this.activeChaos.clear();

    // Restore all services
    await fetch('http://localhost:3000/api/chaos/recover', {
      method: 'POST',
    });

    // Release memory hog
    const memoryHog = this.metrics.get('memory-hog');
    if (memoryHog) {
      memoryHog.length = 0;
      this.metrics.delete('memory-hog');
    }

    // Reset fetch
    global.fetch = require('node-fetch');
  }

  /**
   * Check system health during chaos
   */
  async checkHealth(): Promise<{
    healthy: boolean;
    degraded: boolean;
    down: boolean;
    metrics: any;
  }> {
    try {
      const response = await fetch('http://localhost:3000/api/health', {
        timeout: 5000,
      });

      const health = await response.json();

      return {
        healthy: health.status === 'healthy',
        degraded: health.status === 'degraded',
        down: health.status === 'down',
        metrics: health.metrics,
      };
    } catch (error) {
      return {
        healthy: false,
        degraded: false,
        down: true,
        metrics: null,
      };
    }
  }

  /**
   * Measure system resilience
   */
  async measureResilience(
    chaosFunction: () => Promise<void>,
    testFunction: () => Promise<void>
  ): Promise<ChaosTestResult> {
    const scenario = chaosFunction.name;
    const result: ChaosTestResult = {
      scenario,
      injected: false,
      recovered: false,
      recoveryTime: 0,
      errorsDuringChaos: 0,
      requestsDuringChaos: 0,
      successRateDuringChaos: 0,
      degradationLevel: 'none',
      gracefulShutdown: false,
      dataLoss: false,
      consistencyViolation: false,
    };

    try {
      // Inject chaos
      result.injected = true;
      const injectionStart = performance.now();
      await chaosFunction();

      // Measure system during chaos
      const healthBefore = await this.checkHealth();

      // Run test function during chaos
      const testStart = performance.now();
      let successCount = 0;
      let failureCount = 0;

      for (let i = 0; i < 100; i++) {
        try {
          await testFunction();
          successCount++;
        } catch (error) {
          failureCount++;
        }
        result.requestsDuringChaos++;
      }

      const healthDuring = await this.checkHealth();

      result.errorsDuringChaos = failureCount;
      result.successRateDuringChaos = successCount / result.requestsDuringChaos;

      // Determine degradation level
      if (result.successRateDuringChaos < 0.5) {
        result.degradationLevel = 'full';
      } else if (result.successRateDuringChaos < 0.9) {
        result.degradationLevel = 'partial';
      }

      // Recover from chaos
      await this.recoverFromChaos();
      const recoveryStart = performance.now();

      // Wait for system to recover
      let recovered = false;
      let attempts = 0;
      while (!recovered && attempts < 10) {
        await this.delay(5000);
        const healthAfter = await this.checkHealth();
        if (healthAfter.healthy) {
          recovered = true;
          result.recovered = true;
          result.recoveryTime = performance.now() - recoveryStart;
        }
        attempts++;
      }

      // Check for data loss and consistency violations
      const dataCheck = await this.checkDataConsistency();
      result.dataLoss = dataCheck.dataLoss;
      result.consistencyViolation = dataCheck.consistencyViolation;

    } catch (error) {
      console.error(`Chaos test failed: ${error.message}`);
      result.recovered = false;
    }

    return result;
  }

  /**
   * Check data consistency after chaos
   */
  async checkDataConsistency(): Promise<{
    dataLoss: boolean;
    consistencyViolation: boolean;
  }> {
    try {
      const response = await fetch('http://localhost:3000/api/consistency/check', {
        method: 'POST',
      });

      const result = await response.json();

      return {
        dataLoss: result.dataLoss || false,
        consistencyViolation: result.consistencyViolation || false,
      };
    } catch (error) {
      return {
        dataLoss: true,
        consistencyViolation: true,
      };
    }
  }

  private delay(ms: number) {
    return new Promise((resolve) => setTimeout(resolve, ms));
  }
}

// Test suite
describe('Chaos Engineering Suite', () => {
  let engine: ChaosEngine;

  beforeAll(() => {
    engine = new ChaosEngine();
  });

  afterAll(async () => {
    await engine.recoverFromChaos();
  });

  test('should recover from network latency', async () => {
    const result = await engine.measureResilience(
      () => engine.injectNetworkLatency(CHAOS_CONFIG.networkLatencyMs),
      async () => {
        const response = await fetch('http://localhost:3000/api/test');
        if (!response.ok) throw new Error('Request failed');
      }
    );

    expect(result.injected).toBe(true);
    expect(result.recovered).toBe(true);
    expect(result.recoveryTime).toBeLessThan(CHAOS_CONFIG.recoveryTimeoutMs);
    expect(result.dataLoss).toBe(false);
    expect(result.consistencyViolation).toBe(false);
  });

  test('should recover from network partition', async () => {
    const result = await engine.measureResilience(
      () =>
        engine.injectNetworkPartition(CHAOS_CONFIG.networkPartitionDurationMs),
      async () => {
        const response = await fetch('http://localhost:3000/api/test');
        if (!response.ok) throw new Error('Request failed');
      }
    );

    expect(result.injected).toBe(true);
    expect(result.recovered).toBe(true);
    expect(result.degradationLevel).toBe('full');
  });

  test('should recover from worker failure', async () => {
    const result = await engine.measureResilience(
      () => engine.injectWorkerFailure('memory-worker'),
      async () => {
        const response = await fetch(
          'http://localhost:3000/api/memory/query'
        );
        if (!response.ok) throw new Error('Request failed');
      }
    );

    expect(result.injected).toBe(true);
    expect(result.recovered).toBe(true);
    expect(result.degradationLevel).not.toBe('full');
  });

  test('should recover from database failure', async () => {
    const result = await engine.measureResilience(
      () => engine.injectDatabaseFailure(),
      async () => {
        const response = await fetch('http://localhost:3000/api/db-query');
        if (!response.ok) throw new Error('Request failed');
      }
    );

    expect(result.injected).toBe(true);
    expect(result.recovered).toBe(true);
    expect(result.dataLoss).toBe(false);
  });

  test('should recover from rate limiting', async () => {
    const result = await engine.measureResilience(
      () => engine.injectRateLimit(10),
      async () => {
        const response = await fetch('http://localhost:3000/api/test');
        if (!response.ok) throw new Error('Request failed');
      }
    );

    expect(result.injected).toBe(true);
    expect(result.recovered).toBe(true);
    expect(result.degradationLevel).toBe('partial');
  });

  test('should recover from dependency service failure', async () => {
    const result = await engine.measureResilience(
      () => engine.injectDependencyFailure('asset-generator'),
      async () => {
        const response = await fetch(
          'http://localhost:3000/api/asset-generate'
        );
        if (!response.ok) throw new Error('Request failed');
      }
    );

    expect(result.injected).toBe(true);
    expect(result.recovered).toBe(true);
  });

  test('should maintain data consistency during chaos', async () => {
    // Write data before chaos
    await fetch('http://localhost:3000/api/test-data', {
      method: 'POST',
      body: JSON.stringify({ key: 'test', value: 'chaos-test' }),
    });

    // Inject chaos
    await engine.injectNetworkPartition(5000);

    // Try to read data during chaos
    const readResponse = await fetch('http://localhost:3000/api/test-data');

    // Recover
    await engine.recoverFromChaos();

    // Verify data after recovery
    const verifyResponse = await fetch('http://localhost:3000/api/test-data');
    const data = await verifyResponse.json();

    expect(data.key).toBe('test');
    expect(data.value).toBe('chaos-test');
  });

  test('should gracefully degrade under load', async () => {
    const result = await engine.measureResilience(
      () => engine.injectCPUOverload(CHAOS_CONFIG.cpuOverloadDurationMs),
      async () => {
        const response = await fetch('http://localhost:3000/api/test');
        if (!response.ok) throw new Error('Request failed');
      }
    );

    expect(result.injected).toBe(true);
    expect(result.recovered).toBe(true);
    expect(result.degradationLevel).toBe('partial');
  });

  test('should handle cascading failures', async () => {
    // Inject multiple failures
    await engine.injectWorkerFailure('memory-worker');
    await engine.injectDatabaseFailure();
    await engine.injectRateLimit(5);

    // Try to recover
    await engine.recoverFromChaos();

    // Check health
    const health = await engine.checkHealth();

    expect(health.down).toBe(false);
    expect(health.healthy || health.degraded).toBe(true);
  });

  test('should preserve circuit breaker state', async () => {
    // Trigger circuit breaker
    for (let i = 0; i < CHAOS_CONFIG.circuitBreakerThreshold; i++) {
      try {
        await fetch('http://localhost:3000/api/failing-service');
      } catch (error) {
        // Expected to fail
      }
    }

    // Circuit should be open
    const circuitState = await fetch(
      'http://localhost:3000/api/circuit-breaker/state'
    );
    const state = await circuitState.json();

    expect(state.open).toBe(true);

    // Wait for circuit to half-open
    await engine.delay(30000);

    // Verify circuit can close
    const response = await fetch('http://localhost:3000/api/failing-service');
    expect(response.status).not.toBe(503);
  });
});
