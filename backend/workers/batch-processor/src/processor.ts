/**
 * Batch Processor
 *
 * Handles the actual processing of batched tasks.
 * Coordinates with multi-model router and GPU orchestrator.
 * Enhanced with concurrency control, Promise.allSettled, and request cancellation.
 *
 * @module processor
 */

import type {
  Batch,
  BatchTask,
  BatchResult,
  TaskResult,
  TokenUsage,
  Env,
} from './types.js';
import {
  ConcurrencyLimiter,
  allSettled,
  batch as batchProcess,
  ConcurrencyMetrics,
  AbortControllerPool,
} from '../../shared/src/concurrency';

// ============================================================================
// Processing Configuration
// ============================================================================

/**
 * Configuration for batch processing.
 */
export interface ProcessorConfig {
  /** Multi-model router URL */
  multiModelRouterUrl?: string;
  /** GPU orchestrator URL */
  gpuOrchestratorUrl?: string;
  /** Timeout for individual task processing (ms) */
  taskTimeout: number;
  /** Maximum concurrent tasks in a batch */
  maxConcurrent: number;
  /** Retry attempts for failed tasks */
  maxRetries: number;
  /** Delay between retries (ms) */
  retryDelay: number;
  /** Continue processing on partial failures */
  continueOnPartialFailure: boolean;
  /** Enable request cancellation */
  enableCancellation: boolean;
}

/**
 * Default processor configuration.
 */
export const DEFAULT_PROCESSOR_CONFIG: ProcessorConfig = {
  taskTimeout: 30000,
  maxConcurrent: 10,
  maxRetries: 3,
  retryDelay: 1000,
  continueOnPartialFailure: true,
  enableCancellation: true,
};

/**
 * Batch processor metrics
 */
class BatchProcessorMetrics {
  private metrics = new ConcurrencyMetrics();
  private batchesProcessed = 0;
  private tasksProcessed = 0;
  private totalSavings = 0;
  private partialFailures = 0;

  recordBatchStart(): void {
    this.batchesProcessed++;
  }

  recordTaskComplete(success: boolean, savings: number): void {
    this.tasksProcessed++;
    if (success) {
      this.totalSavings += savings;
    }
  }

  recordPartialFailure(): void {
    this.partialFailures++;
  }

  getSnapshot() {
    return {
      ...this.metrics.getSnapshot(),
      batchesProcessed: this.batchesProcessed,
      tasksProcessed: this.tasksProcessed,
      totalSavings: this.totalSavings,
      partialFailures: this.partialFailures,
    };
  }

  reset(): void {
    this.metrics.reset();
    this.batchesProcessed = 0;
    this.tasksProcessed = 0;
    this.totalSavings = 0;
    this.partialFailures = 0;
  }
}

// ============================================================================
// Batch Processor
// ============================================================================

/**
 * Processes batches of tasks by coordinating with AI providers.
 * Enhanced with concurrency control and improved error handling.
 */
export class BatchProcessor {
  private config: ProcessorConfig;
  private activeBatches: Map<string, AbortController>;
  private batchMetrics: BatchProcessorMetrics;
  private abortPool: AbortControllerPool;
  private concurrencyLimiter: ConcurrencyLimiter;

  constructor(config?: Partial<ProcessorConfig>) {
    this.config = { ...DEFAULT_PROCESSOR_CONFIG, ...config };
    this.activeBatches = new Map();
    this.batchMetrics = new BatchProcessorMetrics();
    this.abortPool = new AbortControllerPool(this.config.taskTimeout);
    this.concurrencyLimiter = new ConcurrencyLimiter(this.config.maxConcurrent);
  }

  /**
   * Process a batch and return results with enhanced concurrency control.
   */
  async processBatch(batch: Batch, env: Env): Promise<BatchResult> {
    const startTime = Date.now();
    const batchId = batch.id;

    this.batchMetrics.recordBatchStart();

    // Create abort controller for this batch
    const controller = new AbortController();
    this.activeBatches.set(batchId, controller);

    try {
      // Update batch status to processing
      // (This would be done by the caller via QueueManager)

      // Process tasks based on strategy using Promise.allSettled for better error handling
      const results = await this.executeBatchWithSettled(batch, env, controller.signal);

      const completedAt = Date.now();
      const processingTime = completedAt - startTime;

      // Calculate costs
      const actualCost = this.calculateActualCost(results);
      const individualCost = batch.individualCost;
      const savings = Math.max(0, individualCost - actualCost);
      const savingsPercentage = individualCost > 0 ? savings / individualCost : 0;

      // Count successes and failures
      const successCount = results.filter((r) => r.success).length;
      const failureCount = results.filter((r) => !r.success).length;

      // Record metrics
      for (const result of results) {
        this.batchMetrics.recordTaskComplete(result.success, result.cost);
      }
      if (failureCount > 0 && successCount > 0) {
        this.batchMetrics.recordPartialFailure();
      }

      return {
        batchId,
        strategy: batch.strategy,
        results,
        successCount,
        failureCount,
        actualCost,
        individualCost,
        savings,
        savingsPercentage,
        processingTime,
        avgProcessingTime: processingTime / results.length,
        status: failureCount === 0 ? 'completed' : successCount > 0 ? 'partial' : 'failed',
        timestamps: {
          createdAt: batch.createdAt,
          startedAt: startTime,
          completedAt,
        },
      };
    } finally {
      this.activeBatches.delete(batchId);
    }
  }

