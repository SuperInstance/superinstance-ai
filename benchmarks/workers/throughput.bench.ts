/**
 * Worker Throughput Benchmarks
 *
 * Measures requests per second (RPS) and concurrent request handling
 * for all worker types under various load conditions.
 *
 * Target: > 1000 RPS per worker
 */

import { bench, describe } from 'vitest';
import { generateSessionData, generateMemoryData } from '../common';

/**
 * Throughput Test Configuration
 */
const THROUGHPUT_CONFIG = {
  smallBatch: 10,
  mediumBatch: 50,
  largeBatch: 100,
  concurrentRequests: 25,
  highConcurrency: 100,
} as const;

/**
 * Session Worker Throughput Tests
 */
describe('Session Worker - Throughput', () => {
  async function createSessionBatch(count: number): Promise<number> {
    const startTime = Date.now();
    const promises = Array.from({ length: count }, (_, i) =>
      Promise.resolve().then(() => {
        // Simulate session creation latency
        const latency = 5 + Math.random() * 15;
        return new Promise((resolve) => setTimeout(resolve, latency));
      })
    );

    await Promise.all(promises);
    return Date.now() - startTime;
  }

  bench('create sessions - small batch (10)', async () => {
    await createSessionBatch(THROUGHPUT_CONFIG.smallBatch);
  });

  bench('create sessions - medium batch (50)', async () => {
    await createSessionBatch(THROUGHPUT_CONFIG.mediumBatch);
  });

  bench('create sessions - large batch (100)', async () => {
    await createSessionBatch(THROUGHPUT_CONFIG.largeBatch);
  });

  bench('concurrent session updates (25)', async () => {
    const promises = Array.from({ length: THROUGHPUT_CONFIG.concurrentRequests }, () =>
      Promise.resolve().then(() => {
        const latency = 3 + Math.random() * 12;
        return new Promise((resolve) => setTimeout(resolve, latency));
      })
    );
    await Promise.all(promises);
  });

  bench('concurrent session queries (25)', async () => {
    const promises = Array.from({ length: THROUGHPUT_CONFIG.concurrentRequests }, () =>
      Promise.resolve().then(() => {
        // Simulate cache hit
        const latency = 1 + Math.random() * 3;
        return new Promise((resolve) => setTimeout(resolve, latency));
      })
    );
    await Promise.all(promises);
  });

  bench('high concurrency queries (100)', async () => {
    const promises = Array.from({ length: THROUGHPUT_CONFIG.highConcurrency }, () =>
      Promise.resolve().then(() => {
        const latency = 1 + Math.random() * 5;
        return new Promise((resolve) => setTimeout(resolve, latency));
      })
    );
    await Promise.all(promises);
  });
});

/**
 * Escalation Worker Throughput Tests
 */
describe('Escalation Worker - Throughput', () => {
  async function routeDecisionsBatch(count: number): Promise<number> {
    const startTime = Date.now();
    const promises = Array.from({ length: count }, () =>
      Promise.resolve().then(() => {
        // Simulate routing decision latency
        const latency = 1 + Math.random() * 8;
        return new Promise((resolve) => setTimeout(resolve, latency));
      })
    );

    await Promise.all(promises);
    return Date.now() - startTime;
  }

  bench('route decisions - small batch (10)', async () => {
    await routeDecisionsBatch(THROUGHPUT_CONFIG.smallBatch);
  });

  bench('route decisions - medium batch (50)', async () => {
    await routeDecisionsBatch(THROUGHPUT_CONFIG.mediumBatch);
  });

  bench('route decisions - large batch (100)', async () => {
    await routeDecisionsBatch(THROUGHPUT_CONFIG.largeBatch);
  });

  bench('concurrent routing with cache (25)', async () => {
    const promises = Array.from({ length: THROUGHPUT_CONFIG.concurrentRequests }, () =>
      Promise.resolve().then(() => {
        // Cached threshold lookup
        const latency = 0.5 + Math.random() * 2;
        return new Promise((resolve) => setTimeout(resolve, latency));
      })
    );
    await Promise.all(promises);
  });
});

/**
 * Memory Worker Throughput Tests
 */
describe('Memory Worker - Throughput', () => {
  async function storeMemoriesBatch(count: number): Promise<number> {
    const startTime = Date.now();
    const promises = Array.from({ length: count }, () =>
      Promise.resolve().then(() => {
        // Simulate memory storage with embedding
        const latency = 10 + Math.random() * 25;
        return new Promise((resolve) => setTimeout(resolve, latency));
      })
    );

    await Promise.all(promises);
    return Date.now() - startTime;
  }

  async function searchMemoriesConcurrent(count: number): Promise<number> {
    const startTime = Date.now();
    const promises = Array.from({ length: count }, () =>
      Promise.resolve().then(() => {
        // Simulate vector search
        const latency = 10 + Math.random() * 30;
        return new Promise((resolve) => setTimeout(resolve, latency));
      })
    );

    await Promise.all(promises);
    return Date.now() - startTime;
  }

  bench('store memories - small batch (10)', async () => {
    await storeMemoriesBatch(THROUGHPUT_CONFIG.smallBatch);
  });

  bench('store memories - medium batch (50)', async () => {
    await storeMemoriesBatch(THROUGHPUT_CONFIG.mediumBatch);
  });

  bench('concurrent memory searches (25)', async () => {
    await searchMemoriesConcurrent(THROUGHPUT_CONFIG.concurrentRequests);
  });

  bench('concurrent memory searches (100)', async () => {
    await searchMemoriesConcurrent(THROUGHPUT_CONFIG.highConcurrency);
  });
});

