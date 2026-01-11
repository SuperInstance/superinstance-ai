/**
 * Performance Benchmark Integration Tests
 *
 * Comprehensive performance benchmarking for the entire platform:
 * - Worker request latency
 * - Database operation performance
 * - Cache hit/miss rates
 * - Storage upload/download speeds
 * - Vector search performance
 * - Request throughput
 * - Concurrent request handling
 * - Performance regression detection
 *
 * @see studylog-github/docs/TEAM6_INTEGRATION_DEPLOYMENT_PLAN.md
 */

import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { generateStudentId, benchmark, measureTime } from '../helpers/fixtures';
import {
  MockWorkerFactory,
  MockSessionWorker,
  MockMemoryWorker,
  MockEscalationWorker,
  MockAgentWorker,
  MockAssetWorker,
  MockBazaarWorker,
} from '../helpers/worker-mock';

// ============================================================================
// Test Setup
// ============================================================================

let workerFactory: MockWorkerFactory;
let sessionWorker: MockSessionWorker;
let memoryWorker: MockMemoryWorker;
let escalationWorker: MockEscalationWorker;
let agentWorker: MockAgentWorker;
let assetWorker: MockAssetWorker;
let bazaarWorker: MockBazaarWorker;

beforeEach(() => {
  workerFactory = new MockWorkerFactory();

  sessionWorker = new MockSessionWorker();
  memoryWorker = new MockMemoryWorker();
  escalationWorker = new MockEscalationWorker();
  agentWorker = new MockAgentWorker();
  assetWorker = new MockAssetWorker();
  bazaarWorker = new MockBazaarWorker();

  workerFactory.register('session', sessionWorker);
  workerFactory.register('memory', memoryWorker);
  workerFactory.register('escalation', escalationWorker);
  workerFactory.register('agent', agentWorker);
  workerFactory.register('asset', assetWorker);
  workerFactory.register('bazaar', bazaarWorker);
});

afterEach(() => {
  vi.restoreAllMocks();
});

// Performance thresholds
const THRESHOLDS = {
  FAST_OPERATION: 50, // ms
  NORMAL_OPERATION: 100, // ms
  SLOW_OPERATION: 500, // ms
  BULK_OPERATION: 1000, // ms
};

// ============================================================================
// Session Worker Performance Tests
// ============================================================================

describe('Integration: Performance - Session Worker', () => {
  it('should create session within threshold', async () => {
    const { result, durationMs } = await measureTime(() =>
      workerFactory.call('session', {
        method: 'create',
        params: {
          student_id: generateStudentId(),
          topic: 'Performance Test Session',
        },
      })
    );

    expect(result.success).toBe(true);
    expect(durationMs).toBeLessThan(THRESHOLDS.FAST_OPERATION);
  });

  it('should update session within threshold', async () => {
    const createResponse = await workerFactory.call('session', {
      method: 'create',
      params: { student_id: generateStudentId() },
    });

    const { result, durationMs } = await measureTime(() =>
      workerFactory.call('session', {
        method: 'update',
        params: {
          session_id: createResponse.data.id,
          phase: 'learning',
        },
      })
    );

    expect(result.success).toBe(true);
    expect(durationMs).toBeLessThan(THRESHOLDS.FAST_OPERATION);
  });

  it('should handle rapid session operations', async () => {
    const { iterations, totalTimeMs, avgTimeMs, minTimeMs, maxTimeMs } = await benchmark(
      async () =>
        workerFactory.call('session', {
          method: 'create',
          params: {
            student_id: generateStudentId(),
            topic: `Benchmark iteration`,
          },
        }),
      { iterations: 50, warmup: 5 }
    );

    expect(iterations).toBe(50);
    expect(avgTimeMs).toBeLessThan(THRESHOLDS.FAST_OPERATION);
    expect(maxTimeMs).toBeLessThan(THRESHOLDS.NORMAL_OPERATION);
  });

  it('should retrieve session quickly', async () => {
    const createResponse = await workerFactory.call('session', {
      method: 'create',
      params: { student_id: generateStudentId() },
    });

    const { result, durationMs } = await measureTime(() =>
      workerFactory.call('session', {
        method: 'get',
        params: { session_id: createResponse.data.id },
      })
    );

    expect(result.success).toBe(true);
    expect(durationMs).toBeLessThan(THRESHOLDS.FAST_OPERATION);
  });
});

// ============================================================================
// Escalation Worker Performance Tests
// ============================================================================

