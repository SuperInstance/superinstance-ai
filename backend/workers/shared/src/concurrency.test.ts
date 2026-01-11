/**
 * Unit tests for Shared Concurrency Utilities (concurrency.ts)
 *
 * Tests cover:
 * - ConcurrencyMetrics
 * - ConcurrencyLimiter
 * - PriorityQueue
 * - AbortControllerPool
 * - allSettled utility
 * - batch utility
 * - parallel utility
 * - waterfall utility
 * - WorkerPool
 */

import { describe, it, expect, beforeEach, vi } from 'vitest';
import {
  ConcurrencyMetrics,
  ConcurrencyLimiter,
  PriorityQueue,
  AbortControllerPool,
  WorkerPool,
  allSettled,
  batch,
  parallel,
  waterfall,
  DEFAULT_CONCURRENCY_LIMITS,
  type ConcurrencySnapshot,
} from './concurrency';

describe('ConcurrencyMetrics', () => {
  let metrics: ConcurrencyMetrics;

  beforeEach(() => {
    metrics = new ConcurrencyMetrics();
  });

  describe('recordStart', () => {
    it('should increment active requests', () => {
      metrics.recordStart('req1');
      const snapshot = metrics.getSnapshot();

      expect(snapshot.activeRequests).toBe(1);
    });

    it('should update peak concurrency', () => {
      metrics.recordStart('req1');
      metrics.recordStart('req2');
      metrics.recordStart('req3');

      const snapshot = metrics.getSnapshot();
      expect(snapshot.peakConcurrency).toBe(3);
    });

    it('should record request timestamp', () => {
      metrics.recordStart('req1');
      expect(metrics['requestTimestamps'].has('req1')).toBe(true);
    });
  });

  describe('recordComplete', () => {
    it('should decrement active requests', () => {
      metrics.recordStart('req1');
      metrics.recordComplete('req1', true);

      const snapshot = metrics.getSnapshot();
      expect(snapshot.activeRequests).toBe(0);
    });

    it('should track completed requests', () => {
      metrics.recordStart('req1');
      metrics.recordComplete('req1', true);

      const snapshot = metrics.getSnapshot();
      expect(snapshot.completedRequests).toBe(1);
    });

    it('should track failed requests', () => {
      metrics.recordStart('req1');
      metrics.recordComplete('req1', false);

      const snapshot = metrics.getSnapshot();
      expect(snapshot.failedRequests).toBe(1);
    });

    it('should calculate execution time', () => {
      metrics.recordStart('req1');
      // Simulate some time passing
      vi.useFakeTimers();
      vi.advanceTimersByTime(100);
      metrics.recordComplete('req1', true);
      vi.useRealTimers();

      const snapshot = metrics.getSnapshot();
      expect(snapshot.avgExecutionTime).toBeGreaterThan(0);
    });

    it('should remove timestamp after completion', () => {
      metrics.recordStart('req1');
      metrics.recordComplete('req1', true);

      expect(metrics['requestTimestamps'].has('req1')).toBe(false);
    });
  });

  describe('recordQueue', () => {
    it('should increment queued requests', () => {
      metrics.recordQueue();

      const snapshot = metrics.getSnapshot();
      expect(snapshot.queuedRequests).toBe(1);
    });
  });

  describe('recordDequeue', () => {
    it('should decrement queued requests', () => {
      metrics.recordQueue();
      metrics.recordDequeue();

      const snapshot = metrics.getSnapshot();
      expect(snapshot.queuedRequests).toBe(0);
    });

    it('should not go below zero', () => {
      metrics.recordDequeue();
      metrics.recordDequeue();

      const snapshot = metrics.getSnapshot();
      expect(snapshot.queuedRequests).toBe(0);
    });
  });

  describe('recordCancel', () => {
    it('should decrement active and increment cancelled', () => {
      metrics.recordStart('req1');
      metrics.recordCancel('req1');

      const snapshot = metrics.getSnapshot();
      expect(snapshot.activeRequests).toBe(0);
      expect(snapshot.cancelledRequests).toBe(1);
    });

    it('should remove timestamp', () => {
      metrics.recordStart('req1');
      metrics.recordCancel('req1');

      expect(metrics['requestTimestamps'].has('req1')).toBe(false);
    });
  });

  describe('getSnapshot', () => {
    it('should return current metrics', () => {
      metrics.recordStart('req1');
      metrics.recordComplete('req1', true);
      metrics.recordQueue();

      const snapshot = metrics.getSnapshot();

      expect(snapshot.completedRequests).toBe(1);
      expect(snapshot.queuedRequests).toBe(1);
    });

    it('should calculate average wait time', () => {
      metrics.recordStart('req1');
      metrics.recordComplete('req1', true);

      const snapshot = metrics.getSnapshot();
      expect(snapshot.avgWaitTime).toBeGreaterThanOrEqual(0);
    });

    it('should calculate average execution time', () => {
      metrics.recordStart('req1');
      metrics.recordComplete('req1', true);

      const snapshot = metrics.getSnapshot();
      expect(snapshot.avgExecutionTime).toBeGreaterThanOrEqual(0);
    });

    it('should calculate success rate', () => {
      metrics.recordStart('req1');
      metrics.recordComplete('req1', true);
      metrics.recordStart('req2');
      metrics.recordComplete('req2', false);

      const snapshot = metrics.getSnapshot();
      expect(snapshot.successRate).toBe(0.5);
    });

    it('should return 1.0 success rate when no failures', () => {
      metrics.recordStart('req1');
      metrics.recordComplete('req1', true);

      const snapshot = metrics.getSnapshot();
      expect(snapshot.successRate).toBe(1);
    });
  });

  describe('reset', () => {
    it('should reset all metrics to zero', () => {
      metrics.recordStart('req1');
      metrics.recordComplete('req1', true);
      metrics.recordQueue();
      metrics.reset();

      const snapshot = metrics.getSnapshot();

      expect(snapshot.activeRequests).toBe(0);
      expect(snapshot.queuedRequests).toBe(0);
      expect(snapshot.completedRequests).toBe(0);
      expect(snapshot.failedRequests).toBe(0);
      expect(snapshot.cancelledRequests).toBe(0);
      expect(snapshot.peakConcurrency).toBe(0);
    });
  });
});

