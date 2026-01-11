/**
 * Shared Concurrency Control Utilities
 *
 * Provides:
 * - Concurrency limiting (p-limit style)
 * - Promise.allSettled wrapper with partial failure handling
 * - Priority queue for request ordering
 * - AbortController pool for cancellation
 * - Concurrency metrics tracking
 *
 * @module concurrency
 */

// ============================================================================
// Concurrency Metrics
// ============================================================================

/**
 * Tracks concurrency metrics for monitoring and optimization.
 */
export class ConcurrencyMetrics {
  private activeRequests: number = 0;
  private queuedRequests: number = 0;
  private completedRequests: number = 0;
  private failedRequests: number = 0;
  private cancelledRequests: number = 0;
  private peakConcurrency: number = 0;
  private totalWaitTime: number = 0;
  private totalExecutionTime: number = 0;
  private requestTimestamps: Map<string, number> = new Map();

  /**
   * Record a request starting
   */
  recordStart(requestId: string): void {
    this.activeRequests++;
    this.peakConcurrency = Math.max(this.peakConcurrency, this.activeRequests);
    this.requestTimestamps.set(requestId, Date.now());
  }

  /**
   * Record a request completing
   */
  recordComplete(requestId: string, success: boolean): void {
    this.activeRequests--;
    const startTime = this.requestTimestamps.get(requestId);
    if (startTime) {
      const executionTime = Date.now() - startTime;
      this.totalExecutionTime += executionTime;
      this.totalWaitTime += executionTime;
      this.requestTimestamps.delete(requestId);
    }

    if (success) {
      this.completedRequests++;
    } else {
      this.failedRequests++;
    }
  }

  /**
   * Record a request being queued
   */
  recordQueue(): void {
    this.queuedRequests++;
  }

  /**
   * Record a request being dequeued
   */
  recordDequeue(): void {
    this.queuedRequests = Math.max(0, this.queuedRequests - 1);
  }

  /**
   * Record a request being cancelled
   */
  recordCancel(requestId: string): void {
    this.activeRequests = Math.max(0, this.activeRequests - 1);
    this.cancelledRequests++;
    this.requestTimestamps.delete(requestId);
  }

  /**
   * Get current metrics snapshot
   */
  getSnapshot(): ConcurrencySnapshot {
    return {
      activeRequests: this.activeRequests,
      queuedRequests: this.queuedRequests,
      completedRequests: this.completedRequests,
      failedRequests: this.failedRequests,
      cancelledRequests: this.cancelledRequests,
      peakConcurrency: this.peakConcurrency,
      avgWaitTime: this.completedRequests > 0
        ? this.totalWaitTime / this.completedRequests
        : 0,
      avgExecutionTime: this.completedRequests > 0
        ? this.totalExecutionTime / this.completedRequests
        : 0,
      successRate: this.completedRequests + this.failedRequests > 0
        ? this.completedRequests / (this.completedRequests + this.failedRequests)
        : 1,
    };
  }

  /**
   * Reset metrics
   */
  reset(): void {
    this.activeRequests = 0;
    this.queuedRequests = 0;
    this.completedRequests = 0;
    this.failedRequests = 0;
    this.cancelledRequests = 0;
    this.peakConcurrency = 0;
    this.totalWaitTime = 0;
    this.totalExecutionTime = 0;
    this.requestTimestamps.clear();
  }
}

/**
 * Snapshot of concurrency metrics at a point in time.
 */
export interface ConcurrencySnapshot {
  activeRequests: number;
  queuedRequests: number;
  completedRequests: number;
  failedRequests: number;
  cancelledRequests: number;
  peakConcurrency: number;
  avgWaitTime: number;
  avgExecutionTime: number;
  successRate: number;
}

// ============================================================================
// Concurrency Limiter (p-limit style)
// ============================================================================

/**
 * Represents a queued task with priority.
 */
interface QueuedTask<T> {
  task: () => Promise<T>;
  priority: number;
  resolve: (value: T) => void;
  reject: (reason: unknown) => void;
  abortController?: AbortController;
  timestamp: number;
}

