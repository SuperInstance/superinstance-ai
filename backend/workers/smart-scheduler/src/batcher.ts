/**
 * Task Batcher - Aggregation and Batch Processing Logic
 *
 * Handles intelligent batching of tasks for cost optimization and efficient
 * resource utilization across different execution environments.
 *
 * @module batcher
 */

import { CostEstimator, type CostEstimate } from './cost-estimator';
import type {
  Task,
  TaskBatch,
  QueuedTask,
  BatchOptions,
  BatchResult,
  ExecutionLocation,
} from './index';

// ============================================================================
// Types and Interfaces
// ============================================================================

/**
 * Batching strategy definition
 */
export interface BatchStrategy {
  /** Strategy identifier */
  name: string;
  /** Maximum time to wait before flushing the batch (ms) */
  maxWait: number;
  /** Maximum number of tasks in a batch */
  maxBatch: number;
  /** Cost threshold below which batching is not worth it */
  costThreshold: number;
  /** Compatible task types for this strategy */
  compatibleTaskTypes: string[];
  /** Priority level for this strategy */
  priority: 'realtime' | 'batch' | 'economy';
  /** Preferred worker type */
  workerType: 'cpu' | 'gpu' | 'hybrid';
}

/**
 * Batch queue entry
 */
interface BatchQueueEntry {
  task: Task;
  addedAt: number;
  strategy: BatchStrategy;
  estimatedCost: number;
}

/**
 * Batch execution result
 */
interface BatchExecutionResult {
  batchId: string;
  taskCount: number;
  successful: number;
  failed: number;
  totalCost: number;
  executionTime: number;
  results: Array<{
    taskId: string;
    success: boolean;
    result?: unknown;
    error?: string;
  }>;
}

/**
 * Batch aggregation result
 */
interface BatchAggregation {
  tasks: Task[];
  strategy: BatchStrategy;
  estimatedCost: number;
  estimatedTime: number;
  savings: {
    individualCost: number;
    batchCost: number;
    savings: number;
    savingsPercentage: number;
  };
}

/**
 * Task compatibility score
 */
interface CompatibilityScore {
  taskType: string;
  score: number;
  reason: string;
}

// ============================================================================
// Constants
// ============================================================================

/**
 * Predefined batching strategies
 */
const BATCH_STRATEGIES: Record<string, BatchStrategy> = {
  /**
   * Time-based window batching
   * Collects tasks within a time window for immediate processing
   */
  'time-window': {
    name: 'time-window',
    maxWait: 5000,
    maxBatch: 100,
    costThreshold: 0.01,
    compatibleTaskTypes: ['classify', 'validate', 'extract', 'format'],
    priority: 'realtime',
    workerType: 'cpu',
  },

  /**
   * Similar task batching
   * Groups similar tasks together for efficient processing
   */
  'similar-task': {
    name: 'similar-task',
    maxWait: 10000,
    maxBatch: 50,
    costThreshold: 0.005,
    compatibleTaskTypes: ['chat', 'complete', 'summarize', 'translate'],
    priority: 'batch',
    workerType: 'cpu',
  },

  /**
   * GPU-optimized batching for heavy tasks
   * Queues for spot instances when cost is more important than speed
   */
  'spot-gpu': {
    name: 'spot-gpu',
    maxWait: 3600000, // 1 hour
    maxBatch: 1000,
    costThreshold: 0.1,
    compatibleTaskTypes: ['embed', 'analyze', 'generate-image', 'transcribe'],
    priority: 'economy',
    workerType: 'gpu',
  },

  /**
   * Mixed workload batching
   * Handles diverse task types with moderate latency requirements
   */
  'mixed-workload': {
    name: 'mixed-workload',
    maxWait: 30000,
    maxBatch: 200,
    costThreshold: 0.02,
    compatibleTaskTypes: ['*'], // Accepts all task types
    priority: 'batch',
    workerType: 'hybrid',
  },

  /**
   * Realtime embedding batching
   * Fast batching for embeddings with minimal delay
   */
  'embed-rt': {
    name: 'embed-rt',
    maxWait: 1000,
    maxBatch: 500,
    costThreshold: 0.001,
    compatibleTaskTypes: ['embed'],
    priority: 'realtime',
    workerType: 'gpu',
  },

  /**
   * Economy analysis batching
   * Best effort batching for analytical workloads
   */
  'analysis-economy': {
    name: 'analysis-economy',
    maxWait: 300000, // 5 minutes
    maxBatch: 100,
    costThreshold: 0.05,
    compatibleTaskTypes: ['analyze', 'search', 'reasoning'],
    priority: 'economy',
    workerType: 'gpu',
  },
};