describe('ConcurrencyLimiter', () => {
  let limiter: ConcurrencyLimiter;

  beforeEach(() => {
    limiter = new ConcurrencyLimiter(2);
  });

  describe('constructor', () => {
    it('should set initial concurrency limit', () => {
      expect(limiter.getConcurrency()).toBe(2);
    });

    it('should default to concurrency of 10', () => {
      const defaultLimiter = new ConcurrencyLimiter();
      expect(defaultLimiter.getConcurrency()).toBe(10);
    });
  });

  describe('setConcurrency', () => {
    it('should update concurrency limit', () => {
      limiter.setConcurrency(5);
      expect(limiter.getConcurrency()).toBe(5);
    });
  });

  describe('add', () => {
    it('should execute task when under limit', async () => {
      const task = vi.fn().mockResolvedValue('result');
      const promise = limiter.add(task);

      expect(limiter.getActiveCount()).toBe(1);

      await promise;
      expect(task).toHaveBeenCalledOnce();
    });

    it('should queue tasks when at limit', async () => {
      const task1 = vi.fn().mockImplementation(() => new Promise(resolve => setTimeout(resolve, 50, 'result1')));
      const task2 = vi.fn().mockImplementation(() => new Promise(resolve => setTimeout(resolve, 50, 'result2')));
      const task3 = vi.fn().mockResolvedValue('result3');

      const p1 = limiter.add(task1);
      const p2 = limiter.add(task2);
      const p3 = limiter.add(task3);

      expect(limiter.getQueueLength()).toBe(1); // task3 queued

      await Promise.all([p1, p2, p3]);

      expect(task1).toHaveBeenCalledOnce();
      expect(task2).toHaveBeenCalledOnce();
      expect(task3).toHaveBeenCalledOnce();
    });

    it('should process tasks by priority', async () => {
      const limiter = new ConcurrencyLimiter(1);

      const lowPriorityTask = vi.fn().mockImplementation(() => new Promise(resolve => setTimeout(resolve, 30, 'low')));
      const highPriorityTask = vi.fn().mockImplementation(() => new Promise(resolve => setTimeout(resolve, 10, 'high')));

      const p1 = limiter.add(lowPriorityTask, 1);
      await new Promise(resolve => setTimeout(resolve, 5)); // Let low priority start
      const p2 = limiter.add(highPriorityTask, 100);

      const results = await Promise.all([p1, p2]);

      expect(results).toEqual(['low', 'high']);
    });

    it('should handle task errors', async () => {
      const task = vi.fn().mockRejectedValue(new Error('Task failed'));

      await expect(limiter.add(task)).rejects.toThrow('Task failed');
    });

    it('should support abort signal', async () => {
      const abortController = new AbortController();
      const task = vi.fn();

      abortController.abort();

      await expect(limiter.add(task, 0, abortController.signal)).rejects.toThrow();
    });
  });

  describe('clearQueue', () => {
    it('should reject all queued tasks', async () => {
      const limiter = new ConcurrencyLimiter(1);

      const blockingTask = vi.fn().mockImplementation(() => new Promise(resolve => setTimeout(resolve, 100)));
      const queuedTask = vi.fn().mockResolvedValue('queued');

      limiter.add(blockingTask);
      const queuedPromise = limiter.add(queuedTask);

      limiter.clearQueue('Queue cleared');

      await expect(queuedPromise).rejects.toThrow('Queue cleared');
      expect(limiter.getQueueLength()).toBe(0);
    });
  });

  describe('abortAll', () => {
    it('should abort all tasks', async () => {
      const limiter = new ConcurrencyLimiter(1);

      const task = vi.fn().mockImplementation(() => new Promise(resolve => setTimeout(resolve, 100)));

      limiter.add(task);
      limiter.abortAll();

      expect(limiter.getQueueLength()).toBe(0);
    });
  });

  describe('getMetrics', () => {
    it('should return current metrics', () => {
      const metrics = limiter.getMetrics();

      expect(metrics).toHaveProperty('activeRequests');
      expect(metrics).toHaveProperty('queuedRequests');
      expect(metrics).toHaveProperty('completedRequests');
    });
  });

  describe('resetMetrics', () => {
    it('should reset metrics', async () => {
      const task = vi.fn().mockResolvedValue('result');
      await limiter.add(task);

      limiter.resetMetrics();

      const metrics = limiter.getMetrics();
      expect(metrics.completedRequests).toBe(0);
    });
  });

  describe('idle', () => {
    it('should wait for all tasks to complete', async () => {
      const task = vi.fn().mockResolvedValue('result');
      limiter.add(task);

      await limiter.idle();

      expect(limiter.getActiveCount()).toBe(0);
      expect(limiter.getQueueLength()).toBe(0);
    });
  });
});

