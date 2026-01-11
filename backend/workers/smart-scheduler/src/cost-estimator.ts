/**
 * Cost Estimator - Provider Cost Calculation
 *
 * Calculates and compares costs across different AI providers for intelligent
 * task routing decisions aligned with the BOT/BRAIN/HUMAN escalation pattern.
 *
 * @module cost-estimator
 */

import type { Task, CostEstimate, ProviderCost, ExecutionLocation } from './index';

// ============================================================================
// Types and Interfaces
// ============================================================================

/**
 * AI provider definition with pricing
 */
export interface AIProvider {
  /** Unique provider identifier */
  id: string;
  /** Display name */
  name: string;
  /** Provider type */
  type: 'local' | 'edge' | 'cloud' | 'spot';
  /** Models available */
  models: ModelPricing[];
  /** Base latency in ms */
  baseLatency: number;
  /** Reliability score (0-1) */
  reliability: number;
  /** Maximum concurrent requests */
  maxConcurrent: number;
  /** Supports streaming */
  supportsStreaming: boolean;
  /** Free tier requests per day */
  freeTierRequests?: number;
}

/**
 * Model pricing information
 */
export interface ModelPricing {
  /** Model identifier */
  id: string;
  /** Model name */
  name: string;
  /** Input cost per million tokens (USD) */
  inputCost: number;
  /** Output cost per million tokens (USD) */
  outputCost: number;
  /** Maximum context window */
  maxTokens: number;
  /** Model tier */
  tier: 'bot' | 'brain' | 'human';
}

/**
 * Token usage estimate
 */
export interface TokenUsage {
  inputTokens: number;
  outputTokens: number;
  totalTokens: number;
}

/**
 * Cost calculation result
 */
export interface CostCalculation {
  provider: string;
  model: string;
  inputCost: number;
  outputCost: number;
  totalCost: number;
  tokenUsage: TokenUsage;
  latency: number;
}

/**
 * Escalation level for cost routing
 */
export type EscalationLevel = 'bot' | 'brain' | 'human';

/**
 * Provider comparison result
 */
export interface ProviderComparison {
  providers: ProviderCost[];
  cheapest: string;
  fastest: string;
  recommended: string;
  byEscalation: Record<EscalationLevel, ProviderCost[]>;
}

/**
 * Task complexity for cost estimation
 */
export interface TaskComplexity {
  estimatedInputTokens: number;
  estimatedOutputTokens: number;
  complexity: 'low' | 'medium' | 'high';
  requiresReasoning: boolean;
  requiresMultimodal: boolean;
}

// ============================================================================
// Constants
// ============================================================================

/**
 * Provider definitions with current pricing (as of 2025)
 */
