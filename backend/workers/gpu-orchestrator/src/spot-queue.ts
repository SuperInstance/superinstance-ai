/**
 * Spot Queue Manager
 *
 * Manages the queue for spot instance requests.
 * Handles job queuing, bidding, and lifecycle management.
 *
 * Spot instances are significantly cheaper but have:
 * - Longer wait times (queuing + instance startup)
 * - Potential preemption (instance can be taken away)
 * - Variable availability
 */

import type {
  Env,
  Task,
  SpotJob,
  SpotJobStatus,
  GPURequirement,
} from './types.js';

// ============================================================================
// Queue Configuration
// ============================================================================

/**
 * Queue priorities (lower = higher priority)
 */
enum QueuePriority {
  CRITICAL = 0,
  HIGH = 1,
  NORMAL = 2,
  LOW = 3,
}

/**
 * Queue time limits
 */
const QUEUE_LIMITS = {
  maxQueueSize: 1000,
  maxWaitTime: 86400000, // 24 hours in ms
  defaultBidMultiplier: 1.1, // Bid 10% above current min
  bidCheckInterval: 300000, // Check for better bids every 5 minutes
  instanceStartupTimeout: 600000, // 10 minutes for instance to start
};

// ============================================================================
// Spot Queue Manager
// ============================================================================

/**
 * Manages spot instance job queue
 *
 * This class handles:
 * - Enqueuing jobs for spot execution
 * - Bidding on instances
 * - Tracking job status
 * - Handling timeouts and failures
 */
export class SpotQueueManager {
  private env: Env;
  private queue: Map<string, SpotJob> = new Map();
  private activeJobs: Map<string, SpotJob> = new Map();

  // Bidding state
  private currentBids = new Map<string, number>(); // job ID -> current bid

  // Queue processing
  private processingInterval?: ReturnType<typeof setInterval>;
  private biddingInterval?: ReturnType<typeof setInterval>;

  constructor(env: Env) {
    this.env = env;
  }

  /**
   * Initialize the queue manager
   */
  async initialize(): Promise<void> {
    // Load existing jobs from database
    await this.loadJobsFromDB();

    // Start queue processing
    this.startProcessing();

    // Start bidding process
    this.startBidding();
  }

  /**
   * Enqueue a job for spot execution
   */
  async enqueue(job: SpotJob): Promise<SpotJob> {
    // Validate job
    if (!job.id) {
      job.id = crypto.randomUUID();
    }

    if (job.maxWait <= 0) {
      job.maxWait = 24; // Default 24 hours
    }

    if (job.maxBid <= 0) {
      job.maxBid = parseFloat(this.env.DEFAULT_MAX_BID || '0.5');
    }

    // Set initial status
    job.status = 'queued';
    job.createdAt = Date.now();

    // Add to queue
    this.queue.set(job.id, job);

    // Save to database
    await this.saveJobToDB(job);

    // Estimate start time
    const queuePosition = await this.getQueuePosition(job.id);
    const estimatedStart = Date.now() + (queuePosition * 300000); // 5 min per job
    job.estimatedStartAt = estimatedStart;

    return job;
  }

  /**
   * Get queue position for a job
   */
  async getQueuePosition(jobId: string): Promise<number> {
    const job = this.queue.get(jobId);
    if (!job) return -1;

    // Count jobs ahead in queue
    let position = 0;
    for (const [, j] of this.queue) {
      if (j.createdAt < job.createdAt && j.status === 'queued') {
        position++;
      }
    }

    return position;
  }

  /**
   * Get job status
   */
  async getJobStatus(jobId: string): Promise<SpotJob | null> {
    // Check active jobs first
    if (this.activeJobs.has(jobId)) {
      return this.activeJobs.get(jobId)!;
    }

    // Check queue
    if (this.queue.has(jobId)) {
      return this.queue.get(jobId)!;
    }

    // Check database
    return await this.loadJobFromDB(jobId);
  }

  /**
   * Cancel a job
   */
  async cancelJob(jobId: string): Promise<boolean> {
    const job = this.queue.get(jobId) || this.activeJobs.get(jobId);

    if (!job) {
      // Try to cancel from database
      await this.updateJobStatusInDB(jobId, 'cancelled');
      return true;
    }

    // Remove from memory
    this.queue.delete(jobId);
    this.activeJobs.delete(jobId);
    this.currentBids.delete(jobId);

    // Update database
    job.status = 'cancelled';
    await this.saveJobToDB(job);

    return true;
  }