describe('PriorityQueue', () => {
  let queue: PriorityQueue<string>;

  beforeEach(() => {
    queue = new PriorityQueue<string>();
  });

  describe('enqueue', () => {
    it('should add item to queue', () => {
      queue.enqueue('item1');

      expect(queue.size()).toBe(1);
    });

    it('should sort by priority', () => {
      queue.enqueue('low', 1);
      queue.enqueue('high', 100);
      queue.enqueue('medium', 50);

      expect(queue.peek()).toBe('high');
    });

    it('should respect timestamp for same priority', () => {
      queue.enqueue('first', 50);
      queue.enqueue('second', 50);

      expect(queue.dequeue()).toBe('first');
      expect(queue.dequeue()).toBe('second');
    });
  });

  describe('dequeue', () => {
    it('should remove and return highest priority item', () => {
      queue.enqueue('item1', 10);
      queue.enqueue('item2', 100);
      queue.enqueue('item3', 50);

      expect(queue.dequeue()).toBe('item2');
      expect(queue.dequeue()).toBe('item3');
      expect(queue.dequeue()).toBe('item1');
    });

    it('should return undefined for empty queue', () => {
      expect(queue.dequeue()).toBeUndefined();
    });
  });

  describe('peek', () => {
    it('should return highest priority item without removing', () => {
      queue.enqueue('item1', 10);
      queue.enqueue('item2', 100);

      expect(queue.peek()).toBe('item2');
      expect(queue.size()).toBe(2);
    });

    it('should return undefined for empty queue', () => {
      expect(queue.peek()).toBeUndefined();
    });
  });

  describe('isEmpty', () => {
    it('should return true for empty queue', () => {
      expect(queue.isEmpty()).toBe(true);
    });

    it('should return false when items exist', () => {
      queue.enqueue('item1');
      expect(queue.isEmpty()).toBe(false);
    });
  });

  describe('size', () => {
    it('should return number of items', () => {
      expect(queue.size()).toBe(0);

      queue.enqueue('item1');
      expect(queue.size()).toBe(1);

      queue.enqueue('item2');
      expect(queue.size()).toBe(2);
    });
  });

  describe('clear', () => {
    it('should remove all items', () => {
      queue.enqueue('item1');
      queue.enqueue('item2');

      queue.clear();

      expect(queue.size()).toBe(0);
    });
  });

  describe('toArray', () => {
    it('should return all items', () => {
      queue.enqueue('item1', 10);
      queue.enqueue('item2', 100);

      const items = queue.toArray();

      expect(items).toContain('item1');
      expect(items).toContain('item2');
    });

    it('should not modify queue', () => {
      queue.enqueue('item1');

      const items = queue.toArray();

      expect(queue.size()).toBe(1);
      expect(items.length).toBe(1);
    });
  });
});