const AI_PROVIDERS: Record<string, AIProvider> = {
  // Local execution (effectively free but has device cost)
  local: {
    id: 'local',
    name: 'Local Execution',
    type: 'local',
    models: [
      { id: 'local-slm', name: 'Local SLM', inputCost: 0, outputCost: 0, maxTokens: 4096, tier: 'bot' },
    ],
    baseLatency: 50,
    reliability: 0.95,
    maxConcurrent: 2,
    supportsStreaming: true,
    freeTierRequests: Infinity,
  },

  // Cloudflare Workers AI (edge inference)
  'workers-ai': {
    id: 'workers-ai',
    name: 'Cloudflare Workers AI',
    type: 'edge',
    models: [
      { id: 'cf-meta-llama', name: 'Llama 3.1 8B', inputCost: 0.07, outputCost: 0.07, maxTokens: 128000, tier: 'brain' },
      { id: 'cf-mistral', name: 'Mistral 7B', inputCost: 0.07, outputCost: 0.07, maxTokens: 32768, tier: 'brain' },
    ],
    baseLatency: 200,
    reliability: 0.99,
    maxConcurrent: 50,
    supportsStreaming: true,
    freeTierRequests: 10000,
  },

  // Groq (fast inference)
  groq: {
    id: 'groq',
    name: 'Groq',
    type: 'cloud',
    models: [
      { id: 'groq-llama3-8b', name: 'Llama 3 8B', inputCost: 0.05, outputCost: 0.08, maxTokens: 8192, tier: 'bot' },
      { id: 'groq-llama3-70b', name: 'Llama 3 70B', inputCost: 0.59, outputCost: 0.79, maxTokens: 8192, tier: 'brain' },
      { id: 'groq-mixtral', name: 'Mixtral 8x7B', inputCost: 0.24, outputCost: 0.24, maxTokens: 32768, tier: 'brain' },
    ],
    baseLatency: 100,
    reliability: 0.98,
    maxConcurrent: 20,
    supportsStreaming: true,
    freeTierRequests: 0,
  },

  // DeepSeek (cost-effective Chinese provider)
  deepseek: {
    id: 'deepseek',
    name: 'DeepSeek',
    type: 'cloud',
    models: [
      { id: 'deepseek-chat', name: 'DeepSeek Chat', inputCost: 0.14, outputCost: 0.28, maxTokens: 64000, tier: 'brain' },
      { id: 'deepseek-coder', name: 'DeepSeek Coder', inputCost: 0.14, outputCost: 0.28, maxTokens: 16000, tier: 'brain' },
      { id: 'deepseek-reasoner', name: 'DeepSeek Reasoner', inputCost: 0.55, outputCost: 2.19, maxTokens: 64000, tier: 'human' },
    ],
    baseLatency: 500,
    reliability: 0.95,
    maxConcurrent: 10,
    supportsStreaming: true,
    freeTierRequests: 0,
  },

  // Zhipu (GLM models)
  zhipu: {
    id: 'zhipu',
    name: 'Zhipu AI',
    type: 'cloud',
    models: [
      { id: 'glm-4-flash', name: 'GLM-4 Flash', inputCost: 0.01, outputCost: 0.01, maxTokens: 128000, tier: 'bot' },
      { id: 'glm-4-plus', name: 'GLM-4 Plus', inputCost: 0.50, outputCost: 0.50, maxTokens: 128000, tier: 'brain' },
    ],
    baseLatency: 400,
    reliability: 0.95,
    maxConcurrent: 20,
    supportsStreaming: true,
    freeTierRequests: 0,
  },

  // OpenAI (premium)
  openai: {
    id: 'openai',
    name: 'OpenAI',
    type: 'cloud',
    models: [
      { id: 'gpt-4o-mini', name: 'GPT-4o Mini', inputCost: 0.15, outputCost: 0.60, maxTokens: 128000, tier: 'brain' },
      { id: 'gpt-4o', name: 'GPT-4o', inputCost: 2.50, outputCost: 10.00, maxTokens: 128000, tier: 'human' },
      { id: 'o1-mini', name: 'o1-mini', inputCost: 1.10, outputCost: 4.40, maxTokens: 128000, tier: 'human' },
      { id: 'o1-preview', name: 'o1-preview', inputCost: 15.00, outputCost: 60.00, maxTokens: 128000, tier: 'human' },
    ],
    baseLatency: 800,
    reliability: 0.99,
    maxConcurrent: 100,
    supportsStreaming: true,
    freeTierRequests: 0,
  },

  // Anthropic Claude
  anthropic: {
    id: 'anthropic',
    name: 'Anthropic',
    type: 'cloud',
    models: [
      { id: 'claude-haiku', name: 'Claude 3.5 Haiku', inputCost: 0.80, outputCost: 4.00, maxTokens: 200000, tier: 'bot' },
      { id: 'claude-sonnet', name: 'Claude 3.5 Sonnet', inputCost: 3.00, outputCost: 15.00, maxTokens: 200000, tier: 'brain' },
      { id: 'claude-opus', name: 'Claude 3 Opus', inputCost: 15.00, outputCost: 75.00, maxTokens: 200000, tier: 'human' },
    ],
    baseLatency: 1000,
    reliability: 0.99,
    maxConcurrent: 50,
    supportsStreaming: true,
    freeTierRequests: 0,
  },

  // Hugging Face (spot instances)
  huggingface: {
    id: 'huggingface',
    name: 'Hugging Face',
    type: 'spot',
    models: [
      { id: 'hf-mistral', name: 'Mistral 7B', inputCost: 0.05, outputCost: 0.05, maxTokens: 32768, tier: 'bot' },
      { id: 'hf-llama', name: 'Llama 2 70B', inputCost: 0.10, outputCost: 0.10, maxTokens: 4096, tier: 'brain' },
    ],
    baseLatency: 2000,
    reliability: 0.85,
    maxConcurrent: 5,
    supportsStreaming: false,
    freeTierRequests: 1000,
  },

  // Vast.ai (spot GPU)
  vastai: {
    id: 'vastai',
    name: 'Vast.ai',
    type: 'spot',
    models: [
      { id: 'vast-gpu', name: 'Spot GPU', inputCost: 0.02, outputCost: 0.02, maxTokens: 128000, tier: 'brain' },
    ],
    baseLatency: 5000,
    reliability: 0.75,
    maxConcurrent: 10,
    supportsStreaming: false,
    freeTierRequests: 0,
  },
};