/**
 * Limits concurrent execution of async tasks with priority support.
 *
 * @example
 * ```ts
 * const limit = new ConcurrencyLimiter(5);
 *
 * const tasks = [1, 2, 3, 4, 5, 6, 7, 8].map(n =>
 *   limit.add(() => fetch(`https://api.example.com/${n}`))
 * );
 *
 * const results = await Promise.all(tasks);
 * ```
 */
export class ConcurrencyLimiter {
  private concurrency: number;
  private activeCount: number;
  private queue: QueuedTask<unknown>[] = [];
  private metrics: ConcurrencyMetrics;
  private abortControllers: Map<string, AbortController> = new Map();

  /**
   * Create a new concurrency limiter
   * @param concurrency - Maximum number of concurrent operations
   */
  constructor(concurrency: number = 10) {
    this.concurrency = concurrency;
    this.activeCount = 0;
    this.metrics = new ConcurrencyMetrics();
  }

  /**
   * Get current concurrency limit
   */
  getConcurrency(): number {
    return this.concurrency;
  }

  /**
   * Update concurrency limit
   */
  setConcurrency(concurrency: number): void {
    this.concurrency = concurrency;
    // Process queue if limit increased
    this.processQueue();
  }

  /**
   * Get number of active operations
   */
  getActiveCount(): number {
    return this.activeCount;
  }

  /**
   * Get number of queued operations
   */
  getQueueLength(): number {
    return this.queue.length;
  }

  /**
   * Add a task to the limiter
   * @param task - Async function to execute
   * @param priority - Priority (higher = more important, default: 0)
   * @param abortSignal - Optional abort signal
   * @returns Promise that resolves when task completes
   */
  add<T>(
    task: () => Promise<T>,
    priority: number = 0,
    abortSignal?: AbortSignal
  ): Promise<T> {
    return new Promise((resolve, reject) => {
      const abortController = new AbortController();

      // Chain abort signals
      if (abortSignal) {
        abortSignal.addEventListener('abort', () => {
          abortController.abort();
        });
      }

      const taskId = crypto.randomUUID();
      this.abortControllers.set(taskId, abortController);

      const queuedTask: QueuedTask<T> = {
        task,
        priority,
        resolve: resolve as (value: T) => void,
        reject,
        abortController,
        timestamp: Date.now(),
      };

      this.queue.push(queuedTask);
      this.metrics.recordQueue();

      // Sort by priority (descending) then timestamp (ascending)
      this.queue.sort((a, b) => {
        if (a.priority !== b.priority) {
          return b.priority - a.priority;
        }
        return a.timestamp - b.timestamp;
      });

      this.processQueue().catch((err) => {
        console.error('[ConcurrencyLimiter] Error processing queue:', err);
      });
    });
  }

  /**
   * Process queued tasks up to concurrency limit
   */
  private async processQueue(): Promise<void> {
    while (this.queue.length > 0 && this.activeCount < this.concurrency) {
      const queuedTask = this.queue.shift();
      if (!queuedTask) break;

      this.metrics.recordDequeue();
      this.activeCount++;

      const taskId = crypto.randomUUID();
      this.metrics.recordStart(taskId);

      // Execute task
      this.executeTask(queuedTask, taskId)
        .catch((err) => {
          console.error('[ConcurrencyLimiter] Task execution error:', err);
        })
        .finally(() => {
          this.activeCount--;
          this.processQueue().catch((err) => {
            console.error('[ConcurrencyLimiter] Error in processQueue:', err);
          });
        });
    }
  }

  /**
   * Execute a single task with error handling
   */
  private async executeTask<T>(queuedTask: QueuedTask<T>, taskId: string): Promise<void> {
    const { task, resolve, reject, abortController } = queuedTask;

    try {
      // Check if aborted
      if (abortController.signal.aborted) {
        this.metrics.recordCancel(taskId);
        reject(new Error('Task was aborted before execution'));
        return;
      }

      const result = await task();

      // Check if aborted during execution
      if (abortController.signal.aborted) {
        this.metrics.recordCancel(taskId);
        reject(new Error('Task was aborted during execution'));
        return;
      }

      this.metrics.recordComplete(taskId, true);
      resolve(result);
    } catch (error) {
      this.metrics.recordComplete(taskId, false);
      reject(error);
    }
  }