  /**
   * Execute batch using Promise.allSettled for better partial failure handling.
   */
  private async executeBatchWithSettled(
    batch: Batch,
    env: Env,
    abortSignal?: AbortSignal
  ): Promise<TaskResult[]> {
    const { maxConcurrent, continueOnPartialFailure } = this.config;

    // Use allSettled for concurrent execution with partial failure handling
    const { results, successes, failures } = await allSettled(
      batch.tasks.map((task) =>
        this.processTaskViaRouter(task, this.config.multiModelRouterUrl || env.MULTI_MODEL_ROUTER_URL || '', env, abortSignal)
      ),
      {
        continueOnError: continueOnPartialFailure,
        concurrency: maxConcurrent,
        abortSignal,
      }
    );

    // Convert PromiseResult to TaskResult
    const taskResults: TaskResult[] = [];

    for (let i = 0; i < results.length; i++) {
      const result = results[i];
      const task = batch.tasks[i];

      if (result.status === 'fulfilled' && result.value) {
        taskResults.push(result.value);
      } else {
        // Create error result for rejected promises
        taskResults.push({
          taskId: task.id,
          success: false,
          error: result.reason instanceof Error ? result.reason.message : String(result.reason),
          cost: 0,
          processingTime: 0,
          metadata: {
            originalEstimate: task.estimatedCost,
          },
        });
      }
    }

    return taskResults;
  }

  /**
   * Execute a batch based on its strategy.
   */
  private async executeBatch(batch: Batch, env: Env): Promise<TaskResult[]> {
    switch (batch.strategy) {
      case 'time-window':
      case 'similar-task':
      case 'user-pool':
      case 'immediate':
      case 'economy':
        return await this.processViaRouter(batch, env);

      case 'spot-gpu':
        return await this.processViaSpotGPU(batch, env);

      case 'embedding':
        return await this.processEmbeddings(batch, env);

      default:
        return await this.processViaRouter(batch, env);
    }
  }

  /**
   * Process batch via multi-model router.
   */
  private async processViaRouter(batch: Batch, env: Env): Promise<TaskResult[]> {
    const results: TaskResult[] = [];
    const routerUrl = this.config.multiModelRouterUrl || env.MULTI_MODEL_ROUTER_URL;

    // Process tasks in parallel chunks
    const chunks = this.chunkTasks(batch.tasks, this.config.maxConcurrent);

    for (const chunk of chunks) {
      const chunkResults = await Promise.all(
        chunk.map((task) => this.processTaskViaRouter(task, routerUrl, env))
      );
      results.push(...chunkResults);
    }

    return results;
  }

  /**
   * Process a single task via the router with abort signal support.
   */
  private async processTaskViaRouter(
    task: BatchTask,
    routerUrl: string,
    env: Env,
    abortSignal?: AbortSignal
  ): Promise<TaskResult> {
    const startTime = Date.now();
    const taskId = crypto.randomUUID();

    // Create timeout controller
    const timeoutController = new AbortController();
    const timeoutId = setTimeout(() => timeoutController.abort(), this.config.taskTimeout);

    // Combine abort signals
    const combinedSignal = abortSignal ?? timeoutController.signal;
    if (abortSignal) {
      abortSignal.addEventListener('abort', () => {
        clearTimeout(timeoutId);
        timeoutController.abort();
      });
    }

    try {
      // Build request to multi-model router
      const requestBody = {
        model: task.model,
        task: {
          type: task.type,
          input: task.input,
          priority: task.priority,
        },
        options: {
          timeout: this.config.taskTimeout,
        },
      };

      const response = await fetch(routerUrl, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'User-Agent': 'batch-processor/1.0',
        },
        body: JSON.stringify(requestBody),
        signal: combinedSignal,
      });