/**
 * Task type to escalation level mapping
 */
const TASK_ESCALATION_MAP: Record<string, EscalationLevel> = {
  // BOT level - simple, fast, cheap
  'validate': 'bot',
  'classify': 'bot',
  'extract': 'bot',
  'format': 'bot',
  'parse': 'bot',

  // BRAIN level - requires reasoning
  'chat': 'brain',
  'complete': 'brain',
  'summarize': 'brain',
  'translate': 'brain',
  'rewrite': 'brain',
  'analyze': 'brain',
  'search': 'brain',
  'embed': 'brain',

  // HUMAN level - complex reasoning required
  'reasoning': 'human',
  'generate': 'human',
  'generate-image': 'human',
  'transcribe': 'human',
};

/**
 * Token estimation by task type
 */
const TOKEN_ESTIMATES: Record<string, { input: number; output: number }> = {
  'validate': { input: 100, output: 10 },
  'classify': { input: 200, output: 20 },
  'extract': { input: 300, output: 50 },
  'format': { input: 100, output: 100 },
  'parse': { input: 200, output: 100 },
  'chat': { input: 500, output: 300 },
  'complete': { input: 400, output: 200 },
  'summarize': { input: 2000, output: 200 },
  'translate': { input: 500, output: 500 },
  'rewrite': { input: 400, output: 400 },
  'analyze': { input: 1500, output: 400 },
  'search': { input: 200, output: 300 },
  'embed': { input: 500, output: 0 },
  'reasoning': { input: 1000, output: 500 },
  'generate': { input: 300, output: 1000 },
  'generate-image': { input: 500, output: 0 },
  'transcribe': { input: 0, output: 100 }, // Per second of audio
};

/**
 * Cost thresholds for decision making
 */
const COST_THRESHOLDS = {
  /** Below this cost, use cheapest provider */
  LOW_COST: 0.001,
  /** Below this cost, consider batch */
  BATCH_COST: 0.01,
  /** Above this cost, require confirmation */
  HIGH_COST: 0.10,
  /** Maximum cost per session */
  MAX_SESSION_COST: 5.00,
};

// ============================================================================
// Cost Estimator Class
// ============================================================================

/**
 * CostEstimator class for AI provider cost calculations
 *
 * Calculates costs across providers and recommends optimal routing
 * based on the BOT/BRAIN/HUMAN escalation pattern.
 *
 * @example
 * ```typescript
 * const estimator = new CostEstimator(cache);
 * const estimate = await estimator.estimate(task);
 * console.log(`Cheapest: ${estimate.cheapest} at $${estimate.totalCost}`);
 * ```
 */
export class CostEstimator {
  private readonly cache: KVNamespace;
  private readonly customProviders: Map<string, AIProvider> = new Map();

  /**
   * Creates a new CostEstimator instance
   *
   * @param cache - KV namespace for caching cost estimates
   */
  constructor(cache: KVNamespace) {
    this.cache = cache;
  }

  // ========================================================================
  // Public Methods
  // ========================================================================

  /**
   * Estimates cost for a task across all providers
   *
   * @param task - Task to estimate
   * @param escalationLevel - Desired escalation level (auto-detected if not provided)
   * @returns Cost estimate with provider comparison
   */
  async estimate(task: Task, escalationLevel?: EscalationLevel): Promise<CostEstimate> {
    // Detect escalation level if not provided
    const level = escalationLevel || this.detectEscalationLevel(task);

    // Estimate token usage
    const tokenUsage = this.estimateTokens(task);

    // Get providers for this escalation level
    const providers = this.getProvidersByEscalation(level);

    // Calculate costs for each provider
    const costs: ProviderCost[] = [];

    for (const provider of providers) {
      const cost = await this.calculateProviderCost(provider, task, tokenUsage);
      costs.push(cost);
    }

    // Sort by cost
    costs.sort((a, b) => a.cost - b.cost);

    // Determine recommendations
    const cheapest = costs[0]?.name || 'local';
    const fastest = costs.reduce((a, b) => a.latency < b.latency ? a : b, costs[0])?.name || cheapest;
    const recommended = this.recommendProvider(costs, level);

    return {
      taskType: task.type,
      providers: costs,
      cheapest,
      fastest,
      recommended,
      totalCost: costs[0]?.cost || 0,
    };
  }

