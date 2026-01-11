/**
 * Task Aggregator
 *
 * Aggregates similar tasks into groups for efficient batch processing.
 * Implements similarity detection and grouping logic.
 *
 * @module aggregator
 */

import type {
  BatchTask,
  TaskGroup,
  TaskType,
  AggregationConfig,
  Task,
} from './types.js';

// ============================================================================
// Aggregation Configuration
// ============================================================================

/**
 * Default aggregation configuration.
 */
export const DEFAULT_AGGREGATION_CONFIG: AggregationConfig = {
  enabled: true,
  minSimilarity: 0.7,
  maxGroupSize: 50,
  maxWaitTime: 5000,
  crossUserAggregation: true,
};

// ============================================================================
// Task Similarity Calculator
// ============================================================================

/**
 * Calculates similarity between tasks for aggregation purposes.
 */
export class SimilarityCalculator {
  /**
   * Calculate similarity between two tasks.
   * Returns a value between 0 (no similarity) and 1 (identical).
   */
  calculate(taskA: BatchTask, taskB: BatchTask): number {
    // Tasks must be of the same type
    if (taskA.type !== taskB.type) {
      return 0;
    }

    let similarity = 0;
    let factors = 0;

    // Model compatibility (high weight)
    if (taskA.model === taskB.model) {
      similarity += 0.4;
    }
    factors++;

    // Task type match (already checked, but add weight)
    similarity += 0.2;
    factors++;

    // Priority similarity
    const priorityScore = this.prioritySimilarity(taskA.priority, taskB.priority);
    similarity += priorityScore * 0.1;
    factors++;

    // Input similarity
    const inputScore = this.inputSimilarity(taskA, taskB);
    similarity += inputScore * 0.3;
    factors++;

    return Math.min(similarity, 1);
  }

  /**
   * Calculate priority similarity.
   */
  private prioritySimilarity(
    priorityA: Task['priority'],
    priorityB: Task['priority']
  ): number {
    const order: Record<Task['priority'], number> = {
      urgent: 4,
      high: 3,
      normal: 2,
      low: 1,
    };

    return 1 - Math.abs(order[priorityA] - order[priorityB]) / 3;
  }

  /**
   * Calculate input similarity based on task type.
   */
  private inputSimilarity(taskA: BatchTask, taskB: BatchTask): number {
    // For embeddings, check text similarity
    if (taskA.type === 'embedding') {
      const inputA = taskA.input as { type: string; text: string | string[] };
      const inputB = taskB.input as { type: string; text: string | string[] };

      const textA = Array.isArray(inputA.text) ? inputA.text.join(' ') : inputA.text;
      const textB = Array.isArray(inputB.text) ? inputB.text.join(' ') : inputB.text;

      return this.textSimilarity(textA, textB);
    }

    // For chat completions, check system prompt similarity
    if (taskA.type === 'chat-completion') {
      const inputA = taskA.input as { type: string; messages: Array<{ role: string; content: string }> };
      const inputB = taskB.input as { type: string; messages: Array<{ role: string; content: string }> };

      const sysA = inputA.messages.find((m) => m.role === 'system')?.content ?? '';
      const sysB = inputB.messages.find((m) => m.role === 'system')?.content ?? '';

      return this.textSimilarity(sysA, sysB);
    }

    // Default: check JSON structure similarity
    return this.structureSimilarity(taskA.input, taskB.input);
  }

  /**
   * Calculate text similarity using simple token overlap.
   */
  private textSimilarity(textA: string, textB: string): number {
    if (!textA || !textB) {
      return textA === textB ? 1 : 0;
    }

    const tokensA = new Set(this.tokenize(textA));
    const tokensB = new Set(this.tokenize(textB));

    if (tokensA.size === 0 && tokensB.size === 0) {
      return 1;
    }

    const intersection = new Set([...tokensA].filter((x) => tokensB.has(x)));
    const union = new Set([...tokensA, ...tokensB]);

    return union.size > 0 ? intersection.size / union.size : 0;
  }

  /**
   * Simple tokenization for text comparison.
   */
  private tokenize(text: string): string[] {
    return text
      .toLowerCase()
      .replace(/[^\w\s]/g, ' ')
      .split(/\s+/)
      .filter((t) => t.length > 2);
  }