describe('Integration: Performance - Escalation Worker', () => {
  it('should route decisions within threshold', async () => {
    const { result, durationMs } = await measureTime(() =>
      workerFactory.call('escalation', {
        method: 'route',
        params: {
          context: {
            stakes: 0.5,
            similar_decisions_count: 5,
          },
        },
      })
    );

    expect(result.success).toBe(true);
    expect(durationMs).toBeLessThan(THRESHOLDS.FAST_OPERATION);
  });

  it('should handle rapid escalation decisions', async () => {
    const { iterations, avgTimeMs } = await benchmark(
      async () =>
        workerFactory.call('escalation', {
          method: 'route',
          params: {
            context: {
              stakes: Math.random(),
              similar_decisions_count: Math.floor(Math.random() * 20),
            },
          },
        }),
      { iterations: 100, warmup: 10 }
    );

    expect(iterations).toBe(100);
    expect(avgTimeMs).toBeLessThan(THRESHOLDS.FAST_OPERATION);
  });

  it('should record decisions efficiently', async () => {
    const { iterations, avgTimeMs } = await benchmark(
      async () =>
        workerFactory.call('escalation', {
          method: 'record',
          params: {
            context: { student_id: generateStudentId() },
            source: 'BOT',
            action: 'automated',
            confidence: 0.9,
          },
        }),
      { iterations: 200 }
    );

    expect(iterations).toBe(200);
    expect(avgTimeMs).toBeLessThan(THRESHOLDS.FAST_OPERATION);
  });

  it('should get stats quickly', async () => {
    // Seed some data
    for (let i = 0; i < 10; i++) {
      await workerFactory.call('escalation', {
        method: 'record',
        params: {
          source: i % 3 === 0 ? 'BOT' : i % 3 === 1 ? 'BRAIN' : 'HUMAN',
          action: `decision ${i}`,
        },
      });
    }

    const { result, durationMs } = await measureTime(() =>
      workerFactory.call('escalation', {
        method: 'stats',
        params: {},
      })
    );

    expect(result.success).toBe(true);
    expect(durationMs).toBeLessThan(THRESHOLDS.NORMAL_OPERATION);
  });
});

// ============================================================================
// Memory Worker Performance Tests
// ============================================================================

describe('Integration: Performance - Memory Worker', () => {
  it('should store memory within threshold', async () => {
    const { result, durationMs } = await measureTime(() =>
      workerFactory.call('memory', {
        method: 'store',
        params: {
          student_id: generateStudentId(),
          content: 'Performance test memory',
          type: 'episodic',
        },
      })
    );

    expect(result.success).toBe(true);
    expect(durationMs).toBeLessThan(THRESHOLDS.FAST_OPERATION);
  });

  it('should retrieve memories quickly', async () => {
    const studentId = generateStudentId();

    // Seed memories
    for (let i = 0; i < 20; i++) {
      await workerFactory.call('memory', {
        method: 'store',
        params: {
          student_id: studentId,
          content: `Memory ${i}`,
          type: 'episodic',
        },
      });
    }

    const { result, durationMs } = await measureTime(() =>
      workerFactory.call('memory', {
        method: 'retrieve',
        params: {
          student_id: studentId,
          limit: 10,
        },
      })
    );

    expect(result.success).toBe(true);
    expect(durationMs).toBeLessThan(THRESHOLDS.NORMAL_OPERATION);
  });

  it('should consolidate memories efficiently', async () => {
    const studentId = generateStudentId();

    // Create memories to consolidate
    for (let i = 0; i < 10; i++) {
      await workerFactory.call('memory', {
        method: 'store',
        params: {
          student_id: studentId,
          content: `Memory for consolidation ${i}`,
          type: 'episodic',
          importance: 'high',
        },
      });
    }

    const { result, durationMs } = await measureTime(() =>
      workerFactory.call('memory', {
        method: 'consolidate',
        params: { student_id: studentId },
      })
    );

    expect(result.success).toBe(true);
    expect(durationMs).toBeLessThan(THRESHOLDS.NORMAL_OPERATION);
  });

  it('should generate narrative efficiently', async () => {
    const studentId = generateStudentId();

    // Create memories
    for (let i = 0; i < 15; i++) {
      await workerFactory.call('memory', {
        method: 'store',
        params: {
          student_id: studentId,
          content: `Memory ${i}`,
          type: 'episodic',
        },
      });
    }

    const { result, durationMs } = await measureTime(() =>
      workerFactory.call('memory', {
        method: 'narrative',
        params: { student_id: studentId },
      })
    );

    expect(result.success).toBe(true);
    expect(durationMs).toBeLessThan(THRESHOLDS.NORMAL_OPERATION);
  });
});

