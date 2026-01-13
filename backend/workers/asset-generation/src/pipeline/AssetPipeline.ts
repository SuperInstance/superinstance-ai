/**
 * Asset Generation Pipeline
 *
 * Unified pipeline for on-demand asset generation with:
 * - Multiple provider support with fallback
 * - Generation queue with status tracking
 * - Asset caching in R2
 * - Cost tracking per generation
 * - Style consistency (same prompts = similar results)
 *
 * @module pipeline
 */

import type {
  Image2DRequest,
  Model3DRequest,
  AudioRequest,
  BaseAssetResponse,
  Image2DResponse,
  Model3DResponse,
  AudioResponse,
  GenerationJob,
  JobStatusResponse,
  SelectionConfig,
  SelectionStrategy,
  ProviderMetadata,
  Env,
  AssetMetadata,
  ImageAsset,
  Model3DAsset,
  AudioAsset,
  GenerationEvent,
  UsageStats,
  ErrorCode,
  AssetGenerationError,
} from '../types.js';
import {
  AssetType,
  JobStatus,
  Image2DProvider,
  Model3DProvider,
  AudioProvider,
} from '../types.js';

// Import providers
import { RosebudProvider, createRosebudProvider, ROSEBUD_METADATA } from '../providers/2D/RosebudProvider.js';
import { LeonardoProvider, createLeonardoProvider, LEONARDO_METADATA } from '../providers/2D/LeonardoProvider.js';
import { MidjourneyProvider, createMidjourneyProvider, MIDJOURNEY_METADATA } from '../providers/2D/MidjourneyProvider.js';
import { HunyuanProvider, createHunyuanProvider, HUNYUAN_METADATA } from '../providers/3D/HunyuanProvider.js';
import { TripoProvider, createTripoProvider, TRIPO_METADATA } from '../providers/3D/TripoProvider.js';
import { MeshyProvider, createMeshyProvider, MESHY_METADATA } from '../providers/3D/MeshyProvider.js';
import { ElevenLabsProvider, createElevenLabsProvider, ELEVENLABS_METADATA } from '../providers/audio/ElevenLabsProvider.js';
import { CoquiProvider, createCoquiProvider, COQUI_METADATA } from '../providers/audio/CoquiProvider.js';
import { RivaProvider, createRivaProvider, RIVA_METADATA } from '../providers/audio/RivaProvider.js';

// ============================================================================
// Pipeline Configuration
// ============================================================================

interface PipelineConfig {
  maxConcurrentJobs: number;
  maxRetries: number;
  defaultTimeout: number;
  cacheEnabled: boolean;
  cacheTTL: number;
  selectionStrategy: SelectionStrategy;
}

const DEFAULT_CONFIG: PipelineConfig = {
  maxConcurrentJobs: 10,
  maxRetries: 3,
  defaultTimeout: 300000, // 5 minutes
  cacheEnabled: true,
  cacheTTL: 86400000, // 24 hours
  selectionStrategy: SelectionStrategy.PRIORITY,
};

// ============================================================================
// Pipeline Implementation
// ============================================================================

export class AssetPipeline {
  private env: Env;
  private config: PipelineConfig;
  private jobs: Map<string, GenerationJob> = new Map();
  private providers: Map<string, ProviderMetadata> = new Map();
  private analytics: GenerationEvent[] = [];

  // Provider instances
  private rosebud?: RosebudProvider;
  private leonardo?: LeonardoProvider;
  private midjourney?: MidjourneyProvider;
  private hunyuan?: HunyuanProvider;
  private tripo?: TripoProvider;
  private meshy?: MeshyProvider;
  private elevenlabs?: ElevenLabsProvider;
  private coqui?: CoquiProvider;
  private riva?: RivaProvider;

  constructor(env: Env, config: Partial<PipelineConfig> = {}) {
    this.env = env;
    this.config = { ...DEFAULT_CONFIG, ...config };

    // Initialize providers
    this.initializeProviders();
  }

  // ============================================================================
  // Provider Management
  // ============================================================================

