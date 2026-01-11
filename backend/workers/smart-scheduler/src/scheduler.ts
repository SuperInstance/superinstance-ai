/**
 * Smart Scheduler - Core Scheduling Logic
 *
 * Implements intelligent task routing between local execution and Cloudflare Workers
 * based on complexity analysis, device capabilities, and cost estimation.
 *
 * @module scheduler
 */

import { DeviceCapabilityDetector, type DeviceCapabilities } from './device-detection';
import { CostEstimator, type CostEstimate } from './cost-estimator';
import type {
  Task,
  ExecutionLocation,
  TaskClassification,
  RouteTaskResult,
} from './index';

// ============================================================================
// Types and Interfaces
// ============================================================================

/**
 * Configuration options for the SmartScheduler
 */
export interface SchedulerConfig {
  /** Maximum number of tasks to batch together */
  maxBatchSize?: number;
  /** Maximum time to wait for batch aggregation (ms) */
  maxBatchWaitTime?: number;
  /** Threshold for considering local execution (cost units) */
  localExecutionThreshold?: number;
  /** Device memory threshold for GPU tasks (GB) */
  gpuMemoryThreshold?: number;
  /** Minimum spare capacity percentage for local execution */
  minSpareCapacity?: number;
  /** Urgency timeout threshold (ms) - tasks below this are immediate */
  urgencyTimeoutThreshold?: number;
}

/**
 * Task complexity analysis result
 */
interface ComplexityAnalysis {
  level: 'low' | 'medium' | 'high';
  score: number;
  factors: ComplexityFactor[];
  estimatedTokens: number;
  estimatedMemoryMB: number;
}

/**
 * Individual complexity factor
 */
interface ComplexityFactor {
  name: string;
  impact: number; // 0-1 scale
  reason: string;
}

/**
 * Routing decision with full reasoning
 */
interface RoutingDecision {
  location: ExecutionLocation;
  confidence: number;
  reasoning: string[];
  alternatives: ExecutionLocation[];
  estimatedSavings?: number;
}

/**
 * Provider capability matrix
 */
interface ProviderCapabilities {
  local: {
    maxComplexity: number;
    maxTokens: number;
    requiresGPU: boolean;
  };
  worker: {
    maxComplexity: number;
    maxTokens: number;
    supportsStreaming: boolean;
  };
  gpu: {
    maxComplexity: number;
    maxTokens: number;
    specializedTasks: string[];
  };
}

// ============================================================================
// Constants
// ============================================================================

/**
 * Default configuration values
 */
const DEFAULT_CONFIG: Required<SchedulerConfig> = {
  maxBatchSize: 50,
  maxBatchWaitTime: 5000,
  localExecutionThreshold: 0.005,
  gpuMemoryThreshold: 4,
  minSpareCapacity: 0.3,
  urgencyTimeoutThreshold: 1000,
};

/**
 * Provider capability definitions
 */
const PROVIDER_CAPABILITIES: ProviderCapabilities = {
  local: {
    maxComplexity: 0.4,
    maxTokens: 2000,
    requiresGPU: false,
  },
  worker: {
    maxComplexity: 0.8,
    maxTokens: 16000,
    supportsStreaming: true,
  },
  gpu: {
    maxComplexity: 1.0,
    maxTokens: 128000,
    specializedTasks: ['embed', 'analyze', 'generate-image', 'transcribe'],
  },
};

/**
 * Task type complexity mappings
 */
const TASK_COMPLEXITY_MAP: Record<string, number> = {
  // Low complexity tasks (0.0 - 0.3)
  'validate': 0.1,
  'classify': 0.15,
  'extract': 0.2,
  'format': 0.1,
  'parse': 0.15,

  // Medium complexity tasks (0.3 - 0.6)
  'chat': 0.4,
  'complete': 0.45,
  'summarize': 0.5,
  'translate': 0.45,
  'rewrite': 0.4,

  // High complexity tasks (0.6 - 1.0)
  'embed': 0.7,
  'analyze': 0.75,
  'generate': 0.8,
  'generate-image': 0.95,
  'transcribe': 0.9,
  'search': 0.65,
  'reasoning': 0.85,
};