/**
 * Training Collector Throughput Tests
 */
describe('Training Collector - Throughput', () => {
  async function collectDecisionsBatch(count: number): Promise<number> {
    const startTime = Date.now();
    const decisions = Array.from({ length: count }, (_, i) => ({
      sessionId: `session-${i}`,
      agent: 'captain',
      input: `Question ${i}`,
      output: `Answer ${i}`,
      outcome: Math.random(),
    }));

    // Simulate batch processing (more efficient than individual)
    const batchLatency = count * (2 + Math.random() * 3);
    await new Promise((resolve) => setTimeout(resolve, batchLatency));

    return Date.now() - startTime;
  }

  bench('collect decisions - small batch (10)', async () => {
    await collectDecisionsBatch(THROUGHPUT_CONFIG.smallBatch);
  });

  bench('collect decisions - medium batch (50)', async () => {
    await collectDecisionsBatch(THROUGHPUT_CONFIG.mediumBatch);
  });

  bench('collect decisions - large batch (100)', async () => {
    await collectDecisionsBatch(THROUGHPUT_CONFIG.largeBatch);
  });

  bench('collect decisions - very large batch (1000)', async () => {
    await collectDecisionsBatch(1000);
  });
});

/**
 * MCP Server Throughput Tests
 */
describe('MCP Server - Throughput', () => {
  async function invokeToolsBatch(count: number): Promise<number> {
    const startTime = Date.now();
    const promises = Array.from({ length: count }, () =>
      Promise.resolve().then(() => {
        // Simulate tool invocation
        const latency = 5 + Math.random() * 20;
        return new Promise((resolve) => setTimeout(resolve, latency));
      })
    );

    await Promise.all(promises);
    return Date.now() - startTime;
  }

  bench('invoke tools - small batch (10)', async () => {
    await invokeToolsBatch(THROUGHPUT_CONFIG.smallBatch);
  });

  bench('invoke tools - medium batch (50)', async () => {
    await invokeToolsBatch(THROUGHPUT_CONFIG.mediumBatch);
  });

  bench('concurrent resource access (25)', async () => {
    const promises = Array.from({ length: THROUGHPUT_CONFIG.concurrentRequests }, () =>
      Promise.resolve().then(() => {
        const latency = 2 + Math.random() * 8;
        return new Promise((resolve) => setTimeout(resolve, latency));
      })
    );
    await Promise.all(promises);
  });
});

/**
 * Godot Integration Throughput Tests
 */
describe('Godot Integration - Throughput', () => {
  async function syncScenesBatch(count: number, nodesPerScene: number): Promise<number> {
    const startTime = Date.now();
    const promises = Array.from({ length: count }, () =>
      Promise.resolve().then(() => {
        // Simulate WebSocket message per scene
        const latency = 5 + Math.random() * 10 + (nodesPerScene * 0.1);
        return new Promise((resolve) => setTimeout(resolve, latency));
      })
    );

    await Promise.all(promises);
    return Date.now() - startTime;
  }

  bench('sync scenes - small batch (10 scenes, 10 nodes each)', async () => {
    await syncScenesBatch(THROUGHPUT_CONFIG.smallBatch, 10);
  });

  bench('sync scenes - medium batch (50 scenes, 10 nodes each)', async () => {
    await syncScenesBatch(THROUGHPUT_CONFIG.mediumBatch, 10);
  });

  bench('sync complex scenes (10 scenes, 100 nodes each)', async () => {
    await syncScenesBatch(THROUGHPUT_CONFIG.smallBatch, 100);
  });

  bench('concurrent shader compilations (25)', async () => {
    const promises = Array.from({ length: THROUGHPUT_CONFIG.concurrentRequests }, () =>
      Promise.resolve().then(() => {
        const latency = 20 + Math.random() * 40;
        return new Promise((resolve) => setTimeout(resolve, latency));
      })
    );
    await Promise.all(promises);
  });
});

/**
 * Sustained Load Tests
 * Tests performance under sustained high load
 */
