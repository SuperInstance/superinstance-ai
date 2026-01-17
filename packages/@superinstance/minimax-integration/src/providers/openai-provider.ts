/**
 * OpenAI Provider Configuration
 *
 * Drop-in OpenAI provider using the official OpenAI API
 * - Compatible with existing integration.ts interface
 * - Uses OpenAI SDK
 * - Supports chat completion with streaming
 * - Cost tracking for GPT models
 * - Model capabilities matrix
 *
 * @see https://platform.openai.com/
 * @priority P0 - Default provider option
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
// OpenAI Configuration Types
// ============================================================================

/**
 * OpenAI configuration (compatible with MiniMaxConfig)
 */
export interface OpenAIConfig {
  /** API key (required) */
  apiKey: string;

  /** Base URL (defaults to https://api.openai.com/v1) */
  baseURL?: string;

  /** Organization ID (optional) */
  organization?: string;

  /** Model selection */
  model?: OpenAIModel;

  /** Request timeout in milliseconds (default: 60000) */
  timeout?: number;

  /** Enable rate limiting (default: true) */
  enableRateLimit?: boolean;

  /** Rate limit configuration */
  rateLimit?: RateLimitConfig;
}

/**
 * Supported OpenAI models
 */
export type OpenAIModel =
  | 'gpt-4o'
  | 'gpt-4o-mini'
  | 'gpt-4-turbo'
  | 'gpt-4'
  | 'gpt-3.5-turbo'
  | 'o1-preview'
  | 'o1-mini';

/**
 * Model information for OpenAI
 */
export interface OpenAIModelInfo {
  name: OpenAIModel;
  displayName: string;
  contextWindow: number;
  maxTokens: number;
  supportsStreaming: boolean;
  supportsVision: boolean;
  pricing: {
    inputCostPerMillion: number;
    outputCostPerMillion: number;
    currency: 'USD';
  };
}

// ============================================================================
// OpenAI Model Capabilities
// ============================================================================

/**
 * OpenAI model capability matrix
 *
 * Pricing (as of 2026-01-16):
 * - gpt-4o: $2.50/M input, $10.00/M output
 * - gpt-4o-mini: $0.15/M input, $0.60/M output
 * - gpt-4-turbo: $10.00/M input, $30.00/M output
 * - gpt-4: $30.00/M input, $60.00/M output
 * - gpt-3.5-turbo: $0.50/M input, $1.50/M output
 * - o1-preview: $15.00/M input, $60.00/M output
 * - o1-mini: $1.50/M input, $6.00/M output
 */
export const OPENAI_MODEL_CAPABILITIES: Record<OpenAIModel, OpenAIModelInfo> = {
  'gpt-4o': {
    name: 'gpt-4o',
    displayName: 'GPT-4o',
    contextWindow: 128000,
    maxTokens: 4096,
    supportsStreaming: true,
    supportsVision: true,
    pricing: {
      inputCostPerMillion: 2.50,
      outputCostPerMillion: 10.00,
      currency: 'USD',
    },
  },
  'gpt-4o-mini': {
    name: 'gpt-4o-mini',
    displayName: 'GPT-4o Mini',
    contextWindow: 128000,
    maxTokens: 16384,
    supportsStreaming: true,
    supportsVision: true,
    pricing: {
      inputCostPerMillion: 0.15,
      outputCostPerMillion: 0.60,
      currency: 'USD',
    },
  },
  'gpt-4-turbo': {
    name: 'gpt-4-turbo',
    displayName: 'GPT-4 Turbo',
    contextWindow: 128000,
    maxTokens: 4096,
    supportsStreaming: true,
    supportsVision: true,
    pricing: {
      inputCostPerMillion: 10.00,
      outputCostPerMillion: 30.00,
      currency: 'USD',
    },
  },
  'gpt-4': {
    name: 'gpt-4',
    displayName: 'GPT-4',
    contextWindow: 8192,
    maxTokens: 4096,
    supportsStreaming: true,
    supportsVision: false,
    pricing: {
      inputCostPerMillion: 30.00,
      outputCostPerMillion: 60.00,
      currency: 'USD',
    },
  },
  'gpt-3.5-turbo': {
    name: 'gpt-3.5-turbo',
    displayName: 'GPT-3.5 Turbo',
    contextWindow: 16385,
    maxTokens: 4096,
    supportsStreaming: true,
    supportsVision: false,
    pricing: {
      inputCostPerMillion: 0.50,
      outputCostPerMillion: 1.50,
      currency: 'USD',
    },
  },
  'o1-preview': {
    name: 'o1-preview',
    displayName: 'O1 Preview',
    contextWindow: 128000,
    maxTokens: 32768,
    supportsStreaming: false,
    supportsVision: false,
    pricing: {
      inputCostPerMillion: 15.00,
      outputCostPerMillion: 60.00,
      currency: 'USD',
    },
  },
  'o1-mini': {
    name: 'o1-mini',
    displayName: 'O1 Mini',
    contextWindow: 128000,
    maxTokens: 65536,
    supportsStreaming: false,
    supportsVision: false,
    pricing: {
      inputCostPerMillion: 1.50,
      outputCostPerMillion: 6.00,
      currency: 'USD',
    },
  },
};

