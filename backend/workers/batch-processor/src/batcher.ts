/**
 * Main Batch Processor
 *
 * Core orchestrator for batch processing operations.
 * Coordinates queue management, task aggregation, and batch execution.
 *
 * @module batcher
 */

import type {
  Batch,
  BatchTask,
  BatchResult,
  BatchStatus,
  Task,
  AddTaskRequest,
  AddTaskResponse,
  ProcessBatchRequest,
  BatchStatusResponse,
  StrategiesResponse,
  Env,
  TaskGroup,
} from './types.js';

import { QueueManager } from './queue.js';
import { StrategyRegistry, StrategySelector, isBatchReady } from './strategies.js';
import { AggregationService } from './aggregator.js';
import { BatchProcessor, ResultAggregator } from './processor.js';
import {
  SpotGPUScheduler,
  SpotQueueManager,
  SpotGPUProcessor,
} from './spot-manager.js';

// ============================================================================
// Batch Processor Service
// ============================================================================

/**
 * Main service for batch processing operations.
 */
export class BatchProcessorService {
  private queue: QueueManager;
  private strategies: StrategyRegistry;
  private selector: StrategySelector;
  private aggregator: AggregationService;
  private processor: BatchProcessor;
  private spotScheduler: SpotGPUScheduler;
  private spotQueue: SpotQueueManager;
  private spotProcessor: SpotGPUProcessor;

  constructor(private env: Env) {
    this.queue = new QueueManager(env.DB!);
    this.strategies = new StrategyRegistry();
    this.selector = new StrategySelector(this.strategies);
    this.aggregator = new AggregationService();
    this.processor = new BatchProcessor({
      multiModelRouterUrl: env.MULTI_MODEL_ROUTER_URL,
      gpuOrchestratorUrl: env.GPU_ORCHESTRATOR_URL,
    });
    this.spotScheduler = new SpotGPUScheduler();
    this.spotQueue = new SpotQueueManager(env.DB!, this.spotScheduler);
    this.spotProcessor = new SpotGPUProcessor(this.spotQueue, env.GPU_ORCHESTRATOR_URL);
  }

  // ========================================================================
  // Task Management
  // ========================================================================

  /**
   * Add a task to the batch queue.
   */
  async addTask(request: AddTaskRequest): Promise<AddTaskResponse> {
    const { task, userId, strategy: preferredStrategy, maxWait, priority } = request;

    // Select strategy
    const strategyName =
      preferredStrategy && this.strategies.isEnabled(preferredStrategy)
        ? preferredStrategy
        : this.selector.selectForTask(task)?.name ?? 'time-window';

    const strategy = this.strategies.get(strategyName);
    if (!strategy) {
      throw new Error(`Invalid strategy: ${strategyName}`);
    }

    // Apply priority override if specified
    const effectiveTask = priority ? { ...task, priority } : task;
    const effectiveMaxWait = maxWait ?? strategy.maxWait;

    // Add to queue
    const batchTask = await this.queue.addTask(effectiveTask, userId, strategyName, effectiveMaxWait);

    // Estimate completion time
    const estimatedCompletion = this.estimateCompletion(batchTask, strategy);

    // Calculate expected savings
    const expectedSavings = strategy.estimatedSavings * effectiveTask.estimatedCost;

    return {
      queueId: batchTask.queueId,
      taskId: batchTask.id,
      estimatedCompletion,
      strategy: strategyName,
      expectedSavings,
    };
  }

  /**
   * Add multiple tasks to the batch queue.
   */
  async addTasks(requests: AddTaskRequest[]): Promise<AddTaskResponse[]> {
    const responses: AddTaskResponse[] = [];

    for (const req of requests) {
      try {
        const response = await this.addTask(req);
        responses.push(response);
      } catch (error) {
        // Add failed response for this task
        responses.push({
          queueId: '',
          taskId: req.task.id,
          estimatedCompletion: 0,
          strategy: req.strategy ?? 'time-window',
          expectedSavings: 0,
        });
      }
    }

    return responses;
  }

