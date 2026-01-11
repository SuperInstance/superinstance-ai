/**
 * Batch Manager - Shared Request Batching Infrastructure
 *
 * Provides GraphQL-style batch query support, request coalescing,
 * automatic batching, and partial failure handling for all workers.
 *
 * Features:
 * - GraphQL-style batch queries
 * - Automatic request coalescing
 * - Configurable batch size limits and timeouts
 * - Partial failure handling with detailed results
 * - Batch metrics and monitoring
 * - Response aggregation
 */

// ============================================================================
// Types
// ============================================================================

/**
 * Batch configuration options
 */
export interface BatchConfig {
  /** Maximum number of requests in a single batch */
  maxBatchSize: number;
  /** Maximum time to wait before flushing batch (ms) */
  maxBatchTimeoutMs: number;
  /** Maximum size of request payload in bytes */
  maxPayloadSizeBytes: number;
  /** Whether to enable automatic coalescing */
  enableCoalescing: boolean;
  /** Coalescing window duration (ms) */
  coalesceWindowMs: number;
}

/**
 * Default batch configuration
 */
export const DEFAULT_BATCH_CONFIG: BatchConfig = {
  maxBatchSize: 100,
  maxBatchTimeoutMs: 50, // 50ms default
  maxPayloadSizeBytes: 5 * 1024 * 1024, // 5MB
  enableCoalescing: true,
  coalesceWindowMs: 25, // 25ms coalescing window
};

/**
 * A batchable operation
 */
export interface BatchOperation<T = any> {
  /** Unique identifier for this operation */
  id: string;
  /** Operation type/name */
  operation: string;
  /** Input parameters */
  input: T;
  /** Optional priority for ordering (higher = earlier) */
  priority?: number;
  /** Optional deduplication key */
  dedupeKey?: string;
}

/**
 * Result of a single batched operation
 */
export interface BatchResult<T = any> {
  /** Operation ID */
  id: string;
  /** Whether the operation succeeded */
  success: boolean;
  /** Result data if successful */
  data?: T;
  /** Error information if failed */
  error?: {
    code: string;
    message: string;
    details?: any;
  };
}

/**
 * Aggregated batch response
 */
export interface BatchResponse<T = any> {
  /** Results for each operation */
  results: BatchResult<T>[];
  /** Overall batch statistics */
  stats: {
    totalOperations: number;
    successful: number;
    failed: number;
    processingTimeMs: number;
    batchId: string;
  };
}

/**
 * Batch query request (GraphQL-style)
 */
export interface BatchQueryRequest {
  /** Array of operations to execute */
  operations: Array<{
    id: string;
    operation: string;
    input?: any;
  }>;
  /** Optional batch config override */
  config?: Partial<BatchConfig>;
}

/**
 * Batch metrics for monitoring
 */
export interface BatchMetrics {
  /** Total batches processed */
  totalBatches: number;
  /** Total operations processed */
  totalOperations: number;
  /** Average batch size */
  avgBatchSize: number;
  /** Average processing time (ms) */
  avgProcessingTimeMs: number;
  /** Current pending operations */
  pendingOperations: number;
  /** Coalescing statistics */
  coalescingStats: {
    totalCoalesced: number;
    avgCoalesceCount: number;
  };
}

// ============================================================================
// Batch Manager Class
// ============================================================================

/**
 * Manages batching of operations with configurable behavior
 */
export class BatchManager<T = any> {
  private config: BatchConfig;
  private pendingOperations: Map<string, BatchOperation<T>>;
  private flushTimer: ReturnType<typeof setTimeout> | null;
  private resolveFlush: (() => void) | null;
  private metrics: BatchMetrics;

  constructor(config: Partial<BatchConfig> = {}) {
    this.config = { ...DEFAULT_BATCH_CONFIG, ...config };
    this.pendingOperations = new Map();
    this.flushTimer = null;
    this.resolveFlush = null;
    this.metrics = this.createEmptyMetrics();
  }

  /**
   * Create empty metrics object
   */
  private createEmptyMetrics(): BatchMetrics {
    return {
      totalBatches: 0,
      totalOperations: 0,
      avgBatchSize: 0,
      avgProcessingTimeMs: 0,
      pendingOperations: 0,
      coalescingStats: {
        totalCoalesced: 0,
        avgCoalesceCount: 0,
      },
    };
  }

  /**
   * Add an operation to the batch
   */
  async addOperation(operation: BatchOperation<T>): Promise<string> {
    const { id, dedupeKey } = operation;

    // Handle deduplication if enabled
    if (this.config.enableCoalescing && dedupeKey) {
      const existingOp = this.findOperationByDedupeKey(dedupeKey);
      if (existingOp) {
        this.metrics.coalescingStats.totalCoalesced++;
        return existingOp.id; // Return existing operation ID
      }
    }

    this.pendingOperations.set(id, operation);
    this.metrics.pendingOperations = this.pendingOperations.size;

    // Check if we should flush immediately
    if (this.shouldFlush()) {
      this.scheduleImmediateFlush();
    } else {
      this.scheduleDeferredFlush();
    }

    return id;
  }