  /**
   * Clear all queued tasks
   * @param reason - Reason for clearing (will reject all queued tasks)
   */
  clearQueue(reason: string = 'Queue cleared'): void {
    for (const task of this.queue) {
      task.reject(new Error(reason));
    }
    this.queue = [];
  }

  /**
   * Abort all queued and active tasks
   */
  abortAll(): void {
    // Abort all abort controllers
    for (const controller of this.abortControllers.values()) {
      controller.abort();
    }
    this.abortControllers.clear();

    // Clear queue
    this.clearQueue('All tasks aborted');
  }

  /**
   * Get current metrics
   */
  getMetrics(): ConcurrencySnapshot {
    return this.metrics.getSnapshot();
  }

  /**
   * Reset metrics
   */
  resetMetrics(): void {
    this.metrics.reset();
  }

  /**
   * Wait for all active and queued tasks to complete
   */
  async idle(): Promise<void> {
    while (this.activeCount > 0 || this.queue.length > 0) {
      await new Promise((resolve) => setTimeout(resolve, 50));
    }
  }
}

// ============================================================================
// Promise Utilities
// ============================================================================

/**
 * Result wrapper for Promise.allSettled with typed results.
 */
export interface PromiseResult<T> {
  status: 'fulfilled' | 'rejected';
  value?: T;
  reason?: unknown;
}

/**
 * Enhanced Promise.allSettled with partial failure handling.
 *
 * @param promises - Iterable of promises to execute
 * @param options - Execution options
 * @returns Object with results, successes, and failures
 *
 * @example
 * ```ts
 * const { results, successes, failures } = await allSettled(
 *   tasks.map(t => fetch(t.url)),
 *   { continueOnError: true, throwOnFirstError: false }
 * );
 *
 * console.log(`Completed: ${successes.length}, Failed: ${failures.length}`);
 * ```
 */
export async function allSettled<T>(
  promises: Iterable<Promise<T>>,
  options: {
    /** Continue processing even if some promises fail */
    continueOnError?: boolean;
    /** Throw immediately on first error (default: false) */
    throwOnFirstError?: boolean;
    /** Maximum concurrent promises (optional) */
    concurrency?: number;
    /** Abort signal */
    abortSignal?: AbortSignal;
  } = {}
): Promise<{
  results: PromiseResult<T>[];
  successes: Array<{ value: T; index: number }>;
  failures: Array<{ reason: unknown; index: number }>;
  allSuccessful: boolean;
}> {
  const {
    continueOnError = true,
    throwOnFirstError = false,
    concurrency,
    abortSignal,
  } = options;

  const promisesArray = Array.from(promises);

  // Apply concurrency limit if specified
  let results: PromiseSettledResult<T>[];

  if (concurrency && concurrency < promisesArray.length) {
    const limiter = new ConcurrencyLimiter(concurrency);
    const limitedPromises = promisesArray.map((p, index) =>
      limiter.add(
        () => {
          if (abortSignal?.aborted) {
            return Promise.reject(new Error('Aborted'));
          }
          return p;
        },
        0,
        abortSignal
      )
    );

    // Check for early abort
    results = await Promise.all(
      limitedPromises.map((p) =>
        p.then(
          (value) => ({ status: 'fulfilled' as const, value }),
          (reason) => ({ status: 'rejected' as const, reason })
        )
      )
    );
  } else {
    results = await Promise.allSettled(promisesArray);
  }

  // Separate successes and failures
  const successes: Array<{ value: T; index: number }> = [];
  const failures: Array<{ reason: unknown; index: number }> = [];

  results.forEach((result, index) => {
    if (result.status === 'fulfilled') {
      successes.push({ value: result.value, index });
    } else {
      failures.push({ reason: result.reason, index });

      if (throwOnFirstError) {
        throw result.reason;
      }
    }
  });

  const allSuccessful = failures.length === 0;

  // Throw if not continuing on error and there were failures
  if (!continueOnError && !allSuccessful) {
    throw failures[0]?.reason ?? new Error('Unknown error');
  }

  return {
    results: results as PromiseResult<T>[],
    successes,
    failures,
    allSuccessful,
  };
}