  /**
   * Get all queued jobs
   */
  getQueuedJobs(): SpotJob[] {
    return Array.from(this.queue.values()).filter(j => j.status === 'queued');
  }

  /**
   * Get all active jobs
   */
  getActiveJobs(): SpotJob[] {
    return Array.from(this.activeJobs.values()).filter(j => j.status === 'running');
  }

  /**
   * Get queue statistics
   */
  getQueueStats(): {
    queueSize: number;
    activeJobs: number;
    completedToday: number;
    avgWaitTime: number;
    gpuDemand: Record<GPURequirement, number>;
  } {
    const queued = this.getQueuedJobs();
    const active = this.getActiveJobs();

    // Calculate GPU demand
    const gpuDemand: Record<GPURequirement, number> = {
      'A100': 0,
      'H100': 0,
      'RTX4090': 0,
      'RTX4080': 0,
      'V100': 0,
      'T4': 0,
      'any': 0,
    };

    for (const job of queued) {
      gpuDemand[job.gpuRequirement]++;
    }

    return {
      queueSize: queued.length,
      activeJobs: active.length,
      completedToday: 0, // Would query from DB
      avgWaitTime: 0, // Would calculate from DB
      gpuDemand,
    };
  }

  /**
   * Start processing the queue
   */
  private startProcessing(): void {
    this.processingInterval = setInterval(async () => {
      await this.processQueue();
    }, 60000); // Process every minute
  }

  /**
   * Start the bidding process
   */
  private startBidding(): void {
    this.biddingInterval = setInterval(async () => {
      await this.processBids();
    }, QUEUE_LIMITS.bidCheckInterval);
  }

  /**
   * Stop all processing
   */
  stop(): void {
    if (this.processingInterval) {
      clearInterval(this.processingInterval);
    }
    if (this.biddingInterval) {
      clearInterval(this.biddingInterval);
    }
  }

  /**
   * Process the queue - attempt to start jobs
   */
  private async processQueue(): Promise<void> {
    const queued = this.getQueuedJobs();

    for (const job of queued) {
      // Check if job has timed out
      const waitTime = Date.now() - job.createdAt;
      if (waitTime > job.maxWait * 3600000) {
        job.status = 'timeout';
        await this.saveJobToDB(job);
        this.queue.delete(job.id);
        continue;
      }

      // Try to start the job
      const started = await this.tryStartJob(job);
      if (started) {
        this.queue.delete(job.id);
        this.activeJobs.set(job.id, job);
      }
    }

    // Clean up completed/failed jobs
    await this.cleanupFinishedJobs();
  }

  /**
   * Try to start a job by bidding on an instance
   */
  private async tryStartJob(job: SpotJob): Promise<boolean> {
    // In a real implementation, this would:
    // 1. Query Vast.ai for available instances
    // 2. Place a bid
    // 3. Wait for bid acceptance
    // 4. Start executing tasks

    // For now, simulate the process
    job.status = 'bidding';
    await this.saveJobToDB(job);

    // Simulate bid placement
    const bid = job.maxBid * QUEUE_LIMITS.defaultBidMultiplier;
    this.currentBids.set(job.id, bid);

    return false; // Would return true if bid accepted
  }

  /**
   * Process active bids - adjust based on market
   */
  private async processBids(): Promise<void> {
    // Check current bids and adjust if needed
    for (const [jobId, currentBid] of this.currentBids) {
      const job = this.queue.get(jobId) || this.activeJobs.get(jobId);
      if (!job || job.status !== 'bidding') {
        this.currentBids.delete(jobId);
        continue;
      }

      // In real implementation, would check current market prices
      // and adjust bid if needed (but not exceed maxBid)
    }
  }

  /**
   * Clean up finished jobs
   */
  private async cleanupFinishedJobs(): Promise<void> {
    const now = Date.now();

    for (const [jobId, job] of this.activeJobs) {
      if (job.status === 'completed' || job.status === 'failed' || job.status === 'cancelled') {
        // Move to completed state
        if (!job.completedAt) {
          job.completedAt = now;
        }

        // Keep in memory for a bit, then remove
        if (now - job.completedAt > 3600000) { // 1 hour
          this.activeJobs.delete(jobId);
        }
      }
    }
  }