/**
 * Batch efficiency thresholds
 */
const BATCH_EFFICIENCY = {
  /** Minimum number of tasks to form a batch */
  MIN_BATCH_SIZE: 2,
  /** Minimum efficiency ratio (batch cost / individual cost) */
  MIN_EFFICIENCY_RATIO: 0.7,
  /** Maximum batch age before force flush */
  MAX_BATCH_AGE: 60000, // 1 minute
  /** Maximum time a task can wait in queue */
  MAX_TASK_WAIT: 30000, // 30 seconds
};

/**
 * Task grouping categories
 */
const TASK_CATEGORIES = {
  'text-light': ['classify', 'validate', 'extract', 'format', 'parse'],
  'text-medium': ['chat', 'complete', 'summarize', 'translate', 'rewrite'],
  'text-heavy': ['analyze', 'search', 'reasoning'],
  'embedding': ['embed'],
  'media': ['generate-image', 'transcribe'],
  'generation': ['generate'],
};

// ============================================================================
// Task Batcher Class
// ============================================================================

/**
 * TaskBatcher class for intelligent task aggregation
 *
 * Groups compatible tasks together for cost-efficient batch processing.
 * Analyzes task compatibility, estimates savings, and manages the batch lifecycle.
 *
 * @example
 * ```typescript
 * const batcher = new TaskBatcher(costEstimator, db);
 * const result = await batcher.createBatch(tasks, { priority: 'batch' });
 * console.log(`Batch created with ${result.batch.tasks.length} tasks`);
 * console.log(`Expected savings: ${result.savings.savingsPercentage}%`);
 * ```
 */
export class TaskBatcher {
  private readonly costEstimator: CostEstimator;
  private readonly db?: D1Database;
  private readonly queue: Map<string, BatchQueueEntry[]> = new Map();
  private readonly activeBatches: Map<string, TaskBatch> = new Map();
  private customStrategies: Map<string, BatchStrategy> = new Map();

  /**
   * Creates a new TaskBatcher instance
   *
   * @param costEstimator - Cost estimation service
   * @param db - Optional D1 database for persistence
   */
  constructor(costEstimator: CostEstimator, db?: D1Database) {
    this.costEstimator = costEstimator;
    this.db = db;
  }

  // ========================================================================
  // Public Methods
  // ========================================================================

  /**
   * Creates a batch from multiple tasks
   *
   * Analyzes task compatibility and creates an optimal batch configuration.
   *
   * @param tasks - Tasks to batch
   * @param options - Batch options
   * @returns Batch creation result with savings information
   */
  async createBatch(
    tasks: Task[],
    options?: Partial<BatchOptions>
  ): Promise<BatchResult> {
    if (tasks.length === 0) {
      throw new Error('Cannot create batch from empty task list');
    }

    if (tasks.length === 1) {
      // Single task - no batching benefit
      const estimate = await this.costEstimator.estimate(tasks[0]);
      return {
        batch: {
          id: crypto.randomUUID(),
          tasks: [this.toQueuedTask(tasks[0])],
          priority: options?.priority || 'batch',
          estimatedCost: estimate.totalCost,
          estimatedTime: this.estimateBatchTime(tasks),
          workerType: this.selectWorkerType(tasks),
        },
        savings: {
          individualCost: estimate.totalCost,
          batchCost: estimate.totalCost,
          savings: 0,
          savingsPercentage: 0,
        },
      };
    }

    // Select appropriate strategy
    const strategy = this.selectStrategy(tasks, options);

    // Filter compatible tasks
    const compatibleTasks = this.filterCompatibleTasks(tasks, strategy);

    if (compatibleTasks.length < BATCH_EFFICIENCY.MIN_BATCH_SIZE) {
      // Not enough compatible tasks - process individually
      return this.createIndividualBatch(tasks, options);
    }

    // Calculate batch costs and savings
    const aggregation = await this.calculateBatchAggregation(compatibleTasks, strategy);

    // Limit batch size if needed
    const batchTasks = compatibleTasks.slice(0, strategy.maxBatch);

    // Create the batch
    const batch: TaskBatch = {
      id: crypto.randomUUID(),
      tasks: batchTasks.map(t => this.toQueuedTask(t)),
      priority: strategy.priority,
      estimatedCost: aggregation.estimatedCost,
      estimatedTime: aggregation.estimatedTime,
      workerType: strategy.workerType,
    };

    return {
      batch,
      savings: aggregation.savings,
    };
  }

