/**
 * Batch Processing Strategies
 *
 * Defines all batching strategies for optimizing AI API calls.
 * Each strategy has different trade-offs between latency and cost savings.
 *
 * Strategies:
 * 1. Time-window batching: Wait up to 5s for batch to fill (50-70% savings)
 * 2. Similar-task batching: Group same-model calls (30-50% savings)
 * 3. Spot GPU batching: Overnight batch processing (80-90% savings)
 * 4. User-pool batching: Cross-user aggregation (40-60% savings)
 *
 * @module strategies
 */

import type {
  BatchStrategy,
  StrategyConfig,
  Task,
  TaskType,
  TaskPriority,
} from './types.js';

// ============================================================================
// Default Strategy Definitions
// ============================================================================

/**
 * All available batch strategies with their default configurations.
 */
export const DEFAULT_STRATEGIES: Record<string, BatchStrategy> = {
  /**
   * Time-window batching strategy.
   *
   * Waits for a short time window (default 5s) to accumulate tasks.
   * Best for non-urgent tasks where some latency is acceptable.
   *
   * Savings: 50-70% by reducing API call overhead
   * Latency: 0-5000ms additional wait
   */
  'time-window': {
    name: 'time-window',
    description:
      'Accumulates tasks over a short time window (default 5s) before processing. ' +
      'Best for non-urgent tasks where some latency is acceptable. ' +
      'Savings come from reduced API call overhead and better batch pricing.',
    maxWait: 5000,
    maxBatch: 100,
    costThreshold: 0.01,
    estimatedSavings: 0.60,
    compatibleTaskTypes: [
      'chat-completion',
      'text-completion',
      'code-completion',
      'summarization',
      'translation',
    ],
    priorityMultiplier: 1.0,
    enabled: true,
  },

  /**
   * Similar-task batching strategy.
   *
   * Groups tasks that use the same model and are similar in nature.
   * Maximizes batch efficiency by ensuring consistent processing.
   *
   * Savings: 30-50% from provider batch discounts
   * Latency: 0-10000ms depending on accumulation
   */
  'similar-task': {
    name: 'similar-task',
    description:
      'Groups tasks using the same model and similar input structure. ' +
      'Maximizes efficiency through consistent processing and provider batch discounts. ' +
      'Ideal for multiple requests of the same type.',
    maxWait: 10000,
    maxBatch: 50,
    costThreshold: 0.005,
    estimatedSavings: 0.40,
    compatibleTaskTypes: [
      'chat-completion',
      'embedding',
      'text-completion',
      'classification',
      'analysis',
    ],
    priorityMultiplier: 1.2,
    enabled: true,
  },

  /**
   * Spot GPU batching strategy.
   *
   * Queues tasks for spot GPU instance processing during low-cost windows.
   * Best for non-urgent, compute-intensive tasks.
   *
   * Savings: 80-90% from spot instance pricing
   * Latency: Variable (hours), scheduled processing
   */
  'spot-gpu': {
    name: 'spot-gpu',
    description:
      'Queues tasks for spot GPU instance processing during low-cost windows (overnight). ' +
      'Best for non-urgent, compute-intensive tasks like image generation or large embeddings. ' +
      'Massive savings but higher latency.',
    maxWait: 3600000, // 1 hour max
    maxBatch: 1000,
    costThreshold: 0.1,
    estimatedSavings: 0.85,
    compatibleTaskTypes: [
      'image-generation',
      'embedding',
      'analysis',
      'classification',
    ],
    priorityMultiplier: 0.5,
    enabled: true,
  },

  /**
   * User-pool batching strategy.
   *
   * Aggregates tasks across multiple users for bulk processing.
   * Maximizes batch sizes and provider discounts.
   *
   * Savings: 40-60% from volume discounts
   * Latency: 0-15000ms
   */
  'user-pool': {
    name: 'user-pool',
    description:
      'Aggregates tasks across multiple users for bulk processing. ' +
      'Maximizes batch sizes and qualifies for volume discounts. ' +
      'Best for applications with many concurrent users.',
    maxWait: 15000,
    maxBatch: 200,
    costThreshold: 0.02,
    estimatedSavings: 0.50,
    compatibleTaskTypes: [
      'chat-completion',
      'embedding',
      'text-completion',
      'classification',
      'summarization',
    ],
    priorityMultiplier: 0.8,
    enabled: true,
  },

  /**
   * Immediate/realtime strategy (minimal batching).
   *
   * Processes tasks as quickly as possible with minimal batching.
   * Used for urgent, low-latency requirements.
   *
   * Savings: 10-20% (minimal)
   * Latency: <100ms
   */
  immediate: {
    name: 'immediate',
    description:
      'Processes tasks immediately with minimal batching. ' +
      'Designed for urgent, real-time applications where latency is critical. ' +
      'Minimal cost savings but fastest response.',
    maxWait: 100,
    maxBatch: 10,
    costThreshold: 1.0,
    estimatedSavings: 0.15,
    compatibleTaskTypes: [
      'chat-completion',
      'code-completion',
      'text-completion',
    ],
    priorityMultiplier: 2.0,
    enabled: true,
  },

  /**
   * Embedding-optimized strategy.
   *
   * Specialized for embedding generation with efficient batching.
   * Many providers offer better rates for embedding batches.
   *
   * Savings: 40-60%
   * Latency: 500-5000ms
   */
  embedding: {
    name: 'embedding',
    description:
      'Optimized for embedding generation with efficient batching. ' +
      'Many providers offer significantly better rates for embedding batches. ' +
      'Handles large document collections efficiently.',
    maxWait: 3000,
    maxBatch: 500,
    costThreshold: 0.001,
    estimatedSavings: 0.50,
    compatibleTaskTypes: ['embedding'],
    priorityMultiplier: 1.0,
    enabled: true,
  },

  /**
   * Economy strategy for maximum savings.
   *
   * Aggressive batching for maximum cost optimization.
   * Best for background tasks and non-urgent processing.
   *
   * Savings: 60-80%
   * Latency: 10000-60000ms
   */
  economy: {
    name: 'economy',
    description:
      'Aggressive batching for maximum cost optimization. ' +
      'Best for background tasks, analytics, and non-urgent processing. ' +
      'Highest savings but significant latency.',
    maxWait: 60000,
    maxBatch: 500,
    costThreshold: 0.01,
    estimatedSavings: 0.70,
    compatibleTaskTypes: [
      'classification',
      'summarization',
      'translation',
      'analysis',
      'embedding',
    ],
    priorityMultiplier: 0.3,
    enabled: true,
  },
};

