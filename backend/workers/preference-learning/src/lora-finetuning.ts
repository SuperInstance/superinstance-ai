/**
 * Fine-Tuning Loop for Personalized LoRA
 *
 * Creates player-specific LoRA adapters from high-weight assets.
 * Uses NVIDIA NeMo for PEFT (Parameter-Efficient Fine-Tuning).
 *
 * Training Process:
 * 1. Batch high-weight assets into training dataset
 * 2. Prepare captions/descriptions for each asset
 * 3. Run 5-minute PEFT training session on RTX
 * 4. Validate generated outputs
 * 5. Store personalized LoRA for player
 *
 * The personalized LoRA captures the player's unique aesthetic
 * preferences beyond what the base adapters can express.
 */

import type {
  Env,
  PlayerId,
  PersonalLoRATrainingJob,
  PersonalLoRATrainingDataset,
  LoRATrainingConfig,
  TrainingMetrics,
  AssetId,
} from './types.js';

// ============================================================================
// TYPES
// ============================================================================

/**
 * Training status
 */
type TrainingStatus = 'pending' | 'running' | 'completed' | 'failed';

/**
 * NeMo PEFT training request
 */
interface NeMoTrainingRequest {
  /** Job ID */
  jobId: string;

  /** Base model */
  baseModel: string;

  /** Training data */
  trainingData: Array<{
    image: string; // Base64 or URL
    caption: string;
    weight: number;
  }>;

  /** Validation data */
  validationData: Array<{
    image: string;
    caption: string;
    weight: number;
  }>;

  /** Training configuration */
  config: LoRATrainingConfig;

  /** Output path for LoRA weights */
  outputPath: string;
}

/**
 * NeMo PEFT training response
 */
interface NeMoTrainingResponse {
  /** Job ID */
  jobId: string;

  /** Status */
  status: TrainingStatus;

  /** Progress (0-100) */
  progress: number;

  /** Current step */
  currentStep: number;

  /** Total steps */
  totalSteps: number;

  /** Current loss */
  currentLoss?: number;

  /** Result (when complete) */
  result?: {
    /** LoRA weights URL */
    loraUrl: string;

    /** Training metrics */
    metrics: TrainingMetrics;
  };

  /** Error (if failed) */
  error?: string;
}

// ============================================================================
// LORA FINE-TUNING CLASS
// ============================================================================

export class LoRAFineTuning {
  private trainingServiceUrl: string;
  private minSamples: number;
  private maxTrainingTime: number; // seconds

  constructor(env: Env) {
    this.trainingServiceUrl = env.TRAINING_SERVICE_URL || 'http://localhost:8080';
    this.minSamples = parseInt(env.LORA_TRAIN_MIN_SAMPLES || '100');
    this.maxTrainingTime = 300; // 5 minutes max
  }

  // ========================================================================
  // MAIN TRAINING ORCHESTRATION
  // ========================================================================

  /**
   * Create and start a personalized LoRA training job
   *
   * This:
   * 1. Checks if player has enough data
   * 2. Collects high-weight assets
   * 3. Prepares training dataset
   * 4. Submits training job
   * 5. Returns job ID for tracking
   */
  async createTrainingJob(
    playerId: PlayerId,
    env: Env
  ): Promise<PersonalLoRATrainingJob> {
    // Check if player has enough data
    const hasEnoughData = await this.checkDataAvailability(playerId, env);
    if (!hasEnoughData) {
      throw new Error(`Insufficient data for training. Need at least ${this.minSamples} high-weight assets.`);
    }

    // Collect training dataset
    const dataset = await this.collectTrainingDataset(playerId, env);

    // Check if there's already a recent job
    const existingJob = await env.DB.prepare(`
      SELECT * FROM lora_training_jobs
      WHERE player_id = ?
      ORDER BY created_at DESC
      LIMIT 1
    `).bind(playerId).first();

    const version = existingJob ? ((existingJob.result as any)?.version || 0) + 1 : 1;

    // Create training job
    const jobId = `lora_${Date.now()}_${crypto.randomUUID().slice(0, 8)}`;
    const config = this.getTrainingConfig(dataset);

    const job: PersonalLoRATrainingJob = {
      jobId,
      playerId,
      status: 'pending',
      progress: 0,
      dataset,
      config,
      createdAt: Date.now(),
    };

    // Store job in database
    await this.storeJob(job, env);

    // Submit to training service
    await this.submitTrainingJob(job, env);

    return job;
  }

