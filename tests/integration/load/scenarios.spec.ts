/**
 * Load Testing Scenarios
 *
 * Simulates high-load scenarios to test platform resilience and performance
 * under stress. These tests are meant to be run separately from the main
 * test suite as they can be resource-intensive.
 *
 * Run with: pnpm test:load
 */

import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { generateStudentId } from '../helpers/fixtures';
import {
  MockWorkerFactory,
  MockSessionWorker,
  MockMemoryWorker,
  MockEscalationWorker,
  MockAgentWorker,
} from '../helpers/worker-mock';

// ============================================================================
// Test Configuration
// ============================================================================

const LOAD_CONFIG = {
  concurrentUsers: 100,
  requestsPerUser: 10,
  maxDuration: 30000, // 30 seconds
  acceptableP95Latency: 500, // ms
  acceptableErrorRate: 0.01, // 1%
};

// ============================================================================
// Test Setup
// ============================================================================

let workerFactory: MockWorkerFactory;

beforeAll(() => {
  workerFactory = new MockWorkerFactory();
  workerFactory.register('session', new MockSessionWorker());
  workerFactory.register('memory', new MockMemoryWorker());
  workerFactory.register('escalation', new MockEscalationWorker());
  workerFactory.register('agent', new MockAgentWorker());
});

// ============================================================================
// Load Test Scenarios
// ============================================================================

describe('Load Test: Session Creation', () => {
  it('should handle concurrent session creation', async () => {
    const operations = [];

    for (let i = 0; i < LOAD_CONFIG.concurrentUsers; i++) {
      operations.push(
        workerFactory.call('session', {
          method: 'create',
          params: {
            student_id: generateStudentId(),
            topic: `Load test session ${i}`,
          },
        })
      );
    }

    const start = performance.now();
    const results = await Promise.all(operations);
    const duration = performance.now() - start;

    const successCount = results.filter(r => r.success).length;
    const errorRate = (results.length - successCount) / results.length;

    expect(successCount).toBe(results.length);
    expect(errorRate).toBeLessThan(LOAD_CONFIG.acceptableErrorRate);
    expect(duration).toBeLessThan(LOAD_CONFIG.maxDuration);
  });

  it('should handle session updates under load', async () => {
    // Create sessions first
    const sessionIds: string[] = [];

    for (let i = 0; i < 50; i++) {
      const response = await workerFactory.call('session', {
        method: 'create',
        params: { student_id: generateStudentId() },
      });
      sessionIds.push(response.data.id);
    }

    // Update all sessions concurrently
    const operations = sessionIds.map(sessionId =>
      workerFactory.call('session', {
        method: 'update',
        params: {
          session_id: sessionId,
          phase: 'learning',
          attempts: Math.floor(Math.random() * 10),
        },
      })
    );

    const start = performance.now();
    const results = await Promise.all(operations);
    const duration = performance.now() - start;

    const successCount = results.filter(r => r.success).length;
    expect(successCount).toBe(results.length);
    expect(duration).toBeLessThan(LOAD_CONFIG.maxDuration);
  });
});

describe('Load Test: Memory Operations', () => {
  it('should handle concurrent memory storage', async () => {
    const operations = [];

    for (let i = 0; i < LOAD_CONFIG.concurrentUsers; i++) {
      operations.push(
        workerFactory.call('memory', {
          method: 'store',
          params: {
            student_id: generateStudentId(),
            content: `Load test memory ${i}`,
            type: 'episodic',
            topic: 'load-testing',
          },
        })
      );
    }

    const start = performance.now();
    const results = await Promise.all(operations);
    const duration = performance.now() - start;

    expect(results.every(r => r.success)).toBe(true);
    expect(duration).toBeLessThan(LOAD_CONFIG.maxDuration);
  });

  it('should handle concurrent memory retrieval', async () => {
    const studentId = generateStudentId();

    // Seed memories
    for (let i = 0; i < 50; i++) {
      await workerFactory.call('memory', {
        method: 'store',
        params: {
          student_id: studentId,
          content: `Memory ${i}`,
          type: 'episodic',
        },
      });
    }

    // Concurrent retrievals
    const operations = [];

    for (let i = 0; i < LOAD_CONFIG.concurrentUsers; i++) {
      operations.push(
        workerFactory.call('memory', {
          method: 'retrieve',
          params: {
            student_id: studentId,
            limit: 20,
          },
        })
      );
    }

    const start = performance.now();
    const results = await Promise.all(operations);
    const duration = performance.now() - start;

    expect(results.every(r => r.success)).toBe(true);
    expect(duration).toBeLessThan(LOAD_CONFIG.maxDuration);
  });
});

