/**
 * GPU Orchestrator - Core Orchestration Logic
 *
 * Multi-provider GPU orchestration supporting:
 * - Cloudflare Workers AI (edge inference, fast)
 * - Hugging Face Inference API (medium latency, good models)
 * - Vast.ai spot instances (low cost, high latency)
 * - Manus AI (coding-specific tasks)
 * - Local GPU (Ollama, RTX when available)
 *
 * Enhanced with:
 * - Request prioritization queues
 * - Concurrency limiting per provider
 * - Request cancellation support
 * - Improved async patterns with Promise.allSettled
 */

import type {
  Env,
  Task,
  Result,
  GPUProvider,
  ProviderName,
  ProviderType,
  ProviderStatus,
  ProviderConfig,
  ProviderStats,
  CostEstimate,
  Urgency,
  SelectionCriteria,
  BatchRequest,
  BatchResult,
  PricingComparison,
  QueuedTask,
  TaskType,
  OrchestratorError,
  createOrchestratorError,
} from './types.js';
import { CloudflareWorkersProvider } from './providers/cf-workers.js';
import { HuggingFaceProvider } from './providers/huggingface.js';
import { VastAIProvider } from './providers/vastai.js';
import { ManusProvider } from './providers/manus.js';
import { LocalGPUProvider } from './providers/local.js';
import { SpotQueueManager } from './spot-queue.js';
import {
  ConcurrencyLimiter,
  PriorityQueue,
  AbortControllerPool,
  allSettled,
  ConcurrencyMetrics,
  DEFAULT_CONCURRENCY_LIMITS,
} from '../../../shared/src/concurrency';

// ============================================================================
// GPU Provider Interface (Internal)
// ============================================================================

/**
 * Internal GPU provider interface
 * Extends the external interface with additional methods
 */
interface InternalGPUProvider extends GPUProvider {
  /** Initialize the provider */
  initialize?(env: Env): Promise<void>;
  /** Health check */
  healthCheck?(): Promise<boolean>;
  /** Get current rate limit status */
  getRateLimitStatus?(): Promise<{ remaining: number; resetAt: number }>;
  /** Get provider statistics */
  getStats?(): Promise<ProviderStats>;
  /** Update provider statistics */
  updateStats?(success: boolean, responseTime: number, cost: number): Promise<void>;
}

// ============================================================================
// Provider Registry
// ============================================================================

/**
 * Provider registry manages all available GPU providers
 */
class ProviderRegistry {
  private providers: Map<ProviderName, InternalGPUProvider> = new Map();
  private env: Env;

  constructor(env: Env) {
    this.env = env;
  }

  /**
   * Initialize all providers
   */
  async initialize(): Promise<void> {
    // Register Cloudflare Workers AI
    const cfProvider = new CloudflareWorkersProvider();
    if (await cfProvider.isAvailable()) {
      await cfProvider.initialize?.(this.env);
      this.providers.set('cloudflare-workers', cfProvider);
    }

    // Register Hugging Face
    const hfProvider = new HuggingFaceProvider(this.env.HUGGINGFACE_API_KEY);
    if (await hfProvider.isAvailable()) {
      await hfProvider.initialize?.(this.env);
      this.providers.set('huggingface', hfProvider);
    }

    // Register Vast.ai
    if (this.env.ENABLE_SPOT_INSTANCES !== 'false') {
      const vastProvider = new VastAIProvider(this.env.VASTAI_API_KEY);
      if (await vastProvider.isAvailable()) {
        await vastProvider.initialize?.(this.env);
        this.providers.set('vastai', vastProvider);
      }
    }

    // Register Manus AI
    if (this.env.ENABLE_MANUS !== 'false') {
      const manusProvider = new ManusProvider(this.env.MANUS_API_KEY);
      if (await manusProvider.isAvailable()) {
        await manusProvider.initialize?.(this.env);
        this.providers.set('manus', manusProvider);
      }
    }

    // Register Local GPU
    if (this.env.ENABLE_LOCAL_GPU !== 'false' && this.env.LOCAL_GPU_URL) {
      const localProvider = new LocalGPUProvider(this.env.LOCAL_GPU_URL);
      if (await localProvider.isAvailable()) {
        await localProvider.initialize?.(this.env);
        this.providers.set('local', localProvider);
      }
    }
  }