// ============================================================================
// OpenAI Provider Implementation
// ============================================================================

/**
 * OpenAI Provider Client
 *
 * Implements the AI provider interface using OpenAI's API
 */
export class OpenAIClient {
  private client: OpenAI;
  private config: OpenAIConfig;
  private rateLimitManager?: RateLimitManager;
  private model: OpenAIModel;
  private modelInfo: OpenAIModelInfo;

  constructor(config: OpenAIConfig) {
    this.config = config;
    this.model = config.model || 'gpt-4o-mini';
    this.modelInfo = OPENAI_MODEL_CAPABILITIES[this.model];

    // Initialize OpenAI client
    this.client = new OpenAI({
      apiKey: config.apiKey,
      baseURL: config.baseURL || 'https://api.openai.com/v1',
      organization: config.organization,
      timeout: config.timeout || 60000,
    });

    // Initialize rate limiting if enabled
    if (config.enableRateLimit !== false) {
      this.rateLimitManager = new RateLimitManager(config.rateLimit);
    }
  }

  /**
   * Get model information
   */
  getModelInfo(): OpenAIModelInfo {
    return this.modelInfo;
  }

  /**
   * Make a chat completion request
   */
  async chat(
    messages: ChatMessage[],
    options: ChatCompletionOptions = {}
  ): Promise<{
    data: { content: string; model: string };
    usage: UsageMetrics;
  }> {
    const startTime = Date.now();

    // Check rate limit before making request
    if (this.rateLimitManager) {
      await this.rateLimitManager.waitForToken('NORMAL');
    }

    try {
      // Convert messages to OpenAI format
      const openaiMessages: OpenAI.Chat.ChatCompletionMessageParam[] = messages.map(msg => ({
        role: msg.role as 'system' | 'user' | 'assistant',
        content: msg.content,
      }));

      // Make the API request
      const response = await this.client.chat.completions.create({
        model: this.model,
        messages: openaiMessages,
        temperature: options.temperature ?? 0.7,
        max_tokens: options.maxTokens ?? this.modelInfo.maxTokens,
        top_p: options.topP,
        stop: options.stopSequences,
        stream: false,
      });

      const choice = response.choices[0];
      if (!choice?.message?.content) {
        throw new Error('Empty response from OpenAI');
      }

      // Calculate usage metrics
      const inputTokens = response.usage?.prompt_tokens || 0;
      const outputTokens = response.usage?.completion_tokens || 0;
      const totalTokens = inputTokens + outputTokens;

      const inputCost = (inputTokens / 1_000_000) * this.modelInfo.pricing.inputCostPerMillion;
      const outputCost = (outputTokens / 1_000_000) * this.modelInfo.pricing.outputCostPerMillion;
      const totalCost = inputCost + outputCost;

      const endTime = Date.now();
      const latency = endTime - startTime;

      return {
        data: {
          content: choice.message.content,
          model: response.model,
        },
        usage: {
          inputTokens,
          outputTokens,
          totalTokens,
          inputCost,
          outputCost,
          totalCost,
          latency,
          model: this.model,
        },
      };
    } catch (error) {
      throw this.handleError(error);
    }
  }