  private initializeProviders(): void {
    // 2D Image providers
    if (this.env.ROSEBUD_API_KEY) {
      this.rosebud = createRosebudProvider(this.env);
      this.providers.set(ROSEBUD_METADATA.id, ROSEBUD_METADATA);
    }
    if (this.env.LEONARDO_API_KEY) {
      this.leonardo = createLeonardoProvider(this.env);
      this.providers.set(LEONARDO_METADATA.id, LEONARDO_METADATA);
    }
    if (this.env.MIDJOURNEY_API_KEY) {
      this.midjourney = createMidjourneyProvider(this.env);
      this.providers.set(MIDJOURNEY_METADATA.id, MIDJOURNEY_METADATA);
    }

    // 3D Model providers
    if (this.env.HUNYUAN_API_KEY) {
      this.hunyuan = createHunyuanProvider(this.env);
      this.providers.set(HUNYUAN_METADATA.id, HUNYUAN_METADATA);
    }
    if (this.env.TRIPO_API_KEY) {
      this.tripo = createTripoProvider(this.env);
      this.providers.set(TRIPO_METADATA.id, TRIPO_METADATA);
    }
    if (this.env.MESHY_API_KEY) {
      this.meshy = createMeshyProvider(this.env);
      this.providers.set(MESHY_METADATA.id, MESHY_METADATA);
    }

    // Audio providers
    if (this.env.ELEVENLABS_API_KEY) {
      this.elevenlabs = createElevenLabsProvider(this.env);
      this.providers.set(ELEVENLABS_METADATA.id, ELEVENLABS_METADATA);
    }
    if (this.env.COQUI_API_KEY) {
      this.coqui = createCoquiProvider(this.env);
      this.providers.set(COQUI_METADATA.id, COQUI_METADATA);
    }
    if (this.env.NVIDIA_API_KEY) {
      this.riva = createRivaProvider(this.env);
      this.providers.set(RIVA_METADATA.id, RIVA_METADATA);
    }
  }

  /**
   * Get all available providers
   */
  getProviders(): ProviderMetadata[] {
    return Array.from(this.providers.values()).filter(p => p.enabled);
  }

  /**
   * Get providers by asset type
   */
  getProvidersByType(assetType: AssetType): ProviderMetadata[] {
    return this.getProviders().filter(p => p.category === assetType);
  }

  /**
   * Get provider by ID
   */
  getProvider(providerId: string): ProviderMetadata | undefined {
    return this.providers.get(providerId);
  }

  // ============================================================================
  // Job Management
  // ============================================================================

  /**
   * Create a new generation job
   */
  async createJob(
    request: Image2DRequest | Model3DRequest | AudioRequest
  ): Promise<string> {
    const jobId = this.generateJobId();
    const provider = this.selectProvider(request);

    const job: GenerationJob = {
      id: jobId,
      userId: request.userId,
      sessionId: request.sessionId,
      request,
      status: JobStatus.QUEUED,
      provider,
      attemptedProviders: [],
      createdAt: Date.now(),
      priority: this.getPriorityValue(request.priority),
      retries: 0,
      maxRetries: this.config.maxRetries,
    };

    this.jobs.set(jobId, job);
    await this.persistJob(job);

    // Start processing immediately if under concurrency limit
    if (this.getActiveJobsCount() < this.config.maxConcurrentJobs) {
      this.processJob(jobId).catch(error => {
        console.error(`Error processing job ${jobId}:`, error);
      });
    }

    return jobId;
  }

  /**
   * Get job status
   */
  async getJobStatus(jobId: string): Promise<JobStatusResponse> {
    const job = this.jobs.get(jobId);

    if (!job) {
      // Try to load from storage
      const stored = await this.loadJob(jobId);
      if (stored) {
        this.jobs.set(jobId, stored);
        return this.toJobStatusResponse(stored);
      }
      throw new Error('Job not found');
    }

    return this.toJobStatusResponse(job);
  }

  /**
   * Cancel a job
   */
  async cancelJob(jobId: string): Promise<boolean> {
    const job = this.jobs.get(jobId);

    if (!job) {
      return false;
    }

    if (job.status === JobStatus.COMPLETED || job.status === JobStatus.FAILED) {
      return false;
    }

    job.status = JobStatus.CANCELLED;
    await this.persistJob(job);

    return true;
  }

  /**
   * Get all jobs for a user
   */
  async getUserJobs(userId: string, limit = 50): Promise<GenerationJob[]> {
    const allJobs = Array.from(this.jobs.values());
    return allJobs
      .filter(job => job.userId === userId)
      .sort((a, b) => b.createdAt - a.createdAt)
      .slice(0, limit);
  }

  // ============================================================================
  // Asset Generation
  // ============================================================================