  /**
   * Get a provider by name
   */
  get(name: ProviderName): InternalGPUProvider | undefined {
    return this.providers.get(name);
  }

  /**
   * Get all providers
   */
  getAll(): InternalGPUProvider[] {
    return Array.from(this.providers.values());
  }

  /**
   * Get providers by type
   */
  getByType(type: ProviderType): InternalGPUProvider[] {
    return this.getAll().filter(p => p.type === type);
  }

  /**
   * Get available providers
   */
  async getAvailable(taskType?: TaskType): Promise<InternalGPUProvider[]> {
    const providers: InternalGPUProvider[] = [];

    for (const provider of this.providers.values()) {
      if (await provider.isAvailable()) {
        // Filter by task type compatibility if specified
        if (taskType && !this.isCompatibleWith(provider, taskType)) {
          continue;
        }
        providers.push(provider);
      }
    }

    return providers;
  }

  /**
   * Check if provider is compatible with task type
   */
  private isCompatibleWith(provider: InternalGPUProvider, taskType: TaskType): boolean {
    // Coding-specific tasks work best with Manus
    if (taskType.startsWith('code-') && provider.name === 'manus') {
      return true;
    }

    // Embeddings work well on edge
    if (taskType === 'embedding' && provider.type === 'edge') {
      return true;
    }

    // Most tasks work on most providers
    return true;
  }

  /**
   * Get provider status for all providers
   */
  async getAllStatus(): Promise<Map<ProviderName, ProviderStatus>> {
    const statuses = new Map<ProviderName, ProviderStatus>();

    for (const [name, provider] of this.providers) {
      try {
        const isAvailable = await provider.isAvailable();
        statuses.set(name, isAvailable ? 'available' : 'unavailable');
      } catch {
        statuses.set(name, 'unavailable');
      }
    }

    return statuses;
  }
}

// ============================================================================
// Main GPU Orchestrator Class
// ============================================================================

/**
 * GPUOrchestrator - Main orchestration class for multi-provider GPU execution
 *
 * Routes tasks to the optimal provider based on:
 * - Cost (cheapest available)
 * - Latency (fastest available)
 * - Task type (specialized providers)
 * - Urgency (immediate vs batch vs economy)
 * - Provider availability
 *
 * Enhanced with priority queues, concurrency control, and cancellation support.
 */
export class GPUOrchestrator {
  private registry: ProviderRegistry;
  private spotQueue: SpotQueueManager;
  private env: Env;
  private priorityQueue: PriorityQueue<Task>;
  private concurrencyLimiters: Map<ProviderName, ConcurrencyLimiter>;
  private abortControllers: AbortControllerPool;
  private metrics: ConcurrencyMetrics;

  // Default priorities for different provider types
  private static readonly PROVIDER_TYPE_PRIORITY: Record<ProviderType, number> = {
    edge: 1,      // Fastest for immediate
    local: 2,     // Good for low latency
    cloud: 3,     // Balanced option
    spot: 4,      // Cheapest but slowest
  };

  // Concurrency limits per provider type
  private static readonly PROVIDER_CONCURRENCY: Record<ProviderType, number> = {
    edge: DEFAULT_CONCURRENCY_LIMITS.apiRequests,
    local: DEFAULT_CONCURRENCY_LIMITS.gpuOperations,
    cloud: DEFAULT_CONCURRENCY_LIMITS.gpuOperations,
    spot: 3,  // Lower for spot instances
  };

  constructor(env: Env) {
    this.env = env;
    this.registry = new ProviderRegistry(env);
    this.spotQueue = new SpotQueueManager(env);
    this.priorityQueue = new PriorityQueue<Task>();
    this.concurrencyLimiters = new Map();
    this.abortControllers = new AbortControllerPool();
    this.metrics = new ConcurrencyMetrics();
  }