  /**
   * Find an existing operation by dedupe key
   */
  private findOperationByDedupeKey(key: string): BatchOperation<T> | undefined {
    for (const op of this.pendingOperations.values()) {
      if (op.dedupeKey === key) {
        return op;
      }
    }
    return undefined;
  }

  /**
   * Check if batch should be flushed
   */
  private shouldFlush(): boolean {
    return this.pendingOperations.size >= this.config.maxBatchSize;
  }

  /**
   * Schedule immediate flush
   */
  private scheduleImmediateFlush(): void {
    if (this.flushTimer) {
      clearTimeout(this.flushTimer);
    }
    this.flushTimer = setTimeout(() => {
      if (this.resolveFlush) {
        this.resolveFlush();
      }
    }, 0);
  }

  /**
   * Schedule deferred flush with timeout
   */
  private scheduleDeferredFlush(): void {
    if (this.flushTimer) {
      return; // Already scheduled
    }

    this.flushTimer = setTimeout(() => {
      if (this.resolveFlush) {
        this.resolveFlush();
      }
    }, this.config.maxBatchTimeoutMs);
  }

  /**
   * Get all pending operations and clear the batch
   */
  async flush(): Promise<BatchOperation<T>[]> {
    // Wait for timer if not forced
    if (!this.resolveFlush) {
      await new Promise<void>(resolve => {
        this.resolveFlush = resolve;
        if (this.flushTimer) {
          // Timer already set, wait for it
        } else {
          // No timer set, flush immediately
          resolve();
        }
      });
    }

    // Clear timer
    if (this.flushTimer) {
      clearTimeout(this.flushTimer);
      this.flushTimer = null;
    }
    this.resolveFlush = null;

    // Get and clear operations
    const operations = Array.from(this.pendingOperations.values());

    // Sort by priority if specified
    operations.sort((a, b) => (b.priority || 0) - (a.priority || 0));

    this.pendingOperations.clear();
    this.metrics.pendingOperations = 0;

    return operations;
  }

  /**
   * Force immediate flush without waiting
   */
  forceFlush(): BatchOperation<T>[] {
    if (this.flushTimer) {
      clearTimeout(this.flushTimer);
      this.flushTimer = null;
    }
    this.resolveFlush = null;

    const operations = Array.from(this.pendingOperations.values());
    operations.sort((a, b) => (b.priority || 0) - (a.priority || 0));

    this.pendingOperations.clear();
    this.metrics.pendingOperations = 0;

    return operations;
  }

  /**
   * Execute batched operations
   */
  async executeBatch(
    handler: (operations: BatchOperation<T>[]) => Promise<BatchResult<T>[]>
  ): Promise<BatchResponse<T>> {
    const startTime = Date.now();
    const operations = await this.flush();

    if (operations.length === 0) {
      return {
        results: [],
        stats: {
          totalOperations: 0,
          successful: 0,
          failed: 0,
          processingTimeMs: Date.now() - startTime,
          batchId: this.generateBatchId(),
        },
      };
    }

    // Execute handler
    const results = await handler(operations);

    // Update metrics
    this.updateMetrics(operations.length, Date.now() - startTime, results);

    return {
      results,
      stats: {
        totalOperations: operations.length,
        successful: results.filter(r => r.success).length,
        failed: results.filter(r => !r.success).length,
        processingTimeMs: Date.now() - startTime,
        batchId: this.generateBatchId(),
      },
    };
  }

  /**
   * Update metrics after batch execution
   */
  private updateMetrics(count: number, timeMs: number, results: BatchResult<T>[]): void {
    this.metrics.totalBatches++;
    this.metrics.totalOperations += count;

    // Update averages using exponential moving average
    const alpha = 0.2; // Smoothing factor
    this.metrics.avgBatchSize =
      alpha * count + (1 - alpha) * this.metrics.avgBatchSize;
    this.metrics.avgProcessingTimeMs =
      alpha * timeMs + (1 - alpha) * this.metrics.avgProcessingTimeMs;
  }

  /**
   * Get current metrics
   */
  getMetrics(): BatchMetrics {
    return { ...this.metrics };
  }

  /**
   * Reset metrics
   */
  resetMetrics(): void {
    this.metrics = this.createEmptyMetrics();
  }

  /**
   * Generate unique batch ID
   */
  private generateBatchId(): string {
    return `batch_${Date.now()}_${crypto.randomUUID().slice(0, 8)}`;
  }

  /**
   * Update configuration
   */
  updateConfig(config: Partial<BatchConfig>): void {
    this.config = { ...this.config, ...config };
  }

  /**
   * Get current configuration
   */
  getConfig(): BatchConfig {
    return { ...this.config };
  }
}

// ============================================================================
// Batch Processor Class
// ============================================================================

/**
 * Processes batch requests with automatic handler routing
 */
export class BatchProcessor {
  private handlers: Map<string, (input: any) => Promise<any>>;
  private batchManager: BatchManager;
  private metrics: Map<string, { count: number; totalTimeMs: number }>;