  /**
   * Calculate structure similarity for objects.
   */
  private structureSimilarity(objA: unknown, objB: unknown): number {
    const keysA = new Set(Object.keys(objA as object));
    const keysB = new Set(Object.keys(objB as object));

    if (keysA.size === 0 && keysB.size === 0) {
      return 1;
    }

    const intersection = new Set([...keysA].filter((x) => keysB.has(x)));
    const union = new Set([...keysA, ...keysB]);

    return union.size > 0 ? intersection.size / union.size : 0;
  }
}

// ============================================================================
// Task Group Manager
// ============================================================================

/**
 * Manages task groups for aggregation.
 */
export class TaskGroupManager {
  private groups: Map<string, TaskGroup>;
  private similarityCalc: SimilarityCalculator;
  private config: AggregationConfig;

  constructor(config?: Partial<AggregationConfig>) {
    this.groups = new Map();
    this.similarityCalc = new SimilarityCalculator();
    this.config = { ...DEFAULT_AGGREGATION_CONFIG, ...config };
  }

  /**
   * Add a task to an appropriate group.
   * Returns the group ID, or null if task couldn't be grouped.
   */
  addTask(task: BatchTask): string | null {
    if (!this.config.enabled) {
      return null;
    }

    // Find best matching group
    const bestGroup = this.findBestGroup(task);

    if (bestGroup) {
      this.addToGroup(bestGroup, task);
      return bestGroup;
    }

    // Create new group
    return this.createGroup(task);
  }

  /**
   * Find the best matching group for a task.
   */
  private findBestGroup(task: BatchTask): string | null {
    let bestGroupId: string | null = null;
    let bestScore = this.config.minSimilarity;

    for (const [groupId, group] of this.groups) {
      // Skip if group is full
      if (group.tasks.length >= this.config.maxGroupSize) {
        continue;
      }

      // Skip if different task type
      if (group.taskType !== task.type) {
        continue;
      }

      // Skip if different model
      if (group.model !== task.model) {
        continue;
      }

      // Check cross-user aggregation setting
      if (!this.config.crossUserAggregation) {
        const userIds = new Set(group.tasks.map((t) => t.userId));
        if (!userIds.has(task.userId)) {
          continue;
        }
      }

      // Calculate similarity with a sample task from the group
      const sampleTask = group.tasks[0];
      const similarity = this.similarityCalc.calculate(task, sampleTask);

      if (similarity > bestScore) {
        bestScore = similarity;
        bestGroupId = groupId;
      }
    }

    return bestGroupId;
  }

  /**
   * Add task to existing group.
   */
  private addToGroup(groupId: string, task: BatchTask): void {
    const group = this.groups.get(groupId);
    if (!group) {
      return;
    }

    group.tasks.push(task);
    group.individualCost += task.estimatedCost;
    group.earliestDeadline = Math.min(group.earliestDeadline, task.deadline);

    // Update readiness
    group.ready = this.isGroupReady(group);

    // Recalculate batch cost and savings (simplified)
    // Actual cost would depend on provider pricing
    group.batchCost = group.individualCost * 0.6; // Assume 40% discount
    group.savings = group.individualCost - group.batchCost;
  }

  /**
   * Create a new group for a task.
   */
  private createGroup(task: BatchTask): string {
    const groupId = this.generateGroupId(task);

    const group: TaskGroup = {
      id: groupId,
      groupKey: this.generateGroupKey(task),
      taskType: task.type,
      model: task.model,
      tasks: [task],
      individualCost: task.estimatedCost,
      batchCost: task.estimatedCost * 0.6,
      savings: task.estimatedCost * 0.4,
      priority: task.priority,
      earliestDeadline: task.deadline,
      ready: false,
    };

    this.groups.set(groupId, group);
    return groupId;
  }

  /**
   * Generate a unique group ID.
   */
  private generateGroupId(task: BatchTask): string {
    const key = this.generateGroupKey(task);
    return `${key}-${crypto.randomUUID().slice(0, 8)}`;
  }

  /**
   * Generate a grouping key for a task.
   */
  private generateGroupKey(task: BatchTask): string {
    // Group by type and model
    let key = `${task.type}:${task.model}`;

    // Add system prompt for chat completions
    if (task.type === 'chat-completion') {
      const input = task.input as { type: string; messages: Array<{ role: string; content: string }> };
      const sysPrompt = input.messages.find((m) => m.role === 'system')?.content ?? '';
      if (sysPrompt) {
        const hash = this.simpleHash(sysPrompt);
        key += `:${hash}`;
      }
    }

    return key;
  }