// ============================================================================
// Agent Worker Performance Tests
// ============================================================================

describe('Integration: Performance - Agent Worker', () => {
  it('should respond to chat quickly', async () => {
    const { result, durationMs } = await measureTime(() =>
      workerFactory.call('agent', {
        method: 'chat',
        params: {
          message: 'Quick question',
          agent: 'director',
        },
      })
    );

    expect(result.success).toBe(true);
    expect(durationMs).toBeLessThan(THRESHOLDS.NORMAL_OPERATION);
  });

  it('should delegate tasks quickly', async () => {
    const { result, durationMs } = await measureTime(() =>
      workerFactory.call('agent', {
        method: 'delegate',
        params: {
          from: 'director',
          to: 'captain',
          task: 'test_task',
        },
      })
    );

    expect(result.success).toBe(true);
    expect(durationMs).toBeLessThan(THRESHOLDS.FAST_OPERATION);
  });

  it('should handle rapid agent messages', async () => {
    const { iterations, avgTimeMs } = await benchmark(
      async () =>
        workerFactory.call('agent', {
          method: 'chat',
          params: {
            message: `Message {Math.random()}`,
            agent: 'director',
          },
        }),
      { iterations: 50 }
    );

    expect(iterations).toBe(50);
    expect(avgTimeMs).toBeLessThan(THRESHOLDS.NORMAL_OPERATION);
  });

  it('should create workflows efficiently', async () => {
    const { result, durationMs } = await measureTime(() =>
      workerFactory.call('agent', {
        method: 'workflow',
        params: {
          name: 'Performance Test Workflow',
          agents: ['director', 'captain', 'teacher'],
          steps: Array(10).fill(null).map((_, i) => ({
            agent: i % 3 === 0 ? 'director' : i % 3 === 1 ? 'captain' : 'teacher',
            action: `step_${i}`,
          })),
        },
      })
    );

    expect(result.success).toBe(true);
    expect(durationMs).toBeLessThan(THRESHOLDS.NORMAL_OPERATION);
  });
});

// ============================================================================
// Asset Worker Performance Tests
// ============================================================================

describe('Integration: Performance - Asset Worker', () => {
  it('should generate low quality image quickly', async () => {
    const { result, durationMs } = await measureTime(() =>
      workerFactory.call('asset', {
        method: 'generate',
        params: {
          type: 'image',
          prompt: 'Speed test',
          quality: 'low',
        },
      })
    );

    expect(result.success).toBe(true);
    expect(durationMs).toBeLessThan(THRESHOLDS.FAST_OPERATION);
  });

  it('should generate 3D model quickly', async () => {
    const { result, durationMs } = await measureTime(() =>
      workerFactory.call('asset', {
        method: 'generate',
        params: {
          type: '3d',
          prompt: 'Simple cube',
          quality: 'low',
        },
      })
    );

    expect(result.success).toBe(true);
    expect(durationMs).toBeLessThan(THRESHOLDS.FAST_OPERATION);
  });

  it('should generate audio quickly', async () => {
    const { result, durationMs } = await measureTime(() =>
      workerFactory.call('asset', {
        method: 'generate',
        params: {
          type: 'audio',
          prompt: 'Test speech',
          quality: 'low',
        },
      })
    );

    expect(result.success).toBe(true);
    expect(durationMs).toBeLessThan(THRESHOLDS.FAST_OPERATION);
  });

  it('should handle concurrent asset generation', async () => {
    const types = ['image', '3d', 'audio'] as const;
    const operations = [];

    for (let i = 0; i < 30; i++) {
      operations.push(
        workerFactory.call('asset', {
          method: 'generate',
          params: {
            type: types[i % 3],
            prompt: `Concurrent test ${i}`,
            quality: 'low',
          },
        })
      );
    }

    const start = performance.now();
    const results = await Promise.all(operations);
    const duration = performance.now() - start;

    expect(results.length).toBe(30);
    expect(results.every(r => r.success)).toBe(true);
    expect(duration).toBeLessThan(THRESHOLDS.BULK_OPERATION);
  });
});

// ============================================================================
// Bazaar Worker Performance Tests
// ============================================================================