      clearTimeout(timeoutId);

      if (!response.ok) {
        throw new Error(`Router returned ${response.status}: ${response.statusText}`);
      }

      const data = await response.json();

      const processingTime = Date.now() - startTime;

      return {
        taskId: task.id,
        success: true,
        data: data.result,
        cost: data.cost || task.estimatedCost * 0.6,
        processingTime,
        tokenUsage: data.usage,
        metadata: data.metadata,
      };
    } catch (error) {
      clearTimeout(timeoutId);
      const processingTime = Date.now() - startTime;

      // Check if aborted
      if (error instanceof Error && error.name === 'AbortError') {
        return {
          taskId: task.id,
          success: false,
          error: 'Task was cancelled or timed out',
          cost: 0,
          processingTime,
          metadata: {
            originalEstimate: task.estimatedCost,
            cancelled: true,
          },
        };
      }

      return {
        taskId: task.id,
        success: false,
        error: error instanceof Error ? error.message : 'Unknown error',
        cost: 0,
        processingTime,
        metadata: {
          originalEstimate: task.estimatedCost,
        },
      };
    }
  }

  /**
   * Process batch via spot GPU.
   */
  private async processViaSpotGPU(batch: Batch, env: Env): Promise<TaskResult[]> {
    const gpuUrl = this.config.gpuOrchestratorUrl || env.GPU_ORCHESTRATOR_URL;

    if (!gpuUrl) {
      // Fallback to router if no GPU orchestrator configured
      return await this.processViaRouter(batch, env);
    }

    try {
      // Group tasks by type for GPU processing
      const groupedTasks = this.groupTasksByType(batch.tasks);

      const results: TaskResult[] = [];

      for (const [taskType, tasks] of Object.entries(groupedTasks)) {
        // Process as a batch on GPU
        const requestBody = {
          batch: {
            id: batch.id,
            tasks: tasks.map((t) => ({
              id: t.id,
              type: t.type,
              input: t.input,
            })),
          },
          options: {
            provider: 'spot',
            timeout: 300000, // 5 minutes for spot processing
          },
        };

        const response = await fetch(`${gpuUrl}/api/gpu/batch`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
          },
          body: JSON.stringify(requestBody),
        });

        if (!response.ok) {
          throw new Error(`GPU orchestrator returned ${response.status}`);
        }

        const data = await response.json();

        // Convert GPU results to task results
        for (const taskResult of data.results || []) {
          results.push({
            taskId: taskResult.id,
            success: taskResult.success ?? true,
            data: taskResult.data,
            error: taskResult.error,
            cost: taskResult.cost || 0,
            processingTime: taskResult.time || 0,
            tokenUsage: taskResult.usage,
          });
        }
      }

      return results;
    } catch (error) {
      // On error, fall back to router
      console.error('[BatchProcessor] GPU processing failed, falling back to router:', error);
      return await this.processViaRouter(batch, env);
    }
  }

  /**
   * Process embedding batch efficiently.
   */
  private async processEmbeddings(batch: Batch, env: Env): Promise<TaskResult[]> {
    const results: TaskResult[] = [];

    // Group embeddings by model
    const modelGroups = new Map<string, BatchTask[]>();

    for (const task of batch.tasks) {
      if (!modelGroups.has(task.model)) {
        modelGroups.set(task.model, []);
      }
      modelGroups.get(task.model)!.push(task);
    }

    // Process each model group
    for (const [model, tasks] of modelGroups) {
      // Combine all texts into a single batch request
      const texts: string[] = [];

      for (const task of tasks) {
        const input = task.input as { type: string; text: string | string[] };
        const taskTexts = Array.isArray(input.text) ? input.text : [input.text];
        texts.push(...taskTexts);
      }

      const startTime = Date.now();

      try {
        // Call embedding API
        const response = await fetch(env.MULTI_MODEL_ROUTER_URL || '', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            model,
            task: {
              type: 'embedding',
              input: { type: 'embedding', text: texts },
            },
            batch: true,
          }),
        });

        if (!response.ok) {
          throw new Error(`Embedding API returned ${response.status}`);
        }

        const data = await response.json();
        const embeddings = data.embeddings || [];
        const processingTime = Date.now() - startTime;

        // Distribute results back to tasks
        let embeddingIndex = 0;

        for (const task of tasks) {
          const input = task.input as { type: string; text: string | string[] };
          const taskTextCount = Array.isArray(input.text) ? input.text.length : 1;
          const taskEmbeddings = embeddings.slice(embeddingIndex, embeddingIndex + taskTextCount);

          results.push({
            taskId: task.id,
            success: true,
            data: { embeddings: taskEmbeddings },
            cost: task.estimatedCost * 0.4, // 60% discount for embedding batches
            processingTime: processingTime / tasks.length,
            tokenUsage: data.usage,
          });

          embeddingIndex += taskTextCount;
        }
      } catch (error) {
        // All tasks in this group failed
        for (const task of tasks) {
          results.push({
            taskId: task.id,
            success: false,
            error: error instanceof Error ? error.message : 'Unknown error',
            cost: 0,
            processingTime: 0,
          });
        }
      }
    }

    return results;
  }

  /**
   * Calculate actual cost from results.
   */
  private calculateActualCost(results: TaskResult[]): number {
    return results.reduce((sum, r) => sum + r.cost, 0);
  }

  /**
   * Split tasks into chunks for concurrent processing.
   */
  private chunkTasks(tasks: BatchTask[], chunkSize: number): BatchTask[][] {
    const chunks: BatchTask[][] = [];

    for (let i = 0; i < tasks.length; i += chunkSize) {
      chunks.push(tasks.slice(i, i + chunkSize));
    }

    return chunks;
  }

  /**
   * Group tasks by type.
   */
  private groupTasksByType(tasks: BatchTask[]): Record<string, BatchTask[]> {
    const groups: Record<string, BatchTask[]> = {};

    for (const task of tasks) {
      if (!groups[task.type]) {
        groups[task.type] = [];
      }
      groups[task.type].push(task);
    }

    return groups;
  }

  /**
   * Cancel a running batch.
   */
  cancelBatch(batchId: string): boolean {
    const controller = this.activeBatches.get(batchId);
    if (controller) {
      controller.abort();
      this.activeBatches.delete(batchId);
      return true;
    }
    return false;
  }

  /**
   * Cancel all active batches.
   */
  cancelAll(): void {
    for (const [batchId, controller] of this.activeBatches) {
      controller.abort();
    }
    this.activeBatches.clear();
  }

  /**
   * Get active batch count.
   */
  getActiveBatchCount(): number {
    return this.activeBatches.size;
  }

  /**
   * Get batch processor metrics.
   */
  getMetrics() {
    return this.batchMetrics.getSnapshot();
  }

  /**
   * Reset metrics.
   */
  resetMetrics(): void {
    this.batchMetrics.reset();
  }

  /**
   * Update configuration.
   */
  updateConfig(updates: Partial<ProcessorConfig>): void {
    this.config = { ...this.config, ...updates };

    // Update concurrency limiter if maxConcurrent changed
    if (updates.maxConcurrent !== undefined) {
      this.concurrencyLimiter.setConcurrency(updates.maxConcurrent);
    }
  }
}