  /**
   * Initialize the orchestrator with concurrency limiters for each provider
   */
  async initialize(): Promise<void> {
    await this.registry.initialize();
    await this.spotQueue.initialize();

    // Initialize concurrency limiters for each provider
    const providers = this.registry.getAll();
    for (const provider of providers) {
      const limit = GPUOrchestrator.PROVIDER_CONCURRENCY[provider.type] ?? 5;
      this.concurrencyLimiters.set(provider.name, new ConcurrencyLimiter(limit));
    }
  }

  /**
   * Initialize the orchestrator
   */
  async initialize(): Promise<void> {
    await this.registry.initialize();
    await this.spotQueue.initialize();
  }

  /**
   * Route a task to the cheapest available provider with concurrency control
   *
   * This is the main entry point for task execution. It selects the optimal
   * provider based on urgency, cost, and availability.
   *
   * @param task - The task to execute
   * @param urgency - How urgent the task is
   * @param criteria - Optional selection criteria
   * @returns Execution result
   */
  async routeToCheapest(
    task: Task,
    urgency: Urgency = 'batch',
    criteria?: SelectionCriteria
  ): Promise<Result> {
    const startTime = Date.now();
    const taskId = task.id || crypto.randomUUID();

    this.metrics.recordStart(taskId);

    try {
      // Validate task
      this.validateTask(task);

      // Get available providers
      let availableProviders = await this.registry.getAvailable(task.type);

      // Apply filters from criteria
      if (criteria?.onlyProviders && criteria.onlyProviders.length > 0) {
        availableProviders = availableProviders.filter(p =>
          criteria.onlyProviders?.includes(p.name)
        );
      }

      if (criteria?.excludeProviders && criteria.excludeProviders.length > 0) {
        availableProviders = availableProviders.filter(p =>
          !criteria.excludeProviders?.includes(p.name)
        );
      }

      if (availableProviders.length === 0) {
        throw createOrchestratorError(
          'NO_AVAILABLE_PROVIDERS',
          'No GPU providers are currently available',
          { taskType: task.type, urgency }
        );
      }

      // Calculate priority based on urgency
      const priority = this.urgencyToPriority(urgency);

      // Add to priority queue for tracking
      this.priorityQueue.enqueue(task, priority);

      // Route based on urgency
      let result: Result;

      switch (urgency) {
        case 'immediate':
          result = await this.routeImmediate(task, availableProviders);
          break;

        case 'economy':
          result = await this.routeEconomy(task, availableProviders);
          break;

        case 'batch':
        default:
          result = await this.routeBalanced(task, availableProviders, criteria);
          break;
      }

      this.metrics.recordComplete(taskId, result.success);
      return result;
    } catch (error) {
      const err = error as OrchestratorError;
      this.metrics.recordComplete(taskId, false);

      return {
        taskId: task.id,
        provider: 'cloudflare-workers', // Default fallback
        success: false,
        error: err.message,
        cost: 0,
        executionTime: Date.now() - startTime,
        completedAt: Date.now(),
      };
    }
  }

  /**
   * Convert urgency to numeric priority for queue
   */
  private urgencyToPriority(urgency: Urgency): number {
    switch (urgency) {
      case 'immediate':
        return 100;
      case 'batch':
        return 50;
      case 'economy':
        return 10;
      default:
        return 50;
    }
  }

  /**
   * Route for immediate execution - use fastest available
   */
  private async routeImmediate(
    task: Task,
    providers: InternalGPUProvider[]
  ): Promise<Result> {
    // Prefer edge providers for immediate
    const edgeProvider = providers.find(p => p.type === 'edge');
    if (edgeProvider) {
      return await this.executeWithProvider(edgeProvider, task);
    }

    // Fall back to provider with lowest latency
    const sortedByLatency = [...providers].sort((a, b) => a.getLatency() - b.getLatency());
    return await this.executeWithProvider(sortedByLatency[0], task);
  }