  /**
   * Adds a task to the batch queue
   *
   * @param task - Task to queue
   * @param strategyName - Batching strategy to use
   * @returns Queue entry ID
   */
  async addToQueue(task: Task, strategyName = 'mixed-workload'): Promise<string> {
    const strategy = this.getStrategy(strategyName);
    const estimate = await this.costEstimator.estimate(task);

    const entry: BatchQueueEntry = {
      task,
      addedAt: Date.now(),
      strategy,
      estimatedCost: estimate.totalCost,
    };

    // Get or create queue for this strategy
    if (!this.queue.has(strategyName)) {
      this.queue.set(strategyName, []);
    }

    const queue = this.queue.get(strategyName)!;
    queue.push(entry);

    // Store in database if available
    if (this.db) {
      await this.db.prepare(`
        INSERT INTO task_queue (task_id, strategy, estimated_cost, queued_at, data)
        VALUES (?, ?, ?, datetime('now'), ?)
      `).bind(
        task.id,
        strategyName,
        estimate.totalCost,
        JSON.stringify(task)
      ).run();
    }

    return task.id;
  }

  /**
   * Flushes a batch queue, creating a batch from queued tasks
   *
   * @param strategyName - Strategy queue to flush
   * @param minTasks - Minimum tasks required to create a batch
   * @returns Created batch or null if insufficient tasks
   */
  async flushQueue(
    strategyName = 'mixed-workload',
    minTasks = BATCH_EFFICIENCY.MIN_BATCH_SIZE
  ): Promise<BatchResult | null> {
    const queue = this.queue.get(strategyName);

    if (!queue || queue.length < minTasks) {
      return null;
    }

    // Take tasks from queue
    const tasks = queue.splice(0, this.getStrategy(strategyName).maxBatch);

    // Create batch
    return this.createBatch(
      tasks.map(e => e.task),
      { priority: this.getStrategy(strategyName).priority }
    );
  }

  /**
   * Gets the current status of all batch queues
   *
   * @returns Queue status information
   */
  getQueueStatus(): Record<string, {
    taskCount: number;
    oldestTask: number;
    estimatedCost: number;
    strategy: BatchStrategy;
  }> {
    const status: Record<string, {
      taskCount: number;
      oldestTask: number;
      estimatedCost: number;
      strategy: BatchStrategy;
    }> = {};

    for (const [name, queue] of this.queue.entries()) {
      const oldestTask = queue.length > 0 ? queue[0].addedAt : Date.now();
      const estimatedCost = queue.reduce((sum, e) => sum + e.estimatedCost, 0);

      status[name] = {
        taskCount: queue.length,
        oldestTask,
        estimatedCost,
        strategy: this.getStrategy(name),
      };
    }

    return status;
  }

  /**
   * Registers a custom batching strategy
   *
   * @param strategy - Custom strategy definition
   */
  registerStrategy(strategy: BatchStrategy): void {
    this.customStrategies.set(strategy.name, strategy);
  }

  /**
   * Evaluates if a set of tasks should be batched
   *
   * @param tasks - Tasks to evaluate
   * @returns Batching recommendation
   */
  async shouldBatch(tasks: Task[]): Promise<{
    shouldBatch: boolean;
    reason: string;
    recommendedStrategy?: string;
    estimatedSavings?: number;
  }> {
    if (tasks.length < BATCH_EFFICIENCY.MIN_BATCH_SIZE) {
      return {
        shouldBatch: false,
        reason: `Insufficient tasks for batching (${tasks.length} < ${BATCH_EFFICIENCY.MIN_BATCH_SIZE})`,
      };
    }

    // Check if tasks are compatible
    const categories = this.groupTasksByCategory(tasks);

    if (categories.size > 1) {
      const largestCategory = Math.max(...Array.from(categories.values()).map(c => c.length));
      if (largestCategory < BATCH_EFFICIENCY.MIN_BATCH_SIZE) {
        return {
          shouldBatch: false,
          reason: 'Tasks are too diverse for efficient batching',
        };
      }
    }

    // Calculate potential savings
    const estimates = await Promise.all(
      tasks.map(t => this.costEstimator.estimate(t))
    );
    const individualCost = estimates.reduce((sum, e) => sum + e.totalCost, 0);

    // Batch discount typically 10-30%
    const batchCost = individualCost * (1 - this.calculateBatchDiscount(tasks.length));
    const estimatedSavings = individualCost - batchCost;

    const strategy = this.selectStrategy(tasks);

    return {
      shouldBatch: estimatedSavings > strategy.costThreshold,
      reason: estimatedSavings > strategy.costThreshold
        ? `Batching saves $${estimatedSavings.toFixed(6)} (${((estimatedSavings / individualCost) * 100).toFixed(1)}%)`
        : `Insufficient cost savings ($${estimatedSavings.toFixed(6)} < $${strategy.costThreshold})`,
      recommendedStrategy: strategy.name,
      estimatedSavings,
    };
  }