/**
 * Execute promises in batches with controlled concurrency.
 *
 * @param items - Items to process
 * @param processor - Function to process each item
 * @param options - Batch processing options
 * @returns Array of results in same order as items
 *
 * @example
 * ```ts
 * const results = await batch(
 *   [1, 2, 3, 4, 5, 6, 7, 8, 9, 10],
 *   async (n) => fetch(`https://api.example.com/${n}`),
 *   { batchSize: 3, delayBetweenBatches: 100 }
 * );
 * ```
 */
export async function batch<T, R>(
  items: T[],
  processor: (item: T, index: number) => Promise<R>,
  options: {
    /** Number of items per batch */
    batchSize?: number;
    /** Delay between batches in ms */
    delayBetweenBatches?: number;
    /** Continue on error */
    continueOnError?: boolean;
    /** Abort signal */
    abortSignal?: AbortSignal;
  } = {}
): Promise<Array<R | Error>> {
  const {
    batchSize = 10,
    delayBetweenBatches = 0,
    continueOnError = true,
    abortSignal,
  } = options;

  const results: Array<R | Error> = [];
  const chunks: T[][] = [];

  // Split into chunks
  for (let i = 0; i < items.length; i += batchSize) {
    chunks.push(items.slice(i, i + batchSize));
  }

  // Process each chunk
  for (let i = 0; i < chunks.length; i++) {
    // Check for abort
    if (abortSignal?.aborted) {
      throw new Error('Batch processing aborted');
    }

    const chunk = chunks[i];

    const chunkResults = await allSettled(
      chunk.map((item, index) => processor(item, i * batchSize + index)),
      { continueOnError, abortSignal }
    );

    // Put results in correct order
    for (let j = 0; j < chunkResults.results.length; j++) {
      const result = chunkResults.results[j];
      if (result.status === 'fulfilled') {
        results.push(result.value);
      } else if (continueOnError) {
        results.push(
          result.reason instanceof Error
            ? result.reason
            : new Error(String(result.reason))
        );
      } else {
        throw result.reason;
      }
    }

    // Add delay between batches (except after last batch)
    if (delayBetweenBatches > 0 && i < chunks.length - 1) {
      await new Promise((resolve) => setTimeout(resolve, delayBetweenBatches));
    }
  }

  return results;
}

/**
 * Execute independent operations in parallel and aggregate results.
 *
 * @param operations - Map of operation names to async functions
 * @param options - Execution options
 * @returns Object with results keyed by operation name
 *
 * @example
 * ```ts
 * const results = await parallel({
 *   user: () => fetchUser(userId),
 *   posts: () => fetchUserPosts(userId),
 *   comments: () => fetchUserComments(userId),
 * }, { timeout: 5000 });
 * ```
 */
export async function parallel<T extends Record<string, () => Promise<unknown>>>(
  operations: T,
  options: {
    /** Timeout in ms */
    timeout?: number;
    /** Continue on error */
    continueOnError?: boolean;
    /** Abort signal */
    abortSignal?: AbortSignal;
  } = {}
): Promise<{
  [K in keyof T]: Awaited<ReturnType<T[K]>> | Error;
}> {
  const { timeout, continueOnError = true, abortSignal } = options;

  const entries = Object.entries(operations);
  const results: Record<string, unknown> = {};

  // Create abort controller for timeout
  const timeoutController = new AbortController();
  const combinedSignal = abortSignal ?? timeoutController.signal;

  if (timeout) {
    setTimeout(() => timeoutController.abort(), timeout);
  }

  // Execute all operations
  const { successes, failures } = await allSettled(
    entries.map(([name, fn]) =>
      Promise.race([
        fn(),
        new Promise((_, reject) =>
          combinedSignal.addEventListener('abort', () =>
            reject(new Error(`Operation "${name}" aborted`))
          )
        ),
      ])
    ),
    { continueOnError, abortSignal: combinedSignal }
  );

  // Collect successful results
  for (const { value, index } of successes) {
    const [name] = entries[index];
    results[name] = value;
  }

  // Handle failures
  for (const { reason, index } of failures) {
    const [name] = entries[index];
    if (continueOnError) {
      results[name] =
        reason instanceof Error ? reason : new Error(String(reason));
    } else {
      throw reason;
    }
  }

  return results as {
    [K in keyof T]: Awaited<ReturnType<T[K]>> | Error;
  };
}