  /**
   * Route for economy mode - use cheapest (possibly spot)
   */
  private async routeEconomy(
    task: Task,
    providers: InternalGPUProvider[]
  ): Promise<Result> {
    // Check if spot is viable
    const spotProvider = providers.find(p => p.type === 'spot');
    if (spotProvider && task.maxWait && task.maxWait > 0) {
      // Queue for spot instance
      const job = await this.spotQueue.enqueue({
        id: crypto.randomUUID(),
        userId: task.userId || 'anonymous',
        tasks: [task],
        maxWait: task.maxWait,
        gpuRequirement: task.gpuRequirement || 'any',
        maxBid: task.maxBid || parseFloat(this.env.DEFAULT_MAX_BID || '0.5'),
        status: 'queued',
        createdAt: Date.now(),
      });

      return {
        taskId: task.id,
        provider: spotProvider.name,
        success: true,
        cost: 0, // Cost determined later
        executionTime: 0,
        completedAt: Date.now(),
        metadata: {
          spotJobId: job.id,
          queued: true,
          message: 'Task queued for spot instance execution',
        },
      };
    }

    // Otherwise, find cheapest direct provider
    return await this.routeBalanced(task, providers, { maxCost: Infinity });
  }

  /**
   * Route for balanced mode - consider both cost and latency
   */
  private async routeBalanced(
    task: Task,
    providers: InternalGPUProvider[],
    criteria?: SelectionCriteria
  ): Promise<Result> {
    // Get cost estimates from all providers
    const estimates = await Promise.all(
      providers.map(async (provider) => ({
        provider,
        cost: await provider.estimateCost(task),
        latency: provider.getLatency(),
      }))
    );

    // Filter by max cost if specified
    let viableEstimates = estimates;
    if (criteria?.maxCost !== undefined) {
      viableEstimates = estimates.filter(e => e.cost <= (criteria.maxCost ?? Infinity));
    }

    if (viableEstimates.length === 0) {
      // Use cheapest anyway if all are over budget
      viableEstimates = [estimates.sort((a, b) => a.cost - b.cost)[0]];
    }

    // Sort by combined score (cost + latency weighted)
    const scored = viableEstimates.map(e => ({
      ...e,
      score: this.calculateScore(e.cost, e.latency, criteria),
    }));

    scored.sort((a, b) => b.score - a.score);

    return await this.executeWithProvider(scored[0].provider, task);
  }

  /**
   * Calculate a provider selection score
   * Higher is better
   */
  private calculateScore(
    cost: number,
    latency: number,
    criteria?: SelectionCriteria
  ): number {
    // Normalize cost and latency to 0-1 range
    // Lower cost = higher score, lower latency = higher score

    const maxCost = criteria?.maxCost ?? 1.0;
    const maxLatency = criteria?.maxLatency ?? 5000;

    const costScore = 1 - Math.min(cost / maxCost, 1);
    const latencyScore = 1 - Math.min(latency / maxLatency, 1);

    // Weight by preference (default: balanced)
    const weights = this.getWeights(criteria?.preferredType);

    return (costScore * weights.cost) + (latencyScore * weights.latency);
  }

  /**
   * Get weighting for cost vs latency based on provider type preference
   */
  private getWeights(preferredType?: ProviderType): { cost: number; latency: number } {
    switch (preferredType) {
      case 'edge':
        return { cost: 0.2, latency: 0.8 };
      case 'spot':
        return { cost: 0.9, latency: 0.1 };
      case 'cloud':
        return { cost: 0.5, latency: 0.5 };
      case 'local':
        return { cost: 0.7, latency: 0.3 };
      default:
        return { cost: 0.5, latency: 0.5 };
    }
  }