  /**
   * Splits a large batch into smaller optimal batches
   *
   * @param tasks - Tasks to split
   * @param maxSize - Maximum batch size
   * @returns Array of task groups
   */
  splitBatch(tasks: Task[], maxSize = 50): Task[][] {
    if (tasks.length <= maxSize) {
      return [tasks];
    }

    const batches: Task[][] = [];
    const categories = this.groupTasksByCategory(tasks);

    // Split each category into chunks
    for (const [category, categoryTasks] of categories.entries()) {
      for (let i = 0; i < categoryTasks.length; i += maxSize) {
        batches.push(categoryTasks.slice(i, i + maxSize));
      }
    }

    return batches;
  }

  /**
   * Gets active batch information
   *
   * @param batchId - Batch ID to retrieve
   * @returns Batch information or null
   */
  getActiveBatch(batchId: string): TaskBatch | null {
    return this.activeBatches.get(batchId) ?? null;
  }

  /**
   * Gets all active batches
   *
   * @returns Map of active batches
   */
  getAllActiveBatches(): Map<string, TaskBatch> {
    return new Map(this.activeBatches);
  }

  // ========================================================================
  // Private Methods
  // ========================================================================

  /**
   * Selects the appropriate batching strategy for a set of tasks
   *
   * @param tasks - Tasks to evaluate
   * @param options - User-provided options
   * @returns Selected strategy
   */
  private selectStrategy(
    tasks: Task[],
    options?: Partial<BatchOptions>
  ): BatchStrategy {
    // If priority is specified, find matching strategy
    if (options?.priority) {
      const matchingStrategy = Object.values(BATCH_STRATEGIES).find(
        s => s.priority === options.priority
      );
      if (matchingStrategy) {
        return matchingStrategy;
      }
    }

    // Analyze task types to determine best strategy
    const taskTypes = new Set(tasks.map(t => t.type));

    // Check for specialized strategies
    if (taskTypes.size === 1 && taskTypes.has('embed')) {
      return BATCH_STRATEGIES['embed-rt'];
    }

    if (taskTypes.has('generate-image') || taskTypes.has('transcribe')) {
      return BATCH_STRATEGIES['spot-gpu'];
    }

    // Check if all tasks are compatible with a specific strategy
    for (const strategy of Object.values(BATCH_STRATEGIES)) {
      if (strategy.compatibleTaskTypes.includes('*')) {
        continue; // Skip catch-all strategy for now
      }

      const allCompatible = tasks.every(t =>
        strategy.compatibleTaskTypes.includes(t.type)
      );

      if (allCompatible) {
        return strategy;
      }
    }

    // Default to mixed workload
    return BATCH_STRATEGIES['mixed-workload'];
  }

  /**
   * Filters tasks to only those compatible with the strategy
   *
   * @param tasks - Tasks to filter
   * @param strategy - Strategy to check compatibility against
   * @returns Filtered task list
   */
  private filterCompatibleTasks(tasks: Task[], strategy: BatchStrategy): Task[] {
    if (strategy.compatibleTaskTypes.includes('*')) {
      return tasks;
    }

    return tasks.filter(t => strategy.compatibleTaskTypes.includes(t.type));
  }

  /**
   * Calculates batch aggregation including costs and savings
   *
   * @param tasks - Tasks in the batch
   * @param strategy - Batching strategy being used
   * @returns Aggregation information
   */
  private async calculateBatchAggregation(
    tasks: Task[],
    strategy: BatchStrategy
  ): Promise<BatchAggregation> {
    // Get individual cost estimates
    const estimates = await Promise.all(
      tasks.map(t => this.costEstimator.estimate(t))
    );

    const individualCost = estimates.reduce((sum, e) => sum + e.totalCost, 0);

    // Apply batch discount
    const discount = this.calculateBatchDiscount(tasks.length);
    const batchCost = individualCost * (1 - discount);

    // Estimate execution time
    const estimatedTime = this.estimateBatchTime(tasks, strategy);

    return {
      tasks,
      strategy,
      estimatedCost: batchCost,
      estimatedTime,
      savings: {
        individualCost,
        batchCost,
        savings: individualCost - batchCost,
        savingsPercentage: discount * 100,
      },
    };
  }