describe('AbortControllerPool', () => {
  let pool: AbortControllerPool;

  beforeEach(() => {
    pool = new AbortControllerPool(5000);
  });

  describe('create', () => {
    it('should create abort controller', () => {
      const controller = pool.create();

      expect(controller).toBeInstanceOf(AbortController);
      expect(pool.size()).toBe(1);
    });

    it('should create with key', () => {
      const controller = pool.create('my-key');

      expect(pool.get('my-key')).toBe(controller);
    });

    it('should set timeout', async () => {
      const pool = new AbortControllerPool(50);
      const controller = pool.create();

      vi.useFakeTimers();
      vi.advanceTimersByTime(100);
      vi.useRealTimers();

      await new Promise(resolve => setImmediate(resolve));
      expect(controller.signal.aborted).toBe(true);
    });
  });

  describe('get', () => {
    it('should return existing controller', () => {
      const controller = pool.create('key1');

      expect(pool.get('key1')).toBe(controller);
    });

    it('should return undefined for non-existent', () => {
      expect(pool.get('nonexistent')).toBeUndefined();
    });
  });

  describe('abort', () => {
    it('should abort and remove controller', () => {
      const controller = pool.create('key1');

      const result = pool.abort('key1');

      expect(result).toBe(true);
      expect(controller.signal.aborted).toBe(true);
      expect(pool.get('key1')).toBeUndefined();
    });

    it('should return false for non-existent', () => {
      expect(pool.abort('nonexistent')).toBe(false);
    });
  });

  describe('abortAll', () => {
    it('should abort all controllers', () => {
      pool.create('key1');
      pool.create('key2');
      pool.create('key3');

      pool.abortAll();

      expect(pool.size()).toBe(0);
    });
  });

  describe('remove', () => {
    it('should remove controller without aborting', () => {
      const controller = pool.create('key1');

      pool.remove('key1');

      expect(pool.get('key1')).toBeUndefined();
      expect(controller.signal.aborted).toBe(false);
    });

    it('should return true when removed', () => {
      pool.create('key1');
      expect(pool.remove('key1')).toBe(true);
    });

    it('should return false for non-existent', () => {
      expect(pool.remove('nonexistent')).toBe(false);
    });
  });

  describe('size', () => {
    it('should return count of controllers', () => {
      expect(pool.size()).toBe(0);

      pool.create('key1');
      expect(pool.size()).toBe(1);

      pool.create('key2');
      expect(pool.size()).toBe(2);
    });
  });

  describe('clear', () => {
    it('should remove all controllers', () => {
      pool.create('key1');
      pool.create('key2');

      pool.clear();

      expect(pool.size()).toBe(0);
    });
  });
});

describe('allSettled', () => {
  it('should wait for all promises to settle', async () => {
    const { results, allSuccessful } = await allSettled([
      Promise.resolve(1),
      Promise.resolve(2),
      Promise.resolve(3),
    ]);

    expect(results).toHaveLength(3);
    expect(allSuccessful).toBe(true);
  });

  it('should handle mixed success and failure', async () => {
    const { successes, failures, allSuccessful } = await allSettled([
      Promise.resolve(1),
      Promise.reject(new Error('fail')),
      Promise.resolve(2),
    ]);

    expect(successes).toHaveLength(2);
    expect(failures).toHaveLength(1);
    expect(allSuccessful).toBe(false);
  });

  it('should support concurrency limit', async () => {
    let active = 0;
    let maxActive = 0;

    const tasks = Array.from({ length: 10 }, (_, i) =>
      Promise.resolve().then(async () => {
        active++;
        maxActive = Math.max(maxActive, active);
        await new Promise(resolve => setTimeout(resolve, 10));
        active--;
        return i;
      })
    );

    const { results } = await allSettled(tasks, { concurrency: 3 });

    expect(maxActive).toBeLessThanOrEqual(3);
    expect(results).toHaveLength(10);
  });

  it('should continue on error by default', async () => {
    const { results, allSuccessful } = await allSettled([
      Promise.resolve(1),
      Promise.reject(new Error('fail')),
      Promise.resolve(2),
    ]);

    expect(results).toHaveLength(3);
    expect(allSuccessful).toBe(false);
  });

  it('should throw when continueOnError is false', async () => {
    await expect(
      allSettled(
        [Promise.resolve(1), Promise.reject(new Error('fail'))],
        { continueOnError: false }
      )
    ).rejects.toThrow('fail');
  });
});