// ============================================================================
// Strategy Registry
// ============================================================================

/**
 * Strategy registry manages all available strategies.
 */
export class StrategyRegistry {
  private strategies: Map<string, BatchStrategy>;
  private configs: Map<string, StrategyConfig>;

  constructor() {
    this.strategies = new Map();
    this.configs = new Map();
    this.loadDefaultStrategies();
  }

  /**
   * Load default strategies into the registry.
   */
  private loadDefaultStrategies(): void {
    for (const strategy of Object.values(DEFAULT_STRATEGIES)) {
      this.strategies.set(strategy.name, strategy);
      this.configs.set(strategy.name, {
        enabled: strategy.enabled,
      });
    }
  }

  /**
   * Get a strategy by name.
   */
  get(name: string): BatchStrategy | undefined {
    const strategy = this.strategies.get(name);
    if (!strategy) {
      return undefined;
    }

    const config = this.configs.get(name);
    if (!config || !config.enabled) {
      return undefined;
    }

    // Apply config overrides
    const result: BatchStrategy = {
      ...strategy,
      ...(config.maxWait !== undefined && { maxWait: config.maxWait }),
      ...(config.maxBatch !== undefined && { maxBatch: config.maxBatch }),
      ...(config.costThreshold !== undefined && { costThreshold: config.costThreshold }),
      enabled: config.enabled,
    };

    return result;
  }

  /**
   * Get all active strategies.
   */
  getAll(): BatchStrategy[] {
    const active: BatchStrategy[] = [];
    for (const [name, strategy] of this.strategies) {
      const s = this.get(name);
      if (s) {
        active.push(s);
      }
    }
    return active;
  }

  /**
   * Get all strategy names.
   */
  getNames(): string[] {
    return Array.from(this.strategies.keys());
  }

  /**
   * Check if a strategy exists and is enabled.
   */
  isEnabled(name: string): boolean {
    const strategy = this.get(name);
    return strategy?.enabled ?? false;
  }

  /**
   * Update strategy configuration.
   */
  configure(name: string, config: StrategyConfig): boolean {
    if (!this.strategies.has(name)) {
      return false;
    }

    this.configs.set(name, {
      ...this.configs.get(name),
      ...config,
    });

    return true;
  }