  /**
   * Execute a task with a specific provider using concurrency control
   */
  private async executeWithProvider(
    provider: InternalGPUProvider,
    task: Task
  ): Promise<Result> {
    const startTime = Date.now();
    const taskId = task.id || crypto.randomUUID();

    // Get or create concurrency limiter for this provider
    let limiter = this.concurrencyLimiters.get(provider.name);
    if (!limiter) {
      const limit = GPUOrchestrator.PROVIDER_CONCURRENCY[provider.type] ?? 5;
      limiter = new ConcurrencyLimiter(limit);
      this.concurrencyLimiters.set(provider.name, limiter);
    }

    // Execute with concurrency control
    return limiter.add(async () => {
      const controller = this.abortControllers.create(
        `${provider.name}-${taskId}`,
        task.timeout || 60000
      );

      try {
        // Check rate limits
        const rateLimit = await provider.getRateLimitStatus?.();
        if (rateLimit && rateLimit.remaining <= 0) {
          throw createOrchestratorError(
            'RATE_LIMITED',
            `Provider ${provider.name} is rate limited`,
            { resetAt: rateLimit.resetAt }
          );
        }

        // Execute the task
        const result = await provider.execute(task);
        const executionTime = Date.now() - startTime;

        // Update stats
        await provider.updateStats?.(result.success, executionTime, result.cost);

        // Log to database if available
        await this.logExecution(result, executionTime);

        this.abortControllers.remove(`${provider.name}-${taskId}`);

        return {
          ...result,
          executionTime,
          completedAt: Date.now(),
        };
      } catch (error) {
        const executionTime = Date.now() - startTime;
        const err = error as OrchestratorError;

        await provider.updateStats?.(false, executionTime, 0);
        this.abortControllers.remove(`${provider.name}-${taskId}`);

        // Check for abort
        if (error instanceof Error && error.name === 'AbortError') {
          return {
            taskId: task.id,
            provider: provider.name,
            success: false,
            error: 'Task was cancelled or timed out',
            cost: 0,
            executionTime,
            completedAt: Date.now(),
          };
        }

        return {
          taskId: task.id,
          provider: provider.name,
          success: false,
          error: err.message || 'Unknown error',
          cost: 0,
          executionTime,
          completedAt: Date.now(),
        };
      }
    }, this.urgencyToPriority(task.urgency || 'batch'));
  }

  /**
   * Validate task input
   */
  private validateTask(task: Task): void {
    if (!task.id) {
      throw createOrchestratorError('INVALID_TASK', 'Task ID is required');
    }
    if (!task.type) {
      throw createOrchestratorError('INVALID_TASK', 'Task type is required');
    }
    if (!task.input) {
      throw createOrchestratorError('INVALID_TASK', 'Task input is required');
    }
  }

  /**
   * Log execution to database
   */
  private async logExecution(result: Result, executionTime: number): Promise<void> {
    if (!this.env.DB) return;

    try {
      await this.env.DB.prepare(`
        INSERT INTO execution_history (
          id, task_id, provider, task_type, user_id, success,
          cost, execution_time, tokens_used, model, error, metadata, created_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `).bind(
        crypto.randomUUID(),
        result.taskId,
        result.provider,
        result.metadata?.taskType as string || 'unknown',
        result.metadata?.userId as string || 'anonymous',
        result.success ? 1 : 0,
        result.cost,
        executionTime,
        result.metadata?.tokensUsed as number || 0,
        result.metadata?.model as string || 'unknown',
        result.error || null,
        JSON.stringify(result.metadata || {}),
        Date.now()
      ).run();
    } catch (err) {
      console.error('[GPUOrchestrator] Failed to log execution:', err);
    }
  }

  /**
   * Compare costs across all providers
   */
  async compareCosts(task: Task): Promise<PricingComparison> {
    const providers = await this.registry.getAvailable(task.type);

    const estimates: Record<ProviderName, CostEstimate> = {} as Record<ProviderName, CostEstimate>;

    for (const provider of providers) {
      const cost = await provider.estimateCost(task);
      const latency = provider.getLatency();

      estimates[provider.name] = {
        taskId: task.id,
        provider: provider.name,
        estimatedCost: cost,
        estimatedTime: latency,
        confidence: 0.8, // Could be refined based on historical accuracy
      };
    }

    // Find cheapest, fastest, and recommended
    const byCost = Object.entries(estimates).sort(([, a], [, b]) => a.estimatedCost - b.estimatedCost);
    const byTime = Object.entries(estimates).sort(([, a], [, b]) => a.estimatedTime - b.estimatedTime);

    const cheapest = byCost[0]?.[0] as ProviderName;
    const fastest = byTime[0]?.[0] as ProviderName;
    const recommended = cheapest; // Default to cheapest, could be more sophisticated

    return {
      taskId: task.id,
      byProvider: estimates,
      cheapest,
      fastest,
      recommended,
    };
  }