  // ========================================================================
  // Batch Management
  // ========================================================================

  /**
   * Process pending tasks and create batches.
   */
  async processPendingBatches(): Promise<Batch[]> {
    const createdBatches: Batch[] = [];

    // Process each strategy separately
    for (const strategy of this.strategies.getAll()) {
      // Handle spot-gpu separately
      if (strategy.name === 'spot-gpu') {
        await this.processSpotGPUQueue();
        continue;
      }

      // Get pending tasks for this strategy
      const pendingTasks = await this.queue.getPendingTasks(strategy.name, strategy.maxBatch);

      if (pendingTasks.length === 0) {
        continue;
      }

      // Aggregate tasks into groups
      const groups = await this.aggregator.aggregateTasks(pendingTasks);

      for (const group of groups) {
        // Check if group is ready for processing
        const oldestTask = group.tasks[0];
        const ready = isBatchReady(group.tasks, strategy, oldestTask.addedAt);

        if (ready || group.ready) {
          // Create batch
          const batchId = crypto.randomUUID();
          await this.queue.createBatch(batchId, strategy.name, group.tasks);

          const batch = await this.queue.getBatch(batchId);
          if (batch) {
            createdBatches.push(batch);
          }
        }
      }
    }

    return createdBatches;
  }

  /**
   * Process a specific batch immediately.
   */
  async processBatch(request: ProcessBatchRequest): Promise<BatchResult> {
    const { batchId, force = true } = request;

    const batch = await this.queue.getBatch(batchId);
    if (!batch) {
      throw new Error(`Batch not found: ${batchId}`);
    }

    if (batch.status === 'completed' || batch.status === 'processing') {
      throw new Error(`Batch cannot be processed: current status is ${batch.status}`);
    }

    // Update status to processing
    await this.queue.updateBatchStatus(batchId, 'processing', { startedAt: Date.now() });
    await this.queue.updateTaskStatuses(
      batch.tasks.map((t) => t.queueId),
      'processing'
    );

    // Process the batch
    const result = await this.processor.processBatch(batch, this.env);

    // Update batch with results
    await this.queue.updateBatchStatus(
      batchId,
      result.status,
      {
        completedAt: result.timestamps.completedAt,
        batchCost: result.actualCost,
        savings: result.savings,
      }
    );

    // Update individual task statuses
    for (const taskResult of result.results) {
      const task = batch.tasks.find((t) => t.id === taskResult.taskId);
      if (task) {
        await this.queue.updateTaskStatuses(
          [task.queueId],
          taskResult.success ? 'completed' : 'failed',
          undefined,
          taskResult.error
        );
      }
    }

    return result;
  }

  /**
   * Get batch status.
   */
  async getBatchStatus(batchId: string): Promise<BatchStatusResponse> {
    const batch = await this.queue.getBatch(batchId);

    if (!batch) {
      throw new Error(`Batch not found: ${batchId}`);
    }

    const completedCount = batch.tasks.filter((t) => t.status === 'completed').length;
    const failedCount = batch.tasks.filter((t) => t.status === 'failed').length;

    return {
      batchId: batch.id,
      status: batch.status,
      taskCount: batch.tasks.length,
      completedCount,
      failedCount,
      savings: batch.savings,
      timestamps: {
        createdAt: batch.createdAt,
        startedAt: batch.startedAt,
        completedAt: batch.completedAt,
        expectedCompletion: batch.metadata.expectedCompletion,
      },
    };
  }

