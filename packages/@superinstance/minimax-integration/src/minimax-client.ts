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
 * Priority: P0 - Immediate implementation
 */

import OpenAI from 'openai';

export interface MiniMaxConfig {
  apiKey: string;
  baseURL?: string;
  model?: 'MiniMax-M2.1' | 'MiniMax-VL-01' | 'MiniMax-Speech-2.6';
  timeout?: number;
}

export interface MiniMaxPricing {
  inputCostPerMillion: number;
  outputCostPerMillion: number;
  cacheHitDiscount?: number;
}

export interface ChatMessage {
  role: 'system' | 'user' | 'assistant';
  content: string;
}

export interface ChatCompletionOptions {
  temperature?: number;
  maxTokens?: number;
  stream?: boolean;
  stop?: string[];
}

export interface UsageMetrics {
  promptTokens: number;
  completionTokens: number;
  totalTokens: number;
  estimatedCost: number;
}

/**
 * MiniMax pricing (as of 2026-01-15)
 * Source: /docs/research/minimax/MINIMAX_COST_OPTIMIZATION_RESEARCH.md
 */
export const MINIMAX_PRICING: Record<string, MiniMaxPricing> = {
  'MiniMax-M2.1': {
    inputCostPerMillion: 0.30,  // $0.30 per million input tokens
    outputCostPerMillion: 1.20,  // $1.20 per million output tokens
    cacheHitDiscount: 0.73,       // 73% discount on cache hits
  },
  'MiniMax-VL-01': {
    inputCostPerMillion: 0.30,
    outputCostPerMillion: 1.20,
  },
  'MiniMax-Speech-2.6': {
    inputCostPerMillion: 0.10,  // $0.10 per 1K characters
    outputCostPerMillion: 0.10,
  },
};

/**
 * Comparison with premium models (for cost tracking)
 */
export const PREMIUM_MODEL_PRICING: Record<string, MiniMaxPricing> = {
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
  const minimaxPricing = MINIMAX_PRICING[model];
  const premiumPricing = PREMIUM_MODEL_PRICING['GPT-4o'];

  const minimaxCost =
    (promptTokens / 1_000_000) * minimaxPricing.inputCostPerMillion +
    (completionTokens / 1_000_000) * minimaxPricing.outputCostPerMillion;

  const premiumCost =
    (promptTokens / 1_000_000) * premiumPricing.inputCostPerMillion +
    (completionTokens / 1_000_000) * premiumPricing.outputCostPerMillion;

  const savings = premiumCost - minimaxCost;
  const savingsPercent = (savings / premiumCost) * 100;

  return { minimaxCost, premiumCost, savings, savingsPercent };
}

/**
 * MiniMax Client Class
 *
 * Provides OpenAI-compatible interface to MiniMax API
 * Supports streaming, chat completion, and cost tracking
 */
export class MiniMaxClient {
  private client: OpenAI;
  private model: string;
  private config: MiniMaxConfig;

  constructor(config: MiniMaxConfig) {
    this.config = config;
    this.model = config.model || 'MiniMax-M2.1';

    // Initialize OpenAI client with MiniMax base URL
    this.client = new OpenAI({
      apiKey: config.apiKey,
      baseURL: config.baseURL || 'https://api.minimax.chat/v1',
      timeout: config.timeout || 60000,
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
  }> {
    const response = await this.client.chat.completions.create({
      model: this.model,
      messages,
      temperature: options.temperature ?? 0.7,
      max_tokens: options.maxTokens ?? 4096,
      stream: false,
      stop: options.stop,
    });

    const promptTokens = response.usage?.prompt_tokens || 0;
    const completionTokens = response.usage?.completion_tokens || 0;
    const totalTokens = response.usage?.total_tokens || 0;

    const pricing = MINIMAX_PRICING[this.model];
    const estimatedCost =
      (promptTokens / 1_000_000) * pricing.inputCostPerMillion +
      (completionTokens / 1_000_000) * pricing.outputCostPerMillion;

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
  }> {
    const stream = await this.client.chat.completions.create({
      model: this.model,
      messages,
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
    const pricing = MINIMAX_PRICING[this.model];
    const estimatedCost =
      (promptTokens / 1_000_000) * pricing.inputCostPerMillion +
      (completionTokens / 1_000_000) * pricing.outputCostPerMillion;

    return {
      content: fullContent,
      usage: {
        promptTokens,
        completionTokens,
        totalTokens,
        estimatedCost,
      },
      finishReason: 'stop',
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
    return {
      model: this.model,
      contextWindow: this.model === 'MiniMax-M2.1' ? 245_000 : 32_000,
      pricing: MINIMAX_PRICING[this.model],
      features: {
        streaming: true,
        functionCalling: true,
        vision: this.model === 'MiniMax-VL-01',
        speech: this.model === 'MiniMax-Speech-2.6',
      },
    };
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

// Export all types and utilities
export type { MiniMaxConfig, ChatMessage, ChatCompletionOptions, UsageMetrics };