describe('Load Test: Escalation Routing', () => {
  it('should handle rapid escalation decisions', async () => {
    const operations = [];

    for (let i = 0; i < LOAD_CONFIG.concurrentUsers * 2; i++) {
      operations.push(
        workerFactory.call('escalation', {
          method: 'route',
          params: {
            context: {
              stakes: Math.random(),
              similar_decisions_count: Math.floor(Math.random() * 20),
            },
          },
        })
      );
    }

    const start = performance.now();
    const results = await Promise.all(operations);
    const duration = performance.now() - start;

    expect(results.every(r => r.success)).toBe(true);
    expect(duration).toBeLessThan(LOAD_CONFIG.maxDuration);

    // Calculate P95 latency
    const latencies = results.map((r: any) => r.meta?.durationMs || 0);
    latencies.sort((a, b) => a - b);
    const p95Index = Math.floor(latencies.length * 0.95);
    const p95Latency = latencies[p95Index];

    expect(p95Latency).toBeLessThan(LOAD_CONFIG.acceptableP95Latency);
  });
});

describe('Load Test: Agent Chat', () => {
  it('should handle concurrent agent conversations', async () => {
    const operations = [];

    for (let i = 0; i < LOAD_CONFIG.concurrentUsers; i++) {
      operations.push(
        workerFactory.call('agent', {
          method: 'chat',
          params: {
            message: `Load test message ${i}`,
            agent: i % 2 === 0 ? 'director' : 'captain',
          },
        })
      );
    }

    const start = performance.now();
    const results = await Promise.all(operations);
    const duration = performance.now() - start;

    expect(results.every(r => r.success)).toBe(true);
    expect(duration).toBeLessThan(LOAD_CONFIG.maxDuration);
  });

  it('should handle multi-turn conversations under load', async () => {
    const conversationCount = 20;
    const turnsPerConversation = 5;
    const operations = [];

    for (let i = 0; i < conversationCount; i++) {
      for (let turn = 0; turn < turnsPerConversation; turn++) {
        operations.push(
          workerFactory.call('agent', {
            method: 'chat',
            params: {
              message: `Conversation ${i}, turn ${turn}`,
              agent: 'director',
            },
          })
        );
      }
    }

    const start = performance.now();
    const results = await Promise.all(operations);
    const duration = performance.now() - start;

    expect(results.length).toBe(conversationCount * turnsPerConversation);
    expect(results.every(r => r.success)).toBe(true);
  });
});

describe('Load Test: Mixed Workload', () => {
  it('should handle realistic mixed traffic pattern', async () => {
    const operations = [];

    // Simulate realistic traffic distribution:
    // - 40% session operations
    // - 30% memory operations
    // - 15% escalation operations
    // - 10% agent operations
    // - 5% other operations

    for (let i = 0; i < LOAD_CONFIG.concurrentUsers; i++) {
      const rand = Math.random();

      if (rand < 0.4) {
        // Session operations
        operations.push(
          workerFactory.call('session', {
            method: i % 3 === 0 ? 'create' : 'update',
            params: {
              student_id: generateStudentId(),
              topic: `Mixed load ${i}`,
            },
          })
        );
      } else if (rand < 0.7) {
        // Memory operations
        operations.push(
          workerFactory.call('memory', {
            method: i % 2 === 0 ? 'store' : 'retrieve',
            params: i % 2 === 0
              ? {
                  student_id: generateStudentId(),
                  content: `Memory ${i}`,
                  type: 'episodic',
                }
              : {
                  student_id: generateStudentId(),
                  limit: 10,
                },
          })
        );
      } else if (rand < 0.85) {
        // Escalation operations
        operations.push(
          workerFactory.call('escalation', {
            method: 'route',
            params: {
              context: {
                stakes: Math.random(),
                similar_decisions_count: Math.floor(Math.random() * 10),
              },
            },
          })
        );
      } else {
        // Agent operations
        operations.push(
          workerFactory.call('agent', {
            method: 'chat',
            params: {
              message: `Message ${i}`,
              agent: 'director',
            },
          })
        );
      }
    }

    const start = performance.now();
    const results = await Promise.all(operations);
    const duration = performance.now() - start;

    const successCount = results.filter(r => r.success).length;
    const errorRate = (results.length - successCount) / results.length;

    expect(errorRate).toBeLessThan(LOAD_CONFIG.acceptableErrorRate);
    expect(duration).toBeLessThan(LOAD_CONFIG.maxDuration);
  });
});