  /**
   * Calculates the batch discount based on batch size
   *
   * @param batchSize - Number of tasks in batch
   * @returns Discount factor (0-1)
   */
  private calculateBatchDiscount(batchSize: number): number {
    // Batch discount: up to 30% for large batches
    // Curve: 10% for 10 tasks, 20% for 50 tasks, 30% for 100+ tasks
    const maxDiscount = 0.3;
    const discount = Math.min(
      maxDiscount,
      Math.log10(batchSize) * 0.1
    );

    return discount;
  }

  /**
   * Estimates batch execution time
   *
   * @param tasks - Tasks in the batch
   * @param strategy - Batching strategy
   * @returns Estimated time in milliseconds
   */
  private estimateBatchTime(
    tasks: Task[],
    strategy?: BatchStrategy
  ): number {
    // Base time per task category
    const baseTimePerTask: Record<string, number> = {
      'text-light': 50,
      'text-medium': 200,
      'text-heavy': 500,
      'embedding': 100,
      'media': 2000,
      'generation': 1000,
    };

    // Group by category
    const categories = this.groupTasksByCategory(tasks);

    let totalTime = 0;

    for (const [category, categoryTasks] of categories.entries()) {
      const taskTime = baseTimePerTask[category] || 200;
      // Parallel processing reduces time
      const parallelFactor = strategy?.workerType === 'gpu' ? 10 : strategy?.workerType === 'hybrid' ? 4 : 2;
      totalTime += (taskTime * categoryTasks.length) / parallelFactor;
    }

    // Add overhead
    totalTime += 100; // Batch setup overhead

    return Math.round(totalTime);
  }

  /**
   * Groups tasks by processing category
   *
   * @param tasks - Tasks to group
   * @returns Map of category to tasks
   */
  private groupTasksByCategory(tasks: Task[]): Map<string, Task[]> {
    const groups = new Map<string, Task[]>();

    for (const task of tasks) {
      let category = 'text-medium'; // Default

      for (const [cat, types] of Object.entries(TASK_CATEGORIES)) {
        if (types.includes(task.type)) {
          category = cat;
          break;
        }
      }

      if (!groups.has(category)) {
        groups.set(category, []);
      }

      groups.get(category)!.push(task);
    }

    return groups;
  }

  /**
   * Selects the optimal worker type for a set of tasks
   *
   * @param tasks - Tasks to evaluate
   * @returns Worker type
   */
  private selectWorkerType(tasks: Task[]): 'cpu' | 'gpu' | 'hybrid' {
    const taskTypes = new Set(tasks.map(t => t.type));

    // GPU-only task types
    const gpuTasks = ['embed', 'generate-image', 'transcribe'];
    if (Array.from(taskTypes).some(t => gpuTasks.includes(t))) {
      return 'gpu';
    }

    // CPU-only task types
    const cpuTasks = ['validate', 'classify', 'format'];
    if (Array.from(taskTypes).every(t => cpuTasks.includes(t))) {
      return 'cpu';
    }

    // Mixed workload
    return 'hybrid';
  }

  /**
   * Gets a strategy by name
   *
   * @param name - Strategy name
   * @returns Strategy definition
   * @throws Error if strategy not found
   */
  private getStrategy(name: string): BatchStrategy {
    return (
      this.customStrategies.get(name) ??
      BATCH_STRATEGIES[name] ??
      BATCH_STRATEGIES['mixed-workload']
    );
  }

  /**
   * Converts a Task to a QueuedTask
   *
   * @param task - Task to convert
   * @returns QueuedTask
   */
  private toQueuedTask(task: Task): QueuedTask {
    return {
      ...task,
      status: 'pending',
      createdAt: new Date().toISOString(),
    };
  }