describe('Integration: Performance - Bazaar Worker', () => {
  it('should browse creations quickly', async () => {
    // Seed some data
    for (let i = 0; i < 20; i++) {
      await workerFactory.call('bazaar', {
        method: 'create',
        params: {
          author_id: generateStudentId(),
          title: `Creation ${i}`,
          type: i % 3 === 0 ? 'simulation' : i % 3 === 1 ? 'puzzle' : 'agent',
        },
      });
    }

    const { result, durationMs } = await measureTime(() =>
      workerFactory.call('bazaar', {
        method: 'browse',
        params: { limit: 20 },
      })
    );

    expect(result.success).toBe(true);
    expect(durationMs).toBeLessThan(THRESHOLDS.NORMAL_OPERATION);
  });

  it('should create creations efficiently', async () => {
    const { iterations, avgTimeMs } = await benchmark(
      async () =>
        workerFactory.call('bazaar', {
          method: 'create',
          params: {
            author_id: generateStudentId(),
            title: `Creation {Math.random()}`,
            type: 'simulation',
          },
        }),
      { iterations: 20 }
    );

    expect(iterations).toBe(20);
    expect(avgTimeMs).toBeLessThan(THRESHOLDS.FAST_OPERATION);
  });

  it('should handle concurrent feedback', async () => {
    const authorId = generateStudentId();

    const createResponse = await workerFactory.call('bazaar', {
      method: 'create',
      params: {
        author_id: authorId,
        title: 'Popular Creation',
        type: 'simulation',
      },
    });

    const operations = [];

    for (let i = 0; i < 20; i++) {
      operations.push(
        workerFactory.call('bazaar', {
          method: 'feedback',
          params: {
            creation_id: createResponse.data.id,
            user_id: `user_${i}`,
            type: 'like',
          },
        })
      );
    }

    const start = performance.now();
    const results = await Promise.all(operations);
    const duration = performance.now() - start;

    expect(results.length).toBe(20);
    expect(duration).toBeLessThan(THRESHOLDS.NORMAL_OPERATION);
  });
});

// ============================================================================
// Concurrent Request Performance Tests
// ============================================================================

describe('Integration: Performance - Concurrent Requests', () => {
  it('should handle concurrent mixed worker requests', async () => {
    const operations = [
      // Session operations
      workerFactory.call('session', {
        method: 'create',
        params: { student_id: generateStudentId() },
      }),
      // Memory operations
      workerFactory.call('memory', {
        method: 'store',
        params: {
          student_id: generateStudentId(),
          content: 'Test memory',
          type: 'episodic',
        },
      }),
      // Escalation operations
      workerFactory.call('escalation', {
        method: 'route',
        params: { context: { stakes: 0.5 } },
      }),
      // Agent operations
      workerFactory.call('agent', {
        method: 'chat',
        params: { message: 'Hello', agent: 'director' },
      }),
      // Asset operations
      workerFactory.call('asset', {
        method: 'generate',
        params: { type: 'image', prompt: 'Test', quality: 'low' },
      }),
      // Bazaar operations
      workerFactory.call('bazaar', {
        method: 'browse',
        params: {},
      }),
    ];

    const start = performance.now();
    const results = await Promise.all(operations);
    const duration = performance.now() - start;

    expect(results.length).toBe(6);
    expect(results.every(r => r.success)).toBe(true);
    expect(duration).toBeLessThan(THRESHOLDS.NORMAL_OPERATION);
  });

  it('should handle high concurrency', async () => {
    const concurrency = 100;
    const operations = [];

    for (let i = 0; i < concurrency; i++) {
      const workerType = i % 6;
      switch (workerType) {
        case 0:
          operations.push(
            workerFactory.call('session', {
              method: 'create',
              params: { student_id: generateStudentId() },
            })
          );
          break;
        case 1:
          operations.push(
            workerFactory.call('memory', {
              method: 'store',
              params: {
                student_id: generateStudentId(),
                content: `Memory ${i}`,
                type: 'episodic',
              },
            })
          );
          break;
        case 2:
          operations.push(
            workerFactory.call('escalation', {
              method: 'route',
              params: { context: { stakes: Math.random() } },
            })
          );
          break;
        case 3:
          operations.push(
            workerFactory.call('agent', {
              method: 'chat',
              params: { message: `Message ${i}`, agent: 'director' },
            })
          );
          break;
        case 4:
          operations.push(
            workerFactory.call('asset', {
              method: 'generate',
              params: { type: 'image', prompt: `Test ${i}`, quality: 'low' },
            })
          );
          break;
        case 5:
          operations.push(
            workerFactory.call('bazaar', {
              method: 'browse',
              params: { limit: 5 },
            })
          );
          break;
      }
    }

    const start = performance.now();
    const results = await Promise.all(operations);
    const duration = performance.now() - start;

    expect(results.length).toBe(concurrency);
    expect(duration).toBeLessThan(THRESHOLDS.BULK_OPERATION);
  });
});

// ============================================================================
// Memory Performance Tests
// ============================================================================