/**
 * Batch-compatible task groups
 * Tasks in the same group can be batched together efficiently
 */
const BATCH_COMPATIBILITY_GROUPS: Record<string, string[]> = {
  'text-processing': ['classify', 'extract', 'format', 'parse', 'validate'],
  'generation': ['chat', 'complete', 'summarize', 'translate', 'rewrite', 'generate'],
  'analysis': ['analyze', 'search', 'reasoning'],
  'media': ['embed', 'generate-image', 'transcribe'],
};

/**
 * Urgency level definitions
 */
const URGENCY_LEVELS = {
  immediate: {
    maxWaitTime: 100,
    preferredLocation: 'local' as ExecutionLocation,
    fallbackLocation: 'worker' as ExecutionLocation,
  },
  batch: {
    maxWaitTime: 5000,
    preferredLocation: 'worker' as ExecutionLocation,
    fallbackLocation: 'gpu' as ExecutionLocation,
  },
  economy: {
    maxWaitTime: 60000,
    preferredLocation: 'gpu' as ExecutionLocation,
    fallbackLocation: 'worker' as ExecutionLocation,
  },
};

// ============================================================================
// Smart Scheduler Class
// ============================================================================

/**
 * SmartScheduler class for intelligent task routing
 *
 * Analyzes tasks and determines optimal execution location based on:
 * - Task complexity (token count, computation intensity)
 * - Device capabilities (memory, CPU, GPU availability)
 * - Cost estimation (per-provider pricing)
 * - Batch aggregation opportunities
 * - User-defined urgency levels
 *
 * @example
 * ```typescript
 * const scheduler = new SmartScheduler(deviceDetector, costEstimator);
 * const result = await scheduler.routeTask(task, deviceCapabilities);
 * console.log(result.classification.executionLocation); // 'local' | 'worker' | 'gpu'
 * ```
 */
export class SmartScheduler {
  private readonly deviceDetector: DeviceCapabilityDetector;
  private readonly costEstimator: CostEstimator;
  private readonly config: Required<SchedulerConfig>;

  /**
   * Creates a new SmartScheduler instance
   *
   * @param deviceDetector - Device capability detection service
   * @param costEstimator - Cost estimation service
   * @param config - Optional configuration overrides
   */
  constructor(
    deviceDetector: DeviceCapabilityDetector,
    costEstimator: CostEstimator,
    config: SchedulerConfig = {}
  ) {
    this.deviceDetector = deviceDetector;
    this.costEstimator = costEstimator;
    this.config = { ...DEFAULT_CONFIG, ...config };
  }

  // ========================================================================
  // Public Methods
  // ========================================================================

  /**
   * Routes a task to the optimal execution location
   *
   * Analyzes the task complexity, device capabilities, and cost to determine
   * whether the task should run locally, on a worker, or on GPU infrastructure.
   *
   * @param task - The task to route
   * @param deviceCapabilities - Device capabilities (auto-detected if not provided)
   * @param urgency - Task urgency level (defaults to 'batch')
   * @returns Routing decision with classification and reasoning
   */
  async routeTask(
    task: Task,
    deviceCapabilities?: DeviceCapabilities,
    urgency: 'immediate' | 'batch' | 'economy' = 'batch'
  ): Promise<RouteTaskResult> {
    // Detect device capabilities if not provided
    const capabilities = deviceCapabilities || await this.deviceDetector.detectFromUserAgent('');

    // Analyze task complexity
    const complexity = this.analyzeComplexity(task);

    // Get cost estimate
    const costEstimate = await this.costEstimator.estimate(task);

    // Determine batch compatibility
    const canBatchWith = this.getBatchCompatibility(task.type);

    // Make routing decision
    const decision = this.makeRoutingDecision(
      task,
      complexity,
      costEstimate,
      capabilities,
      urgency
    );

    // Build classification
    const classification: TaskClassification = {
      complexity: complexity.level,
      estimatedCost: costEstimate.totalCost,
      estimatedTime: this.estimateExecutionTime(complexity, decision.location),
      canBatchWith,
      urgency: this.determineUrgency(task, urgency, decision),
      executionLocation: decision.location,
    };

    return {
      classification,
      reasoning: decision.reasoning,
      alternatives: decision.alternatives,
      estimatedSavings: decision.estimatedSavings,
    };
  }