describe('Load Test: Sustained Load', () => {
  it('should handle sustained request rate over time', async () => {
    const batchSize = 20;
    const batchCount = 10;
    const delayBetweenBatches = 100; // ms

    let totalOperations = 0;
    let totalErrors = 0;

    for (let batch = 0; batch < batchCount; batch++) {
      const operations = [];

      for (let i = 0; i < batchSize; i++) {
        operations.push(
          workerFactory.call('session', {
            method: 'create',
            params: {
              student_id: generateStudentId(),
              topic: `Sustained load batch ${batch} item ${i}`,
            },
          })
        );
      }

      const results = await Promise.all(operations);
      totalOperations += results.length;
      totalErrors += results.filter(r => !r.success).length;

      // Small delay between batches
      await new Promise(resolve => setTimeout(resolve, delayBetweenBatches));
    }

    const errorRate = totalErrors / totalOperations;
    expect(errorRate).toBeLessThan(LOAD_CONFIG.acceptableErrorRate);
  });

  it('should maintain performance during memory consolidation', async () => {
    const studentId = generateStudentId();

    // First, create many memories
    const memoryOps = [];

    for (let i = 0; i < 100; i++) {
      memoryOps.push(
        workerFactory.call('memory', {
          method: 'store',
          params: {
            student_id: studentId,
            content: `Memory for consolidation ${i}`,
            type: 'episodic',
            importance: 'high',
          },
        })
      );
    }

    await Promise.all(memoryOps);

    // While consolidating, also handle other requests
    const otherOps = [];

    for (let i = 0; i < 50; i++) {
      otherOps.push(
        workerFactory.call('session', {
          method: 'create',
          params: { student_id: generateStudentId() },
        })
      );
    }

    const start = performance.now();
    const [consolidationResult, ...otherResults] = await Promise.all([
      workerFactory.call('memory', {
        method: 'consolidate',
        params: { student_id: studentId },
      }),
      ...otherOps,
    ]);
    const duration = performance.now() - start;

    expect(consolidationResult.success).toBe(true);
    expect(otherResults.every(r => r.success)).toBe(true);
    expect(duration).toBeLessThan(LOAD_CONFIG.maxDuration);
  });
});

describe('Load Test: Spike Handling', () => {
  it('should handle sudden traffic spikes', async () => {
    // Normal load
    const normalOps = [];

    for (let i = 0; i < 20; i++) {
      normalOps.push(
        workerFactory.call('session', {
          method: 'create',
          params: { student_id: generateStudentId() },
        })
      );
    }

    await Promise.all(normalOps);

    // Spike: 5x normal load
    const spikeOps = [];

    for (let i = 0; i < 100; i++) {
      spikeOps.push(
        workerFactory.call('session', {
          method: 'create',
          params: {
            student_id: generateStudentId(),
            topic: `Spike request ${i}`,
          },
        })
      );
    }

    const start = performance.now();
    const spikeResults = await Promise.all(spikeOps);
    const duration = performance.now() - start;

    const successCount = spikeResults.filter(r => r.success).length;
    const errorRate = (spikeResults.length - successCount) / spikeResults.length;

    expect(errorRate).toBeLessThan(0.05); // Allow 5% error rate during spike
    expect(duration).toBeLessThan(LOAD_CONFIG.maxDuration);
  });

  it('should recover from traffic spike', async () => {
    // Create a spike
    const spikeOps = [];

    for (let i = 0; i < 100; i++) {
      spikeOps.push(
        workerFactory.call('escalation', {
          method: 'route',
          params: {
            context: { stakes: Math.random() },
          },
        })
      );
    }

    await Promise.all(spikeOps);

    // Small recovery delay
    await new Promise(resolve => setTimeout(resolve, 50));

    // Normal load after spike
    const normalOps = [];

    for (let i = 0; i < 20; i++) {
      normalOps.push(
        workerFactory.call('escalation', {
          method: 'route',
          params: {
            context: { stakes: Math.random() },
          },
        })
      );
    }

    const start = performance.now();
    const normalResults = await Promise.all(normalOps);
    const duration = performance.now() - start;

    // Should have recovered (similar latency to normal operations)
    expect(normalResults.every(r => r.success)).toBe(true);
    expect(duration).toBeLessThan(LOAD_CONFIG.acceptableP95Latency);
  });
});

describe('Load Test: Resource Limits', () => {
  it('should handle large payloads', async () => {
    const largeContent = 'x'.repeat(10000); // 10KB content

    const operations = [];

    for (let i = 0; i < 20; i++) {
      operations.push(
        workerFactory.call('memory', {
          method: 'store',
          params: {
            student_id: generateStudentId(),
            content: largeContent,
            type: 'episodic',
          },
        })
      );
    }

    const start = performance.now();
    const results = await Promise.all(operations);
    const duration = performance.now() - start;

    expect(results.every(r => r.success)).toBe(true);
    expect(duration).toBeLessThan(LOAD_CONFIG.maxDuration);
  });

  it('should handle many concurrent sessions per user', async () => {
    const userId = generateStudentId();
    const sessionsPerUser = 10;

    const operations = [];

    for (let i = 0; i < sessionsPerUser; i++) {
      operations.push(
        workerFactory.call('session', {
          method: 'create',
          params: {
            student_id: userId,
            topic: `Session ${i}`,
          },
        })
      );
    }

    const results = await Promise.all(operations);

    expect(results.every(r => r.success)).toBe(true);
    expect(results.length).toBe(sessionsPerUser);
  });
});