  constructor(config?: Partial<BatchConfig>) {
    this.handlers = new Map();
    this.batchManager = new BatchManager(config);
    this.metrics = new Map();
  }

  /**
   * Register a handler for an operation type
   */
  registerHandler(
    operation: string,
    handler: (input: any) => Promise<any>
  ): void {
    this.handlers.set(operation, handler);
  }

  /**
   * Process a batch request
   */
  async processBatch(request: BatchQueryRequest): Promise<BatchResponse> {
    const operations = request.operations.map(op => ({
      id: op.id,
      operation: op.operation,
      input: op.input,
    }));

    // Execute batch
    return this.batchManager.executeBatch(async (batchOps) => {
      const results = await Promise.allSettled(
        batchOps.map(op => this.executeOperation(op))
      );

      return results.map((result, index) => {
        if (result.status === 'fulfilled') {
          return {
            id: batchOps[index].id,
            success: true,
            data: result.value,
          };
        } else {
          return {
            id: batchOps[index].id,
            success: false,
            error: {
              code: 'EXECUTION_ERROR',
              message: result.reason?.message || 'Unknown error',
              details: result.reason,
            },
          };
        }
      });
    });
  }

  /**
   * Execute a single operation
   */
  private async executeOperation(operation: BatchOperation): Promise<any> {
    const handler = this.handlers.get(operation.operation);

    if (!handler) {
      throw new Error(`Unknown operation: ${operation.operation}`);
    }

    const startTime = Date.now();
    const result = await handler(operation.input);
    const duration = Date.now() - startTime;

    // Track metrics
    const metrics = this.metrics.get(operation.operation) || {
      count: 0,
      totalTimeMs: 0,
    };
    metrics.count++;
    metrics.totalTimeMs += duration;
    this.metrics.set(operation.operation, metrics);

    return result;
  }

  /**
   * Get detailed metrics
   */
  getDetailedMetrics(): {
    batch: BatchMetrics;
    operations: Map<string, { count: number; avgTimeMs: number }>;
  } {
    const operationMetrics = new Map();

    for (const [op, metrics] of this.metrics.entries()) {
      operationMetrics.set(op, {
        count: metrics.count,
        avgTimeMs: metrics.count > 0 ? metrics.totalTimeMs / metrics.count : 0,
      });
    }

    return {
      batch: this.batchManager.getMetrics(),
      operations: operationMetrics,
    };
  }
}

// ============================================================================
// Helper Functions
// ============================================================================

/**
 * Create a batch result for a successful operation
 */
export function createSuccessResult<T>(id: string, data: T): BatchResult<T> {
  return {
    id,
    success: true,
    data,
  };
}

/**
 * Create a batch result for a failed operation
 */
export function createErrorResult<T>(
  id: string,
  code: string,
  message: string,
  details?: any
): BatchResult<T> {
  return {
    id,
    success: false,
    error: { code, message, details },
  };
}

/**
 * Parse batch request with validation
 */
export function parseBatchRequest(body: any): {
  valid: boolean;
  request?: BatchQueryRequest;
  errors?: string[];
} {
  if (!body || typeof body !== 'object') {
    return { valid: false, errors: ['Request body must be an object'] };
  }

  if (!Array.isArray(body.operations)) {
    return { valid: false, errors: ['operations must be an array'] };
  }

  if (body.operations.length === 0) {
    return { valid: false, errors: ['operations cannot be empty'] };
  }

  if (body.operations.length > 1000) {
    return { valid: false, errors: ['Batch size too large (max 1000)'] };
  }

  const errors: string[] = [];
  const seenIds = new Set<string>();

  for (let i = 0; i < body.operations.length; i++) {
    const op = body.operations[i];

    if (!op.id || typeof op.id !== 'string') {
      errors.push(`Operation at index ${i} missing valid id`);
    }

    if (seenIds.has(op.id)) {
      errors.push(`Duplicate operation id: ${op.id}`);
    }
    seenIds.add(op.id);

    if (!op.operation || typeof op.operation !== 'string') {
      errors.push(`Operation at index ${i} missing valid operation name`);
    }
  }

  if (errors.length > 0) {
    return { valid: false, errors };
  }

  return {
    valid: true,
    request: body as BatchQueryRequest,
  };
}

/**
 * Estimate payload size in bytes
 */
export function estimatePayloadSize(data: any): number {
  return new TextEncoder().encode(JSON.stringify(data)).length;
}

/**
 * Split batch into smaller chunks if needed
 */
export function chunkBatch<T>(
  operations: T[],
  maxSize: number,
  maxBytes: number
): T[][] {
  const chunks: T[][] = [];
  let currentChunk: T[] = [];
  let currentBytes = 0;

  for (const op of operations) {
    const size = estimatePayloadSize(op);

    if (currentChunk.length >= maxSize || currentBytes + size > maxBytes) {
      if (currentChunk.length > 0) {
        chunks.push(currentChunk);
      }
      currentChunk = [op];
      currentBytes = size;
    } else {
      currentChunk.push(op);
      currentBytes += size;
    }
  }

  if (currentChunk.length > 0) {
    chunks.push(currentChunk);
  }

  return chunks;
}