  /**
   * Determines if multiple tasks can be executed together as a batch
   *
   * Analyzes task compatibility and determines if batching would provide
   * cost or performance benefits.
   *
   * @param tasks - Array of tasks to evaluate for batching
   * @returns Batching recommendation with grouped tasks
   */
  async evaluateBatching(tasks: Task[]): Promise<{
    canBatch: boolean;
    recommendedBatchSize: number;
    estimatedSavings: number;
    groups: Task[][];
    reasoning: string[];
  }> {
    if (tasks.length < 2) {
      return {
        canBatch: false,
        recommendedBatchSize: 1,
        estimatedSavings: 0,
        groups: [tasks],
        reasoning: ['Need at least 2 tasks for batching'],
      };
    }

    // Group tasks by compatibility
    const groups = this.groupTasksByCompatibility(tasks);

    // Calculate potential savings
    let estimatedSavings = 0;
    const validGroups: Task[][] = [];

    for (const group of groups) {
      if (group.length >= 2) {
        const individualCosts = await Promise.all(
          group.map(t => this.costEstimator.estimate(t))
        );
        const totalIndividualCost = individualCosts.reduce((sum, c) => sum + c.totalCost, 0);

        // Batch typically provides 10-30% savings
        const batchSavings = totalIndividualCost * 0.2;
        estimatedSavings += batchSavings;
        validGroups.push(group);
      }
    }

    const canBatch = validGroups.length > 0 && estimatedSavings > this.config.localExecutionThreshold;

    const recommendedBatchSize = canBatch
      ? Math.min(...validGroups.map(g => g.length), this.config.maxBatchSize)
      : 1;

    return {
      canBatch,
      recommendedBatchSize,
      estimatedSavings,
      groups: validGroups,
      reasoning: [
        `Found ${validGroups.length} compatible task groups`,
        `Estimated batch savings: $${estimatedSavings.toFixed(6)}`,
        canBatch ? 'Batching is recommended' : 'Individual processing recommended',
      ],
    };
  }

  /**
   * Predicts the optimal execution location without full routing
   *
   * Fast prediction based on task type and basic heuristics.
   * Useful for UI previews and quick decisions.
   *
   * @param taskType - Type of task to predict
   * @param hasGPU - Whether GPU is available
   * @returns Predicted execution location
   */
  predictLocation(taskType: string, hasGPU = false): ExecutionLocation {
    const complexity = TASK_COMPLEXITY_MAP[taskType] ?? 0.5;

    if (complexity <= PROVIDER_CAPABILITIES.local.maxComplexity) {
      return 'local';
    }

    if (hasGPU && complexity >= 0.7) {
      return 'gpu';
    }

    return 'worker';
  }

  /**
   * Gets the cost comparison between execution locations
   *
   * @param task - Task to compare costs for
   * @returns Cost comparison object
   */
  async compareExecutionCosts(task: Task): Promise<{
    local: { cost: number; available: boolean; reason: string };
    worker: { cost: number; available: boolean; reason: string };
    gpu: { cost: number; available: boolean; reason: string };
  }> {
    const estimate = await this.costEstimator.estimate(task);
    const complexity = this.analyzeComplexity(task);

    const localAvailable = complexity.level === 'low';
    const workerAvailable = complexity.level !== 'high' || estimate.totalCost < 0.1;
    const gpuAvailable = true; // GPU always available but may not be cost-effective

    return {
      local: {
        cost: localAvailable ? 0 : estimate.totalCost, // Local is "free" but has device cost
        available: localAvailable,
        reason: localAvailable
          ? 'Task complexity suitable for local execution'
          : 'Task too complex for local execution',
      },
      worker: {
        cost: estimate.providers.find(p => p.name === 'workers-ai')?.cost ?? estimate.totalCost,
        available: workerAvailable,
        reason: workerAvailable
          ? 'Task within worker capabilities'
          : 'Task may exceed worker limits',
      },
      gpu: {
        cost: estimate.providers.find(p => p.type === 'cloud' && p.name.includes('GPU'))?.cost
          ?? estimate.cheapest === 'workers-ai'
          ? estimate.totalCost * 0.8
          : estimate.totalCost,
        available: gpuAvailable,
        reason: 'GPU available for all tasks',
      },
    };
  }