describe('batch', () => {
  it('should process items in batches', async () => {
    const items = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10];
    const processor = vi.fn((item: number) => Promise.resolve(item * 2));

    const results = await batch(items, processor, { batchSize: 3 });

    expect(results).toHaveLength(10);
    expect(processor).toHaveBeenCalledTimes(10);
  });

  it('should add delay between batches', async () => {
    const items = [1, 2, 3, 4, 5];
    const processor = (item: number) => Promise.resolve(item);

    const start = Date.now();
    await batch(items, processor, { batchSize: 2, delayBetweenBatches: 50 });
    const duration = Date.now() - start;

    // With 5 items in batches of 2: 3 batches -> 2 delays
    expect(duration).toBeGreaterThanOrEqual(100);
  });

  it('should handle processor errors', async () => {
    const items = [1, 2, 3, 4, 5];
    const processor = (item: number) => {
      if (item === 3) throw new Error('Failed');
      return Promise.resolve(item);
    };

    const results = await batch(items, processor, { continueOnError: true });

    expect(results).toHaveLength(5);
    expect(results[2]).toBeInstanceOf(Error);
  });

  it('should throw on error when continueOnError is false', async () => {
    const items = [1, 2, 3];
    const processor = (item: number) => {
      if (item === 2) throw new Error('Failed');
      return Promise.resolve(item);
    };

    await expect(batch(items, processor, { continueOnError: false })).rejects.toThrow('Failed');
  });

  it('should support abort signal', async () => {
    const abortController = new AbortController();
    const items = [1, 2, 3, 4, 5];
    const processor = (item: number) => Promise.resolve(item);

    abortController.abort();

    await expect(batch(items, processor, { abortSignal: abortController.signal }))
      .rejects.toThrow();
  });
});

describe('parallel', () => {
  it('should execute operations in parallel', async () => {
    const operations = {
      op1: () => Promise.resolve('result1'),
      op2: () => Promise.resolve('result2'),
      op3: () => Promise.resolve('result3'),
    };

    const results = await parallel(operations);

    expect(results.op1).toBe('result1');
    expect(results.op2).toBe('result2');
    expect(results.op3).toBe('result3');
  });

  it('should continue on error by default', async () => {
    const operations = {
      op1: () => Promise.resolve('result1'),
      op2: () => Promise.reject(new Error('fail')),
      op3: () => Promise.resolve('result3'),
    };

    const results = await parallel(operations, { continueOnError: true });

    expect(results.op1).toBe('result1');
    expect(results.op2).toBeInstanceOf(Error);
    expect(results.op3).toBe('result3');
  });

  it('should support timeout', async () => {
    const operations = {
      op1: () => new Promise(resolve => setTimeout(resolve, 10, 'result1')),
      op2: () => new Promise(resolve => setTimeout(resolve, 1000, 'result2')),
    };

    const results = await parallel(operations, { timeout: 100, continueOnError: true });

    expect(results.op1).toBe('result1');
    expect(results.op2).toBeInstanceOf(Error);
  });

  it('should support abort signal', async () => {
    const abortController = new AbortController();
    const operations = {
      op1: () => Promise.resolve('result1'),
      op2: () => Promise.resolve('result2'),
    };

    abortController.abort();

    const results = await parallel(operations, { continueOnError: true, abortSignal: abortController.signal });

    expect(results.op1).toBeInstanceOf(Error);
    expect(results.op2).toBeInstanceOf(Error);
  });
});