// ============================================================================
// Task Executor for Individual Processing
// ============================================================================

/**
 * Executes individual tasks with retry logic.
 */
export class TaskExecutor {
  private config: ProcessorConfig;

  constructor(config?: Partial<ProcessorConfig>) {
    this.config = { ...DEFAULT_PROCESSOR_CONFIG, ...config };
  }

  /**
   * Execute a task with retry logic.
   */
  async executeTask(
    task: BatchTask,
    env: Env,
    retryCount: number = 0
  ): Promise<TaskResult> {
    const startTime = Date.now();

    try {
      const result = await this.executeOnce(task, env);

      if (result.success) {
        return result;
      }

      // Retry on failure
      if (retryCount < this.config.maxRetries) {
        await this.delay(this.config.retryDelay * (retryCount + 1));
        return await this.executeTask(task, env, retryCount + 1);
      }

      return result;
    } catch (error) {
      const processingTime = Date.now() - startTime;

      // Retry on exception
      if (retryCount < this.config.maxRetries) {
        await this.delay(this.config.retryDelay * (retryCount + 1));
        return await this.executeTask(task, env, retryCount + 1);
      }

      return {
        taskId: task.id,
        success: false,
        error: error instanceof Error ? error.message : 'Unknown error',
        cost: 0,
        processingTime,
      };
    }
  }