  // ========================================================================
  // Private Methods
  // ========================================================================

  /**
   * Analyzes task complexity across multiple dimensions
   *
   * @param task - Task to analyze
   * @returns Complexity analysis with score and factors
   */
  private analyzeComplexity(task: Task): ComplexityAnalysis {
    const factors: ComplexityFactor[] = [];
    let totalScore = 0;

    // Base complexity from task type
    const typeComplexity = TASK_COMPLEXITY_MAP[task.type] ?? 0.5;
    factors.push({
      name: 'task-type',
      impact: typeComplexity,
      reason: `Task type "${task.type}" has base complexity of ${typeComplexity}`,
    });
    totalScore += typeComplexity * 0.3;

    // Analyze data size
    const dataSizeScore = this.analyzeDataSize(task.data);
    factors.push({
      name: 'data-size',
      impact: dataSizeScore,
      reason: `Data size contributes ${dataSizeScore.toFixed(2)} to complexity`,
    });
    totalScore += dataSizeScore * 0.25;

    // Analyze token count estimate
    const tokenScore = this.analyzeTokenCount(task);
    factors.push({
      name: 'token-count',
      impact: Math.min(tokenScore.estimatedTokens / 10000, 1),
      reason: `Estimated ${tokenScore.estimatedTokens} tokens`,
    });
    totalScore += Math.min(tokenScore.estimatedTokens / 10000, 1) * 0.25;

    // Analyze computation intensity
    const computeScore = this.analyzeComputationIntensity(task);
    factors.push({
      name: 'compute-intensity',
      impact: computeScore,
      reason: `Computation intensity: ${computeScore.toFixed(2)}`,
    });
    totalScore += computeScore * 0.2;

    // Normalize score to 0-1
    const normalizedScore = Math.min(totalScore, 1);

    // Determine level
    let level: ComplexityAnalysis['level'];
    if (normalizedScore < 0.35) {
      level = 'low';
    } else if (normalizedScore < 0.7) {
      level = 'medium';
    } else {
      level = 'high';
    }

    return {
      level,
      score: normalizedScore,
      factors,
      estimatedTokens: tokenScore.estimatedTokens,
      estimatedMemoryMB: tokenScore.estimatedTokens * 0.5 + 100, // Rough estimate
    };
  }

  /**
   * Analyzes the size of task data
   *
   * @param data - Task data to analyze
   * @returns Complexity score from data size (0-1)
   */
  private analyzeDataSize(data: unknown): number {
    if (!data) {
      return 0;
    }

    try {
      const jsonString = JSON.stringify(data);
      const sizeKB = jsonString.length / 1024;

      // Scale: 0KB = 0, 10KB = 0.3, 100KB = 0.7, 1MB+ = 1
      if (sizeKB < 10) {
        return sizeKB / 10 * 0.3;
      } else if (sizeKB < 100) {
        return 0.3 + (sizeKB - 10) / 90 * 0.4;
      } else {
        return Math.min(0.7 + (sizeKB - 100) / 900 * 0.3, 1);
      }
    } catch {
      return 0.5; // Default for non-serializable data
    }
  }