  /**
   * Simple hash function for grouping.
   */
  private simpleHash(str: string): string {
    let hash = 0;
    for (let i = 0; i < str.length; i++) {
      const char = str.charCodeAt(i);
      hash = ((hash << 5) - hash) + char;
      hash = hash & hash;
    }
    return Math.abs(hash).toString(16);
  }

  /**
   * Check if a group is ready for processing.
   */
  private isGroupReady(group: TaskGroup): boolean {
    // Ready if max size reached
    if (group.tasks.length >= this.config.maxGroupSize) {
      return true;
    }

    // Ready if deadline approaching
    const now = Date.now();
    const timeUntilDeadline = group.earliestDeadline - now;
    if (timeUntilDeadline <= this.config.maxWaitTime) {
      return true;
    }

    return false;
  }

  /**
   * Get all ready groups.
   */
  getReadyGroups(): TaskGroup[] {
    return Array.from(this.groups.values()).filter((g) => g.ready);
  }

  /**
   * Get a group by ID.
   */
  getGroup(groupId: string): TaskGroup | undefined {
    return this.groups.get(groupId);
  }

  /**
   * Remove a group (after processing).
   */
  removeGroup(groupId: string): boolean {
    return this.groups.delete(groupId);
  }

  /**
   * Get all groups.
   */
  getAllGroups(): TaskGroup[] {
    return Array.from(this.groups.values());
  }

  /**
   * Clear all groups.
   */
  clear(): void {
    this.groups.clear();
  }

  /**
   * Update configuration.
   */
  updateConfig(updates: Partial<AggregationConfig>): void {
    this.config = { ...this.config, ...updates };
  }

  /**
   * Get current configuration.
   */
  getConfig(): AggregationConfig {
    return { ...this.config };
  }
}

// ============================================================================
// Aggregation Service
// ============================================================================

/**
 * High-level aggregation service.
 */
export class AggregationService {
  private groupManager: TaskGroupManager;
  private similarityCalc: SimilarityCalculator;

  constructor(config?: Partial<AggregationConfig>) {
    this.groupManager = new TaskGroupManager(config);
    this.similarityCalc = new SimilarityCalculator();
  }

  /**
   * Aggregate tasks into groups.
   */
  async aggregateTasks(tasks: BatchTask[]): Promise<TaskGroup[]> {
    const groups: Map<string, TaskGroup> = new Map();

    // Sort tasks by priority and deadline
    const sortedTasks = [...tasks].sort((a, b) => {
      // First by priority
      const priorityOrder: Record<Task['priority'], number> = {
        urgent: 4,
        high: 3,
        normal: 2,
        low: 1,
      };
      const priorityDiff = priorityOrder[b.priority] - priorityOrder[a.priority];
      if (priorityDiff !== 0) {
        return priorityDiff;
      }

      // Then by deadline
      return a.deadline - b.deadline;
    });

    // Group tasks
    for (const task of sortedTasks) {
      const groupId = this.groupManager.addTask(task);
      if (groupId) {
        const group = this.groupManager.getGroup(groupId);
        if (group) {
          groups.set(groupId, group);
        }
      }
    }

    return Array.from(groups.values());
  }

  /**
   * Aggregate tasks by task type and model only (fast grouping).
   */
  aggregateByTypeAndModel(tasks: BatchTask[]): TaskGroup[] {
    const groupMap = new Map<string, BatchTask[]>();

    // Group by type:model key
    for (const task of tasks) {
      const key = `${task.type}:${task.model}`;
      if (!groupMap.has(key)) {
        groupMap.set(key, []);
      }
      groupMap.get(key)!.push(task);
    }

    // Convert to TaskGroup objects
    return Array.from(groupMap.entries()).map(([key, tasks]) => {
      const [taskType, model] = key.split(':') as [TaskType, string];

      const individualCost = tasks.reduce((sum, t) => sum + t.estimatedCost, 0);
      const batchCost = individualCost * 0.6;
      const earliestDeadline = Math.min(...tasks.map((t) => t.deadline));

      return {
        id: `${key}-${Date.now()}`,
        groupKey: key,
        taskType,
        model,
        tasks,
        individualCost,
        batchCost,
        savings: individualCost - batchCost,
        priority: tasks[0].priority,
        earliestDeadline,
        ready: true,
      };
    });
  }