/**
 * Execute operations in a waterfall (each depends on previous).
 *
 * @param operations - Array of async functions that receive previous results
 * @param options - Execution options
 * @returns Array of results from each operation
 *
 * @example
 * ```ts
 * const results = await waterfall([
 *   async () => await fetchUser(userId),
 *   async (user) => await fetchUserPosts(user.id),
 *   async (posts) => await fetchPostComments(posts.map(p => p.id)),
 * ]);
 * ```
 */
export async function waterfall<T>(
  operations: Array<(prev?: T) => Promise<T>>,
  options: {
    /** Continue on error */
    continueOnError?: boolean;
    /** Abort signal */
    abortSignal?: AbortSignal;
  } = {}
): Promise<T[]> {
  const { continueOnError = false, abortSignal } = options;
  const results: T[] = [];

  for (const operation of operations) {
    if (abortSignal?.aborted) {
      throw new Error('Waterfall aborted');
    }

    try {
      const result = await operation(results[results.length - 1]);
      results.push(result);
    } catch (error) {
      if (continueOnError) {
        results.push(error as T);
      } else {
        throw error;
      }
    }
  }

  return results;
}

// ============================================================================
// Priority Queue
// ============================================================================

/**
 * Priority queue item.
 */
interface PriorityItem<T> {
  item: T;
  priority: number;
  timestamp: number;
}

/**
 * Priority queue for request ordering.
 */
export class PriorityQueue<T> {
  private queue: PriorityItem<T>[] = [];
  private metrics: ConcurrencyMetrics;

  constructor() {
    this.metrics = new ConcurrencyMetrics();
  }

  /**
   * Add an item to the queue
   * @param item - Item to add
   * @param priority - Priority (higher = more important)
   */
  enqueue(item: T, priority: number = 0): void {
    this.queue.push({
      item,
      priority,
      timestamp: Date.now(),
    });

    // Sort by priority descending, then timestamp ascending
    this.queue.sort((a, b) => {
      if (a.priority !== b.priority) {
        return b.priority - a.priority;
      }
      return a.timestamp - b.timestamp;
    });

    this.metrics.recordQueue();
  }

  /**
   * Remove and return the highest priority item
   */
  dequeue(): T | undefined {
    const item = this.queue.shift();
    if (item) {
      this.metrics.recordDequeue();
      return item.item;
    }
    return undefined;
  }

  /**
   * Peek at the highest priority item without removing
   */
  peek(): T | undefined {
    return this.queue[0]?.item;
  }

  /**
   * Check if queue is empty
   */
  isEmpty(): boolean {
    return this.queue.length === 0;
  }

  /**
   * Get queue size
   */
  size(): number {
    return this.queue.length;
  }

  /**
   * Clear all items
   */
  clear(): void {
    this.queue = [];
  }

  /**
   * Get all items without removing them
   */
  toArray(): T[] {
    return this.queue.map((i) => i.item);
  }

  /**
   * Get metrics
   */
  getMetrics(): ConcurrencySnapshot {
    return this.metrics.getSnapshot();
  }
}

// ============================================================================
// AbortController Pool
// ============================================================================

/**
 * Pool of AbortControllers for managing request cancellation.
 */
export class AbortControllerPool {
  private controllers: Map<string, AbortController> = new Map();
  private defaultTimeout: number;

  constructor(defaultTimeout: number = 30000) {
    this.defaultTimeout = defaultTimeout;
  }

  /**
   * Create a new abort controller
   * @param key - Optional key to identify the controller
   * @param timeout - Optional timeout in ms
   */
  create(key?: string, timeout?: number): AbortController {
    const controller = new AbortController();
    const id = key ?? crypto.randomUUID();

    this.controllers.set(id, controller);

    // Set timeout if specified
    const timeoutMs = timeout ?? this.defaultTimeout;
    if (timeoutMs > 0) {
      setTimeout(() => controller.abort(), timeoutMs);
    }

    return controller;
  }

  /**
   * Get an existing controller
   */
  get(key: string): AbortController | undefined {
    return this.controllers.get(key);
  }

