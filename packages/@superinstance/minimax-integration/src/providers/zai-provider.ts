/**
 * Z.AI Provider Configuration
 *
 * Drop-in replacement for MiniMax provider using z.ai's GLM models
 * - Compatible with existing integration.ts interface
 * - Uses OpenAI SDK (z.ai is OpenAI-compatible)
 * - Supports chat completion with streaming
 * - Cost tracking for GLM models
 * - Model capabilities matrix
 *
 * @see https://open.bigmodel.cn/
 * @priority P1 - Alternative provider option
 */

import OpenAI from 'openai';

import type {
  ChatMessage,
  ChatCompletionOptions,
  UsageMetrics,
} from '../types';

import {
  RateLimitManager,
  type RateLimitConfig,
} from '../rate-limit';

// ============================================================================
// Z.AI Configuration Types
// ============================================================================

/**
 * Z.AI configuration (compatible with MiniMaxConfig)
 */
export interface ZAIConfig {
  /** API key (required) */
  apiKey: string;

  /** Base URL (defaults to z.ai API) */
  baseURL?: string;

  /** Model selection */
  model?: ZAIModel;

  /** Request timeout in milliseconds (default: 60000) */
  timeout?: number;

  /** Enable rate limiting (default: true) */
  enableRateLimit?: boolean;

  /** Rate limit configuration */
  rateLimit?: RateLimitConfig;
}

/**
 * Supported Z.AI models
 */
export type ZAIModel = 'glm-4-plus' | 'glm-4.5-air' | 'glm-4-flash' | 'glm-4v-plus';

/**
 * Model information for Z.AI
 */
export interface ZAIModelInfo {
  name: ZAIModel;
  displayName: string;
  contextWindow: number;
  maxTokens: number;
  supportsStreaming: boolean;
  supportsVision: boolean;
  pricing: {
    inputCostPerMillion: number;
    outputCostPerMillion: number;
    currency: 'USD' | 'CNY';
  };
}

// ============================================================================
// Z.AI Model Capabilities
// ============================================================================

/**
 * Z.AI model capability matrix
 *
 * Pricing (as of 2026-01-15):
 * - glm-4-plus: Premium model, ¥12/M input, ¥12/M output
 * - glm-4.5-air: Balanced model, ¥1/M input, ¥1/M output
 * - glm-4-flash: Fast model, ¥0.1/M input, ¥0.1/M output
 * - glm-4v-plus: Vision model, ¥12/M input, ¥12/M output
 *
 * Exchange rate: ~1 USD = 7.2 CNY
 */
export const ZAI_MODEL_CAPABILITIES: Record<ZAIModel, ZAIModelInfo> = {
  'glm-4-plus': {
    name: 'glm-4-plus',
    displayName: 'GLM-4 Plus',
    contextWindow: 128000,
    maxTokens: 4096,
    supportsStreaming: true,
    supportsVision: false,
    pricing: {
      inputCostPerMillion: 1.67, // ~¥12/M
      outputCostPerMillion: 1.67, // ~¥12/M
      currency: 'USD',
    },
  },
  'glm-4.5-air': {
    name: 'glm-4.5-air',
    displayName: 'GLM-4.5 Air',
    contextWindow: 128000,
    maxTokens: 8192,
    supportsStreaming: true,
    supportsVision: false,
    pricing: {
      inputCostPerMillion: 0.14, // ~¥1/M
      outputCostPerMillion: 0.14, // ~¥1/M
      currency: 'USD',
    },
  },
  'glm-4-flash': {
    name: 'glm-4-flash',
    displayName: 'GLM-4 Flash',
    contextWindow: 128000,
    maxTokens: 4096,
    supportsStreaming: true,
    supportsVision: false,
    pricing: {
      inputCostPerMillion: 0.014, // ~¥0.1/M
      outputCostPerMillion: 0.014, // ~¥0.1/M
      currency: 'USD',
    },
  },
  'glm-4v-plus': {
    name: 'glm-4v-plus',
    displayName: 'GLM-4V Plus',
    contextWindow: 128000,
    maxTokens: 4096,
    supportsStreaming: true,
    supportsVision: true,
    pricing: {
      inputCostPerMillion: 1.67, // ~¥12/M
      outputCostPerMillion: 1.67, // ~¥12/M
      currency: 'USD',
    },
  },
};

