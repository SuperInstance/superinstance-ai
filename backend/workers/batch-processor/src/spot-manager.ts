/**
 * Spot GPU Manager
 *
 * Manages spot GPU batch processing for maximum cost savings.
 * Coordinates scheduling, queueing, and execution of spot batches.
 *
 * @module spot-manager
 */

import type {
  Batch,
  SpotGPUBatchConfig,
  SpotGPUQueueEntry,
  SpotStatus,
  BatchTask,
  Env,
} from './types.js';

// ============================================================================
// Spot GPU Configuration
// ============================================================================

/**
 * Default spot GPU configuration.
 */
export const DEFAULT_SPOT_CONFIG: SpotGPUBatchConfig = {
  enabled: true,
  preferredHours: [0, 1, 2, 3, 4, 5, 6, 22, 23], // Late night/early morning
  maxWaitTime: 3600000, // 1 hour
  maxBatchSize: 1000,
  minCostThreshold: 0.1,
  allowOnDemandFallback: true,
  preferredRegions: ['us-east-1', 'us-west-2', 'eu-west-1'],
};

// ============================================================================
// Spot GPU Scheduler
// ============================================================================

/**
 * Schedules batches for spot GPU processing.
 */
export class SpotGPUScheduler {
  private config: SpotGPUBatchConfig;
  private gpuOrchestratorUrl?: string;

  constructor(
    config?: Partial<SpotGPUBatchConfig>,
    gpuOrchestratorUrl?: string
  ) {
    this.config = { ...DEFAULT_SPOT_CONFIG, ...config };
    this.gpuOrchestratorUrl = gpuOrchestratorUrl;
  }

  /**
   * Calculate optimal processing time for spot GPU.
   */
  calculateOptimalTime(deadline: number): number {
    const now = Date.now();
    const deadlineDate = new Date(deadline);
    const deadlineHour = deadlineDate.getHours();
    const deadlineDay = deadlineDate.getDay();

    // Weekend processing is typically cheaper
    const isWeekend = deadlineDay === 0 || deadlineDay === 6;

    // Find the best preferred time before deadline
    const preferredHour = this.findBestPreferredHour(deadlineHour, deadlineDate, isWeekend);

    if (preferredHour === null) {
      // No preferred time available, use deadline
      return deadline;
    }

    const optimalDate = new Date(deadlineDate);
    optimalDate.setHours(preferredHour, 0, 0, 0);

    // If optimal time is in the past, use next available
    if (optimalDate.getTime() < now) {
      return deadline;
    }

    return optimalDate.getTime();
  }

  /**
   * Find the best preferred hour for processing.
   */
  private findBestPreferredHour(
    deadlineHour: number,
    deadlineDate: Date,
    isWeekend: boolean
  ): number | null {
    const availableHours = this.config.preferredHours.filter((h) => h < deadlineHour);

    if (availableHours.length === 0) {
      return null;
    }

    // Prefer latest possible preferred hour to maximize accumulation
    return availableHours[availableHours.length - 1];
  }

  /**
   * Check if current time is optimal for spot GPU.
   */
  isOptimalTime(): boolean {
    const now = new Date();
    const hour = now.getHours();
    const day = now.getDay();

    // Weekend bonus
    const isWeekend = day === 0 || day === 6;
    if (isWeekend) {
      return true;
    }

    return this.config.preferredHours.includes(hour);
  }

  /**
   * Check if spot GPU is available.
   */
  async checkAvailability(env: Env): Promise<boolean> {
    if (!this.config.enabled) {
      return false;
    }

    if (!this.gpuOrchestratorUrl && !env.GPU_ORCHESTRATOR_URL) {
      return false;
    }

    try {
      const url = this.gpuOrchestratorUrl || env.GPU_ORCHESTRATOR_URL;
      const response = await fetch(`${url}/api/gpu/spot/available`, {
        method: 'GET',
        headers: {
          'Content-Type': 'application/json',
        },
      });

      if (!response.ok) {
        return false;
      }

      const data = await response.json();
      return data.available ?? false;
    } catch {
      return false;
    }
  }

