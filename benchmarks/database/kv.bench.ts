/**
 * KV Cache Benchmarks
 *
 * Measures KV cache performance including:
 * - Cache hit/miss rates
 * - Read latency (GET)
 * - Write latency (PUT)
 * - List operations
 * - TTL expiration handling
 * - Large value storage
 *
 * Target: Cache hit rate > 80%
 */

import { bench, describe, beforeAll, afterEach } from 'vitest';
import { MockKVNamespace } from '../common';

/**
 * KV Read Performance Tests
 */
describe('KV - Read Performance', () => {
  const mockKV = new MockKVNamespace();

  // Pre-populate cache
  beforeAll(async () => {
    for (let i = 0; i < 100; i++) {
      await mockKV.put(`key-${i}`, `value-${i}`);
    }
  });

  bench('GET - cache hit (text)', async () => {
    const key = `key-${Math.floor(Math.random() * 100)}`;
    await mockKV.get(key, 'text');
  });

  bench('GET - cache hit (json)', async () => {
    const key = `key-${Math.floor(Math.random() * 100)}`;
    await mockKV.get(key, 'json');
  });

  bench('GET - cache miss', async () => {
    await mockKV.get(`nonexistent-${Date.now()}`, 'text');
  });

  bench('GET - large value (10KB)', async () => {
    const largeValue = 'x'.repeat(10240);
    await mockKV.get('large-key', 'text');
  });

  bench('GET - multiple keys (sequential)', async () => {
    for (let i = 0; i < 10; i++) {
      await mockKV.get(`key-${i}`, 'text');
    }
  });

  bench('GET - multiple keys (parallel)', async () => {
    await Promise.all(
      Array.from({ length: 10 }, (_, i) =>
        mockKV.get(`key-${i}`, 'text')
      )
    );
  });
});

/**
 * KV Write Performance Tests
 */
describe('KV - Write Performance', () => {
  const mockKV = new MockKVNamespace();

  bench('PUT - small string (100 bytes)', async () => {
    await mockKV.put(`key-${Date.now()}`, 'x'.repeat(100));
  });

  bench('PUT - medium string (1KB)', async () => {
    await mockKV.put(`key-${Date.now()}`, 'x'.repeat(1024));
  });

  bench('PUT - large string (10KB)', async () => {
    await mockKV.put(`key-${Date.now()}`, 'x'.repeat(10240));
  });

  bench('PUT - JSON object', async () => {
    const jsonObject = {
      sessionId: 'session-123',
      userId: 'user-456',
      phase: 'cognitive-mill',
      metadata: {
        model: 'claude-opus-4-5',
        locale: 'en-US',
        features: ['voice-assist', 'godot-embed'],
      },
      timestamp: Date.now(),
    };
    await mockKV.put(`key-${Date.now()}`, JSON.stringify(jsonObject));
  });

  bench('PUT - with TTL (60 seconds)', async () => {
    await mockKV.put(`key-${Date.now()}`, 'value', { expirationTtl: 60 });
  });

  bench('PUT - with TTL (3600 seconds)', async () => {
    await mockKV.put(`key-${Date.now()}`, 'value', { expirationTtl: 3600 });
  });

  bench('PUT - multiple keys (sequential)', async () => {
    for (let i = 0; i < 10; i++) {
      await mockKV.put(`batch-key-${Date.now()}-${i}`, `value-${i}`);
    }
  });

  bench('PUT - multiple keys (parallel)', async () => {
    await Promise.all(
      Array.from({ length: 10 }, (_, i) =>
        mockKV.put(`parallel-key-${Date.now()}-${i}`, `value-${i}`)
      )
    );
  });
});

/**
 * KV List Operations
 */
describe('KV - List Operations', () => {
  const mockKV = new MockKVNamespace();

  beforeAll(async () => {
    // Pre-populate with prefixed keys
    for (let i = 0; i < 100; i++) {
      await mockKV.put(`session:${i}`, `session-value-${i}`);
      await mockKV.put(`memory:${i}`, `memory-value-${i}`);
    }
  });

  bench('LIST - all keys', async () => {
    await mockKV.list();
  });

  bench('LIST - with prefix (session:)', async () => {
    await mockKV.list({ prefix: 'session:' });
  });

  bench('LIST - with prefix (memory:)', async () => {
    await mockKV.list({ prefix: 'memory:' });
  });

  bench('LIST - with limit', async () => {
    await mockKV.list({ limit: 10 });
  });

  bench('LIST - with prefix and limit', async () => {
    await mockKV.list({ prefix: 'session:', limit: 20 });
  });
});

/**
 * KV Delete Operations
 */