/**
 * Default configuration for Z.AI
 */
export const ZAI_CONFIG: Required<Omit<ZAIConfig, 'apiKey' | 'rateLimit'>> & {
  baseURL: string;
  rateLimit?: RateLimitConfig;
} = {
  baseURL: 'https://open.bigmodel.cn/api/paas/v4',
  model: 'glm-4.5-air',
  timeout: 60000,
  enableRateLimit: true,
  rateLimit: {
    requestsPerMinute: 60,
    tokensPerMinute: 100_000,
    burstCapacity: 10_000,
  },
};

// ============================================================================
// Cost Calculation
// ============================================================================

/**
 * Comparison with premium models (for cost tracking)
 */
export const PREMIUM_MODEL_PRICING = {
  'GPT-4o': {
    inputCostPerMillion: 3.00,
    outputCostPerMillion: 15.00,
  },
  'Claude-3.5-Sonnet': {
    inputCostPerMillion: 3.00,
    outputCostPerMillion: 15.00,
  },
};

/**
 * Calculate cost savings compared to premium models
 */
export function calculateZAISavings(
  model: ZAIModel,
  promptTokens: number,
  completionTokens: number
): {
  zaiCost: number;
  premiumCost: number;
  savings: number;
  savingsPercent: number;
} {
  const modelInfo = ZAI_MODEL_CAPABILITIES[model];
  if (!modelInfo) {
    throw new Error(`Unknown model: ${model}`);
  }

  const zaiCost =
    (promptTokens / 1_000_000) * modelInfo.pricing.inputCostPerMillion +
    (completionTokens / 1_000_000) * modelInfo.pricing.outputCostPerMillion;

  const premiumPricing = PREMIUM_MODEL_PRICING['GPT-4o'];
  const premiumCost =
    (promptTokens / 1_000_000) * premiumPricing.inputCostPerMillion +
    (completionTokens / 1_000_000) * premiumPricing.outputCostPerMillion;

  const savings = premiumCost - zaiCost;
  const savingsPercent = premiumCost > 0 ? (savings / premiumCost) * 100 : 0;

  return { zaiCost, premiumCost, savings, savingsPercent };
}

// ============================================================================
// Z.AI Client Class
// ============================================================================

/**
 * Z.AI Client Class
 *
 * Provides OpenAI-compatible interface to Z.AI GLM API
 * Supports streaming, chat completion, rate limiting, and cost tracking
 *
 * Compatible with MiniMaxClient interface - can be used as drop-in replacement
 *
 * @example
 * ```typescript
 * const client = new ZAIClient({
 *   apiKey: process.env.ZAI_API_KEY!,
 *   model: 'glm-4.5-air',
 *   enableRateLimit: true,
 * });
 *
 * const response = await client.chatCompletion([
 *   { role: 'user', content: 'Hello!' }
 * ]);
 * ```
 */
export class ZAIClient {
  private client: OpenAI;
  private model: ZAIModel;
  private config: ZAIConfig;
  private rateLimitManager?: RateLimitManager;
  private totalCost: number = 0;
  private totalRequests: number = 0;
  private totalTokens: number = 0;

  constructor(config: ZAIConfig) {
    this.config = config;
    this.model = config.model || 'glm-4.5-air';

    // Initialize rate limiting if enabled
    if (config.enableRateLimit && config.rateLimit) {
      this.rateLimitManager = new RateLimitManager(config.rateLimit);
    }

    // Initialize OpenAI client with Z.AI base URL
    this.client = new OpenAI({
      apiKey: config.apiKey,
      baseURL: config.baseURL || ZAI_CONFIG.baseURL,
      timeout: config.timeout || ZAI_CONFIG.timeout,
    });
  }