  /**
   * Get estimated wait time for spot GPU.
   */
  async getEstimatedWait(env: Env): Promise<number> {
    try {
      const url = this.gpuOrchestratorUrl || env.GPU_ORCHESTRATOR_URL;
      const response = await fetch(`${url}/api/gpu/spot/wait-time`, {
        method: 'GET',
        headers: {
          'Content-Type': 'application/json',
        },
      });

      if (!response.ok) {
        return this.config.maxWaitTime;
      }

      const data = await response.json();
      return Math.min(data.waitTime ?? this.config.maxWaitTime, this.config.maxWaitTime);
    } catch {
      return this.config.maxWaitTime;
    }
  }

  /**
   * Update configuration.
   */
  updateConfig(updates: Partial<SpotGPUBatchConfig>): void {
    this.config = { ...this.config, ...updates };
  }

  /**
   * Get current configuration.
   */
  getConfig(): SpotGPUBatchConfig {
    return { ...this.config };
  }
}

// ============================================================================
// Spot GPU Queue Manager
// ============================================================================

/**
 * Manages the spot GPU queue using D1 database.
 */
export class SpotQueueManager {
  private db: D1Database;
  private scheduler: SpotGPUScheduler;

  constructor(db: D1Database, scheduler?: SpotGPUScheduler) {
    this.db = db;
    this.scheduler = scheduler ?? new SpotGPUScheduler();
  }