  /**
   * Get batch results.
   */
  async getBatchResults(batchId: string): Promise<BatchResult | null> {
    const batch = await this.queue.getBatch(batchId);

    if (!batch) {
      return null;
    }

    if (batch.status !== 'completed' && batch.status !== 'partial' && batch.status !== 'failed') {
      // Batch not yet complete
      return null;
    }

    // Reconstruct result from batch data
    const completedTasks = batch.tasks.filter((t) => t.status === 'completed');
    const failedTasks = batch.tasks.filter((t) => t.status === 'failed');

    return {
      batchId: batch.id,
      strategy: batch.strategy,
      results: batch.results ?? [],
      successCount: completedTasks.length,
      failureCount: failedTasks.length,
      actualCost: batch.batchCost ?? batch.individualCost,
      individualCost: batch.individualCost,
      savings: batch.savings ?? 0,
      savingsPercentage: batch.individualCost > 0 ? (batch.savings ?? 0) / batch.individualCost : 0,
      processingTime: (batch.completedAt ?? batch.startedAt ?? batch.createdAt) - batch.createdAt,
      avgProcessingTime: 0,
      status: batch.status,
      timestamps: {
        createdAt: batch.createdAt,
        startedAt: batch.startedAt ?? batch.createdAt,
        completedAt: batch.completedAt ?? batch.startedAt ?? batch.createdAt,
      },
    };
  }

  // ========================================================================
  // Spot GPU Management
  // ========================================================================

  /**
   * Queue a batch for spot GPU processing.
   */
  async queueForSpotGPU(
    batchId: string,
    userId: string,
    deadline: number,
    desiredTime?: number,
    region?: string
  ): Promise<string> {
    const batch = await this.queue.getBatch(batchId);

    if (!batch) {
      throw new Error(`Batch not found: ${batchId}`);
    }

    const entry = await this.spotQueue.queueBatch(batch, userId, desiredTime, region);

    return entry.id;
  }

  /**
   * Process the spot GPU queue.
   */
  async processSpotGPUQueue(): Promise<{
    processed: number;
    failed: number;
    skipped: number;
  }> {
    return await this.spotProcessor.processReadyEntries(this.env);
  }

  /**
   * Check spot GPU availability.
   */
  async checkSpotGPUAvailable(): Promise<boolean> {
    return await this.spotScheduler.checkAvailability(this.env);
  }

  // ========================================================================
  // Strategy Management
  // ========================================================================

  /**
   * Get all available strategies.
   */
  getStrategies(): StrategiesResponse {
    const strategies = this.strategies.getAll();
    const activeStrategies = strategies.filter((s) => s.enabled).map((s) => s.name);

    return {
      strategies,
      activeStrategies,
      recommendations: this.selector.getRecommendations(),
    };
  }

  /**
   * Configure a strategy.
   */
  configureStrategy(name: string, config: { enabled?: boolean; maxWait?: number; maxBatch?: number }): boolean {
    return this.strategies.configure(name, {
      enabled: config.enabled,
      maxWait: config.maxWait,
      maxBatch: config.maxBatch,
    });
  }

  // ========================================================================
  // Statistics and Monitoring
  // ========================================================================

  /**
   * Get overall queue statistics.
   */
  async getStatistics() {
    const queueStats = await this.queue.getQueueStats();
    const spotStats = await this.spotQueue.getStats();

    const strategyStats: Record<string, {
      totalBatches: number;
      totalTasks: number;
      avgBatchSize: number;
      totalSavings: number;
    }> = {};

    for (const strategy of this.strategies.getAll()) {
      if (strategy.enabled) {
        strategyStats[strategy.name] = await this.queue.getStrategyStats(strategy.name);
      }
    }

    return {
      queue: queueStats,
      spot: spotStats,
      strategies: strategyStats,
      totalSavings: queueStats.totalSavings,
    };
  }