  /**
   * Chat completion (non-streaming)
   *
   * @param messages - Chat messages array
   * @param options - Completion options
   * @returns Completion with usage metrics and cost
   */
  async chatCompletion(
    messages: ChatMessage[],
    options: ChatCompletionOptions = {}
  ): Promise<{
    content: string;
    usage: UsageMetrics;
    finishReason: string;
    savings?: ReturnType<typeof calculateZAISavings>;
  }> {
    // Check rate limit before making request
    if (this.rateLimitManager) {
      const estimatedTokens = this.estimateTokens(messages);
      const limitCheck = await this.rateLimitManager.checkLimit(estimatedTokens);

      if (!limitCheck.allowed) {
        throw new Error(
          `Rate limit exceeded: ${limitCheck.reason || 'Too many requests'}. ` +
            `Wait ${limitCheck.waitTimeMs ? Math.ceil(limitCheck.waitTimeMs / 1000) : 0}s before retrying.`
        );
      }
    }

    const response = await this.client.chat.completions.create({
      model: this.model,
      messages: messages as any, // Cast for OpenAI compatibility
      temperature: options.temperature ?? 0.7,
      max_tokens: options.maxTokens ?? 4096,
      stream: false,
      stop: options.stop,
    });

    const promptTokens = response.usage?.prompt_tokens || 0;
    const completionTokens = response.usage?.completion_tokens || 0;
    const totalTokens = response.usage?.total_tokens || 0;

    const modelInfo = ZAI_MODEL_CAPABILITIES[this.model];
    const estimatedCost =
      (promptTokens / 1_000_000) * modelInfo.pricing.inputCostPerMillion +
      (completionTokens / 1_000_000) * modelInfo.pricing.outputCostPerMillion;

    // Track totals
    this.totalCost += estimatedCost;
    this.totalRequests += 1;
    this.totalTokens += totalTokens;

    const savings = calculateZAISavings(this.model, promptTokens, completionTokens);

    return {
      content: response.choices[0]?.message?.content || '',
      usage: {
        promptTokens,
        completionTokens,
        totalTokens,
        estimatedCost,
      },
      finishReason: response.choices[0]?.finish_reason || 'unknown',
      savings,
    };
  }

  /**
   * Chat completion (streaming)
   *
   * @param messages - Chat messages array
   * @param options - Completion options
   * @param onChunk - Callback for each token chunk
   * @returns Final completion with usage metrics
   */
  async chatCompletionStream(
    messages: ChatMessage[],
    options: ChatCompletionOptions = {},
    onChunk: (chunk: string) => void
  ): Promise<{
    content: string;
    usage: UsageMetrics;
    finishReason: string;
    savings?: ReturnType<typeof calculateZAISavings>;
  }> {
    // Check rate limit before making request
    if (this.rateLimitManager) {
      const estimatedTokens = this.estimateTokens(messages);
      const limitCheck = await this.rateLimitManager.checkLimit(estimatedTokens);

      if (!limitCheck.allowed) {
        throw new Error(
          `Rate limit exceeded: ${limitCheck.reason || 'Too many requests'}. ` +
            `Wait ${limitCheck.waitTimeMs ? Math.ceil(limitCheck.waitTimeMs / 1000) : 0}s before retrying.`
        );
      }
    }

    const stream = await this.client.chat.completions.create({
      model: this.model,
      messages: messages as any, // Cast for OpenAI compatibility
      temperature: options.temperature ?? 0.7,
      max_tokens: options.maxTokens ?? 4096,
      stream: true,
      stop: options.stop,
    });

    let fullContent = '';
    let promptTokens = 0;
    let completionTokens = 0;

    for await (const chunk of stream) {
      const delta = chunk.choices[0]?.delta?.content || '';
      if (delta) {
        fullContent += delta;
        onChunk(delta);
      }

      // Estimate token count (rough approximation)
      if (chunk.usage) {
        promptTokens = chunk.usage.prompt_tokens || promptTokens;
        completionTokens = chunk.usage.completion_tokens || completionTokens;
      }
    }

    const totalTokens = promptTokens + completionTokens;
    const modelInfo = ZAI_MODEL_CAPABILITIES[this.model];
    const estimatedCost =
      (promptTokens / 1_000_000) * modelInfo.pricing.inputCostPerMillion +
      (completionTokens / 1_000_000) * modelInfo.pricing.outputCostPerMillion;

    // Track totals
    this.totalCost += estimatedCost;
    this.totalRequests += 1;
    this.totalTokens += totalTokens;

    const savings = calculateZAISavings(this.model, promptTokens, completionTokens);

    return {
      content: fullContent,
      usage: {
        promptTokens,
        completionTokens,
        totalTokens,
        estimatedCost,
      },
      finishReason: 'stop',
      savings,
    };
  }