  /**
   * Add a batch to the spot GPU queue.
   */
  async queueBatch(
    batch: Batch,
    userId: string,
    desiredTime?: number,
    region?: string
  ): Promise<SpotGPUQueueEntry> {
    const id = crypto.randomUUID();
    const now = Date.now();
    const deadline = batch.tasks.reduce((min, t) => Math.min(min, t.deadline), batch.tasks[0]?.deadline ?? now + 3600000);

    // Calculate optimal processing time if not specified
    const optimalTime = desiredTime ?? this.scheduler.calculateOptimalTime(deadline);

    const batchData = JSON.stringify(batch);

    await this.db
      .prepare(
        `INSERT INTO spot_queue (
          id, user_id, batch_id, batch_data,
          queued_at, desired_time, deadline, status, region
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
      )
      .bind(
        id,
        userId,
        batch.id,
        batchData,
        now,
        optimalTime,
        deadline,
        'queued',
        region ?? null
      )
      .run();

    return {
      id,
      userId,
      batch,
      queuedAt: now,
      desiredTime: optimalTime,
      deadline,
      status: 'queued',
      region,
    };
  }

  /**
   * Get pending spot queue entries ready to process.
   */
  async getReadyEntries(limit: number = 100): Promise<SpotGPUQueueEntry[]> {
    const now = Date.now();

    const result = await this.db
      .prepare(
        `SELECT * FROM spot_queue
         WHERE status = 'queued' AND desired_time <= ?
         ORDER BY desired_time ASC
         LIMIT ?`
      )
      .bind(now, limit)
      .all<{
        id: string;
        user_id: string;
        batch_id: string;
        batch_data: string;
        queued_at: number;
        desired_time: number | null;
        deadline: number;
        status: string;
        instance_id: string | null;
        region: string | null;
      }>();

    return result.results.map((row) => ({
      id: row.id,
      userId: row.user_id,
      batch: JSON.parse(row.batch_data) as Batch,
      queuedAt: row.queued_at,
      desiredTime: row.desired_time ?? undefined,
      deadline: row.deadline,
      status: row.status as SpotStatus,
      instanceId: row.instance_id ?? undefined,
      region: row.region ?? undefined,
    }));
  }

  /**
   * Get entries approaching deadline.
   */
  async getUrgentEntries(deadlineBufferMs: number = 300000): Promise<SpotGPUQueueEntry[]> {
    const cutoff = Date.now() + deadlineBufferMs;

    const result = await this.db
      .prepare(
        `SELECT * FROM spot_queue
         WHERE status = 'queued' AND deadline <= ?
         ORDER BY deadline ASC
         LIMIT 50`
      )
      .bind(cutoff)
      .all<{
        id: string;
        user_id: string;
        batch_id: string;
        batch_data: string;
        queued_at: number;
        desired_time: number | null;
        deadline: number;
        status: string;
        instance_id: string | null;
        region: string | null;
      }>();

    return result.results.map((row) => ({
      id: row.id,
      userId: row.user_id,
      batch: JSON.parse(row.batch_data) as Batch,
      queuedAt: row.queued_at,
      desiredTime: row.desired_time ?? undefined,
      deadline: row.deadline,
      status: row.status as SpotStatus,
      instanceId: row.instance_id ?? undefined,
      region: row.region ?? undefined,
    }));
  }

  /**
   * Update entry status.
   */
  async updateStatus(
    entryId: string,
    status: SpotStatus,
    instanceId?: string
  ): Promise<void> {
    const updates: string[] = ['status = ?'];
    const values: unknown[] = [status];

    if (instanceId !== undefined) {
      updates.push('instance_id = ?');
      values.push(instanceId);
    }

    values.push(entryId);

    await this.db
      .prepare(`UPDATE spot_queue SET ${updates.join(', ')} WHERE id = ?`)
      .bind(...values)
      .run();
  }

  /**
   * Mark entry as completed.
   */
  async markCompleted(entryId: string): Promise<void> {
    await this.updateStatus(entryId, 'completed');
  }

  /**
   * Mark entry as failed.
   */
  async markFailed(entryId: string): Promise<void> {
    await this.updateStatus(entryId, 'failed');
  }

  /**
   * Cancel a queued entry.
   */
  async cancelEntry(entryId: string): Promise<boolean> {
    const result = await this.db
      .prepare(
        `UPDATE spot_queue SET status = 'expired'
         WHERE id = ? AND status = 'queued'`
      )
      .bind(entryId)
      .run();

    return (result.meta.changes ?? 0) > 0;
  }

  /**
   * Get user's spot queue entries.
   */
  async getUserEntries(userId: string, limit: number = 50): Promise<SpotGPUQueueEntry[]> {
    const result = await this.db
      .prepare(
        `SELECT * FROM spot_queue
         WHERE user_id = ?
         ORDER BY queued_at DESC
         LIMIT ?`
      )
      .bind(userId, limit)
      .all<{
        id: string;
        user_id: string;
        batch_id: string;
        batch_data: string;
        queued_at: number;
        desired_time: number | null;
        deadline: number;
        status: string;
        instance_id: string | null;
        region: string | null;
      }>();

    return result.results.map((row) => ({
      id: row.id,
      userId: row.user_id,
      batch: JSON.parse(row.batch_data) as Batch,
      queuedAt: row.queued_at,
      desiredTime: row.desired_time ?? undefined,
      deadline: row.deadline,
      status: row.status as SpotStatus,
      instanceId: row.instance_id ?? undefined,
      region: row.region ?? undefined,
    }));
  }

  /**
   * Get queue statistics.
   */
  async getStats(): Promise<{
    queuedCount: number;
    scheduledCount: number;
    runningCount: number;
    completedCount: number;
    failedCount: number;
    totalSavings: number;
  }> {
    const stats = await this.db
      .prepare(
        `SELECT
          (SELECT COUNT(*) FROM spot_queue WHERE status = 'queued') as queued,
          (SELECT COUNT(*) FROM spot_queue WHERE status = 'scheduled') as scheduled,
          (SELECT COUNT(*) FROM spot_queue WHERE status = 'running') as running,
          (SELECT COUNT(*) FROM spot_queue WHERE status = 'completed') as completed,
          (SELECT COUNT(*) FROM spot_queue WHERE status = 'failed') as failed`
      )
      .first<{
        queued: number;
        scheduled: number;
        running: number;
        completed: number;
        failed: number;
      }>();

    return {
      queuedCount: stats?.queued ?? 0,
      scheduledCount: stats?.scheduled ?? 0,
      runningCount: stats?.running ?? 0,
      completedCount: stats?.completed ?? 0,
      failedCount: stats?.failed ?? 0,
      totalSavings: 0, // Would need to track actual savings
    };
  }

  /**
   * Clean up old completed entries.
   */
  async cleanup(olderThanDays: number = 30): Promise<number> {
    const cutoff = Date.now() - olderThanDays * 24 * 60 * 60 * 1000;

    const result = await this.db
      .prepare(
        `DELETE FROM spot_queue
         WHERE status IN ('completed', 'failed', 'expired')
         AND queued_at < ?`
      )
      .bind(cutoff)
      .run();

    return result.meta.rows_read ?? 0;
  }

  /**
   * Check for expired entries and mark them.
   */
  async checkExpired(): Promise<number> {
    const now = Date.now();

    const result = await this.db
      .prepare(
        `UPDATE spot_queue
         SET status = 'expired'
         WHERE status = 'queued' AND deadline < ?`
      )
      .bind(now)
      .run();

    return result.meta.rows_read ?? 0;
  }
}

// ============================================================================
// Spot GPU Processor
// ============================================================================

/**
 * Processes batches using spot GPU instances.
 */
export class SpotGPUProcessor {
  private queueManager: SpotQueueManager;
  private scheduler: SpotGPUScheduler;
  private gpuOrchestratorUrl?: string;

  constructor(
    queueManager: SpotQueueManager,
    gpuOrchestratorUrl?: string
  ) {
    this.queueManager = queueManager;
    this.scheduler = new SpotGPUScheduler();
    this.gpuOrchestratorUrl = gpuOrchestratorUrl;
  }

  /**
   * Process ready spot GPU entries.
   */
  async processReadyEntries(env: Env): Promise<{
    processed: number;
    failed: number;
    skipped: number;
  }> {
    const entries = await this.queueManager.getReadyEntries();

    let processed = 0;
    let failed = 0;
    let skipped = 0;

    for (const entry of entries) {
      try {
        const success = await this.processEntry(entry, env);

        if (success) {
          processed++;
          await this.queueManager.markCompleted(entry.id);
        } else {
          failed++;
          await this.queueManager.markFailed(entry.id);
        }
      } catch (error) {
        console.error('[SpotGPUProcessor] Error processing entry:', error);
        failed++;
        await this.queueManager.markFailed(entry.id);
      }
    }

    return { processed, failed, skipped };
  }

  /**
   * Process a single spot GPU entry.
   */
  private async processEntry(entry: SpotGPUQueueEntry, env: Env): Promise<boolean> {
    const url = this.gpuOrchestratorUrl || env.GPU_ORCHESTRATOR_URL;

    if (!url) {
      console.error('[SpotGPUProcessor] No GPU orchestrator URL configured');
      return false;
    }

    try {
      // Mark as running
      await this.queueManager.updateStatus(entry.id, 'running', crypto.randomUUID());

      // Prepare request
      const requestBody = {
        batch: {
          id: entry.batch.id,
          tasks: entry.batch.tasks.map((t) => ({
            id: t.id,
            type: t.type,
            input: t.input,
          })),
        },
        options: {
          provider: 'spot',
          region: entry.region,
          timeout: Math.max(0, entry.deadline - Date.now()),
        },
      };

      const response = await fetch(`${url}/api/gpu/batch`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(requestBody),
      });

      if (!response.ok) {
        console.error(`[SpotGPUProcessor] GPU orchestrator returned ${response.status}`);
        return false;
      }

      const result = await response.json();
      return result.success ?? true;
    } catch (error) {
      console.error('[SpotGPUProcessor] Error in processEntry:', error);
      return false;
    }
  }

  /**
   * Check for urgent entries and process them on on-demand if needed.
   */
  async processUrgentEntries(env: Env): Promise<number> {
    const urgentEntries = await this.queueManager.getUrgentEntries();

    let processed = 0;

    for (const entry of urgentEntries) {
      try {
        // Try spot first
        const available = await this.scheduler.checkAvailability(env);

        if (available) {
          await this.processEntry(entry, env);
        } else {
          // Fall back to on-demand if configured
          const config = this.scheduler.getConfig();
          if (config.allowOnDemandFallback) {
            await this.processOnDemand(entry, env);
          }
        }

        processed++;
      } catch (error) {
        console.error('[SpotGPUProcessor] Error processing urgent entry:', error);
      }
    }

    return processed;
  }

  /**
   * Process entry on on-demand instances (fallback).
   */
  private async processOnDemand(entry: SpotGPUQueueEntry, env: Env): Promise<boolean> {
    const url = this.gpuOrchestratorUrl || env.GPU_ORCHESTRATOR_URL;

    if (!url) {
      return false;
    }

    try {
      const requestBody = {
        batch: {
          id: entry.batch.id,
          tasks: entry.batch.tasks.map((t) => ({
            id: t.id,
            type: t.type,
            input: t.input,
          })),
        },
        options: {
          provider: 'on-demand',
          region: entry.region,
        },
      };

      const response = await fetch(`${url}/api/gpu/batch`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(requestBody),
      });

      return response.ok;
    } catch {
      return false;
    }
  }
}

// ============================================================================
// Default Exports
// ============================================================================

export default {
  DEFAULT_SPOT_CONFIG,
  SpotGPUScheduler,
  SpotQueueManager,
  SpotGPUProcessor,
};