  /**
   * Gets provider comparison across all escalation levels
   *
   * @returns Comparison of all providers
   */
  async getProviderComparison(): Promise<ProviderComparison> {
    const byEscalation: Record<EscalationLevel, ProviderCost[]> = {
      bot: [],
      brain: [],
      human: [],
    };

    // Sample task for cost comparison
    const sampleTask: Task = {
      id: 'sample',
      type: 'chat',
      data: { message: 'Hello' },
    };

    for (const level of ['bot', 'brain', 'human'] as EscalationLevel[]) {
      const estimate = await this.estimate(sampleTask, level);
      byEscalation[level] = estimate.providers;
    }

    // Get overall providers
    const allProviders = Object.values(AI_PROVIDERS);
    const providers: ProviderCost[] = allProviders.map(p => ({
      name: p.name,
      type: p.type,
      cost: p.models[0]?.inputCost || 0,
      latency: p.baseLatency,
      reliability: p.reliability,
    }));

    providers.sort((a, b) => a.cost - b.cost);

    return {
      providers,
      cheapest: providers[0]?.name || 'local',
      fastest: providers.reduce((a, b) => a.latency < b.latency ? a : b, providers[0])?.name || 'local',
      recommended: 'workers-ai', // Default recommendation
      byEscalation,
    };
  }

  /**
   * Gets cost for a specific provider
   *
   * @param providerId - Provider identifier
   * @param task - Task to calculate cost for
   * @returns Cost calculation or null if provider not found
   */
  async getProviderCost(providerId: string, task: Task): Promise<CostCalculation | null> {
    const provider = this.getProvider(providerId);

    if (!provider) {
      return null;
    }

    const tokenUsage = this.estimateTokens(task);
    const model = this.selectModel(provider, task);
    const result = this.calculateCost(provider, model, tokenUsage);

    return {
      provider: provider.name,
      model: model.name,
      ...result,
    };
  }

  /**
   * Estimates session cost for multiple tasks
   *
   * @param tasks - Tasks in the session
   * @param escalationLevel - Escalation level to use
   * @returns Session cost estimate
   */
  async estimateSessionCost(
    tasks: Task[],
    escalationLevel?: EscalationLevel
  ): Promise<{
    totalCost: number;
    totalTokens: number;
    byTaskType: Record<string, { count: number; cost: number }>;
    byProvider: Record<string, { count: number; cost: number }>;
    exceedsLimit: boolean;
  }> {
    let totalCost = 0;
    let totalTokens = 0;
    const byTaskType: Record<string, { count: number; cost: number }> = {};
    const byProvider: Record<string, { count: number; cost: number }> = {};

    for (const task of tasks) {
      const estimate = await this.estimate(task, escalationLevel);
      const tokenUsage = this.estimateTokens(task);

      totalCost += estimate.totalCost;
      totalTokens += tokenUsage.totalTokens;

      // By task type
      if (!byTaskType[task.type]) {
        byTaskType[task.type] = { count: 0, cost: 0 };
      }
      byTaskType[task.type].count++;
      byTaskType[task.type].cost += estimate.totalCost;

      // By provider
      const provider = estimate.recommended;
      if (!byProvider[provider]) {
        byProvider[provider] = { count: 0, cost: 0 };
      }
      byProvider[provider].count++;
      byProvider[provider].cost += estimate.totalCost;
    }

    return {
      totalCost,
      totalTokens,
      byTaskType,
      byProvider,
      exceedsLimit: totalCost > COST_THRESHOLDS.MAX_SESSION_COST,
    };
  }

  /**
   * Calculates batch discount
   *
   * @param taskCount - Number of tasks in batch
   * @param providerId - Provider identifier
   * @returns Discount percentage (0-1)
   */
  calculateBatchDiscount(taskCount: number, providerId?: string): number {
    // Batch discount scales with task count
    // Max discount of 30% for 100+ tasks
    const baseDiscount = Math.min(0.3, Math.log10(taskCount) * 0.1);

    // Some providers offer better batch pricing
    const providerBonus = {
      'workers-ai': 0.05,
      'huggingface': 0.1,
      'vastai': 0.15,
    }[providerId || ''] || 0;

    return Math.min(0.3, baseDiscount + providerBonus);
  }