  /**
   * Aggregate tasks for user-pool strategy (cross-user grouping).
   */
  aggregateForUserPool(tasks: BatchTask[], maxGroupSize: number = 200): TaskGroup[] {
    // Group by type and model across all users
    const typeModelGroups = this.aggregateByTypeAndModel(tasks);

    // Split large groups
    const result: TaskGroup[] = [];

    for (const group of typeModelGroups) {
      const userSet = new Set(group.tasks.map((t) => t.userId));

      // If diverse enough, keep as is
      if (userSet.size >= 3 || group.tasks.length <= maxGroupSize) {
        result.push(group);
        continue;
      }

      // Split into smaller groups
      for (let i = 0; i < group.tasks.length; i += maxGroupSize) {
        const chunk = group.tasks.slice(i, i + maxGroupSize);
        const individualCost = chunk.reduce((sum, t) => sum + t.estimatedCost, 0);
        const batchCost = individualCost * 0.5; // Better discount for larger batches

        result.push({
          ...group,
          id: `${group.id}-${i}`,
          tasks: chunk,
          individualCost,
          batchCost,
          savings: individualCost - batchCost,
          earliestDeadline: Math.min(...chunk.map((t) => t.deadline)),
        });
      }
    }

    return result;
  }

  /**
   * Aggregate embedding tasks (high volume optimization).
   */
  aggregateEmbeddings(tasks: BatchTask[]): TaskGroup[] {
    const embeddingTasks = tasks.filter((t) => t.type === 'embedding');

    if (embeddingTasks.length === 0) {
      return [];
    }

    // Group by model
    const modelGroups = new Map<string, BatchTask[]>();

    for (const task of embeddingTasks) {
      if (!modelGroups.has(task.model)) {
        modelGroups.set(task.model, []);
      }
      modelGroups.get(task.model)!.push(task);
    }

    // Create groups (can handle large batches for embeddings)
    const groups: TaskGroup[] = [];
    const maxEmbeddingBatch = 500;

    for (const [model, modelTasks] of modelGroups) {
      for (let i = 0; i < modelTasks.length; i += maxEmbeddingBatch) {
        const chunk = modelTasks.slice(i, i + maxEmbeddingBatch);
        const individualCost = chunk.reduce((sum, t) => sum + t.estimatedCost, 0);
        const batchCost = individualCost * 0.4; // Best discount for embeddings

        groups.push({
          id: `embedding-${model}-${i}`,
          groupKey: `embedding:${model}`,
          taskType: 'embedding',
          model,
          tasks: chunk,
          individualCost,
          batchCost,
          savings: individualCost - batchCost,
          priority: 'normal',
          earliestDeadline: Math.min(...chunk.map((t) => t.deadline)),
          ready: true,
        });
      }
    }

    return groups;
  }

  /**
   * Calculate similarity score between two tasks.
   */
  calculateSimilarity(taskA: BatchTask, taskB: BatchTask): number {
    return this.similarityCalc.calculate(taskA, taskB);
  }

  /**
   * Find similar tasks to a given task.
   */
  findSimilarTasks(
    task: BatchTask,
    candidates: BatchTask[],
    threshold: number = 0.7,
    limit: number = 10
  ): BatchTask[] {
    const scored = candidates
      .filter((c) => c.id !== task.id)
      .map((candidate) => ({
        task: candidate,
        similarity: this.similarityCalc.calculate(task, candidate),
      }))
      .filter((s) => s.similarity >= threshold)
      .sort((a, b) => b.similarity - a.similarity)
      .slice(0, limit)
      .map((s) => s.task);

    return scored;
  }

  /**
   * Clear all pending groups.
   */
  clearGroups(): void {
    this.groupManager.clear();
  }

  /**
   * Get ready groups for processing.
   */
  getReadyGroups(): TaskGroup[] {
    return this.groupManager.getReadyGroups();
  }
}

// ============================================================================
// Default Exports
// ============================================================================

export default {
  DEFAULT_AGGREGATION_CONFIG,
  SimilarityCalculator,
  TaskGroupManager,
  AggregationService,
};
