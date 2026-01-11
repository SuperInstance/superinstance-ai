/**
 * Batch Queue Management
 *
 * Manages the batch task queue using D1 database for persistence.
 * Handles task queueing, batch creation, and status tracking.
 *
 * @module queue
 */

import type {
  Batch,
  BatchTask,
  QueueStatus,
  BatchStatus,
  Task,
  BatchQueueRow,
  BatchRow,
} from './types.js';

// ============================================================================
// Queue Manager
// ============================================================================

/**
 * Queue manager handles all batch queue operations.
 */
export class QueueManager {
  constructor(private db: D1Database) {}

  /**
   * Add a task to the batch queue.
   */
  async addTask(
    task: Task,
    userId: string,
    strategy: string,
    maxWait: number
  ): Promise<BatchTask> {
    const queueId = crypto.randomUUID();
    const now = Date.now();
    const deadline = now + maxWait;

    const taskData = JSON.stringify(task);

    await this.db
      .prepare(
        `INSERT INTO batch_queue (
          id, user_id, task_id, task_type, task_data,
          strategy, priority, status, added_at, deadline,
          estimated_cost, retries, metadata
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      )
      .bind(
        queueId,
        userId,
        task.id,
        task.type,
        taskData,
        strategy,
        task.priority,
        'pending',
        now,
        deadline,
        task.estimatedCost,
        0,
        task.metadata ? JSON.stringify(task.metadata) : null
      )
      .run();

    return {
      ...task,
      queueId,
      userId,
      strategy,
      addedAt: now,
      deadline,
      status: 'pending',
      retries: 0,
    };
  }

  /**
   * Get pending tasks for a strategy.
   */
  async getPendingTasks(
    strategy: string,
    limit: number = 100
  ): Promise<BatchTask[]> {
    const now = Date.now();

    const result = await this.db
      .prepare(
        `SELECT * FROM batch_queue
         WHERE strategy = ? AND status = 'pending' AND deadline > ?
         ORDER BY priority DESC, added_at ASC
         LIMIT ?`
      )
      .bind(strategy, now, limit)
      .all<BatchQueueRow>();

    return result.results.map((row) => this.rowToBatchTask(row));
  }

  /**
   * Get all pending tasks across all strategies.
   */
  async getAllPendingTasks(limit: number = 500): Promise<BatchTask[]> {
    const now = Date.now();

    const result = await this.db
      .prepare(
        `SELECT * FROM batch_queue
         WHERE status = 'pending' AND deadline > ?
         ORDER BY priority DESC, added_at ASC
         LIMIT ?`
      )
      .bind(now, limit)
      .all<BatchQueueRow>();

    return result.results.map((row) => this.rowToBatchTask(row));
  }

  /**
   * Get expired tasks (past deadline).
   */
  async getExpiredTasks(): Promise<BatchTask[]> {
    const now = Date.now();

    const result = await this.db
      .prepare(
        `SELECT * FROM batch_queue
         WHERE status = 'pending' AND deadline <= ?
         LIMIT 1000`
      )
      .bind(now)
      .all<BatchQueueRow>();

    return result.results.map((row) => this.rowToBatchTask(row));
  }

  /**
   * Create a new batch from tasks.
   */
  async createBatch(
    batchId: string,
    strategy: string,
    tasks: BatchTask[]
  ): Promise<void> {
    const now = Date.now();

    // Calculate metadata
    const userIds = Array.from(new Set(tasks.map((t) => t.userId)));
    const taskTypes = Array.from(new Set(tasks.map((t) => t.type))) as TaskType[];
    const models = Array.from(new Set(tasks.map((t) => t.model)));
    const priorities = tasks.map((t) => t.priority);
    const priority = this.getHighestPriority(priorities);
    const individualCost = tasks.reduce((sum, t) => sum + t.estimatedCost, 0);

    const metadata = JSON.stringify({
      userIds,
      taskTypes,
      models,
      priority,
      expectedLatency: 0,
      taskCount: tasks.length,
      isSpotBatch: strategy === 'spot-gpu',
      estimatedSizeBytes: this.estimateBatchSize(tasks),
    });

    // Create batch record
    await this.db
      .prepare(
        `INSERT INTO batches (
          id, strategy, status, created_at,
          individual_cost, task_count, metadata
        ) VALUES (?, ?, ?, ?, ?, ?, ?)`
      )
      .bind(batchId, strategy, 'pending', now, individualCost, tasks.length, metadata)
      .run();

    // Update task statuses
    const taskIds = tasks.map((t) => t.queueId);
    await this.updateTaskStatuses(taskIds, 'batched', batchId);
  }

  /**
   * Update batch status.
   */
  async updateBatchStatus(
    batchId: string,
    status: BatchStatus,
    updates?: Partial<Pick<Batch, 'startedAt' | 'completedAt' | 'batchCost' | 'savings' | 'results'>>
  ): Promise<void> {
    const sets: string[] = ['status = ?'];
    const values: unknown[] = [status];

    if (updates?.startedAt !== undefined) {
      sets.push('started_at = ?');
      values.push(updates.startedAt);
    }

    if (updates?.completedAt !== undefined) {
      sets.push('completed_at = ?');
      values.push(updates.completedAt);
    }

    if (updates?.batchCost !== undefined) {
      sets.push('batch_cost = ?');
      values.push(updates.batchCost);

      if (updates?.savings !== undefined) {
        sets.push('savings = ?');
        values.push(updates.savings);
      }
    }

    values.push(batchId);

    await this.db
      .prepare(`UPDATE batches SET ${sets.join(', ')} WHERE id = ?`)
      .bind(...values)
      .run();
  }

  /**
   * Update task statuses.
   */
  async updateTaskStatuses(
    taskIds: string[],
    status: QueueStatus,
    batchId?: string,
    error?: string
  ): Promise<void> {
    if (taskIds.length === 0) {
      return;
    }

    const placeholders = taskIds.map(() => '?').join(',');
    const sets: string[] = ['status = ?'];
    const values: unknown[] = [status];

    if (batchId !== undefined) {
      sets.push('batch_id = ?');
      values.push(batchId);
    }

    if (error !== undefined) {
      sets.push('error_message = ?');
      values.push(error);
    }

    values.push(...taskIds);

    await this.db
      .prepare(`UPDATE batch_queue SET ${sets.join(', ')} WHERE id IN (${placeholders})`)
      .bind(...values)
      .run();
  }

  /**
   * Get a batch by ID.
   */
  async getBatch(batchId: string): Promise<Batch | null> {
    const result = await this.db
      .prepare('SELECT * FROM batches WHERE id = ?')
      .bind(batchId)
      .first<BatchRow>();

    if (!result) {
      return null;
    }

    const tasks = await this.getBatchTasks(batchId);
    const metadata = JSON.parse(result.metadata || '{}');

    return {
      id: result.id,
      strategy: result.strategy,
      status: result.status as BatchStatus,
      tasks,
      createdAt: result.created_at,
      startedAt: result.started_at ?? undefined,
      completedAt: result.completed_at ?? undefined,
      individualCost: result.individual_cost,
      batchCost: result.batch_cost ?? undefined,
      savings: result.savings ?? undefined,
      metadata,
    };
  }

  /**
   * Get tasks for a batch.
   */
  async getBatchTasks(batchId: string): Promise<BatchTask[]> {
    const result = await this.db
      .prepare(
        `SELECT * FROM batch_queue WHERE batch_id = ? ORDER BY added_at ASC`
      )
      .bind(batchId)
      .all<BatchQueueRow>();

    return result.results.map((row) => this.rowToBatchTask(row));
  }

  /**
   * Get user's pending tasks.
   */
  async getUserPendingTasks(userId: string): Promise<BatchTask[]> {
    const now = Date.now();

    const result = await this.db
      .prepare(
        `SELECT * FROM batch_queue
         WHERE user_id = ? AND status IN ('pending', 'batched') AND deadline > ?
         ORDER BY added_at DESC`
      )
      .bind(userId, now)
      .all<BatchQueueRow>();

    return result.results.map((row) => this.rowToBatchTask(row));
  }

  /**
   * Get user's batches.
   */
  async getUserBatches(userId: string, limit: number = 50): Promise<Batch[]> {
    const result = await this.db
      .prepare(
        `SELECT b.* FROM batches b
         INNER JOIN batch_queue q ON b.id = q.batch_id
         WHERE q.user_id = ?
         GROUP BY b.id
         ORDER BY b.created_at DESC
         LIMIT ?`
      )
      .bind(userId, limit)
      .all<BatchRow>();

    const batches: Batch[] = [];
    for (const row of result.results) {
      const batch = await this.getBatch(row.id);
      if (batch) {
        batches.push(batch);
      }
    }

    return batches;
  }

  /**
   * Get queue statistics.
   */
  async getQueueStats(): Promise<{
    pendingTasks: number;
    batchedTasks: number;
    processingTasks: number;
    activeBatches: number;
    completedBatches: number;
    totalSavings: number;
  }> {
    const stats = await this.db
      .prepare(
        `SELECT
          (SELECT COUNT(*) FROM batch_queue WHERE status = 'pending') as pending_tasks,
          (SELECT COUNT(*) FROM batch_queue WHERE status = 'batched') as batched_tasks,
          (SELECT COUNT(*) FROM batch_queue WHERE status = 'processing') as processing_tasks,
          (SELECT COUNT(*) FROM batches WHERE status IN ('pending', 'ready', 'processing')) as active_batches,
          (SELECT COUNT(*) FROM batches WHERE status = 'completed') as completed_batches,
          COALESCE((SELECT SUM(savings) FROM batches WHERE status = 'completed'), 0) as total_savings`
      )
      .first<{
        pending_tasks: number;
        batched_tasks: number;
        processing_tasks: number;
        active_batches: number;
        completed_batches: number;
        total_savings: number;
      }>();

    return {
      pendingTasks: stats?.pending_tasks ?? 0,
      batchedTasks: stats?.batched_tasks ?? 0,
      processingTasks: stats?.processing_tasks ?? 0,
      activeBatches: stats?.active_batches ?? 0,
      completedBatches: stats?.completed_batches ?? 0,
      totalSavings: stats?.total_savings ?? 0,
    };
  }

  /**
   * Get strategy-specific statistics.
   */
  async getStrategyStats(strategy: string): Promise<{
    totalBatches: number;
    totalTasks: number;
    avgBatchSize: number;
    totalSavings: number;
    avgSavingsPercentage: number;
  }> {
    const stats = await this.db
      .prepare(
        `SELECT
          COUNT(*) as total_batches,
          SUM(task_count) as total_tasks,
          AVG(task_count) as avg_batch_size,
          COALESCE(SUM(savings), 0) as total_savings
         FROM batches
         WHERE strategy = ? AND status = 'completed'`
      )
      .bind(strategy)
      .first<{
        total_batches: number;
        total_tasks: number;
        avg_batch_size: number;
        total_savings: number;
      }>();

    const avgSavings = await this.db
      .prepare(
        `SELECT
           AVG(CASE WHEN individual_cost > 0 THEN savings / individual_cost ELSE 0 END) as avg_savings_pct
         FROM batches
         WHERE strategy = ? AND status = 'completed' AND individual_cost > 0`
      )
      .bind(strategy)
      .first<{ avg_savings_pct: number }>();

    return {
      totalBatches: stats?.total_batches ?? 0,
      totalTasks: stats?.total_tasks ?? 0,
      avgBatchSize: stats?.avg_batch_size ?? 0,
      totalSavings: stats?.total_savings ?? 0,
      avgSavingsPercentage: avgSavings?.avg_savings_pct ?? 0,
    };
  }

  /**
   * Increment retry count for a task.
   */
  async incrementRetry(taskId: string): Promise<void> {
    await this.db
      .prepare('UPDATE batch_queue SET retries = retries + 1 WHERE id = ?')
      .bind(taskId)
      .run();
  }

  /**
   * Delete old completed batches.
   */
  async cleanupOldBatches(olderThanDays: number = 7): Promise<number> {
    const cutoffTime = Date.now() - olderThanDays * 24 * 60 * 60 * 1000;

    const result = await this.db
      .prepare(
        `DELETE FROM batches
         WHERE status IN ('completed', 'failed', 'cancelled')
         AND completed_at < ?`
      )
      .bind(cutoffTime)
      .run();

    // Also delete orphaned queue entries
    await this.db
      .prepare(
        `DELETE FROM batch_queue
         WHERE status IN ('completed', 'failed')
         AND added_at < ?`
      )
      .bind(cutoffTime)
      .run();

    return result.meta.rows_read ?? 0;
  }

  /**
   * Mark expired tasks as expired.
   */
  async expireTasks(): Promise<number> {
    const now = Date.now();

    const result = await this.db
      .prepare(
        `UPDATE batch_queue
         SET status = 'expired'
         WHERE status = 'pending' AND deadline <= ?`
      )
      .bind(now)
      .run();

    return result.meta.rows_read ?? 0;
  }

  // ============================================================================
  // Private Helpers
  // ============================================================================

  /**
   * Convert a database row to a BatchTask.
   */
  private rowToBatchTask(row: BatchQueueRow): BatchTask {
    const task = JSON.parse(row.task_data) as Task;
    return {
      ...task,
      queueId: row.id,
      userId: row.user_id,
      strategy: row.strategy,
      addedAt: row.added_at,
      deadline: row.deadline,
      status: row.status as QueueStatus,
      batchId: row.batch_id ?? undefined,
      retries: row.retries,
      error: row.error_message ?? undefined,
    };
  }

  /**
   * Get the highest priority from a list.
   */
  private getHighestPriority(priorities: TaskPriority[]): TaskPriority {
    const priorityOrder: Record<TaskPriority, number> = {
      urgent: 4,
      high: 3,
      normal: 2,
      low: 1,
    };

    let highest = priorities[0];
    for (const p of priorities) {
      if (priorityOrder[p] > priorityOrder[highest]) {
        highest = p;
      }
    }

    return highest;
  }

  /**
   * Estimate batch size in bytes.
   */
  private estimateBatchSize(tasks: BatchTask[]): number {
    return tasks.reduce((size, task) => {
      return size + JSON.stringify(task).length * 2; // UTF-16
    }, 0);
  }
}

// ============================================================================
// Queue Cache
// ============================================================================

/**
 * In-memory cache for queue operations to reduce database hits.
 */
export class QueueCache {
  private cache: Map<string, CacheEntry>;
  private ttl: number;

  constructor(ttl: number = 5000) {
    this.cache = new Map();
    this.ttl = ttl;
  }

  /**
   * Get a cached value.
   */
  get<T>(key: string): T | null {
    const entry = this.cache.get(key);
    if (!entry) {
      return null;
    }

    if (Date.now() - entry.timestamp > this.ttl) {
      this.cache.delete(key);
      return null;
    }

    return entry.value as T;
  }

  /**
   * Set a cached value.
   */
  set<T>(key: string, value: T): void {
    this.cache.set(key, {
      value,
      timestamp: Date.now(),
    });
  }

  /**
   * Delete a cached value.
   */
  delete(key: string): void {
    this.cache.delete(key);
  }

  /**
   * Clear all cached values.
   */
  clear(): void {
    this.cache.clear();
  }

  /**
   * Clean up expired entries.
   */
  cleanup(): void {
    const now = Date.now();
    for (const [key, entry] of this.cache) {
      if (now - entry.timestamp > this.ttl) {
        this.cache.delete(key);
      }
    }
  }
}

interface CacheEntry {
  value: unknown;
  timestamp: number;
}

// ============================================================================
// Default Exports
// ============================================================================

export default {
  QueueManager,
  QueueCache,
};