  /**
   * Detects the appropriate escalation level for a task
   *
   * @param task - Task to evaluate
   * @returns Escalation level
   */
  detectEscalationLevel(task: Task): EscalationLevel {
    // Check explicit escalation in task data
    if (task.data && typeof task.data === 'object') {
      const data = task.data as Record<string, unknown>;
      if (typeof data.escalation === 'string') {
        const level = data.escalation?.toLowerCase();
        if (level === 'bot' || level === 'brain' || level === 'human') {
          return level;
        }
      }

      // Check for reasoning requirement
      if (data.requiresReasoning === true) {
        return 'human';
      }
    }

    // Use task type mapping
    return TASK_ESCALATION_MAP[task.type] || 'brain';
  }

  /**
   * Gets providers filtered by escalation level
   *
   * @param level - Escalation level
   * @returns Array of providers with models at this level
   */
  getProvidersByEscalation(level: EscalationLevel): AIProvider[] {
    return Object.values(AI_PROVIDERS).filter(provider =>
      provider.models.some(model => model.tier === level)
    );
  }

  /**
   * Gets all registered providers
   *
   * @returns Array of all providers
   */
  getAllProviders(): AIProvider[] {
    return [
      ...Object.values(AI_PROVIDERS),
      ...Array.from(this.customProviders.values()),
    ];
  }

  /**
   * Registers a custom provider
   *
   * @param provider - Provider definition
   */
  registerProvider(provider: AIProvider): void {
    this.customProviders.set(provider.id, provider);
  }

  /**
   * Gets cost thresholds
   *
   * @returns Cost threshold constants
   */
  getThresholds(): typeof COST_THRESHOLDS {
    return { ...COST_THRESHOLDS };
  }

  // ========================================================================
  // Private Methods
  // ========================================================================

  /**
   * Gets a provider by ID
   *
   * @param id - Provider identifier
   * @returns Provider or null
   */
  private getProvider(id: string): AIProvider | null {
    return (
      this.customProviders.get(id) ??
      AI_PROVIDERS[id] ??
      null
    );
  }

  /**
   * Estimates token usage for a task
   *
   * @param task - Task to estimate tokens for
   * @returns Token usage estimate
   */
  private estimateTokens(task: Task): TokenUsage {
    // Get base estimate for task type
    const base = TOKEN_ESTIMATES[task.type] || { input: 500, output: 200 };

    // Analyze task data for size adjustments
    let dataMultiplier = 1;

    if (task.data && typeof task.data === 'object') {
      const data = task.data as Record<string, unknown>;

      // Check for text content
      const text = [
        data.text,
        data.content,
        data.message,
        data.prompt,
        data.input,
      ].find((v): v is string => typeof v === 'string');

      if (text) {
        // Rough estimate: 1 token per 4 characters
        const textTokens = Math.ceil(text.length / 4);
        dataMultiplier = Math.max(1, textTokens / base.input);
      }

      // Check for array/list of items
      if (Array.isArray(data.items) || Array.isArray(data.tasks)) {
        const itemCount = (data.items || data.tasks) as unknown[];
        dataMultiplier = Math.max(dataMultiplier, itemCount.length * 0.5);
      }
    }

    // Handle string data directly
    if (typeof task.data === 'string') {
      const textTokens = Math.ceil(task.data.length / 4);
      dataMultiplier = Math.max(1, textTokens / base.input);
    }

    return {
      inputTokens: Math.round(base.input * dataMultiplier),
      outputTokens: Math.round(base.output * dataMultiplier),
      totalTokens: Math.round((base.input + base.output) * dataMultiplier),
    };
  }

  /**
   * Selects the best model from a provider for a task
   *
   * @param provider - AI provider
   * @param task - Task to execute
   * @returns Selected model
   */
  private selectModel(provider: AIProvider, task: Task): ModelPricing {
    const escalation = this.detectEscalationLevel(task);

    // Find models at the appropriate escalation level
    const levelModels = provider.models.filter(m => m.tier === escalation);

    // Use the first matching model, or fallback to the first model
    return levelModels[0] || provider.models[0];
  }