  /**
   * Get cost comparison with premium models
   *
   * Useful for dashboards and cost tracking
   */
  getCostComparison(promptTokens: number, completionTokens: number) {
    return calculateZAISavings(this.model, promptTokens, completionTokens);
  }

  /**
   * Get model information
   */
  getModelInfo() {
    const modelInfo = ZAI_MODEL_CAPABILITIES[this.model];
    return {
      model: this.model,
      displayName: modelInfo.displayName,
      contextWindow: modelInfo.contextWindow,
      pricing: modelInfo.pricing,
      features: {
        streaming: modelInfo.supportsStreaming,
        functionCalling: true,
        vision: modelInfo.supportsVision,
        speech: false,
      },
    };
  }

  /**
   * Get total cost tracking for this client instance
   */
  getTotalCost() {
    return {
      totalCost: this.totalCost,
      totalRequests: this.totalRequests,
      totalTokens: this.totalTokens,
      averageCostPerRequest: this.totalRequests > 0 ? this.totalCost / this.totalRequests : 0,
      averageTokensPerRequest: this.totalRequests > 0 ? this.totalTokens / this.totalRequests : 0,
    };
  }

  /**
   * Get rate limit metrics (if rate limiting is enabled)
   */
  getRateLimitMetrics() {
    if (!this.rateLimitManager) {
      return null;
    }
    return this.rateLimitManager.getMetrics();
  }

  /**
   * Reset client metrics and/or rate limiter
   */
  resetMetrics() {
    this.totalCost = 0;
    this.totalRequests = 0;
    this.totalTokens = 0;
  }

  resetRateLimiter() {
    this.rateLimitManager?.reset();
  }

  reset() {
    this.resetMetrics();
    this.resetRateLimiter();
  }

  /**
   * Estimate token count for messages (rough approximation)
   * Uses ~4 characters per token heuristic
   */
  private estimateTokens(messages: ChatMessage[]): number {
    let totalChars = 0;
    for (const msg of messages) {
      if (typeof msg.content === 'string') {
        totalChars += msg.content.length;
      } else {
        // Multimodal content
        for (const part of msg.content) {
          if (part.type === 'text') {
            totalChars += part.text.length;
          }
        }
      }
      totalChars += msg.role.length + 10; // Add overhead for role and formatting
    }
    return Math.ceil(totalChars / 4);
  }
}

// ============================================================================
// Factory Functions
// ============================================================================

/**
 * Create Z.AI client with configuration
 */
export function createZAIClient(config: ZAIConfig): ZAIClient {
  return new ZAIClient(config);
}

/**
 * Create Z.AI client from environment variables
 *
 * Reads ZAI_API_KEY and optionally ZAI_MODEL from environment
 *
 * @returns ZAIClient instance
 * @throws Error if ZAI_API_KEY is not set
 */
export function getZAIClient(): ZAIClient {
  const apiKey = process.env.ZAI_API_KEY;
  if (!apiKey) {
    throw new Error('ZAI_API_KEY environment variable is not set');
  }

  const model = (process.env.ZAI_MODEL as ZAIModel) || 'glm-4.5-air';

  return new ZAIClient({
    apiKey,
    model,
    enableRateLimit: true,
    rateLimit: ZAI_CONFIG.rateLimit,
  });
}

// ============================================================================
// Re-exports for Compatibility
// ============================================================================

/**
 * Alias for compatibility with MiniMaxClient interface
 *
 * This allows swapping the client in integration.ts:
 * ```typescript
 * import { ZAIClient as MiniMaxClient } from './providers/zai-provider';
 * ```
 */
export { ZAIClient as MiniMaxClient };
export { createZAIClient as createMiniMaxClient };
export { calculateZAISavings as calculateSavings };
export { ZAI_MODEL_CAPABILITIES as MODEL_CAPABILITIES };

// Export types
export type {
  ZAIConfig,
  ZAIModel,
  ZAIModelInfo,
};