  /**
   * Estimates token count for a task
   *
   * @param task - Task to estimate tokens for
   * @returns Estimated token count and memory usage
   */
  private analyzeTokenCount(task: Task): { estimatedTokens: number; estimatedMemoryMB: number } {
    let text = '';

    // Extract text from task data
    if (typeof task.data === 'string') {
      text = task.data;
    } else if (task.data && typeof task.data === 'object') {
      // Common text fields
      const data = task.data as Record<string, unknown>;
      text = [
        data.prompt,
        data.text,
        data.content,
        data.message,
        data.query,
        data.input,
      ]
        .filter((v): v is string => typeof v === 'string')
        .join(' ');
    }

    // Rough estimate: 1 token ≈ 4 characters
    const estimatedTokens = Math.ceil(text.length / 4);
    const estimatedMemoryMB = estimatedTokens * 0.0005; // Very rough estimate

    return { estimatedTokens, estimatedMemoryMB };
  }

  /**
   * Analyzes computation intensity of a task
   *
   * @param task - Task to analyze
   * @returns Computation intensity score (0-1)
   */
  private analyzeComputationIntensity(task: Task): number {
    // Task types with high computation intensity
    const highIntensityTasks = ['embed', 'generate-image', 'transcribe', 'analyze', 'reasoning'];
    const mediumIntensityTasks = ['chat', 'complete', 'summarize', 'search'];

    if (highIntensityTasks.includes(task.type)) {
      return 0.8 + Math.random() * 0.2; // 0.8-1.0
    }

    if (mediumIntensityTasks.includes(task.type)) {
      return 0.4 + Math.random() * 0.3; // 0.4-0.7
    }

    return 0.1 + Math.random() * 0.2; // 0.1-0.3
  }

  /**
   * Makes the final routing decision based on all factors
   *
   * @param task - Task to route
   * @param complexity - Complexity analysis
   * @param costEstimate - Cost estimate
   * @param capabilities - Device capabilities
   * @param urgency - Task urgency
   * @returns Routing decision
   */
  private makeRoutingDecision(
    task: Task,
    complexity: ComplexityAnalysis,
    costEstimate: CostEstimate,
    capabilities: DeviceCapabilities,
    urgency: 'immediate' | 'batch' | 'economy'
  ): RoutingDecision {
    const reasoning: string[] = [];
    const alternatives: ExecutionLocation[] = [];

    // Start with all options as potential alternatives
    alternatives.push('local', 'worker', 'gpu');

    // Decision matrix
    let location: ExecutionLocation = 'worker';
    let confidence = 0.5;

    // Factor 1: Complexity vs Device Capabilities
    if (complexity.level === 'low' && capabilities.hasSpareCapacity) {
      if (capabilities.estimatedComputeUnits >= complexity.score * 10) {
        location = 'local';
        confidence = 0.8;
        reasoning.push(
          `Low complexity task (${complexity.level}) can run locally`,
          `Device has sufficient spare capacity (${capabilities.estimatedComputeUnits.toFixed(1)} units)`
        );
        alternatives.splice(alternatives.indexOf('local'), 1);
      }
    }

    // Factor 2: GPU availability for high-complexity tasks
    if (complexity.level === 'high' && capabilities.hasGPU) {
      location = 'gpu';
      confidence = 0.9;
      reasoning.push(
        `High complexity task benefits from GPU acceleration`,
        'GPU available on device or via cloud'
      );
      alternatives.splice(alternatives.indexOf('gpu'), 1);
    }

    // Factor 3: Urgency overrides
    if (urgency === 'immediate') {
      if (location === 'gpu' && complexity.level !== 'high') {
        reasoning.push('Immediate urgency: favoring local/worker over GPU for speed');
        location = capabilities.hasSpareCapacity ? 'local' : 'worker';
        confidence = 0.7;
      }
    } else if (urgency === 'economy') {
      if (complexity.level === 'low' && capabilities.hasSpareCapacity) {
        reasoning.push('Economy mode: using local execution when possible');
        location = 'local';
        confidence = 0.85;
      }
    }

    // Factor 4: Cost threshold
    if (costEstimate.totalCost < this.config.localExecutionThreshold && location !== 'local') {
      if (complexity.level === 'low') {
        reasoning.push(`Low cost task ($${costEstimate.totalCost.toFixed(6)}) suitable for local`);
        location = 'local';
        confidence = 0.75;
      }
    }

    // Factor 5: Specialized task routing
    const specialized = this.getSpecializedRouting(task.type);
    if (specialized && complexity.level !== 'low') {
      reasoning.push(`Task type "${task.type}" has specialized routing to ${specialized}`);
      location = specialized;
      confidence = 0.85;
    }

    // Remove the chosen location from alternatives
    const chosenIndex = alternatives.indexOf(location);
    if (chosenIndex > -1) {
      alternatives.splice(chosenIndex, 1);
    }

    // Calculate estimated savings vs most expensive option
    const mostExpensive = Math.max(
      ...costEstimate.providers.map(p => p.cost)
    );
    const estimatedSavings = mostExpensive - costEstimate.totalCost;

    return {
      location,
      confidence,
      reasoning,
      alternatives,
      estimatedSavings,
    };
  }