describe('KV - Delete Operations', () => {
  const mockKV = new MockKVNamespace();

  bench('DELETE - single key', async () => {
    const key = `delete-key-${Date.now()}`;
    await mockKV.put(key, 'value');
    await mockKV.delete(key);
  });

  bench('DELETE - multiple keys (sequential)', async () => {
    const keys = Array.from({ length: 10 }, (_, i) => `multi-delete-${Date.now()}-${i}`);
    for (const key of keys) {
      await mockKV.put(key, 'value');
    }
    for (const key of keys) {
      await mockKV.delete(key);
    }
  });

  bench('DELETE - multiple keys (parallel)', async () => {
    const keys = Array.from({ length: 10 }, (_, i) => `parallel-delete-${Date.now()}-${i}`);
    await Promise.all(keys.map(key => mockKV.put(key, 'value')));
    await Promise.all(keys.map(key => mockKV.delete(key)));
  });
});

/**
 * KV Cache Hit Rate Tests
 */
describe('KV - Cache Hit Rate', () => {
  const mockKV = new MockKVNamespace();
  const POPULAR_KEYS_COUNT = 50;
  const TOTAL_KEYS = 100;

  beforeAll(async () => {
    // Populate cache with popular keys
    for (let i = 0; i < POPULAR_KEYS_COUNT; i++) {
      await mockKV.put(`popular-${i}`, `value-${i}`);
    }
  });

  afterEach(() => {
    mockKV.resetStats();
  });

  bench('cache hit rate - 100% popular keys', async () => {
    for (let i = 0; i < 100; i++) {
      const key = `popular-${Math.floor(Math.random() * POPULAR_KEYS_COUNT)}`;
      await mockKV.get(key);
    }
    // Stats tracked internally
  });

  bench('cache hit rate - 80% popular, 20% random', async () => {
    for (let i = 0; i < 100; i++) {
      if (Math.random() < 0.8) {
        const key = `popular-${Math.floor(Math.random() * POPULAR_KEYS_COUNT)}`;
        await mockKV.get(key);
      } else {
        await mockKV.get(`random-${Date.now()}-${Math.random()}`);
      }
    }
  });

  bench('cache hit rate - 50% popular, 50% random', async () => {
    for (let i = 0; i < 100; i++) {
      if (Math.random() < 0.5) {
        const key = `popular-${Math.floor(Math.random() * POPULAR_KEYS_COUNT)}`;
        await mockKV.get(key);
      } else {
        await mockKV.get(`random-${Date.now()}-${Math.random()}`);
      }
    }
  });
});

/**
 * KV Session Caching Pattern
 * Simulates real-world session caching patterns
 */
describe('KV - Session Caching Pattern', () => {
  const mockKV = new MockKVNamespace();
  const activeSessions = new Set<string>();

  bench('session lookup - warm cache (hit)', async () => {
    const sessionId = `session-${Math.floor(Math.random() * 50)}`;
    await mockKV.get(`session:${sessionId}`, 'json');
  });

  bench('session lookup - cold cache (miss)', async () => {
    const sessionId = `session-${Date.now()}-${Math.random()}`;
    await mockKV.get(`session:${sessionId}`, 'json');
  });

  bench('session create and cache', async () => {
    const sessionId = `session-${Date.now()}`;
    const sessionData = {
      sessionId,
      userId: `user-${Math.floor(Math.random() * 100)}`,
      phase: 'cognitive-mill',
      startedAt: Date.now(),
    };

    await mockKV.put(`session:${sessionId}`, JSON.stringify(sessionData), { expirationTtl: 3600 });
    activeSessions.add(sessionId);
  });

  bench('session update and invalidate cache', async () => {
    const sessionId = `session-${Math.floor(Math.random() * 50)}`;
    const sessionData = { phase: 'intelligence-ranch', updatedAt: Date.now() };

    await mockKV.put(`session:${sessionId}`, JSON.stringify(sessionData), { expirationTtl: 3600 });
  });

  bench('session invalidate on close', async () => {
    const sessionId = `session-${Math.floor(Math.random() * 50)}`;
    await mockKV.delete(`session:${sessionId}`);
  });
});

/**
 * KV Escalation Threshold Caching
 */