  /**
   * Creates an individual batch (no batching benefit)
   *
   * @param tasks - Tasks to include
   * @param options - Batch options
   * @returns Batch result with no savings
   */
  private async createIndividualBatch(
    tasks: Task[],
    options?: Partial<BatchOptions>
  ): Promise<BatchResult> {
    const estimates = await Promise.all(
      tasks.map(t => this.costEstimator.estimate(t))
    );
    const totalCost = estimates.reduce((sum, e) => sum + e.totalCost, 0);

    return {
      batch: {
        id: crypto.randomUUID(),
        tasks: tasks.map(t => this.toQueuedTask(t)),
        priority: options?.priority || 'batch',
        estimatedCost: totalCost,
        estimatedTime: this.estimateBatchTime(tasks),
        workerType: this.selectWorkerType(tasks),
      },
      savings: {
        individualCost: totalCost,
        batchCost: totalCost,
        savings: 0,
        savingsPercentage: 0,
      },
    };
  }
}

// ============================================================================
// Helper Functions
// ============================================================================

/**
 * Gets all available batch strategies
 *
 * @returns Array of strategy definitions
 */
export function getAllStrategies(): BatchStrategy[] {
  return Object.values(BATCH_STRATEGIES);
}

/**
 * Gets a specific strategy by name
 *
 * @param name - Strategy name
 * @returns Strategy or null if not found
 */
export function getStrategy(name: string): BatchStrategy | null {
  return BATCH_STRATEGIES[name] ?? null;
}

/**
 * Calculates the optimal batch size for a task type
 *
 * @param taskType - Type of task
 * @param maxWait - Maximum wait time
 * @returns Optimal batch size
 */
export function calculateOptimalBatchSize(taskType: string, maxWait = 5000): number {
  // Find the best matching strategy
  const strategy = Object.values(BATCH_STRATEGIES).find(s =>
    s.compatibleTaskTypes.includes(taskType) ||
    s.compatibleTaskTypes.includes('*')
  );

  if (!strategy) {
    return 50; // Default
  }

  // Adjust batch size based on max wait time
  const waitRatio = maxWait / strategy.maxWait;
  return Math.min(
    Math.round(strategy.maxBatch * waitRatio),
    strategy.maxBatch
  );
}

/**
 * Checks if two task types are batch-compatible
 *
 * @param type1 - First task type
 * @param type2 - Second task type
 * @returns Whether tasks can be batched together
 */
export function areTaskTypesCompatible(type1: string, type2: string): boolean {
  for (const strategy of Object.values(BATCH_STRATEGIES)) {
    if (strategy.compatibleTaskTypes.includes('*')) {
      continue;
    }
    if (strategy.compatibleTaskTypes.includes(type1) &&
        strategy.compatibleTaskTypes.includes(type2)) {
      return true;
    }
  }

  // Check if they're in the same category
  for (const [, types] of Object.entries(TASK_CATEGORIES)) {
    if (types.includes(type1) && types.includes(type2)) {
      return true;
    }
  }

  return false;
}

/**
 * Gets the task category for a task type
 *
 * @param taskType - Type of task
 * @returns Category name or 'unknown'
 */
export function getTaskCategory(taskType: string): string {
  for (const [category, types] of Object.entries(TASK_CATEGORIES)) {
    if (types.includes(taskType)) {
      return category;
    }
  }
  return 'unknown';
}

/**
 * Estimates batch savings percentage
 *
 * @param taskCount - Number of tasks in batch
 * @returns Estimated savings percentage (0-30)
 */
export function estimateBatchSavings(taskCount: number): number {
  if (taskCount < 2) return 0;
  return Math.min(30, Math.round(Math.log10(taskCount) * 10));
}

/**
 * Validates a batch strategy definition
 *
 * @param strategy - Strategy to validate
 * @returns Validation result
 */
export function validateStrategy(strategy: BatchStrategy): {
  valid: boolean;
  errors: string[];
} {
  const errors: string[] = [];

  if (!strategy.name || strategy.name.trim() === '') {
    errors.push('Strategy name is required');
  }

  if (strategy.maxWait < 0) {
    errors.push('maxWait must be non-negative');
  }

  if (strategy.maxBatch < 1) {
    errors.push('maxBatch must be at least 1');
  }

  if (strategy.costThreshold < 0) {
    errors.push('costThreshold must be non-negative');
  }

  if (strategy.compatibleTaskTypes.length === 0) {
    errors.push('compatibleTaskTypes cannot be empty');
  }

  if (!['realtime', 'batch', 'economy'].includes(strategy.priority)) {
    errors.push('priority must be one of: realtime, batch, economy');
  }

  if (!['cpu', 'gpu', 'hybrid'].includes(strategy.workerType)) {
    errors.push('workerType must be one of: cpu, gpu, hybrid');
  }

  return {
    valid: errors.length === 0,
    errors,
  };
}