  /**
   * Gets specialized routing for specific task types
   *
   * @param taskType - Type of task
   * @returns Specialized execution location or null
   */
  private getSpecializedRouting(taskType: string): ExecutionLocation | null {
    const specializedRoutes: Partial<Record<string, ExecutionLocation>> = {
      'embed': 'gpu',
      'generate-image': 'gpu',
      'transcribe': 'gpu',
      'validate': 'local',
      'classify': 'local',
    };

    return specializedRoutes[taskType] ?? null;
  }

  /**
   * Gets task types that can be batched with the given task
   *
   * @param taskType - Type of task
   * @returns Array of compatible task types
   */
  private getBatchCompatibility(taskType: string): string[] {
    for (const [group, types] of Object.entries(BATCH_COMPATIBILITY_GROUPS)) {
      if (types.includes(taskType)) {
        return types;
      }
    }
    return [taskType]; // Only compatible with itself
  }

  /**
   * Groups tasks by compatibility for batching
   *
   * @param tasks - Tasks to group
   * @returns Array of task groups
   */
  private groupTasksByCompatibility(tasks: Task[]): Task[][] {
    const groups: Map<string, Task[]> = new Map();

    for (const task of tasks) {
      const compatGroup = this.getBatchCompatibility(task.type);
      const groupKey = compatGroup.sort().join(',');

      if (!groups.has(groupKey)) {
        groups.set(groupKey, []);
      }

      groups.get(groupKey)!.push(task);
    }

    return Array.from(groups.values());
  }

  /**
   * Determines the effective urgency level for a task
   *
   * @param task - Task to evaluate
   * @param requestedUrgency - User-requested urgency
   * @param decision - Routing decision
   * @returns Effective urgency level
   */
  private determineUrgency(
    task: Task,
    requestedUrgency: 'immediate' | 'batch' | 'economy',
    decision: RoutingDecision
  ): 'immediate' | 'batch' | 'economy' {
    // Check for timeout override
    if (task.timeout && task.timeout < this.config.urgencyTimeoutThreshold) {
      return 'immediate';
    }

    // Check for explicit priority in task data
    if (task.data && typeof task.data === 'object') {
      const data = task.data as Record<string, unknown>;
      if (data.priority === 'immediate' || data.priority === 'batch' || data.priority === 'economy') {
        return data.priority as 'immediate' | 'batch' | 'economy';
      }
    }

    return requestedUrgency;
  }

  /**
   * Estimates execution time based on complexity and location
   *
   * @param complexity - Task complexity analysis
   * @param location - Execution location
   * @returns Estimated execution time in milliseconds
   */
  private estimateExecutionTime(
    complexity: ComplexityAnalysis,
    location: ExecutionLocation
  ): number {
    const baseTime = {
      low: 100,
      medium: 500,
      high: 2000,
    }[complexity.level];

    const locationMultiplier = {
      local: 1.0,
      worker: 1.2, // Network overhead
      gpu: 0.5, // GPU acceleration for heavy tasks
    }[location];

    return Math.round(baseTime * locationMultiplier * (1 + complexity.score));
  }