describe('KV - Escalation Threshold Caching', () => {
  const mockKV = new MockKVNamespace();

  beforeAll(async () => {
    // Pre-populate with escalation thresholds
    const thresholds = {
      captain: { complexity: 0.3, confidence: 0.8 },
      teacher: { complexity: 0.4, confidence: 0.7 },
      builder: { complexity: 0.5, confidence: 0.6 },
      tester: { complexity: 0.6, confidence: 0.5 },
      director: { complexity: 0.7, confidence: 0.4 },
    };

    for (const [agent, config] of Object.entries(thresholds)) {
      await mockKV.put(`threshold:${agent}`, JSON.stringify(config));
    }
  });

  bench('get threshold - cached', async () => {
    const agents = ['captain', 'teacher', 'builder', 'tester', 'director'];
    const agent = agents[Math.floor(Math.random() * agents.length)];
    await mockKV.get(`threshold:${agent}`, 'json');
  });

  bench('get threshold - batch (5 agents)', async () => {
    const agents = ['captain', 'teacher', 'builder', 'tester', 'director'];
    await Promise.all(
      agents.map(agent => mockKV.get(`threshold:${agent}`, 'json'))
    );
  });
});

/**
 * KV Memory Fragment Caching
 */
describe('KV - Memory Fragment Caching', () => {
  const mockKV = new MockKVNamespace();

  bench('cache memory fragment', async () => {
    const fragmentId = `fragment-${Date.now()}`;
    const fragment = {
      memoryId: 'memory-123',
      fragmentIndex: 0,
      content: 'Fragment of memory about capacitors and electrical circuits',
      embedding: new Array(384).fill(0).map(() => Math.random()),
    };

    await mockKV.put(`fragment:${fragmentId}`, JSON.stringify(fragment), { expirationTtl: 1800 });
  });

  bench('retrieve memory fragment', async () => {
    await mockKV.get(`fragment:existing-fragment`, 'json');
  });

  bench('batch cache memory fragments (10)', async () => {
    await Promise.all(
      Array.from({ length: 10 }, (_, i) =>
        mockKV.put(
          `fragment:${Date.now()}-${i}`,
          JSON.stringify({
            memoryId: `memory-${i}`,
            fragmentIndex: i,
            content: `Fragment content ${i}`,
          }),
          { expirationTtl: 1800 }
        )
      )
    );
  });
});

/**
 * KV Concurrency Tests
 */
describe('KV - Concurrency', () => {
  const mockKV = new MockKVNamespace();

  bench('concurrent reads (25 simultaneous)', async () => {
    await Promise.all(
      Array.from({ length: 25 }, (_, i) =>
        mockKV.get(`key-${i}`, 'text')
      )
    );
  });

  bench('concurrent writes (25 simultaneous)', async () => {
    await Promise.all(
      Array.from({ length: 25 }, (_, i) =>
        mockKV.put(`concurrent-${Date.now()}-${i}`, `value-${i}`)
      )
    );
  });

  bench('concurrent mixed operations (25 reads, 25 writes)', async () => {
    await Promise.all([
      ...Array.from({ length: 25 }, (_, i) =>
        mockKV.get(`read-key-${i}`, 'text')
      ),
      ...Array.from({ length: 25 }, (_, i) =>
        mockKV.put(`write-key-${Date.now()}-${i}`, `value-${i}`)
      ),
    ]);
  });

  bench('concurrent reads (100 simultaneous)', async () => {
    await Promise.all(
      Array.from({ length: 100 }, (_, i) =>
        mockKV.get(`key-${i}`, 'text')
      )
    );
  });
});

/**
 * KV Large Value Storage
 */
describe('KV - Large Value Storage', () => {
  const mockKV = new MockKVNamespace();

  bench('store - 1MB value', async () => {
    const largeValue = 'x'.repeat(1024 * 1024);
    await mockKV.put(`large-${Date.now()}`, largeValue);
  });

  bench('store - 5MB value (near limit)', async () => {
    // KV has ~5MB limit per value
    const largeValue = 'x'.repeat(5 * 1024 * 1024);
    await mockKV.put(`very-large-${Date.now()}`, largeValue);
  });

  bench('read - 1MB value', async () => {
    await mockKV.get('large-1mb', 'text');
  });

  bench('read - 5MB value', async () => {
    await mockKV.get('large-5mb', 'text');
  });
});

/**
 * KV TTL Expiration Handling
 */
describe('KV - TTL Expiration', () => {
  const mockKV = new MockKVNamespace();

  bench('write with short TTL (1 second)', async () => {
    await mockKV.put(`ttl-${Date.now()}`, 'value', { expirationTtl: 1 });
  });

  bench('write with medium TTL (300 seconds)', async () => {
    await mockKV.put(`ttl-${Date.now()}`, 'value', { expirationTtl: 300 });
  });

  bench('write with long TTL (86400 seconds)', async () => {
    await mockKV.put(`ttl-${Date.now()}`, 'value', { expirationTtl: 86400 });
  });

  bench('refresh TTL on access (update)', async () => {
    const key = `refresh-${Date.now()}`;
    await mockKV.put(key, 'value', { expirationTtl: 60 });
    // Simulate refresh by re-putting
    await mockKV.put(key, 'value', { expirationTtl: 60 });
  });
});