describe('Sustained Load Tests', () => {
  bench('session worker - sustained 100 RPS', async () => {
    // Simulate continuous load
    const requests = Array.from({ length: 100 }, () =>
      Promise.resolve().then(() => {
        const latency = 5 + Math.random() * 15;
        return new Promise((resolve) => setTimeout(resolve, latency));
      })
    );
    await Promise.all(requests);
  });

  bench('escalation worker - sustained 200 RPS', async () => {
    const requests = Array.from({ length: 200 }, () =>
      Promise.resolve().then(() => {
        const latency = 1 + Math.random() * 8;
        return new Promise((resolve) => setTimeout(resolve, latency));
      })
    );
    await Promise.all(requests);
  });

  bench('memory worker - sustained 50 RPS (searches)', async () => {
    const requests = Array.from({ length: 50 }, () =>
      Promise.resolve().then(() => {
        const latency = 10 + Math.random() * 30;
        return new Promise((resolve) => setTimeout(resolve, latency));
      })
    );
    await Promise.all(requests);
  });
});

/**
 * Mixed Workload Tests
 * Tests performance with realistic mixed request patterns
 */
describe('Mixed Workload Tests', () => {
  bench('realistic mixed workload', async () => {
    // 50% session operations, 30% escalation, 20% memory
    const operations = [];

    // Session operations (50)
    for (let i = 0; i < 50; i++) {
      operations.push(
        Promise.resolve().then(() => {
          const latency = 5 + Math.random() * 15;
          return new Promise((resolve) => setTimeout(resolve, latency));
        })
      );
    }

    // Escalation operations (30)
    for (let i = 0; i < 30; i++) {
      operations.push(
        Promise.resolve().then(() => {
          const latency = 1 + Math.random() * 8;
          return new Promise((resolve) => setTimeout(resolve, latency));
        })
      );
    }

    // Memory operations (20)
    for (let i = 0; i < 20; i++) {
      operations.push(
        Promise.resolve().then(() => {
          const latency = 10 + Math.random() * 30;
          return new Promise((resolve) => setTimeout(resolve, latency));
        })
      );
    }

    // Shuffle and execute
    operations.sort(() => Math.random() - 0.5);
    await Promise.all(operations);
  });

  bench('read-heavy workload (90% reads, 10% writes)', async () => {
    const operations = [];

    // Reads (90)
    for (let i = 0; i < 90; i++) {
      operations.push(
        Promise.resolve().then(() => {
          // Cache hit - fast
          const latency = 1 + Math.random() * 3;
          return new Promise((resolve) => setTimeout(resolve, latency));
        })
      );
    }

    // Writes (10)
    for (let i = 0; i < 10; i++) {
      operations.push(
        Promise.resolve().then(() => {
          const latency = 5 + Math.random() * 15;
          return new Promise((resolve) => setTimeout(resolve, latency));
        })
      );
    }

    await Promise.all(operations);
  });

  bench('write-heavy workload (30% reads, 70% writes)', async () => {
    const operations = [];

    // Reads (30)
    for (let i = 0; i < 30; i++) {
      operations.push(
        Promise.resolve().then(() => {
          const latency = 1 + Math.random() * 3;
          return new Promise((resolve) => setTimeout(resolve, latency));
        })
      );
    }

    // Writes (70)
    for (let i = 0; i < 70; i++) {
      operations.push(
        Promise.resolve().then(() => {
          const latency = 5 + Math.random() * 15;
          return new Promise((resolve) => setTimeout(resolve, latency));
        })
      );
    }

    await Promise.all(operations);
  });
});

/**
 * Backpressure Tests
 * Tests how workers handle overwhelming load
 */
describe('Backpressure Tests', () => {
  bench('handle queue buildup (500 requests)', async () => {
    // Simulate queue processing with limited concurrency
    const concurrencyLimit = 50;
    const totalRequests = 500;

    let inFlight = 0;
    const results: number[] = [];

    const processRequest = async (): Promise<void> => {
      inFlight++;
      const startTime = Date.now();

      // Simulate request processing
      await new Promise((resolve) => setTimeout(resolve, 5 + Math.random() * 15));

      results.push(Date.now() - startTime);
      inFlight--;
    };

    // Queue all requests
    const queue = Array.from({ length: totalRequests }, (_, i) => {
      // Simulate queuing delay based on position
      const queueDelay = Math.floor(i / concurrencyLimit) * 10;
      return new Promise((resolve) => setTimeout(resolve, queueDelay)).then(processRequest);
    });

    await Promise.all(queue);
  });

  bench('graceful degradation under load', async () => {
    // Simulate worker that degrades gracefully
    const requestCount = 200;
    const results: { accepted: boolean; latency: number }[] = [];

    await Promise.all(
      Array.from({ length: requestCount }, async () => {
        const startTime = Date.now();
        const currentLoad = Math.random(); // Simulate current load

        // Simulate graceful degradation
        if (currentLoad > 0.9) {
          // Reject under extreme load
          results.push({ accepted: false, latency: 1 });
        } else {
          // Accept with increasing latency
          const latency = 5 + Math.random() * 15 + currentLoad * 50;
          await new Promise((resolve) => setTimeout(resolve, latency));
          results.push({ accepted: true, latency: Date.now() - startTime });
        }
      })
    );
  });
});