describe('waterfall', () => {
  it('should execute operations sequentially', async () => {
    const results = await waterfall([
      async () => 1,
      async (prev) => prev + 1,
      async (prev) => prev + 2,
    ]);

    expect(results).toEqual([1, 2, 4]);
  });

  it('should pass previous result to next operation', async () => {
    const results = await waterfall([
      async () => ({ value: 10 }),
      async (prev) => ({ value: prev.value * 2 }),
      async (prev) => ({ value: prev.value + 5 }),
    ]);

    expect(results[1].value).toBe(20);
    expect(results[2].value).toBe(25);
  });

  it('should continue on error when enabled', async () => {
    const results = await waterfall(
      [
        async () => 1,
        async () => { throw new Error('fail'); },
        async () => 2,
      ],
      { continueOnError: true }
    );

    expect(results[0]).toBe(1);
    expect(results[1]).toBeInstanceOf(Error);
    expect(results[2]).toBe(2);
  });

  it('should stop on error by default', async () => {
    await expect(
      waterfall([
        async () => 1,
        async () => { throw new Error('fail'); },
        async () => 2,
      ])
    ).rejects.toThrow('fail');
  });

  it('should support abort signal', async () => {
    const abortController = new AbortController();

    abortController.abort();

    await expect(
      waterfall([
        async () => 1,
        async () => 2,
      ], { abortSignal: abortController.signal })
    ).rejects.toThrow();
  });
});

describe('DEFAULT_CONCURRENCY_LIMITS', () => {
  it('should have all required limits', () => {
    expect(DEFAULT_CONCURRENCY_LIMITS.apiRequests).toBeDefined();
    expect(DEFAULT_CONCURRENCY_LIMITS.database).toBeDefined();
    expect(DEFAULT_CONCURRENCY_LIMITS.gpuOperations).toBeDefined();
    expect(DEFAULT_CONCURRENCY_LIMITS.embeddings).toBeDefined();
    expect(DEFAULT_CONCURRENCY_LIMITS.imageGeneration).toBeDefined();
    expect(DEFAULT_CONCURRENCY_LIMITS.fileIO).toBeDefined();
    expect(DEFAULT_CONCURRENCY_LIMITS.batchProcessing).toBeDefined();
  });

  it('should have reasonable values', () => {
    expect(DEFAULT_CONCURRENCY_LIMITS.apiRequests).toBe(10);
    expect(DEFAULT_CONCURRENCY_LIMITS.database).toBe(20);
    expect(DEFAULT_CONCURRENCY_LIMITS.gpuOperations).toBe(3);
    expect(DEFAULT_CONCURRENCY_LIMITS.embeddings).toBe(5);
    expect(DEFAULT_CONCURRENCY_LIMITS.imageGeneration).toBe(2);
    expect(DEFAULT_CONCURRENCY_LIMITS.fileIO).toBe(5);
    expect(DEFAULT_CONCURRENCY_LIMITS.batchProcessing).toBe(10);
  });
});

describe('WorkerPool', () => {
  let pool: WorkerPool<number>;

  beforeEach(() => {
    pool = new WorkerPool<number>(2);
  });

  it('should submit tasks to workers', async () => {
    const task = vi.fn().mockResolvedValue(42);

    const result = await pool.submit(task);

    expect(result).toBe(42);
    expect(task).toHaveBeenCalledOnce();
  });

  it('should respect worker limit', async () => {
    let active = 0;
    let maxActive = 0;

    const tasks = Array.from({ length: 5 }, (_, i) =>
      pool.submit(async () => {
        active++;
        maxActive = Math.max(maxActive, active);
        await new Promise(resolve => setTimeout(resolve, 50));
        active--;
        return i;
      })
    );

    await Promise.all(tasks);

    expect(maxActive).toBeLessThanOrEqual(2);
  });

  it('should respect priority', async () => {
    const results: number[] = [];

    const lowPriority = pool.submit(async () => {
      await new Promise(resolve => setTimeout(resolve, 30));
      results.push(1);
      return 1;
    }, 1);

    await new Promise(resolve => setTimeout(resolve, 10));

    const highPriority = pool.submit(async () => {
      await new Promise(resolve => setTimeout(resolve, 10));
      results.push(2);
      return 2;
    }, 100);

    await Promise.all([lowPriority, highPriority]);

    // High priority should complete first
    expect(results[0]).toBe(2);
  });

  it('should clear pending tasks', () => {
    const task = vi.fn().mockResolvedValue(42);

    pool.submit(task);
    pool.clear();

    expect(task).not.toHaveBeenCalled();
  });

  it('should wait for idle', async () => {
    const task = vi.fn().mockImplementation(() => new Promise(resolve => setTimeout(resolve, 50, 42)));

    pool.submit(task);

    await pool.idle();

    expect(task).toHaveBeenCalledOnce();
  });
});