  /**
   * Add or update a custom strategy.
   */
  register(strategy: BatchStrategy): void {
    this.strategies.set(strategy.name, strategy);
    if (!this.configs.has(strategy.name)) {
      this.configs.set(strategy.name, {
        enabled: strategy.enabled,
      });
    }
  }

  /**
   * Remove a strategy.
   */
  unregister(name: string): boolean {
    if (!this.strategies.has(name)) {
      return false;
    }

    this.strategies.delete(name);
    this.configs.delete(name);
    return true;
  }

  /**
   * Get strategies compatible with a task type.
   */
  getCompatible(taskType: TaskType): BatchStrategy[] {
    return this.getAll().filter((s) =>
      s.compatibleTaskTypes.includes(taskType)
    );
  }

  /**
   * Reset all configurations to defaults.
   */
  reset(): void {
    this.configs.clear();
    this.loadDefaultStrategies();
  }
}

// ============================================================================
// Strategy Selection Logic
// ============================================================================

/**
 * Strategy selector determines the optimal strategy for a task.
 */
export class StrategySelector {
  private registry: StrategyRegistry;

  constructor(registry?: StrategyRegistry) {
    this.registry = registry ?? new StrategyRegistry();
  }

  /**
   * Select the best strategy for a task.
   */
  selectForTask(task: Task, options?: SelectionOptions): BatchStrategy | null {
    const compatible = this.registry.getCompatible(task.type);

    if (compatible.length === 0) {
      return null;
    }

    // Filter by priority requirements
    const candidates = this.filterByPriority(compatible, task);

    // Filter by latency requirements
    const latencyFiltered = this.filterByLatency(candidates, task);

    // Filter by cost threshold
    const costFiltered = this.filterByCost(latencyFiltered, task);

    if (costFiltered.length === 0) {
      // Fallback to immediate strategy if available
      return this.registry.get('immediate') ?? compatible[0];
    }

    // Sort by score and return best
    const scored = this.scoreStrategies(costFiltered, task, options);
    scored.sort((a, b) => b.score - a.score);

    return scored[0]?.strategy ?? null;
  }

  /**
   * Filter strategies by task priority.
   */
  private filterByPriority(strategies: BatchStrategy[], task: Task): BatchStrategy[] {
    const priorityMap: Record<TaskPriority, number> = {
      urgent: 3,
      high: 2,
      normal: 1,
      low: 0,
    };

    const taskPriority = priorityMap[task.priority] ?? 1;

    return strategies.filter((s) => {
      const minPriority = 1; // Can be configured
      return taskPriority >= minPriority;
    });
  }

  /**
   * Filter strategies by latency requirements.
   */
  private filterByLatency(strategies: BatchStrategy[], task: Task): BatchStrategy[] {
    const maxLatency = task.maxLatency;

    if (!maxLatency) {
      return strategies;
    }

    return strategies.filter((s) => s.maxWait <= maxLatency);
  }

  /**
   * Filter strategies by cost threshold.
   */
  private filterByCost(strategies: BatchStrategy[], task: Task): BatchStrategy[] {
    return strategies.filter((s) => task.estimatedCost >= s.costThreshold);
  }

  /**
   * Score strategies for selection.
   */
  private scoreStrategies(
    strategies: BatchStrategy[],
    task: Task,
    options?: SelectionOptions
  ): Array<{ strategy: BatchStrategy; score: number }> {
    const weights = options?.weights ?? {
      savings: 1.0,
      latency: 1.0,
      batch: 0.5,
    };

    return strategies.map((strategy) => {
      let score = 0;

      // Savings score (higher is better)
      score += strategy.estimatedSavings * weights.savings * 100;

      // Latency score (lower is better, so invert)
      const latencyScore = 1 - Math.min(strategy.maxWait / 60000, 1);
      score += latencyScore * weights.latency * 50;

      // Batch capacity score
      const batchScore = strategy.maxBatch / 100;
      score += batchScore * weights.batch * 20;

      // Priority multiplier
      score *= strategy.priorityMultiplier;

      // Urgency boost
      if (task.priority === 'urgent') {
        score /= strategy.maxWait / 1000;
      }

      return { strategy, score };
    });
  }