  /**
   * Process tasks on a running instance
   */
  async processTasksOnInstance(job: SpotJob): Promise<void> {
    if (job.status !== 'running') {
      return;
    }

    job.startedAt = Date.now();
    await this.saveJobToDB(job);

    // Process each task
    for (const task of job.tasks) {
      // In real implementation, would send task to instance
      // and collect results
    }

    job.status = 'completed';
    job.completedAt = Date.now();
    await this.saveJobToDB(job);

    // Send callback if provided
    if (job.callbackUrl) {
      await this.sendCallback(job);
    }
  }

  /**
   * Send completion callback
   */
  private async sendCallback(job: SpotJob): Promise<void> {
    if (!job.callbackUrl) return;

    try {
      await fetch(job.callbackUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          jobId: job.id,
          status: job.status,
          completedAt: job.completedAt,
          tasks: job.tasks.map(t => ({
            id: t.id,
            status: job.status === 'completed' ? 'completed' : 'failed',
          })),
        }),
      });
    } catch (err) {
      console.error('[SpotQueue] Callback failed:', err);
    }
  }

  /**
   * Load jobs from database
   */
  private async loadJobsFromDB(): Promise<void> {
    if (!this.env.DB) return;

    try {
      const result = await this.env.DB.prepare(`
        SELECT * FROM spot_jobs
        WHERE status IN ('queued', 'bidding', 'running')
        ORDER BY created_at ASC
      `).all();

      if (result.results) {
        for (const row of result.results) {
          const job = this.rowToJob(row);
          if (job.status === 'queued') {
            this.queue.set(job.id, job);
          } else {
            this.activeJobs.set(job.id, job);
          }
        }
      }
    } catch (err) {
      console.error('[SpotQueue] Failed to load jobs:', err);
    }
  }

  /**
   * Load a specific job from database
   */
  private async loadJobFromDB(jobId: string): Promise<SpotJob | null> {
    if (!this.env.DB) return null;

    try {
      const row = await this.env.DB.prepare(`
        SELECT * FROM spot_jobs WHERE id = ?
      `).bind(jobId).first();

      if (row) {
        return this.rowToJob(row);
      }
    } catch (err) {
      console.error('[SpotQueue] Failed to load job:', err);
    }

    return null;
  }

  /**
   * Save job to database
   */
  private async saveJobToDB(job: SpotJob): Promise<void> {
    if (!this.env.DB) return;

    try {
      await this.env.DB.prepare(`
        INSERT OR REPLACE INTO spot_jobs (
          id, user_id, tasks, max_wait, gpu_requirement, max_bid, status,
          created_at, estimated_start_at, started_at, completed_at,
          instance_id, actual_bid, callback_url, error
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `).bind(
        job.id,
        job.userId,
        JSON.stringify(job.tasks),
        job.maxWait,
        job.gpuRequirement,
        job.maxBid,
        job.status,
        job.createdAt,
        job.estimatedStartAt || null,
        job.startedAt || null,
        job.completedAt || null,
        job.instanceId || null,
        job.actualBid || null,
        job.callbackUrl || null,
        job.error || null
      ).run();
    } catch (err) {
      console.error('[SpotQueue] Failed to save job:', err);
    }
  }

  /**
   * Update job status in database
   */
  private async updateJobStatusInDB(jobId: string, status: SpotJobStatus): Promise<void> {
    if (!this.env.DB) return;

    try {
      await this.env.DB.prepare(`
        UPDATE spot_jobs SET status = ? WHERE id = ?
      `).bind(status, jobId).run();
    } catch (err) {
      console.error('[SpotQueue] Failed to update job status:', err);
    }
  }

  /**
   * Convert database row to SpotJob
   */
  private rowToJob(row: unknown): SpotJob {
    const r = row as Record<string, unknown>;
    return {
      id: r.id as string,
      userId: r.user_id as string,
      tasks: JSON.parse(r.tasks as string) as Task[],
      maxWait: r.max_wait as number,
      gpuRequirement: r.gpu_requirement as GPURequirement,
      maxBid: r.max_bid as number,
      status: r.status as SpotJobStatus,
      createdAt: r.created_at as number,
      estimatedStartAt: r.estimated_start_at as number | undefined,
      startedAt: r.started_at as number | undefined,
      completedAt: r.completed_at as number | undefined,
      instanceId: r.instance_id as string | undefined,
      actualBid: r.actual_bid as number | undefined,
      callbackUrl: r.callback_url as string | undefined,
      error: r.error as string | undefined,
    };
  }

  /**
   * Get aggregated queue statistics
   */
  async getAggregatedStats(): Promise<{
    totalJobs: number;
    queuedJobs: number;
    runningJobs: number;
    completedJobs: number;
    failedJobs: number;
    avgWaitTime: number;
    avgExecutionTime: number;
    totalCost: number;
  }> {
    if (!this.env.DB) {
      return {
        totalJobs: 0,
        queuedJobs: this.queue.size,
        runningJobs: this.activeJobs.size,
        completedJobs: 0,
        failedJobs: 0,
        avgWaitTime: 0,
        avgExecutionTime: 0,
        totalCost: 0,
      };
    }

    try {
      const stats = await this.env.DB.prepare(`
        SELECT
          COUNT(*) as total_jobs,
          SUM(CASE WHEN status = 'queued' THEN 1 ELSE 0 END) as queued_jobs,
          SUM(CASE WHEN status = 'running' THEN 1 ELSE 0 END) as running_jobs,
          SUM(CASE WHEN status = 'completed' THEN 1 ELSE 0 END) as completed_jobs,
          SUM(CASE WHEN status = 'failed' THEN 1 ELSE 0 END) as failed_jobs,
          AVG(CASE WHEN started_at IS NOT NULL AND created_at IS NOT NULL
            THEN started_at - created_at END) as avg_wait_time,
          AVG(CASE WHEN completed_at IS NOT NULL AND started_at IS NOT NULL
            THEN completed_at - started_at END) as avg_execution_time,
          SUM(CASE WHEN actual_bid IS NOT NULL AND started_at IS NOT NULL AND completed_at IS NOT NULL
            THEN actual_bid * ((completed_at - started_at) / 3600000.0) ELSE 0 END) as total_cost
        FROM spot_jobs
        WHERE created_at > ?
      `).bind(Date.now() - 86400000).first();

      return {
        totalJobs: stats?.total_jobs as number || 0,
        queuedJobs: stats?.queued_jobs as number || 0,
        runningJobs: stats?.running_jobs as number || 0,
        completedJobs: stats?.completed_jobs as number || 0,
        failedJobs: stats?.failed_jobs as number || 0,
        avgWaitTime: stats?.avg_wait_time as number || 0,
        avgExecutionTime: stats?.avg_execution_time as number || 0,
        totalCost: stats?.total_cost as number || 0,
      };
    } catch (err) {
      console.error('[SpotQueue] Failed to get stats:', err);
      return {
        totalJobs: 0,
        queuedJobs: this.queue.size,
        runningJobs: this.activeJobs.size,
        completedJobs: 0,
        failedJobs: 0,
        avgWaitTime: 0,
        avgExecutionTime: 0,
        totalCost: 0,
      };
    }
  }

  /**
   * Get user's jobs
   */
  async getUserJobs(userId: string, limit = 50): Promise<SpotJob[]> {
    if (!this.env.DB) {
      return [];
    }

    try {
      const result = await this.env.DB.prepare(`
        SELECT * FROM spot_jobs
        WHERE user_id = ?
        ORDER BY created_at DESC
        LIMIT ?
      `).bind(userId, limit).all();

      if (result.results) {
        return result.results.map(row => this.rowToJob(row));
      }
    } catch (err) {
      console.error('[SpotQueue] Failed to get user jobs:', err);
    }

    return [];
  }

  /**
   * Estimate wait time for new job
   */
  async estimateWaitTime(gpuRequirement: GPURequirement, maxBid: number): Promise<number> {
    const stats = await this.getAggregatedStats();
    const queued = this.getQueuedJobs();

    // Filter by GPU requirement
    const matchingJobs = queued.filter(j =>
      j.gpuRequirement === gpuRequirement || j.gpuRequirement === 'any'
    );

    // Estimate: 5 minutes per job ahead in queue
    return matchingJobs.length * 300000;
  }

  /**
   * Get recommended bid price
   */
  async getRecommendedBid(gpuRequirement: GPURequirement): Promise<number> {
    // In real implementation, would query Vast.ai for current market prices
    const priceRanges: Record<GPURequirement, { min: number; recommended: number }> = {
      'H100': { min: 2.0, recommended: 2.5 },
      'A100': { min: 0.8, recommended: 1.0 },
      'RTX4090': { min: 0.3, recommended: 0.4 },
      'RTX4080': { min: 0.2, recommended: 0.25 },
      'V100': { min: 0.4, recommended: 0.5 },
      'T4': { min: 0.1, recommended: 0.15 },
      'any': { min: 0.1, recommended: 0.2 },
    };

    return priceRanges[gpuRequirement]?.recommended || 0.5;
  }
}