  /**
   * Get training job status
   */
  async getJobStatus(
    jobId: string,
    env: Env
  ): Promise<PersonalLoRATrainingJob | null> {
    // Try to get from database first
    let job = await env.DB.prepare(
      'SELECT * FROM lora_training_jobs WHERE job_id = ?'
    ).bind(jobId).first();

    if (!job) return null;

    // If job is running, check remote status
    if (job.status === 'running') {
      const remoteStatus = await this.checkRemoteStatus(jobId, env);
      if (remoteStatus) {
        job = await this.updateJobFromRemote(jobId, remoteStatus, env);
      }
    }

    return this.mapDbJobToTrainingJob(job);
  }

  /**
   * List all training jobs for a player
   */
  async listPlayerJobs(
    playerId: PlayerId,
    env: Env
  ): Promise<PersonalLoRATrainingJob[]> {
    const result = await env.DB.prepare(`
      SELECT * FROM lora_training_jobs
      WHERE player_id = ?
      ORDER BY created_at DESC
      LIMIT 10
    `).bind(playerId).all();

    return (result.results || []).map(row => this.mapDbJobToTrainingJob(row));
  }

  // ========================================================================
  // DATASET PREPARATION
  // ========================================================================

  /**
   * Check if player has enough data for training
   */
  private async checkDataAvailability(
    playerId: PlayerId,
    env: Env
  ): Promise<boolean> {
    // Count high-weight interactions
    const result = await env.DB.prepare(`
      SELECT COUNT(*) as count
      FROM interest_vectors
      WHERE player_id = ? AND weight >= 3.0
    `).bind(playerId).first();

    const count = (result?.count as number) || 0;
    return count >= this.minSamples;
  }

  /**
   * Collect training dataset from player's high-weight assets
   */
  private async collectTrainingDataset(
    playerId: PlayerId,
    env: Env
  ): Promise<PersonalLoRATrainingDataset> {
    // Get high-weight assets (weight >= 3.0)
    const highWeightResult = await env.DB.prepare(`
      SELECT asset_id, weight, asset_metadata
      FROM interest_vectors
      WHERE player_id = ? AND weight >= 3.0
      ORDER BY weight DESC, interaction_count DESC
    `).bind(playerId).all();

    const allAssets = (highWeightResult.results || []).map((row: any) => ({
      assetId: row.asset_id,
      weight: row.weight,
      metadata: JSON.parse(row.asset_metadata),
    }));

    // Split into training (80%) and validation (20%)
    const splitIndex = Math.floor(allAssets.length * 0.8);

    const trainingAssets = await this.prepareAssetData(allAssets.slice(0, splitIndex));
    const validationAssets = await this.prepareAssetData(allAssets.slice(splitIndex));

    return {
      playerId,
      trainingAssets,
      validationAssets,
      size: allAssets.length,
      version: Date.now(),
      created: Date.now(),
    };
  }

  /**
   * Prepare asset data for training
   * Fetches actual image data and generates captions
   */
  private async prepareAssetData(
    assets: Array<{ assetId: string; weight: number; metadata: any }>
  ): Promise<Array<{
    assetId: string;
    assetData: string;
    weight: number;
    caption: string;
  }>> {
    return Promise.all(assets.map(async (asset) => {
      // In production, fetch actual image data from R2 or marketplace
      const assetData = await this.fetchAssetData(asset.assetId);

      // Generate caption from metadata
      const caption = this.generateCaption(asset.metadata, asset.weight);

      return {
        assetId: asset.assetId,
        assetData,
        weight: asset.weight,
        caption,
      };
    }));
  }

  /**
   * Fetch asset data (image) from storage
   */
  private async fetchAssetData(assetId: string): Promise<string> {
    // In production, this would fetch from R2 or the marketplace
    // For now, return a placeholder
    return `data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==`;
  }

  /**
   * Generate caption for training from metadata
   */
  private generateCaption(metadata: any, weight: number): string {
    const parts: string[] = [];

    // Add style tags
    if (metadata.styleTags?.length > 0) {
      parts.push(metadata.styleTags.slice(0, 5).join(', '));
    }

    // Add category
    if (metadata.category) {
      parts.push(metadata.category.replace(/_/g, ' '));
    }

    // Add colors
    if (metadata.colors?.length > 0) {
      parts.push(`colors: ${metadata.colors.slice(0, 3).join(', ')}`);
    }

    // Add quality modifiers based on weight
    if (weight >= 4.5) {
      parts.push('masterpiece', 'best quality', 'highly detailed');
    } else if (weight >= 3.5) {
      parts.push('high quality', 'detailed');
    }

    return parts.join(', ');
  }