  /**
   * Execute a batch of tasks with Promise.allSettled for better error handling
   */
  async executeBatch(request: BatchRequest): Promise<BatchResult> {
    const startTime = Date.now();
    const results: Result[] = [];
    let totalCost = 0;

    switch (request.strategy) {
      case 'parallel':
        // Execute all tasks in parallel using allSettled for partial failure handling
        const { results: parallelResults, successes, failures } = await allSettled(
          request.tasks.map(task => this.routeToCheapest(task, 'batch')),
          {
            continueOnError: true,
            concurrency: 10, // Limit concurrent batch operations
          }
        );

        // Convert PromiseResult to Result
        for (const result of parallelResults) {
          if (result.status === 'fulfilled') {
            results.push(result.value);
          } else {
            // Create error result for rejected promises
            results.push({
              taskId: crypto.randomUUID(),
              provider: 'unknown',
              success: false,
              error: result.reason instanceof Error ? result.reason.message : String(result.reason),
              cost: 0,
              executionTime: 0,
              completedAt: Date.now(),
            });
          }
        }
        break;

      case 'sequential':
        // Execute tasks sequentially
        for (const task of request.tasks) {
          const result = await this.routeToCheapest(task, 'batch');
          results.push(result);
        }
        break;

      case 'spot-aggregated':
        // Group tasks for spot execution
        const spotJob = await this.spotQueue.enqueue({
          id: crypto.randomUUID(),
          userId: request.tasks[0]?.userId || 'anonymous',
          tasks: request.tasks,
          maxWait: 24, // 24 hours default
          gpuRequirement: 'any',
          maxBid: parseFloat(this.env.DEFAULT_MAX_BID || '0.5'),
          status: 'queued',
          createdAt: Date.now(),
        });

        // Return queued results for all tasks
        for (const task of request.tasks) {
          results.push({
            taskId: task.id,
            provider: 'vastai',
            success: true,
            cost: 0,
            executionTime: 0,
            completedAt: Date.now(),
            metadata: { spotJobId: spotJob.id, queued: true },
          });
        }
        break;

      case 'provider-grouped':
        // Group tasks by optimal provider and execute
        await this.executeProviderGrouped(request.tasks, results);
        break;
    }

    // Calculate totals
    totalCost = results.reduce((sum, r) => sum + r.cost, 0);
    const successfulTasks = results.filter(r => r.success).length;
    const failedTasks = results.filter(r => !r.success).length;

    return {
      batchId: request.id || crypto.randomUUID(),
      results,
      totalCost,
      totalTime: Date.now() - startTime,
      successfulTasks,
      failedTasks,
      completedAt: Date.now(),
      metrics: this.metrics.getSnapshot(),
    };
  }

  /**
   * Execute tasks grouped by provider
   */
  private async executeProviderGrouped(
    tasks: Task[],
    results: Result[]
  ): Promise<void> {
    // Group tasks by their optimal provider
    const groups = new Map<ProviderName, Task[]>();

    for (const task of tasks) {
      const comparison = await this.compareCosts(task);
      const provider = comparison.recommended;

      if (!groups.has(provider)) {
        groups.set(provider, []);
      }
      groups.get(provider)!.push(task);
    }

    // Execute each group
    for (const [providerName, providerTasks] of groups) {
      const provider = this.registry.get(providerName);
      if (!provider) continue;

      for (const task of providerTasks) {
        const result = await this.executeWithProvider(provider, task);
        results.push(result);
      }
    }
  }

  /**
   * Get list of available providers
   */
  async getProviders(): Promise<Array<{
    name: ProviderName;
    type: ProviderType;
    status: ProviderStatus;
    enabled: boolean;
    latency: number;
  }>> {
    const providers = await this.registry.getAvailable();
    const allStatuses = await this.registry.getAllStatus();

    return providers.map(p => ({
      name: p.name,
      type: p.type,
      status: allStatuses.get(p.name) || 'unavailable',
      enabled: true,
      latency: p.getLatency(),
    }));
  }