  /**
   * Generate 2D image
   */
  async generate2D(request: Image2DRequest): Promise<Image2DResponse> {
    const jobId = await this.createJob(request);
    return this.waitForJob<Image2DResponse>(jobId);
  }

  /**
   * Generate 3D model
   */
  async generate3D(request: Model3DRequest): Promise<Model3DResponse> {
    const jobId = await this.createJob(request);
    return this.waitForJob<Model3DResponse>(jobId);
  }

  /**
   * Generate audio
   */
  async generateAudio(request: AudioRequest): Promise<AudioResponse> {
    const jobId = await this.createJob(request);
    return this.waitForJob<AudioResponse>(jobId);
  }

  /**
   * Generate assets with style consistency
   */
  async generateWithStyle(
    request: Image2DRequest | Model3DRequest | AudioRequest,
    stylePreset: string
  ): Promise<BaseAssetResponse> {
    const styledRequest = { ...request, stylePreset };
    return this.generate(styledRequest);
  }

  /**
   * Generate asset (unified entry point)
   */
  async generate(request: Image2DRequest | Model3DRequest | AudioRequest): Promise<BaseAssetResponse> {
    switch (request.assetType) {
      case AssetType.IMAGE_2D:
        return this.generate2D(request as Image2DRequest);
      case AssetType.MODEL_3D:
        return this.generate3D(request as Model3DRequest);
      case AssetType.AUDIO:
        return this.generateAudio(request as AudioRequest);
      default:
        throw new Error(`Unsupported asset type: ${request.assetType}`);
    }
  }

  // ============================================================================
  // Cache Management
  // ============================================================================

  /**
   * Check cache for existing asset
   */
  async checkCache(request: Image2DRequest | Model3DRequest | AudioRequest): Promise<AssetMetadata | null> {
    if (!this.config.cacheEnabled || !this.env.ASSET_CACHE) {
      return null;
    }

    const cacheKey = this.generateCacheKey(request);
    const cached = await this.env.ASSET_CACHE.get(cacheKey);

    if (!cached) {
      return null;
    }

    try {
      const metadata: AssetMetadata = JSON.parse(cached);
      return metadata;
    } catch {
      return null;
    }
  }

  /**
   * Store asset in cache
   */
  async cacheAsset(request: Image2DRequest | Model3DRequest | AudioRequest, metadata: AssetMetadata): Promise<void> {
    if (!this.config.cacheEnabled || !this.env.ASSET_CACHE) {
      return;
    }

    const cacheKey = this.generateCacheKey(request);
    await this.env.ASSET_CACHE.put(
      cacheKey,
      JSON.stringify(metadata),
      { expirationTtl: Math.floor(this.config.cacheTTL / 1000) }
    );
  }

  /**
   * Clear cache for a user or globally
   */
  async clearCache(userId?: string): Promise<void> {
    if (!this.env.ASSET_CACHE) {
      return;
    }

    if (userId) {
      // Clear user-specific cache entries
      const list = await this.env.ASSET_CACHE.list();
      for (const key of list.keys) {
        if (key.name.includes(userId)) {
          await this.env.ASSET_CACHE.delete(key.name);
        }
      }
    } else {
      // Clear all cache (requires listing and deleting)
      const list = await this.env.ASSET_CACHE.list();
      for (const key of list.keys) {
        await this.env.ASSET_CACHE.delete(key.name);
      }
    }
  }

  // ============================================================================
  // Analytics and Cost Tracking
  // ============================================================================

  /**
   * Record generation event
   */
  private recordEvent(event: GenerationEvent): void {
    this.analytics.push(event);

    // Keep only last 10000 events in memory
    if (this.analytics.length > 10000) {
      this.analytics = this.analytics.slice(-10000);
    }
  }