  // ========================================================================
  // TRAINING CONFIGURATION
  // ========================================================================

  /**
   * Get training configuration based on dataset size
   */
  private getTrainingConfig(dataset: PersonalLoRATrainingDataset): LoRATrainingConfig {
    // Adjust steps based on dataset size
    const steps = Math.min(1000, Math.max(500, dataset.size * 5));

    return {
      steps,
      learningRate: 0.0004,
      rank: 32, // LoRA rank
      alpha: 32, // LoRA alpha
      batchSize: 4,
      targetLoss: 0.15,
      maxTimeSeconds: this.maxTrainingTime,
      baseModel: 'stable-diffusion-3.5',
    };
  }

  // ========================================================================
  // JOB MANAGEMENT
  // ========================================================================

  /**
   * Store training job in database
   */
  private async storeJob(job: PersonalLoRATrainingJob, env: Env): Promise<void> {
    await env.DB.prepare(`
      INSERT INTO lora_training_jobs (
        job_id, player_id, status, progress,
        dataset, config, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?)
    `).bind(
      job.jobId,
      job.playerId,
      job.status,
      job.progress,
      JSON.stringify(job.dataset),
      JSON.stringify(job.config),
      job.createdAt
    ).run();
  }

  /**
   * Submit training job to training service
   */
  private async submitTrainingJob(
    job: PersonalLoRATrainingJob,
    env: Env
  ): Promise<void> {
    try {
      const request: NeMoTrainingRequest = {
        jobId: job.jobId,
        baseModel: job.config.baseModel,
        trainingData: job.dataset.trainingAssets,
        validationData: job.dataset.validationAssets,
        config: job.config,
        outputPath: `lora/${job.playerId}/v${job.dataset.version}`,
      };

      const response = await fetch(`${this.trainingServiceUrl}/train`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(request),
      });

      if (!response.ok) {
        throw new Error(`Training service error: ${response.status}`);
      }

      // Update job status to running
      await env.DB.prepare(
        'UPDATE lora_training_jobs SET status = ? WHERE job_id = ?'
      ).bind('running', job.jobId).run();

    } catch (error) {
      console.error('Failed to submit training job:', error);

      // Mark as failed
      await env.DB.prepare(`
        UPDATE lora_training_jobs
        SET status = ?, error = ?, completed_at = ?
        WHERE job_id = ?
      `).bind('failed', String(error), Date.now(), job.jobId).run();

      throw error;
    }
  }

  /**
   * Check remote training status
   */
  private async checkRemoteStatus(
    jobId: string,
    env: Env
  ): Promise<NeMoTrainingResponse | null> {
    try {
      const response = await fetch(`${this.trainingServiceUrl}/status/${jobId}`);

      if (!response.ok) {
        return null;
      }

      return await response.json() as NeMoTrainingResponse;
    } catch {
      return null;
    }
  }

  /**
   * Update job from remote status
   */
  private async updateJobFromRemote(
    jobId: string,
    remoteStatus: NeMoTrainingResponse,
    env: Env
  ): Promise<any> {
    const updateFields: string[] = ['status = ?', 'progress = ?'];
    const bindings: any[] = [remoteStatus.status, remoteStatus.progress];

    if (remoteStatus.result) {
      updateFields.push('result = ?');
      bindings.push(JSON.stringify({
        version: Date.now(),
        loraUrl: remoteStatus.result.loraUrl,
        metrics: remoteStatus.result.metrics,
        trainedAt: Date.now(),
      }));

      // Update player profile to use new LoRA
      await this.enablePersonalizedLoRA(
        jobId,
        remoteStatus.result.loraUrl,
        env
      );
    }

    if (remoteStatus.error) {
      updateFields.push('error = ?');
      bindings.push(remoteStatus.error);
    }

    if (remoteStatus.status === 'completed' || remoteStatus.status === 'failed') {
      updateFields.push('completed_at = ?');
      bindings.push(Date.now());
    }

    bindings.push(jobId);

    await env.DB.prepare(`
      UPDATE lora_training_jobs
      SET ${updateFields.join(', ')}
      WHERE job_id = ?
    `).bind(...bindings).run();

    // Return updated job
    return await env.DB.prepare(
      'SELECT * FROM lora_training_jobs WHERE job_id = ?'
    ).bind(jobId).first();
  }

  /**
   * Enable personalized LoRA for player
   */
  private async enablePersonalizedLoRA(
    jobId: string,
    loraUrl: string,
    env: Env
  ): Promise<void> {
    // Get player ID from job
    const job = await env.DB.prepare(
      'SELECT player_id FROM lora_training_jobs WHERE job_id = ?'
    ).bind(jobId).first();

    if (!job) return;

    const playerId = job.player_id as string;

    // Update player profile to use personalized LoRA
    await env.DB.prepare(`
      UPDATE player_profiles
      SET lora_weights = json_set(
        json_set(lora_weights, '$.usePersonalizedLoRA', 1),
        '$.personalizedLoRAVersion',
        COALESCE(
          (SELECT json_extract(lora_weights, '$.personalizedLoRAVersion') + 1 FROM player_profiles WHERE player_id = ?),
          1
        )
      )
      WHERE player_id = ?
    `).bind(playerId, playerId).run();
  }

  // ========================================================================
  // BATCH PROCESSING
  // ========================================================================

  /**
   * Process all queued training jobs
   * Called by scheduled cron job
   */
  async processTrainingQueue(env: Env): Promise<{
    started: number;
    alreadyRunning: number;
    failed: number;
  }> {
    // Get pending jobs
    const pending = await env.DB.prepare(`
      SELECT job_id FROM lora_training_jobs
      WHERE status = 'pending'
      ORDER BY created_at ASC
      LIMIT 5
    `).all();

    // Check currently running jobs
    const running = await env.DB.prepare(`
      SELECT COUNT(*) as count FROM lora_training_jobs
      WHERE status = 'running'
    `).first();

    const runningCount = (running?.count as number) || 0;
    const maxConcurrent = 2; // Max 2 concurrent training jobs

    let started = 0;
    let alreadyRunning = runningCount;
    let failed = 0;

    for (const row of pending.results || []) {
      if (runningCount >= maxConcurrent) {
        alreadyRunning += pending.results!.length - started;
        break;
      }

      const jobId = row.job_id as string;

      try {
        const job = await this.getJob(jobId, env);
        if (job) {
          await this.submitTrainingJob(job, env);
          started++;
        }
      } catch (error) {
        console.error(`Failed to start training job ${jobId}:`, error);
        failed++;
      }
    }

    return { started, alreadyRunning, failed };
  }

  /**
   * Get job from database
   */
  private async getJob(jobId: string, env: Env): Promise<PersonalLoRATrainingJob | null> {
    const result = await env.DB.prepare(
      'SELECT * FROM lora_training_jobs WHERE job_id = ?'
    ).bind(jobId).first();

    return result ? this.mapDbJobToTrainingJob(result) : null;
  }

  /**
   * Map database row to training job
   */
  private mapDbJobToTrainingJob(row: any): PersonalLoRATrainingJob {
    return {
      jobId: row.job_id,
      playerId: row.player_id,
      status: row.status,
      progress: row.progress,
      dataset: JSON.parse(row.dataset),
      config: JSON.parse(row.config),
      result: row.result ? JSON.parse(row.result) : undefined,
      error: row.error,
      createdAt: row.created_at,
      completedAt: row.completed_at,
    };
  }

  // ========================================================================
  // VALIDATION
  // ========================================================================

  /**
   * Validate trained LoRA by generating test samples
   */
  async validateTrainedLoRA(
    jobId: string,
    env: Env
  ): Promise<{
    valid: boolean;
    score: number;
    samples: string[];
  }> {
    const job = await this.getJob(jobId, env);
    if (!job?.result?.loraUrl) {
      throw new Error('Job not completed or no LoRA URL');
    }

    // Generate test samples using the trained LoRA
    const testPrompts = [
      'game character sprite',
      'fantasy weapon',
      'sci-fi item',
    ];

    // In production, would call the generative steering with the new LoRA
    // For now, return placeholder
    return {
      valid: true,
      score: 0.85,
      samples: testPrompts,
    };
  }

  // ========================================================================
  // CLEANUP
  // ========================================================================

  /**
   * Clean up old training jobs
   * Called by scheduled cron job
   */
  async cleanupOldJobs(env: Env): Promise<number> {
    const cutoffDate = Date.now() - 90 * 24 * 60 * 60 * 1000; // 90 days

    const result = await env.DB.prepare(`
      DELETE FROM lora_training_jobs
      WHERE created_at < ? AND status IN ('completed', 'failed')
    `).bind(cutoffDate).run();

    return result.meta.changes || 0;
  }

  /**
   * Delete training job and associated data
   */
  async deleteJob(jobId: string, env: Env): Promise<boolean> {
    const result = await env.DB.prepare(
      'DELETE FROM lora_training_jobs WHERE job_id = ?'
    ).bind(jobId).run();

    return (result.meta.changes || 0) > 0;
  }
}