  /**
   * Calculates cost for a provider
   *
   * @param provider - AI provider
   * @param task - Task to execute
   * @param tokenUsage - Token usage estimate
   * @returns Provider cost information
   */
  private async calculateProviderCost(
    provider: AIProvider,
    task: Task,
    tokenUsage: TokenUsage
  ): Promise<ProviderCost> {
    const model = this.selectModel(provider, task);
    const cost = this.calculateCost(provider, model, tokenUsage);

    // Adjust latency based on task complexity
    const latencyAdjustment = this.getLatencyAdjustment(task);
    const adjustedLatency = provider.baseLatency * latencyAdjustment;

    return {
      name: provider.name,
      type: provider.type,
      cost: cost.totalCost,
      latency: adjustedLatency,
      reliability: provider.reliability,
    };
  }

  /**
   * Calculates raw cost from provider and model
   *
   * @param provider - AI provider
   * @param model - Model pricing
   * @param tokenUsage - Token usage
   * @returns Cost breakdown
   */
  private calculateCost(
    provider: AIProvider,
    model: ModelPricing,
    tokenUsage: TokenUsage
  ): Pick<CostCalculation, 'inputCost' | 'outputCost' | 'totalCost'> {
    // Local execution is free (but has device energy cost)
    if (provider.type === 'local') {
      return {
        inputCost: 0,
        outputCost: 0,
        totalCost: 0,
      };
    }

    const inputCost = (tokenUsage.inputTokens / 1_000_000) * model.inputCost;
    const outputCost = (tokenUsage.outputTokens / 1_000_000) * model.outputCost;

    return {
      inputCost,
      outputCost,
      totalCost: inputCost + outputCost,
    };
  }

  /**
   * Gets latency adjustment based on task type
   *
   * @param task - Task to evaluate
   * @returns Latency multiplier
   */
  private getLatencyAdjustment(task: Task): number {
    const adjustments: Record<string, number> = {
      'chat': 1.0,
      'complete': 1.0,
      'classify': 0.5,
      'validate': 0.3,
      'embed': 1.5,
      'generate-image': 5.0,
      'transcribe': 3.0,
      'reasoning': 2.0,
      'analyze': 1.5,
    };

    return adjustments[task.type] || 1.0;
  }

  /**
   * Recommends the best provider based on cost, latency, and reliability
   *
   * @param costs - Array of provider costs
   * @param level - Escalation level
   * @returns Recommended provider name
   */
  private recommendProvider(costs: ProviderCost[], level: EscalationLevel): string {
    if (costs.length === 0) {
      return 'local';
    }

    // Filter by reliability threshold
    const reliable = costs.filter(c => c.reliability >= 0.9);

    // For bot level, prioritize cheapest reliable option
    if (level === 'bot') {
      return (reliable[0] || costs[0]).name;
    }

    // For brain level, balance cost and latency
    if (level === 'brain') {
      const scored = reliable.map(c => ({
        ...c,
        score: c.cost * 0.7 + c.latency / 10000 * 0.3,
      }));
      scored.sort((a, b) => a.score - b.score);
      return scored[0]?.name || (reliable[0] || costs[0]).name;
    }

    // For human level, prioritize quality (reliability) over cost
    const highQuality = costs.filter(c => c.reliability >= 0.95);
    return (highQuality[0] || reliable[0] || costs[0]).name;
  }
}

// ============================================================================
// Helper Functions
// ============================================================================

/**
 * Gets the escalation level for a task type
 *
 * @param taskType - Type of task
 * @returns Escalation level
 */
export function getTaskEscalationLevel(taskType: string): EscalationLevel {
  return TASK_ESCALATION_MAP[taskType] || 'brain';
}

/**
 * Estimates tokens for a task type
 *
 * @param taskType - Type of task
 * @param dataLength - Optional data length for adjustment
 * @returns Token estimate
 */
export function estimateTaskTokens(taskType: string, dataLength?: number): TokenUsage {
  const base = TOKEN_ESTIMATES[taskType] || { input: 500, output: 200 };

  if (!dataLength) {
    return {
      inputTokens: base.input,
      outputTokens: base.output,
      totalTokens: base.input + base.output,
    };
  }

  const multiplier = Math.max(1, dataLength / 4 / base.input);
  const inputTokens = Math.round(base.input * multiplier);

  return {
    inputTokens,
    outputTokens: base.output,
    totalTokens: inputTokens + base.output,
  };
}