  /**
   * Execute task once without retry.
   */
  private async executeOnce(task: BatchTask, env: Env): Promise<TaskResult> {
    const startTime = Date.now();
    const routerUrl = this.config.multiModelRouterUrl || env.MULTI_MODEL_ROUTER_URL;

    const response = await fetch(routerUrl, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        model: task.model,
        task: {
          type: task.type,
          input: task.input,
        },
        options: {
          timeout: this.config.taskTimeout,
        },
      }),
      signal: AbortSignal.timeout(this.config.taskTimeout),
    });

    const processingTime = Date.now() - startTime;

    if (!response.ok) {
      return {
        taskId: task.id,
        success: false,
        error: `HTTP ${response.status}: ${response.statusText}`,
        cost: 0,
        processingTime,
      };
    }

    const data = await response.json();

    return {
      taskId: task.id,
      success: true,
      data: data.result,
      cost: data.cost || task.estimatedCost,
      processingTime,
      tokenUsage: data.usage,
    };
  }

  /**
   * Delay helper for retries.
   */
  private delay(ms: number): Promise<void> {
    return new Promise((resolve) => setTimeout(resolve, ms));
  }
}

// ============================================================================
// Result Aggregator
// ============================================================================

/**
 * Aggregates results from multiple processing attempts.
 */
export class ResultAggregator {
  /**
   * Aggregate partial results.
   */
  static aggregateResults(resultSets: TaskResult[][]): TaskResult[] {
    const resultMap = new Map<string, TaskResult>();

    for (const results of resultSets) {
      for (const result of results) {
        const existing = resultMap.get(result.taskId);

        if (!existing || (result.success && !existing.success)) {
          resultMap.set(result.taskId, result);
        } else if (result.success && existing.success) {
          // Keep the one with lower cost
          if (result.cost < existing.cost) {
            resultMap.set(result.taskId, result);
          }
        }
      }
    }

    return Array.from(resultMap.values());
  }

  /**
   * Merge results into a batch result.
   */
  static mergeIntoBatch(
    batchId: string,
    strategy: string,
    results: TaskResult[],
    createdAt: number,
    individualCost: number
  ): BatchResult {
    const successCount = results.filter((r) => r.success).length;
    const failureCount = results.filter((r) => !r.success).length;
    const actualCost = results.reduce((sum, r) => sum + r.cost, 0);
    const savings = Math.max(0, individualCost - actualCost);
    const savingsPercentage = individualCost > 0 ? savings / individualCost : 0;
    const processingTime = results.reduce((sum, r) => sum + r.processingTime, 0);

    return {
      batchId,
      strategy,
      results,
      successCount,
      failureCount,
      actualCost,
      individualCost,
      savings,
      savingsPercentage,
      processingTime,
      avgProcessingTime: processingTime / results.length,
      status: failureCount === 0 ? 'completed' : successCount > 0 ? 'partial' : 'failed',
      timestamps: {
        createdAt,
        startedAt: createdAt,
        completedAt: Date.now(),
      },
    };
  }

  /**
   * Create fallback results for failed tasks.
   */
  static createFallbackResults(tasks: BatchTask[], error: string): TaskResult[] {
    return tasks.map((task) => ({
      taskId: task.id,
      success: false,
      error,
      cost: 0,
      processingTime: 0,
      metadata: {
        originalEstimate: task.estimatedCost,
      },
    }));
  }
}

// ============================================================================
// Token Usage Calculator
// ============================================================================

/**
 * Calculates and tracks token usage.
 */
export class TokenUsageCalculator {
  /**
   * Estimate tokens for text input.
   */
  static estimateTokens(text: string): number {
    // Rough estimate: ~4 characters per token
    return Math.ceil(text.length / 4);
  }

  /**
   * Calculate cost from token usage.
   */
  static calculateCost(
    inputTokens: number,
    outputTokens: number,
    inputCostPerMillion: number,
    outputCostPerMillion: number
  ): number {
    const inputCost = (inputTokens / 1_000_000) * inputCostPerMillion;
    const outputCost = (outputTokens / 1_000_000) * outputCostPerMillion;
    return inputCost + outputCost;
  }

  /**
   * Aggregate token usage from results.
   */
  static aggregateUsage(results: TaskResult[]): TokenUsage {
    let inputTokens = 0;
    let outputTokens = 0;
    let totalCost = 0;

    for (const result of results) {
      if (result.tokenUsage) {
        inputTokens += result.tokenUsage.inputTokens;
        outputTokens += result.tokenUsage.outputTokens;
      }
      totalCost += result.cost;
    }

    return {
      inputTokens,
      outputTokens,
      totalTokens: inputTokens + outputTokens,
      costPerMillion: (totalCost / (inputTokens + outputTokens)) * 1_000_000,
    };
  }
}

// ============================================================================
// Default Exports
// ============================================================================

export default {
  BatchProcessor,
  TaskExecutor,
  ResultAggregator,
  TokenUsageCalculator,
  DEFAULT_PROCESSOR_CONFIG,
};
