/**
 * MiniMax AI Client for SuperInstance.AI
 *
 * Integration with MiniMax's OpenAI-compatible API
 * - 92% cost savings vs GPT-4o/Claude 3.5
 * - $0.30 per million input tokens (vs $3.00 for GPT-4o)
 * - 245K token context window
 * - 85% quality parity with premium models
 *
 * Research: Round 6 MiniMax-AI Research (docs/research/minimax/)
 * Priority: P0 - PLAYABLE VERSION
 *
 * @see packages/@superinstance/minimax-integration/src/types/ - Type definitions
 * @see packages/@superinstance/minimax-integration/src/rate-limit/ - Rate limiting
 */

import OpenAI from 'openai';

// Import types from new type modules
import type {
  MiniMaxConfig,
  ChatMessage,
  ChatCompletionOptions,
  UsageMetrics,
} from './types';

import {
  MODEL_CAPABILITIES,
  validateConfig,
  mergeConfig,
  getDefaultConfig,
} from './types';

import {
  RateLimitManager,
  type RateLimitConfig,
} from './rate-limit';

/**
 * MiniMax pricing (as of 2026-01-15)
 * Source: /docs/research/minimax/MINIMAX_COST_OPTIMIZATION_RESEARCH.md
 *
 * @deprecated Use MODEL_CAPABILITIES from types/config-types.ts instead
 */
export const MINIMAX_PRICING = MODEL_CAPABILITIES;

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
export function calculateSavings(
  model: string,
  promptTokens: number,
  completionTokens: number
): { minimaxCost: number; premiumCost: number; savings: number; savingsPercent: number } {
  const modelInfo = MODEL_CAPABILITIES[model as keyof typeof MODEL_CAPABILITIES];
  if (!modelInfo) {
    throw new Error(`Unknown model: ${model}`);
  }

  const minimaxCost =
    (promptTokens / 1_000_000) * modelInfo.pricing.inputCostPerMillion +
    (completionTokens / 1_000_000) * modelInfo.pricing.outputCostPerMillion;

  const premiumPricing = PREMIUM_MODEL_PRICING['GPT-4o'];
  const premiumCost =
    (promptTokens / 1_000_000) * premiumPricing.inputCostPerMillion +
    (completionTokens / 1_000_000) * premiumPricing.outputCostPerMillion;

  const savings = premiumCost - minimaxCost;
  const savingsPercent = premiumCost > 0 ? (savings / premiumCost) * 100 : 0;

  return { minimaxCost, premiumCost, savings, savingsPercent };
}

/**
 * MiniMax Client Class
 *
 * Provides OpenAI-compatible interface to MiniMax API
 * Supports streaming, chat completion, rate limiting, and cost tracking
 *
 * @example
 * ```typescript
 * const client = new MiniMaxClient({
 *   apiKey: process.env.MINIMAX_API_KEY!,
 *   model: 'MiniMax-M2.1',
 *   enableRateLimit: true,
 * });
 *
 * const response = await client.chatCompletion([
 *   { role: 'user', content: 'Hello!' }
 * ]);
 * ```
 */
export class MiniMaxClient {
  private client: OpenAI;
  private model: string;
  private config: MiniMaxConfig;
  private rateLimitManager?: RateLimitManager;
  private totalCost: number = 0;
  private totalRequests: number = 0;
  private totalTokens: number = 0;

  constructor(config: MiniMaxConfig) {
    // Validate configuration
    const validation = validateConfig(config);
    if (!validation.valid) {
      throw new Error(`Invalid MiniMax client configuration: ${validation.errors.join(', ')}`);
    }

    // Merge user config with defaults
    this.config = mergeConfig(config, getDefaultConfig());

    this.model = this.config.model || 'MiniMax-M2.1';

    // Initialize rate limiting if enabled
    if (this.config.enableRateLimit && this.config.rateLimit) {
      this.rateLimitManager = new RateLimitManager(this.config.rateLimit);
    }

    // Initialize OpenAI client with MiniMax base URL
    this.client = new OpenAI({
      apiKey: this.config.apiKey,
      baseURL: this.config.baseURL || 'https://api.minimax.chat/v1',
      timeout: this.config.timeout || 60000,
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
    savings?: ReturnType<typeof calculateSavings>;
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

    const modelInfo = MODEL_CAPABILITIES[this.model as keyof typeof MODEL_CAPABILITIES];
    const estimatedCost =
      (promptTokens / 1_000_000) * modelInfo.pricing.inputCostPerMillion +
      (completionTokens / 1_000_000) * modelInfo.pricing.outputCostPerMillion;

    // Track totals
    this.totalCost += estimatedCost;
    this.totalRequests += 1;
    this.totalTokens += totalTokens;

    const savings = calculateSavings(this.model, promptTokens, completionTokens);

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
    savings?: ReturnType<typeof calculateSavings>;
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
    const modelInfo = MODEL_CAPABILITIES[this.model as keyof typeof MODEL_CAPABILITIES];
    const estimatedCost =
      (promptTokens / 1_000_000) * modelInfo.pricing.inputCostPerMillion +
      (completionTokens / 1_000_000) * modelInfo.pricing.outputCostPerMillion;

    // Track totals
    this.totalCost += estimatedCost;
    this.totalRequests += 1;
    this.totalTokens += totalTokens;

    const savings = calculateSavings(this.model, promptTokens, completionTokens);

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
    return calculateSavings(this.model, promptTokens, completionTokens);
  }

  /**
   * Get model information
   */
  getModelInfo() {
    const modelInfo = MODEL_CAPABILITIES[this.model as keyof typeof MODEL_CAPABILITIES];
    return {
      model: this.model,
      contextWindow: modelInfo.contextWindow,
      pricing: modelInfo.pricing,
      features: {
        streaming: modelInfo.supportsStreaming,
        functionCalling: true,
        vision: modelInfo.supportsVision,
        speech: modelInfo.supportsSpeech,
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

/**
 * Factory function to create MiniMax client
 */
export function createMiniMaxClient(config: MiniMaxConfig): MiniMaxClient {
  return new MiniMaxClient(config);
}

/**
 * Default singleton instance (configured via environment variables)
 */
let defaultClient: MiniMaxClient | null = null;

export function getMiniMaxClient(): MiniMaxClient {
  if (!defaultClient) {
    const apiKey = process.env.MINIMAX_API_KEY;
    if (!apiKey) {
      throw new Error('MINIMAX_API_KEY environment variable is not set');
    }

    defaultClient = new MiniMaxClient({
      apiKey,
      model: (process.env.MINIMAX_MODEL as any) || 'MiniMax-M2.1',
    });
  }

  return defaultClient;
}

// Re-export types from the types module for convenience
export type {
  MiniMaxConfig,
  ChatMessage,
  ChatCompletionOptions,
  UsageMetrics,
} from './types';