/**
 * Calculates cost from token usage and model pricing
 *
 * @param inputTokens - Input token count
 * @param outputTokens - Output token count
 * @param inputCost - Input cost per million tokens
 * @param outputCost - Output cost per million tokens
 * @returns Total cost in USD
 */
export function calculateTokenCost(
  inputTokens: number,
  outputTokens: number,
  inputCost: number,
  outputCost: number
): number {
  return (inputTokens / 1_000_000) * inputCost + (outputTokens / 1_000_000) * outputCost;
}

/**
 * Gets all available providers
 *
 * @returns Array of provider definitions
 */
export function getAllProviders(): AIProvider[] {
  return Object.values(AI_PROVIDERS);
}

/**
 * Gets a specific provider
 *
 * @param id - Provider ID
 * @returns Provider or null
 */
export function getProvider(id: string): AIProvider | null {
  return AI_PROVIDERS[id] || null;
}

/**
 * Gets providers by escalation level
 *
 * @param level - Escalation level
 * @returns Array of providers
 */
export function getProvidersByEscalation(level: EscalationLevel): AIProvider[] {
  return Object.values(AI_PROVIDERS).filter(provider =>
    provider.models.some(model => model.tier === level)
  );
}

/**
 * Formats a cost as a readable string
 *
 * @param cost - Cost in USD
 * @returns Formatted cost string
 */
export function formatCost(cost: number): string {
  if (cost < 0.001) {
    return `${(cost * 1_000_000).toFixed(2)}μ`;
  }
  if (cost < 0.01) {
    return `${(cost * 100_000).toFixed(2)}¢`;
  }
  return `$${cost.toFixed(4)}`;
}

/**
 * Validates a provider definition
 *
 * @param provider - Provider to validate
 * @returns Validation result
 */
export function validateProvider(provider: AIProvider): {
  valid: boolean;
  errors: string[];
} {
  const errors: string[] = [];

  if (!provider.id || provider.id.trim() === '') {
    errors.push('Provider ID is required');
  }

  if (!provider.name || provider.name.trim() === '') {
    errors.push('Provider name is required');
  }

  if (!['local', 'edge', 'cloud', 'spot'].includes(provider.type)) {
    errors.push('Provider type must be one of: local, edge, cloud, spot');
  }

  if (!provider.models || provider.models.length === 0) {
    errors.push('Provider must have at least one model');
  }

  if (provider.reliability < 0 || provider.reliability > 1) {
    errors.push('Reliability must be between 0 and 1');
  }

  if (provider.baseLatency < 0) {
    errors.push('Base latency must be non-negative');
  }

  if (provider.maxConcurrent < 1) {
    errors.push('Max concurrent must be at least 1');
  }

  return {
    valid: errors.length === 0,
    errors,
  };
}

/**
 * Gets provider statistics
 *
 * @returns Aggregate provider statistics
 */
export function getProviderStats(): {
  totalProviders: number;
  byType: Record<string, number>;
  byEscalation: Record<EscalationLevel, number>;
  cheapestProvider: string;
  fastestProvider: string;
  mostReliable: string;
} {
  const providers = Object.values(AI_PROVIDERS);
  const byType: Record<string, number> = {};
  const byEscalation: Record<EscalationLevel, number> = {
    bot: 0,
    brain: 0,
    human: 0,
  };

  let cheapestCost = Infinity;
  let cheapestProvider = '';
  let fastestLatency = Infinity;
  let fastestProvider = '';
  let mostReliable = 0;
  let mostReliableProvider = '';

  for (const provider of providers) {
    // Count by type
    byType[provider.type] = (byType[provider.type] || 0) + 1;

    // Count by escalation
    for (const model of provider.models) {
      byEscalation[model.tier]++;
    }

    // Find cheapest
    const avgCost = (provider.models[0]?.inputCost || 0 + provider.models[0]?.outputCost || 0) / 2;
    if (avgCost < cheapestCost && avgCost > 0) {
      cheapestCost = avgCost;
      cheapestProvider = provider.name;
    }

    // Find fastest
    if (provider.baseLatency < fastestLatency) {
      fastestLatency = provider.baseLatency;
      fastestProvider = provider.name;
    }

    // Find most reliable
    if (provider.reliability > mostReliable) {
      mostReliable = provider.reliability;
      mostReliableProvider = provider.name;
    }
  }

  return {
    totalProviders: providers.length,
    byType,
    byEscalation,
    cheapestProvider,
    fastestProvider,
    mostReliable: mostReliableProvider,
  };
}