  /**
   * Get usage statistics
   */
  async getUsageStats(userId?: string, timeRange = 86400000): Promise<UsageStats> {
    const now = Date.now();
    const start = now - timeRange;

    const filteredEvents = this.analytics.filter(e =>
      (!userId || e.userId === userId) &&
      e.timestamp >= start
    );

    const byProvider: Record<string, { count: number; successRate: number; avgLatency: number; totalCost: number }> = {};
    const byAssetType: Record<string, { count: number; avgCost: number }> = {};

    let totalGenerations = 0;
    let successfulGenerations = 0;
    let failedGenerations = 0;
    let totalCost = 0;

    for (const event of filteredEvents) {
      totalGenerations++;

      if (event.success) {
        successfulGenerations++;
      } else {
        failedGenerations++;
      }

      totalCost += event.cost;

      // By provider
      if (!byProvider[event.provider]) {
        byProvider[event.provider] = { count: 0, successRate: 0, avgLatency: 0, totalCost: 0 };
      }
      byProvider[event.provider].count++;
      byProvider[event.provider].totalCost += event.cost;

      // By asset type
      if (!byAssetType[event.assetType]) {
        byAssetType[event.assetType] = { count: 0, avgCost: 0 };
      }
      byAssetType[event.assetType].count++;
    }

    // Calculate derived stats
    for (const provider in byProvider) {
      const providerEvents = filteredEvents.filter(e => e.provider === provider);
      const successful = providerEvents.filter(e => e.success).length;
      byProvider[provider].successRate = successful / providerEvents.length;
      byProvider[provider].avgLatency = providerEvents.reduce((sum, e) => sum + e.duration, 0) / providerEvents.length;
    }

    for (const type in byAssetType) {
      const typeEvents = filteredEvents.filter(e => e.assetType === type);
      byAssetType[type].avgCost = typeEvents.reduce((sum, e) => sum + e.cost, 0) / typeEvents.length;
    }

    return {
      totalGenerations,
      successfulGenerations,
      failedGenerations,
      totalCost,
      byProvider,
      byAssetType,
      periodStart: start,
      periodEnd: now,
    };
  }

  /**
   * Estimate cost for a generation request
   */
  estimateCost(request: Image2DRequest | Model3DRequest | AudioRequest): number {
    const providerId = this.selectProvider(request);
    const provider = this.providers.get(providerId);

    if (!provider) {
      return 0;
    }

    // Base cost
    let cost = provider.costInfo.costPerGeneration;

    // Adjust for quality
    if (request.quality === 'high' || request.quality === 'ultra') {
      cost *= 2;
    }

    // Adjust for quantity
    if ('numImages' in request && request.numImages && request.numImages > 1) {
      cost *= request.numImages;
    }

    return cost;
  }

  // ============================================================================
  // Internal Processing
  // ============================================================================

  private async processJob(jobId: string): Promise<void> {
    const job = this.jobs.get(jobId);
    if (!job) return;

    job.status = JobStatus.PROCESSING;
    job.startedAt = Date.now();
    await this.persistJob(job);

    try {
      // Check cache first
      const cached = await this.checkCache(job.request);
      if (cached) {
        job.status = JobStatus.COMPLETED;
        job.completedAt = Date.now();
        job.result = this.createCachedResponse(cached);
        await this.persistJob(job);
        return;
      }

      // Select provider and attempt generation
      const result = await this.attemptGeneration(job);

      job.status = JobStatus.COMPLETED;
      job.completedAt = Date.now();
      job.result = result;

      // Cache the result
      if (result.success && result.metadata) {
        await this.cacheAsset(job.request, result.metadata);
      }

      // Record analytics
      this.recordEvent({
        eventId: this.generateEventId(),
        timestamp: Date.now(),
        userId: job.userId,
        sessionId: job.sessionId,
        assetType: job.request.assetType,
        provider: job.provider!,
        success: true,
        duration: job.completedAt - job.createdAt,
        cost: result.cost,
      });

    } catch (error) {
      job.status = JobStatus.FAILED;
      job.completedAt = Date.now();
      job.error = this.createError(error);

      // Record failed event
      this.recordEvent({
        eventId: this.generateEventId(),
        timestamp: Date.now(),
        userId: job.userId,
        sessionId: job.sessionId,
        assetType: job.request.assetType,
        provider: job.provider || 'unknown',
        success: false,
        duration: job.completedAt - job.createdAt,
        cost: 0,
        error: job.error?.code,
      });
    }

    await this.persistJob(job);
  }

  private async attemptGeneration(job: GenerationJob): Promise<BaseAssetResponse> {
    const providers = this.getProviderChain(job);

    for (const providerId of providers) {
      job.attemptedProviders.push(providerId);

      try {
        const result = await this.generateWithProvider(job.request, providerId);
        job.provider = providerId;
        return result;
      } catch (error) {
        console.warn(`Provider ${providerId} failed:`, error);
        // Try next provider
      }
    }

    throw new Error('All providers failed');
  }