  /**
   * Get user-specific statistics.
   */
  async getUserStatistics(userId: string) {
    const batches = await this.queue.getUserBatches(userId);
    const spotEntries = await this.spotQueue.getUserEntries(userId);

    let totalTasks = 0;
    let completedTasks = 0;
    let failedTasks = 0;
    let totalCost = 0;
    let totalSavings = 0;

    for (const batch of batches) {
      totalTasks += batch.tasks.length;
      completedTasks += batch.tasks.filter((t) => t.status === 'completed').length;
      failedTasks += batch.tasks.filter((t) => t.status === 'failed').length;
      totalCost += batch.batchCost ?? batch.individualCost;
      totalSavings += batch.savings ?? 0;
    }

    return {
      userId,
      totalTasks,
      completedTasks,
      failedTasks,
      pendingTasks: totalTasks - completedTasks - failedTasks,
      totalCost,
      totalSavings,
      batches: batches.length,
      spotEntries: spotEntries.length,
    };
  }

  // ========================================================================
  // Maintenance
  // ========================================================================

  /**
   * Run maintenance tasks.
   */
  async runMaintenance(): Promise<{
    expiredTasks: number;
    cleanedBatches: number;
    cleanedSpotEntries: number;
  }> {
    const expiredTasks = await this.queue.expireTasks();
    const cleanedBatches = await this.queue.cleanupOldBatches(7);
    const cleanedSpotEntries = await this.spotQueue.cleanup(30);

    return {
      expiredTasks,
      cleanedBatches,
      cleanedSpotEntries,
    };
  }

  // ========================================================================
  // Private Helpers
  // ========================================================================

  /**
   * Estimate completion time for a task.
   */
  private estimateCompletion(task: BatchTask, strategy: { name: string; maxWait: number }): number {
    // For time-window strategy, use maxWait
    if (strategy.name === 'time-window') {
      return task.addedAt + strategy.maxWait;
    }

    // For spot-gpu, use the optimal time calculation
    if (strategy.name === 'spot-gpu') {
      return this.spotScheduler.calculateOptimalTime(task.deadline);
    }

    // Default: use task deadline or maxWait
    return Math.min(task.deadline, task.addedAt + strategy.maxWait);
  }
}

// ============================================================================
// Batch Coordinator (for scheduled processing)
// ============================================================================

/**
 * Coordinates periodic batch processing.
 */
export class BatchCoordinator {
  private processor: BatchProcessorService;
  private processingInterval?: number;
  private isProcessing = false;

  constructor(processor: BatchProcessorService) {
    this.processor = processor;
  }

  /**
   * Start automatic batch processing.
   */
  start(intervalMs: number = 5000): void {
    if (this.processingInterval) {
      return; // Already started
    }

    this.processingInterval = setInterval(async () => {
      if (this.isProcessing) {
        return;
      }

      try {
        this.isProcessing = true;
        await this.processCycle();
      } catch (error) {
        console.error('[BatchCoordinator] Error in process cycle:', error);
      } finally {
        this.isProcessing = false;
      }
    }, intervalMs) as unknown as number;
  }

  /**
   * Stop automatic batch processing.
   */
  stop(): void {
    if (this.processingInterval) {
      clearInterval(this.processingInterval);
      this.processingInterval = undefined;
    }
  }

  /**
   * Run a single processing cycle.
   */
  async processCycle(): Promise<{
    batchesCreated: number;
    batchesProcessed: number;
    spotProcessed: number;
  }> {
    // Create batches from pending tasks
    const batchesCreated = await this.processor.processPendingBatches();

    // Process ready batches
    let batchesProcessed = 0;
    for (const batch of batchesCreated) {
      try {
        await this.processor.processBatch({ batchId: batch.id });
        batchesProcessed++;
      } catch (error) {
        console.error(`[BatchCoordinator] Error processing batch ${batch.id}:`, error);
      }
    }

    // Process spot GPU queue
    const spotResult = await this.processor.processSpotGPUQueue();

    return {
      batchesCreated: batchesCreated.length,
      batchesProcessed,
      spotProcessed: spotResult.processed,
    };
  }

  /**
   * Check if currently processing.
   */
  isActive(): boolean {
    return this.isProcessing;
  }
}

// ============================================================================
// Default Exports
// ============================================================================

export default {
  BatchProcessorService,
  BatchCoordinator,
};