  /**
   * Get recommended strategy for each task type.
   */
  getRecommendations(): Record<TaskType, string> {
    const recommendations: Partial<Record<TaskType, string>> = {};

    const taskTypes: TaskType[] = [
      'chat-completion',
      'embedding',
      'image-generation',
      'text-completion',
      'code-completion',
      'classification',
      'summarization',
      'translation',
      'analysis',
    ];

    for (const type of taskTypes) {
      const compatible = this.registry.getCompatible(type);
      if (compatible.length > 0) {
        // Pick highest savings strategy
        compatible.sort((a, b) => b.estimatedSavings - a.estimatedSavings);
        recommendations[type] = compatible[0].name;
      }
    }

    return recommendations as Record<TaskType, string>;
  }
}

// ============================================================================
// Selection Options
// ============================================================================

/**
 * Options for strategy selection.
 */
export interface SelectionOptions {
  /** Weights for scoring factors */
  weights?: {
    /** Weight for cost savings (default: 1.0) */
    savings?: number;
    /** Weight for latency (default: 1.0) */
    latency?: number;
    /** Weight for batch capacity (default: 0.5) */
    batch?: number;
  };
  /** Preferred strategy name (overrides selection) */
  preferredStrategy?: string;
  /** Exclude specific strategies */
  excludeStrategies?: string[];
  /** User-specific configuration */
  userId?: string;
}

// ============================================================================
// Strategy Utilities
// ============================================================================

/**
 * Calculate expected savings for a batch.
 */
export function calculateExpectedSavings(
  tasks: Task[],
  strategy: BatchStrategy
): {
  individualCost: number;
  batchCost: number;
  savings: number;
  savingsPercentage: number;
} {
  const individualCost = tasks.reduce((sum, t) => sum + t.estimatedCost, 0);

  // Batch cost is individual cost minus savings percentage
  const batchCost = individualCost * (1 - strategy.estimatedSavings);
  const savings = individualCost - batchCost;
  const savingsPercentage = individualCost > 0 ? savings / individualCost : 0;

  return {
    individualCost,
    batchCost,
    savings,
    savingsPercentage,
  };
}

/**
 * Calculate if a batch is ready to process.
 */
export function isBatchReady(
  tasks: Task[],
  strategy: BatchStrategy,
  createdAt: number
): boolean {
  const now = Date.now();
  const elapsed = now - createdAt;

  // Ready if max batch size reached
  if (tasks.length >= strategy.maxBatch) {
    return true;
  }

  // Ready if max wait time exceeded
  if (elapsed >= strategy.maxWait) {
    return true;
  }

  // Ready if cost threshold exceeded
  const totalCost = tasks.reduce((sum, t) => sum + t.estimatedCost, 0);
  if (totalCost >= strategy.costThreshold * 10) {
    return true;
  }

  return false;
}

/**
 * Estimate processing time for a batch.
 */
export function estimateProcessingTime(
  tasks: Task[],
  strategy: BatchStrategy
): number {
  // Base time per task type (ms)
  const baseTime: Record<TaskType, number> = {
    'chat-completion': 500,
    'embedding': 100,
    'image-generation': 5000,
    'text-completion': 300,
    'code-completion': 400,
    'classification': 200,
    'summarization': 600,
    'translation': 700,
    'analysis': 1000,
  };

  // Get unique task types
  const taskTypes = new Set(tasks.map((t) => t.type));

  // Calculate base processing time
  let totalTime = 0;
  for (const type of taskTypes) {
    totalTime += baseTime[type] || 500;
  }

  // Add batch overhead
  const batchOverhead = tasks.length * 10;

  return totalTime + batchOverhead;
}

/**
 * Validate strategy configuration.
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

  if (strategy.estimatedSavings < 0 || strategy.estimatedSavings > 1) {
    errors.push('estimatedSavings must be between 0 and 1');
  }

  if (strategy.compatibleTaskTypes.length === 0) {
    errors.push('At least one compatible task type is required');
  }

  if (strategy.priorityMultiplier < 0) {
    errors.push('priorityMultiplier must be non-negative');
  }

  return {
    valid: errors.length === 0,
    errors,
  };
}

// ============================================================================
// Default Exports
// ============================================================================

export default {
  DEFAULT_STRATEGIES,
  StrategyRegistry,
  StrategySelector,
  calculateExpectedSavings,
  isBatchReady,
  estimateProcessingTime,
  validateStrategy,
};