  private async generateWithProvider(
    request: Image2DRequest | Model3DRequest | AudioRequest,
    providerId: string
  ): Promise<BaseAssetResponse> {
    const provider = this.providers.get(providerId);
    if (!provider) {
      throw new Error(`Provider not found: ${providerId}`);
    }

    const startTime = Date.now();

    switch (request.assetType) {
      case AssetType.IMAGE_2D: {
        const images = await this.generate2DWithProvider(request as Image2DRequest, providerId);
        return {
          success: true,
          jobId: this.generateJobId(),
          status: JobStatus.COMPLETED,
          provider: providerId,
          cost: provider.costInfo.costPerGeneration,
          assetType: AssetType.IMAGE_2D,
          data: { images },
          metadata: images[0]?.metadata,
        };
      }

      case AssetType.MODEL_3D: {
        const model = await this.generate3DWithProvider(request as Model3DRequest, providerId);
        return {
          success: true,
          jobId: this.generateJobId(),
          status: JobStatus.COMPLETED,
          provider: providerId,
          cost: provider.costInfo.costPerGeneration,
          assetType: AssetType.MODEL_3D,
          data: { model },
          metadata: model.metadata,
        };
      }

      case AssetType.AUDIO: {
        const audio = await this.generateAudioWithProvider(request as AudioRequest, providerId);
        return {
          success: true,
          jobId: this.generateJobId(),
          status: JobStatus.COMPLETED,
          provider: providerId,
          cost: provider.costInfo.costPerGeneration,
          assetType: AssetType.AUDIO,
          data: { audio },
          metadata: audio.metadata,
        };
      }

      default:
        throw new Error(`Unsupported asset type: ${request.assetType}`);
    }
  }

  private async generate2DWithProvider(request: Image2DRequest, providerId: string): Promise<ImageAsset[]> {
    switch (providerId) {
      case Image2DProvider.ROSEBUD:
        if (!this.rosebud) throw new Error('Rosebud provider not available');
        return this.rosebud.generate(request);

      case Image2DProvider.LEONARDO_AI:
      case Image2DProvider.LEONARDO_PIXEL:
        if (!this.leonardo) throw new Error('Leonardo provider not available');
        return this.leonardo.generate(request);

      case Image2DProvider.MIDJOURNEY:
        if (!this.midjourney) throw new Error('Midjourney provider not available');
        return this.midjourney.generate(request);

      default:
        throw new Error(`Unsupported 2D provider: ${providerId}`);
    }
  }

  private async generate3DWithProvider(request: Model3DRequest, providerId: string): Promise<Model3DAsset> {
    switch (providerId) {
      case Model3DProvider.HUNYUAN:
        if (!this.hunyuan) throw new Error('Hunyuan provider not available');
        return this.hunyuan.generate(request);

      case Model3DProvider.TRIPO:
        if (!this.tripo) throw new Error('Tripo provider not available');
        return this.tripo.generate(request);

      case Model3DProvider.MESHY:
        if (!this.meshy) throw new Error('Meshy provider not available');
        return this.meshy.generate(request);

      default:
        throw new Error(`Unsupported 3D provider: ${providerId}`);
    }
  }

  private async generateAudioWithProvider(request: AudioRequest, providerId: string): Promise<AudioAsset> {
    switch (providerId) {
      case AudioProvider.ELEVENLABS:
        if (!this.elevenlabs) throw new Error('ElevenLabs provider not available');
        return this.elevenlabs.generate(request);

      case AudioProvider.COQUI:
        if (!this.coqui) throw new Error('Coqui provider not available');
        return this.coqui.generate(request);

      case AudioProvider.RIVA:
        if (!this.riva) throw new Error('Riva provider not available');
        return this.riva.generate(request);

      default:
        throw new Error(`Unsupported audio provider: ${providerId}`);
    }
  }

  // ============================================================================
  // Provider Selection
  // ============================================================================

  private selectProvider(request: Image2DRequest | Model3DRequest | AudioRequest): string {
    const available = this.getProvidersByType(request.assetType);
    if (available.length === 0) {
      throw new Error(`No available providers for asset type: ${request.assetType}`);
    }

    if (request.provider) {
      const requested = available.find(p => p.id === request.provider);
      if (requested) return requested.id;
    }

    switch (this.config.selectionStrategy) {
      case SelectionStrategy.PRIORITY:
        return available.sort((a, b) => a.priority - b.priority)[0].id;

      case SelectionStrategy.COST:
        return available.sort((a, b) => a.costInfo.costPerGeneration - b.costInfo.costPerGeneration)[0].id;

      case SelectionStrategy.SPEED:
        return available.sort((a, b) => a.performanceInfo.averageLatency - b.performanceInfo.averageLatency)[0].id;

      default:
        return available[0].id;
    }
  }