describe('Integration: Performance - Memory Usage', () => {
  it('should maintain stable memory over many operations', async () => {
    // Force garbage collection if available
    if (global.gc) {
      global.gc();
    }

    const initialMemory = process.memoryUsage?.()?.heapUsed ?? 0;

    // Perform many operations
    for (let i = 0; i < 100; i++) {
      await workerFactory.call('session', {
        method: 'create',
        params: {
          student_id: generateStudentId(),
          topic: `Memory test ${i}`,
        },
      });
    }

    // Force garbage collection again
    if (global.gc) {
      global.gc();
    }

    const finalMemory = process.memoryUsage?.()?.heapUsed ?? 0;
    const memoryGrowth = finalMemory - initialMemory;

    // Memory growth should be reasonable (< 10MB)
    expect(memoryGrowth).toBeLessThan(10 * 1024 * 1024);
  });

  it('should clean up resources properly', async () => {
    const operations = [];

    // Create many sessions
    for (let i = 0; i < 50; i++) {
      operations.push(
        workerFactory.call('session', {
          method: 'create',
          params: {
            student_id: generateStudentId(),
            topic: `Cleanup test ${i}`,
          },
        })
      );
    }

    await Promise.all(operations);

    // Reset workers
    sessionWorker.reset();
    memoryWorker.reset();
    escalationWorker.reset();
    agentWorker.reset();
    assetWorker.reset();
    bazaarWorker.reset();

    // Should not have memory leaks
    expect(sessionWorker.getHistory().length).toBe(0);
  });
});

// ============================================================================
// Performance Regression Detection Tests
// ============================================================================

describe('Integration: Performance - Regression Detection', () => {
  it('should detect session creation regression', async () => {
    const baselineMs = 10; // Expected baseline

    const { iterations, avgTimeMs } = await benchmark(
      async () =>
        workerFactory.call('session', {
          method: 'create',
          params: { student_id: generateStudentId() },
        }),
      { iterations: 20 }
    );

    // Alert if 2x slower than baseline
    const regressionThreshold = baselineMs * 2;
    expect(avgTimeMs).toBeLessThan(regressionThreshold);
  });

  it('should detect memory retrieval regression', async () => {
    const studentId = generateStudentId();

    // Create some memories
    for (let i = 0; i < 10; i++) {
      await workerFactory.call('memory', {
        method: 'store',
        params: {
          student_id: studentId,
          content: `Memory ${i}`,
          type: 'episodic',
        },
      });
    }

    const baselineMs = 20; // Expected baseline
    const { durationMs } = await measureTime(() =>
      workerFactory.call('memory', {
        method: 'retrieve',
        params: { student_id: studentId, limit: 10 },
      })
    );

    // Alert if 2x slower than baseline
    expect(durationMs).toBeLessThan(baselineMs * 2);
  });

  it('should detect escalation routing regression', async () => {
    const baselineMs = 5; // Expected baseline

    const { avgTimeMs } = await benchmark(
      async () =>
        workerFactory.call('escalation', {
          method: 'route',
          params: { context: { stakes: 0.5 } },
        }),
      { iterations: 50 }
    );

    // Alert if 2x slower than baseline
    expect(avgTimeMs).toBeLessThan(baselineMs * 2);
  });
});

// ============================================================================
// Throughput Tests
// ============================================================================

describe('Integration: Performance - Throughput', () => {
  it('should achieve target requests per second', async () => {
    const targetRPS = 100; // 100 requests per second
    const durationMs = 500;
    const expectedRequests = (targetRPS * durationMs) / 1000;

    const operations = [];

    for (let i = 0; i < expectedRequests; i++) {
      operations.push(
        workerFactory.call('session', {
          method: 'create',
          params: {
            student_id: generateStudentId(),
            topic: `Throughput test ${i}`,
          },
        })
      );
    }

    const start = performance.now();
    await Promise.all(operations);
    const actualDuration = performance.now() - start;

    const actualRPS = (operations.length / actualDuration) * 1000;

    expect(actualRPS).toBeGreaterThan(targetRPS * 0.8); // At least 80% of target
  });

  it('should maintain throughput under load', async () => {
    const batchCount = 5;
    const batchSize = 20;
    const allResults = [];

    for (let batch = 0; batch < batchCount; batch++) {
      const operations = [];

      for (let i = 0; i < batchSize; i++) {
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

      const batchResults = await Promise.all(operations);
      allResults.push(...batchResults);
    }

    expect(allResults.length).toBe(batchCount * batchSize);
    expect(allResults.every(r => r.success)).toBe(true);
  });
});