  /**
   * Stream a chat completion request
   */
  async *streamChat(
    messages: ChatMessage[],
    options: ChatCompletionOptions = {}
  ): AsyncGenerator<{
    delta: string;
    usage?: UsageMetrics;
  }> {
    const startTime = Date.now();

    // Check rate limit before making request
    if (this.rateLimitManager) {
      await this.rateLimitManager.waitForToken('NORMAL');
    }

    try {
      // Convert messages to OpenAI format
      const openaiMessages: OpenAI.Chat.ChatCompletionMessageParam[] = messages.map(msg => ({
        role: msg.role as 'system' | 'user' | 'assistant',
        content: msg.content,
      }));

      // Make the streaming API request
      const stream = await this.client.chat.completions.create({
        model: this.model,
        messages: openaiMessages,
        temperature: options.temperature ?? 0.7,
        max_tokens: options.maxTokens ?? this.modelInfo.maxTokens,
        top_p: options.topP,
        stop: options.stopSequences,
        stream: true,
      });

      let inputTokens = 0;
      let outputTokens = 0;

      for await (const chunk of stream) {
        const delta = chunk.choices[0]?.delta?.content || '';

        // Update token estimates (rough approximation during streaming)
        outputTokens += delta.split(/\s+/).length;

        yield {
          delta,
        };
      }

      // Calculate final usage metrics
      const inputCost = (inputTokens / 1_000_000) * this.modelInfo.pricing.inputCostPerMillion;
      const outputCost = (outputTokens / 1_000_000) * this.modelInfo.pricing.outputCostPerMillion;
      const totalCost = inputCost + outputCost;

      const endTime = Date.now();
      const latency = endTime - startTime;

      yield {
        delta: '',
        usage: {
          inputTokens,
          outputTokens,
          totalTokens: inputTokens + outputTokens,
          inputCost,
          outputCost,
          totalCost,
          latency,
          model: this.model,
        },
      };
    } catch (error) {
      throw this.handleError(error);
    }
  }

  /**
   * Handle and normalize errors
   */
  private handleError(error: unknown): Error {
    if (error instanceof OpenAI.APIError) {
      const message = error.message || 'OpenAI API error';
      const status = error.status;
      const code = error.code;

      // Rate limit error
      if (status === 429) {
        const rateLimitError = new Error(`Rate limit exceeded: ${message}`);
        (rateLimitError as any).code = 'RATE_LIMIT_EXCEEDED';
        (rateLimitError as any).retryable = true;
        (rateLimitError as any).status = status;
        return rateLimitError;
      }

      // Authentication error
      if (status === 401) {
        const authError = new Error(`Authentication failed: ${message}`);
        (authError as any).code = 'AUTHENTICATION_FAILED';
        (authError as any).retryable = false;
        (authError as any).status = status;
        return authError;
      }

      // Server error
      if (status && status >= 500) {
        const serverError = new Error(`OpenAI server error: ${message}`);
        (serverError as any).code = 'SERVER_ERROR';
        (serverError as any).retryable = true;
        (serverError as any).status = status;
        return serverError;
      }

      // Generic API error
      const apiError = new Error(`OpenAI API error: ${message}`);
      (apiError as any).code = code || 'API_ERROR';
      (apiError as any).retryable = status !== undefined && status >= 500;
      (apiError as any).status = status;
      return apiError;
    }

    // Unknown error
    if (error instanceof Error) {
      return error;
    }

    return new Error(`Unknown error: ${String(error)}`);
  }

  /**
   * Check if the client is configured
   */
  isConfigured(): boolean {
    return !!this.config.apiKey;
  }
}

// ============================================================================
// Factory Functions
// ============================================================================

/**
 * Create an OpenAI client
 */
export function createOpenAIClient(config: OpenAIConfig): OpenAIClient {
  return new OpenAIClient(config);
}

/**
 * Get default OpenAI model
 */
export function getDefaultOpenAIModel(): OpenAIModel {
  return 'gpt-4o-mini';
}

/**
 * Get all available OpenAI models
 */
export function getOpenAIModels(): OpenAIModel[] {
  return Object.keys(OPENAI_MODEL_CAPABILITIES) as OpenAIModel[];
}

/**
 * Get model info for a specific model
 */
export function getOpenAIModelInfo(model: OpenAIModel): OpenAIModelInfo {
  return OPENAI_MODEL_CAPABILITIES[model];
}