  /**
   * Validates if a task can be executed locally
   *
   * @param task - Task to validate
   * @param capabilities - Device capabilities
   * @returns Validation result
   */
  private validateLocalExecution(
    task: Task,
    capabilities: DeviceCapabilities
  ): { canExecute: boolean; reason: string } {
    const complexity = this.analyzeComplexity(task);

    if (!capabilities.hasSpareCapacity) {
      return {
        canExecute: false,
        reason: 'Device does not have spare capacity',
      };
    }

    if (complexity.estimatedMemoryMB > capabilities.memoryGB * 500) {
      return {
        canExecute: false,
        reason: `Task requires ${complexity.estimatedMemoryMB.toFixed(0)}MB, device has ${capabilities.memoryGB * 500}MB available`,
      };
    }

    if (complexity.level === 'high' && !capabilities.hasGPU) {
      return {
        canExecute: false,
        reason: 'High complexity task requires GPU acceleration',
      };
    }

    return {
      canExecute: true,
      reason: 'Task can be executed locally',
    };
  }

  /**
   * Gets statistics about scheduler decisions
   *
   * Useful for monitoring and optimization
   *
   * @returns Scheduler statistics
   */
  getStats(): {
    config: Required<SchedulerConfig>;
    capabilities: ProviderCapabilities;
    taskTypes: number;
    batchGroups: number;
  } {
    return {
      config: this.config,
      capabilities: PROVIDER_CAPABILITIES,
      taskTypes: Object.keys(TASK_COMPLEXITY_MAP).length,
      batchGroups: Object.keys(BATCH_COMPATIBILITY_GROUPS).length,
    };
  }
}

// ============================================================================
// Helper Functions
// ============================================================================

/**
 * Gets task complexity for a given task type
 *
 * @param taskType - Type of task
 * @returns Complexity score (0-1)
 */
export function getTaskComplexity(taskType: string): number {
  return TASK_COMPLEXITY_MAP[taskType] ?? 0.5;
}

/**
 * Checks if two task types are batch-compatible
 *
 * @param taskType1 - First task type
 * @param taskType2 - Second task type
 * @returns Whether tasks can be batched together
 */
export function areTasksBatchCompatible(taskType1: string, taskType2: string): boolean {
  const compat1 = SmartScheduler.prototype.getBatchCompatibility
    ? (() => {
        for (const [, types] of Object.entries(BATCH_COMPATIBILITY_GROUPS)) {
          if (types.includes(taskType1)) {
            return types;
          }
        }
        return [taskType1];
      })()
    : [taskType1];

  return compat1.includes(taskType2);
}

/**
 * Gets the batch compatibility group for a task type
 *
 * @param taskType - Type of task
 * @returns Group name and member types
 */
export function getBatchGroup(taskType: string): { name: string; members: string[] } | null {
  for (const [name, types] of Object.entries(BATCH_COMPATIBILITY_GROUPS)) {
    if (types.includes(taskType)) {
      return { name, members: types };
    }
  }
  return null;
}

/**
 * Gets provider capability information
 *
 * @param provider - Provider name
 * @returns Provider capabilities or null
 */
export function getProviderCapabilities(
  provider: 'local' | 'worker' | 'gpu'
): ProviderCapabilities[typeof provider] | null {
  return PROVIDER_CAPABILITIES[provider] ?? null;
}

/**
 * Calculates the optimal batch size for a given set of tasks
 *
 * @param tasks - Tasks to batch
 * @param maxBatchSize - Maximum batch size
 * @returns Optimal batch size
 */
export function calculateOptimalBatchSize(tasks: Task[], maxBatchSize = 50): number {
  // Group by compatibility
  const groups: Map<string, Task[]> = new Map();

  for (const task of tasks) {
    for (const [groupName, types] of Object.entries(BATCH_COMPATIBILITY_GROUPS)) {
      if (types.includes(task.type)) {
        if (!groups.has(groupName)) {
          groups.set(groupName, []);
        }
        groups.get(groupName)!.push(task);
        break;
      }
    }
  }

  // Find the largest compatible group
  const largestGroup = Math.max(...Array.from(groups.values()).map(g => g.length), 1);

  return Math.min(largestGroup, maxBatchSize);
}