  /**
   * Abort and remove a controller
   */
  abort(key: string): boolean {
    const controller = this.controllers.get(key);
    if (controller) {
      controller.abort();
      this.controllers.delete(key);
      return true;
    }
    return false;
  }

  /**
   * Abort all controllers
   */
  abortAll(): void {
    for (const controller of this.controllers.values()) {
      controller.abort();
    }
    this.controllers.clear();
  }

  /**
   * Remove a controller without aborting
   */
  remove(key: string): boolean {
    return this.controllers.delete(key);
  }

  /**
   * Get count of active controllers
   */
  size(): number {
    return this.controllers.size;
  }

  /**
   * Clear all controllers
   */
  clear(): void {
    this.controllers.clear();
  }
}

// ============================================================================
// Worker Thread Pool (Simulated for Cloudflare Workers)
// ============================================================================

/**
 * Task for the worker pool.
 */
interface WorkerTask<T> {
  id: string;
  task: () => Promise<T>;
  priority: number;
  resolve: (value: T) => void;
  reject: (reason: unknown) => void;
  createdAt: number;
}

/**
 * Simple worker pool for parallel processing.
 * Note: This is a simplified version for Cloudflare Workers environment.
 * For Node.js, use actual worker threads.
 */
export class WorkerPool<T = unknown> {
  private workers: number;
  private queue: WorkerTask<T>[] = [];
  private active: number = 0;
  private metrics: ConcurrencyMetrics;
  private abortControllers: Map<string, AbortController> = new Map();

  constructor(workers: number = 4) {
    this.workers = workers;
    this.metrics = new ConcurrencyMetrics();
  }

  /**
   * Submit a task to the worker pool
   */
  submit(task: () => Promise<T>, priority: number = 0): Promise<T> {
    return new Promise((resolve, reject) => {
      const workerTask: WorkerTask<T> = {
        id: crypto.randomUUID(),
        task,
        priority,
        resolve,
        reject,
        createdAt: Date.now(),
      };

      this.queue.push(workerTask);

      // Sort by priority
      this.queue.sort((a, b) => {
        if (a.priority !== b.priority) {
          return b.priority - a.priority;
        }
        return a.createdAt - b.createdAt;
      });

      this.process();
    });
  }

  /**
   * Process queued tasks
   */
  private process(): void {
    while (this.queue.length > 0 && this.active < this.workers) {
      const workerTask = this.queue.shift();
      if (!workerTask) break;

      this.active++;
      this.metrics.recordStart(workerTask.id);

      this.executeTask(workerTask)
        .catch((err) => {
          console.error('[WorkerPool] Task execution error:', err);
        })
        .finally(() => {
          this.active--;
          this.process();
        });
    }
  }

  /**
   * Execute a single task
   */
  private async executeTask(workerTask: WorkerTask<T>): Promise<void> {
    const { id, task, resolve, reject } = workerTask;

    try {
      const result = await task();
      this.metrics.recordComplete(id, true);
      resolve(result);
    } catch (error) {
      this.metrics.recordComplete(id, false);
      reject(error);
    }
  }

  /**
   * Get current metrics
   */
  getMetrics(): ConcurrencySnapshot {
    return this.metrics.getSnapshot();
  }

  /**
   * Wait for all tasks to complete
   */
  async idle(): Promise<void> {
    while (this.active > 0 || this.queue.length > 0) {
      await new Promise((resolve) => setTimeout(resolve, 50));
    }
  }

  /**
   * Clear all pending tasks
   */
  clear(): void {
    for (const task of this.queue) {
      task.reject(new Error('Task cleared from queue'));
    }
    this.queue = [];
  }
}

// ============================================================================
// Defaults and Exports
// ============================================================================

/**
 * Default concurrency limits for different operation types.
 */
export const DEFAULT_CONCURRENCY_LIMITS = {
  /** Default for general API requests */
  apiRequests: 10,
  /** Default for database operations */
  database: 20,
  /** Default for GPU-heavy operations */
  gpuOperations: 3,
  /** Default for embedding generation */
  embeddings: 5,
  /** Default for image generation */
  imageGeneration: 2,
  /** Default for file I/O operations */
  fileIO: 5,
  /** Default for batch processing */
  batchProcessing: 10,
} as const;

export default {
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
};