  private getProviderChain(job: GenerationJob): string[] {
    const available = this.getProvidersByType(job.request.assetType);

    if (job.request.provider) {
      // Start with requested provider, then add fallbacks
      const requested = available.find(p => p.id === job.request.provider);
      if (requested) {
        const others = available.filter(p => p.id !== requested.id);
        return [requested.id, ...others.map(p => p.id)];
      }
    }

    return available.map(p => p.id);
  }

  // ============================================================================
  // Helper Methods
  // ============================================================================

  private async waitForJob<T>(jobId: string): Promise<T> {
    const maxWait = this.config.defaultTimeout;
    const startTime = Date.now();

    while (Date.now() - startTime < maxWait) {
      const status = await this.getJobStatus(jobId);

      if (status.status === JobStatus.COMPLETED) {
        return status.result as T;
      }

      if (status.status === JobStatus.FAILED || status.status === JobStatus.CANCELLED) {
        throw new Error(status.error?.message || 'Job failed');
      }

      // Wait 500ms before checking again
      await new Promise(resolve => setTimeout(resolve, 500));
    }

    throw new Error('Job timed out');
  }

  private toJobStatusResponse(job: GenerationJob): JobStatusResponse {
    const progress = this.calculateProgress(job);

    return {
      jobId: job.id,
      status: job.status,
      progress,
      currentProvider: job.provider,
      estimatedCompletion: job.startedAt
        ? job.startedAt + (this.config.defaultTimeout * progress / 100)
        : undefined,
      result: job.result,
      error: job.error,
    };
  }

  private calculateProgress(job: GenerationJob): number {
    if (!job.startedAt) return 0;
    if (job.completedAt) return 100;
    if (job.status === JobStatus.PROCESSING) return 50;
    return 0;
  }

  private createCachedResponse(metadata: AssetMetadata): BaseAssetResponse {
    return {
      success: true,
      jobId: this.generateJobId(),
      status: JobStatus.COMPLETED,
      provider: metadata.provider,
      cost: 0, // Cache hit = no cost
      metadata,
    };
  }

  private createError(error: unknown): AssetGenerationError {
    if (error instanceof Error) {
      return {
        code: ErrorCode.PROVIDER_ERROR,
        message: error.message,
        retryable: true,
      };
    }
    return {
      code: ErrorCode.UNKNOWN,
      message: 'Unknown error occurred',
      retryable: true,
    };
  }

  private generateCacheKey(request: Image2DRequest | Model3DRequest | AudioRequest): string {
    const parts = [
      request.assetType,
      request.provider || 'auto',
      request.quality || 'medium',
      JSON.stringify(request.prompt).slice(0, 100),
      request.stylePreset || 'none',
    ];
    return parts.join(':');
  }

  private generateJobId(): string {
    return `job_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
  }

  private generateEventId(): string {
    return `event_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
  }

  private getPriorityValue(priority?: 'low' | 'normal' | 'high'): number {
    switch (priority) {
      case 'high': return 10;
      case 'low': return 1;
      default: return 5;
    }
  }

  private getActiveJobsCount(): number {
    return Array.from(this.jobs.values()).filter(
      job => job.status === JobStatus.PROCESSING
    ).length;
  }

  // ============================================================================
  // Persistence
  // ============================================================================

  private async persistJob(job: GenerationJob): Promise<void> {
    if (this.env.GENERATION_JOBS) {
      await this.env.GENERATION_JOBS.put(
        job.id,
        JSON.stringify(job),
        { expirationTtl: 604800 } // 7 days
      );
    }
  }

  private async loadJob(jobId: string): Promise<GenerationJob | null> {
    if (this.env.GENERATION_JOBS) {
      const data = await this.env.GENERATION_JOBS.get(jobId);
      if (data) {
        try {
          return JSON.parse(data) as GenerationJob;
        } catch {
          return null;
        }
      }
    }
    return null;
  }
}

// ============================================================================
// Factory Function
// ============================================================================

export function createAssetPipeline(env: Env, config?: Partial<PipelineConfig>): AssetPipeline {
  return new AssetPipeline(env, config);
}