  /**
   * Get statistics for all providers
   */
  async getStats(): Promise<Map<ProviderName, ProviderStats>> {
    const stats = new Map<ProviderName, ProviderStats>();
    const providers = this.registry.getAll();

    for (const provider of providers) {
      try {
        const providerStats = await provider.getStats?.();
        if (providerStats) {
          stats.set(provider.name, providerStats);
        }
      } catch (err) {
        console.error(`[GPUOrchestrator] Failed to get stats for ${provider.name}:`, err);
      }
    }

    return stats;
  }

  /**
   * Get spot queue status
   */
  getSpotQueue(): SpotQueueManager {
    return this.spotQueue;
  }

  /**
   * Get concurrency metrics for all providers
   */
  getConcurrencyMetrics(): {
    orchestrator: ReturnType<ConcurrencyMetrics['getSnapshot']>;
    providers: Record<string, { active: number; queued: number }>;
    priorityQueue: { size: number };
  } {
    const providerMetrics: Record<string, { active: number; queued: number }> = {};

    for (const [name, limiter] of this.concurrencyLimiters) {
      providerMetrics[name] = {
        active: limiter.getActiveCount(),
        queued: limiter.getQueueLength(),
      };
    }

    return {
      orchestrator: this.metrics.getSnapshot(),
      providers: providerMetrics,
      priorityQueue: {
        size: this.priorityQueue.size(),
      },
    };
  }

  /**
   * Cancel a task by ID
   */
  cancelTask(taskId: string): boolean {
    const key = `${taskId}`;
    return this.abortControllers.abort(key);
  }

  /**
   * Cancel all pending tasks
   */
  cancelAll(): void {
    this.abortControllers.abortAll();
    this.priorityQueue.clear();
  }

  /**
   * Update concurrency limit for a specific provider
   */
  updateProviderConcurrency(providerName: ProviderName, newLimit: number): boolean {
    const limiter = this.concurrencyLimiters.get(providerName);
    if (limiter) {
      limiter.setConcurrency(newLimit);
      return true;
    }
    return false;
  }

  /**
   * Health check for all providers
   */
  async healthCheck(): Promise<Record<ProviderName, boolean>> {
    const result: Record<ProviderName, boolean> = {};
    const providers = this.registry.getAll();

    for (const provider of providers) {
      try {
        result[provider.name] = await provider.healthCheck?.() ?? await provider.isAvailable();
      } catch {
        result[provider.name] = false;
      }
    }

    return result;
  }
}

// ============================================================================
// Utility Functions
// ============================================================================

/**
 * Estimate token count from text
 */
export function estimateTokens(text: string): number {
  // Rough estimate: ~4 characters per token
  return Math.ceil(text.length / 4);
}

/**
 * Calculate cost from token usage
 */
export function calculateTokenCost(
  inputTokens: number,
  outputTokens: number,
  inputPricePerMillion: number,
  outputPricePerMillion: number
): number {
  const inputCost = (inputTokens / 1_000_000) * inputPricePerMillion;
  const outputCost = (outputTokens / 1_000_000) * outputPricePerMillion;
  return inputCost + outputCost;
}

/**
 * Format cost for display
 */
export function formatCost(cost: number): string {
  if (cost < 0.001) {
    return `$${(cost * 1_000_000).toFixed(2)}μ`;
  } else if (cost < 0.01) {
    return `$${(cost * 1000).toFixed(2)}m`;
  } else {
    return `$${cost.toFixed(4)}`;
  }
}

/**
 * Get task type from input
 */
export function getTaskTypeFromInput(input: unknown): TaskType {
  if (typeof input !== 'object' || input === null) {
    return 'inference';
  }

  const type = (input as { type?: string })?.type;

  switch (type) {
    case 'text-generation':
      return 'text-generation';
    case 'code-generation':
    case 'code-completion':
    case 'code-analysis':
    case 'code-review':
      return type as TaskType;
    case 'embedding':
      return 'embedding';
    case 'image-generation':
    case 'image-editing':
      return type as TaskType;
    case 'audio-generation':
    case 'audio-transcription':
      return type as TaskType;
    case 'translation':
      return 'translation';
    default:
      return 'inference';
  }
}
