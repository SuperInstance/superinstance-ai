/**
 * MiniMax Integration - Main Facade
 *
 * High-level integration class that combines:
 * - MiniMaxClient (API communication)
 * - RateLimitManager (rate limiting with token bucket)
 * - Error handling (normalization and retry logic)
 * - Cost tracking (92% savings vs GPT-4o)
 * - Metrics collection (performance and usage)
 *
 * @priority P0 - PLAYABLE VERSION
 * @example
 * ```typescript
 * const integration = new MiniMaxIntegration({
 *   apiKey: process.env.MINIMAX_API_KEY!,
 *   model: 'MiniMax-M2.1',
 * });
 *
 * const result = await integration.chat([
 *   { role: 'user', content: 'Hello!' }
 * ]);
 *
 * console.log(result.content);
 * console.log(`Saved ${result.savings?.savingsPercent}% vs GPT-4o`);
 * ```
 */

import type {
  ChatMessage,
  ChatCompletionOptions,
  UsageMetrics,
  MiniMaxConfig,
  MiniMaxModel,
} from './types';

import {
  MiniMaxClient,
  calculateSavings,
} from './minimax-client';

import {
  RateLimitManager,
  type RateLimitConfig,
  type PriorityLevel,
} from './rate-limit';

import {
  normalizeError,
  isRetryable,
  getRetryDelay,
  getMaxRetries,
  formatErrorForLog,
  type ErrorContext,
} from './error';

// ============================================================================
// Integration Configuration
// ============================================================================

/**
 * Extended configuration for MiniMaxIntegration
 */
export interface IntegrationConfig extends MiniMaxConfig {
  /** Rate limit configuration */
  rateLimit?: RateLimitConfig;

  /** Retry configuration */
  retry?: {
    /** Maximum retry attempts (default: varies by error type) */
    maxRetries?: number;
    /** Base delay for exponential backoff in ms (default: 1000) */
    baseDelay?: number;
    /** Maximum delay in ms (default: 30000) */
    maxDelay?: number;
  };

  /** Metrics configuration */
  metrics?: {
    /** Enable latency tracking (default: true) */
    enableLatency?: boolean;
    /** Enable request counting (default: true) */
    enableRequestCount?: boolean;
    /** Enable cost tracking (default: true) */
    enableCostTracking?: boolean;
  };

  /** Logging configuration */
  logging?: {
    /** Enable debug logging (default: false) */
    enableDebug?: boolean;
    /** Log function (default: console.log) */
    logFn?: (message: string, ...args: unknown[]) => void;
  };
}

// ============================================================================
// Metrics Types
// ============================================================================

/**
 * Request result with metadata
 */
export interface RequestResult<T> {
  /** Response data */
  data: T;
  /** Usage metrics */
  usage: UsageMetrics;
  /** Request metadata */
  metadata: {
    /** Request duration in milliseconds */
    duration: number;
    /** Retry attempts */
    attempts: number;
    /** Whether request was retried */
    retried: boolean;
    /** Model used */
    model: string;
  };
  /** Cost savings comparison */
  savings?: ReturnType<typeof calculateSavings>;
}

/**
 * Integration metrics
 */
export interface IntegrationMetrics {
  /** Total requests made */
  totalRequests: number;
  /** Successful requests */
  successfulRequests: number;
  /** Failed requests */
  failedRequests: number;
  /** Retried requests */
  retriedRequests: number;
  /** Average latency in milliseconds */
  averageLatency: number;
  /** P95 latency in milliseconds */
  p95Latency: number;
  /** P99 latency in milliseconds */
  p99Latency: number;
  /** Total cost */
  totalCost: number;
  /** Total tokens used */
  totalTokens: number;
  /** Circuit breaker state (if enabled) */
  circuitBreakerState?: string;
}

/**
 * Cost tracking information
 */
export interface CostInfo {
  /** Total cost for this integration instance */
  totalCost: number;
  /** Total cost compared to GPT-4o */
  gpt4oCost: number;
  /** Total savings */
  totalSavings: number;
  /** Savings percentage */
  savingsPercent: number;
  /** Cost breakdown by model */
  byModel: Record<string, {
    requests: number;
    cost: number;
    savings: number;
  }>;
}

// ============================================================================
// Main Integration Class
// ============================================================================

/**
 * MiniMax Integration - Main Facade
 *
 * Provides a simple, high-level API for MiniMax integration with:
 * - Automatic rate limiting
 * - Retry logic with exponential backoff
 * - Cost tracking and savings calculation
 * - Comprehensive metrics
 * - Error handling and normalization
 */
export class MiniMaxIntegration {
  private client: MiniMaxClient;
  private rateLimitManager?: RateLimitManager;
  private config: IntegrationConfig;

  // Metrics tracking
  private metrics: {
    requestCount: number;
    successCount: number;
    failureCount: number;
    retryCount: number;
    latencies: number[];
    totalCost: number;
    totalTokens: number;
    byModel: Record<string, {
      requests: number;
      cost: number;
      tokens: number;
      savings: number;
    }>;
  };

  constructor(config: IntegrationConfig) {
    this.config = config;

    // Initialize MiniMax client
    this.client = new MiniMaxClient(config);

    // Initialize rate limiting if enabled
    if (config.enableRateLimit && config.rateLimit) {
      this.rateLimitManager = new RateLimitManager(config.rateLimit);
    }

    // Initialize metrics
    this.metrics = {
      requestCount: 0,
      successCount: 0,
      failureCount: 0,
      retryCount: 0,
      latencies: [],
      totalCost: 0,
      totalTokens: 0,
      byModel: {},
    };

    this.log('MiniMax Integration initialized', {
      model: config.model || 'MiniMax-M2.1',
      rateLimitEnabled: !!this.rateLimitManager,
    });
  }

  /**
   * Chat completion (non-streaming)
   *
   * @param messages - Chat messages array
   * @param options - Completion options
   * @param priority - Request priority for rate limiting (default: NORMAL)
   * @returns Request result with content, usage, and metadata
   */
  async chat(
    messages: ChatMessage[],
    options: ChatCompletionOptions = {},
    priority: PriorityLevel = 2 // PriorityLevel.NORMAL
  ): Promise<RequestResult<{ content: string; finishReason: string }>> {
    const startTime = performance.now();
    let attempt = 0;
    let lastError: unknown = null;
    const maxRetries = this.config.retry?.maxRetries || 3;

    while (attempt <= maxRetries) {
      try {
        // Check rate limit
        if (this.rateLimitManager) {
          const limitCheck = await this.rateLimitManager.checkLimit(
            this.estimateTokens(messages),
            priority
          );

          if (!limitCheck.allowed) {
            throw new Error(
              `Rate limit exceeded: ${limitCheck.reason || 'Too many requests'}. ` +
              `Wait ${limitCheck.waitTimeMs ? Math.ceil(limitCheck.waitTimeMs / 1000) : 0}s before retrying.`
            );
          }
        }

        // Make request
        const response = await this.client.chatCompletion(messages, options);

        // Track metrics
        const duration = performance.now() - startTime;
        this.trackSuccess(duration, response.usage, this.client['model']);

        // Record success for rate limiter
        if (this.rateLimitManager) {
          this.rateLimitManager.recordSuccess();
        }

        return {
          data: {
            content: response.content,
            finishReason: response.finishReason,
          },
          usage: response.usage,
          metadata: {
            duration,
            attempts: attempt + 1,
            retried: attempt > 0,
            model: this.client['model'],
          },
          savings: response.savings,
        };

      } catch (error) {
        lastError = error;
        const normalizedError = normalizeError(error);

        // Record failure for rate limiter
        if (this.rateLimitManager) {
          this.rateLimitManager.recordFailure();
        }

        // Check if we should retry
        if (attempt < maxRetries && isRetryable(normalizedError)) {
          attempt++;
          this.metrics.retryCount++;

          const delay = getRetryDelay(
            normalizedError,
            attempt,
            this.config.retry?.baseDelay,
            this.config.retry?.maxDelay
          );

          this.log(`Retrying request (attempt ${attempt}/${maxRetries}) after ${delay}ms`, {
            error: normalizedError.message,
            code: normalizedError.code,
          });

          await this.sleep(delay);
          continue;
        }

        // Not retryable or max retries reached
        const duration = performance.now() - startTime;
        this.trackFailure(duration, normalizedError);

        throw normalizedError;
      }
    }

    // Should never reach here, but TypeScript needs it
    throw lastError;
  }

  /**
   * Chat completion (streaming)
   *
   * @param messages - Chat messages array
   * @param onChunk - Callback for each token chunk
   * @param options - Completion options
   * @param priority - Request priority for rate limiting (default: NORMAL)
   * @returns Request result with full content, usage, and metadata
   */
  async stream(
    messages: ChatMessage[],
    onChunk: (chunk: string) => void,
    options: ChatCompletionOptions = {},
    priority: PriorityLevel = 2 // PriorityLevel.NORMAL
  ): Promise<RequestResult<{ content: string; finishReason: string }>> {
    const startTime = performance.now();
    let attempt = 0;
    let lastError: unknown = null;
    const maxRetries = this.config.retry?.maxRetries || 3;

    while (attempt <= maxRetries) {
      try {
        // Check rate limit
        if (this.rateLimitManager) {
          const limitCheck = await this.rateLimitManager.checkLimit(
            this.estimateTokens(messages),
            priority
          );

          if (!limitCheck.allowed) {
            throw new Error(
              `Rate limit exceeded: ${limitCheck.reason || 'Too many requests'}. ` +
              `Wait ${limitCheck.waitTimeMs ? Math.ceil(limitCheck.waitTimeMs / 1000) : 0}s before retrying.`
            );
          }
        }

        // Make streaming request
        const response = await this.client.chatCompletionStream(
          messages,
          options,
          onChunk
        );

        // Track metrics
        const duration = performance.now() - startTime;
        this.trackSuccess(duration, response.usage, this.client['model']);

        // Record success for rate limiter
        if (this.rateLimitManager) {
          this.rateLimitManager.recordSuccess();
        }

        return {
          data: {
            content: response.content,
            finishReason: response.finishReason,
          },
          usage: response.usage,
          metadata: {
            duration,
            attempts: attempt + 1,
            retried: attempt > 0,
            model: this.client['model'],
          },
          savings: response.savings,
        };

      } catch (error) {
        lastError = error;
        const normalizedError = normalizeError(error);

        // Record failure for rate limiter
        if (this.rateLimitManager) {
          this.rateLimitManager.recordFailure();
        }

        // Check if we should retry
        if (attempt < maxRetries && isRetryable(normalizedError)) {
          attempt++;
          this.metrics.retryCount++;

          const delay = getRetryDelay(
            normalizedError,
            attempt,
            this.config.retry?.baseDelay,
            this.config.retry?.maxDelay
          );

          this.log(`Retrying request (attempt ${attempt}/${maxRetries}) after ${delay}ms`, {
            error: normalizedError.message,
            code: normalizedError.code,
          });

          await this.sleep(delay);
          continue;
        }

        // Not retryable or max retries reached
        const duration = performance.now() - startTime;
        this.trackFailure(duration, normalizedError);

        throw normalizedError;
      }
    }

    // Should never reach here, but TypeScript needs it
    throw lastError;
  }

  /**
   * Get comprehensive integration metrics
   */
  getMetrics(): IntegrationMetrics {
    const latencies = this.metrics.latencies;
    const sortedLatencies = [...latencies].sort((a, b) => a - b);

    return {
      totalRequests: this.metrics.requestCount,
      successfulRequests: this.metrics.successCount,
      failedRequests: this.metrics.failureCount,
      retriedRequests: this.metrics.retryCount,
      averageLatency: latencies.length > 0
        ? latencies.reduce((sum, val) => sum + val, 0) / latencies.length
        : 0,
      p95Latency: sortedLatencies.length > 0
        ? sortedLatencies[Math.floor(sortedLatencies.length * 0.95)] || 0
        : 0,
      p99Latency: sortedLatencies.length > 0
        ? sortedLatencies[Math.floor(sortedLatencies.length * 0.99)] || 0
        : 0,
      totalCost: this.metrics.totalCost,
      totalTokens: this.metrics.totalTokens,
      circuitBreakerState: this.rateLimitManager
        ? this.rateLimitManager.getMetrics().circuitBreaker?.state
        : undefined,
    };
  }

  /**
   * Get cost tracking information
   */
  getCostTracker(): CostInfo {
    let gpt4oCost = 0;
    let totalSavings = 0;

    for (const model in this.metrics.byModel) {
      const data = this.metrics.byModel[model];
      const comparison = calculateSavings(model, data.tokens, data.tokens);
      gpt4oCost += comparison.premiumCost;
      totalSavings += comparison.savings;
    }

    return {
      totalCost: this.metrics.totalCost,
      gpt4oCost,
      totalSavings,
      savingsPercent: gpt4oCost > 0 ? (totalSavings / gpt4oCost) * 100 : 0,
      byModel: Object.fromEntries(
        Object.entries(this.metrics.byModel).map(([model, data]) => [
          model,
          {
            requests: data.requests,
            cost: data.cost,
            savings: data.savings,
          },
        ])
      ),
    };
  }

  /**
   * Reset metrics
   */
  resetMetrics(): void {
    this.metrics = {
      requestCount: 0,
      successCount: 0,
      failureCount: 0,
      retryCount: 0,
      latencies: [],
      totalCost: 0,
      totalTokens: 0,
      byModel: {},
    };
    this.log('Metrics reset');
  }

  /**
   * Reset rate limiter
   */
  resetRateLimiter(): void {
    if (this.rateLimitManager) {
      this.rateLimitManager.reset();
      this.log('Rate limiter reset');
    }
  }

  /**
   * Reset everything (metrics and rate limiter)
   */
  reset(): void {
    this.resetMetrics();
    this.resetRateLimiter();
  }

  // ============================================================================
  // Private Methods
  // ============================================================================

  /**
   * Track successful request
   */
  private trackSuccess(duration: number, usage: UsageMetrics, model: string): void {
    this.metrics.requestCount++;
    this.metrics.successCount++;
    this.metrics.latencies.push(duration);
    this.metrics.totalCost += usage.estimatedCost;
    this.metrics.totalTokens += usage.totalTokens;

    // Track by model
    if (!this.metrics.byModel[model]) {
      this.metrics.byModel[model] = {
        requests: 0,
        cost: 0,
        tokens: 0,
        savings: 0,
      };
    }
    this.metrics.byModel[model].requests++;
    this.metrics.byModel[model].cost += usage.estimatedCost;
    this.metrics.byModel[model].tokens += usage.totalTokens;

    if (usage.estimatedCost > 0 && usage.totalTokens > 0) {
      const savings = calculateSavings(model, usage.totalTokens, 0);
      this.metrics.byModel[model].savings += savings.savings;
    }

    this.log('Request successful', {
      duration: `${duration.toFixed(2)}ms`,
      tokens: usage.totalTokens,
      cost: `$${usage.estimatedCost.toFixed(6)}`,
    });
  }

  /**
   * Track failed request
   */
  private trackFailure(duration: number, error: ReturnType<typeof normalizeError>): void {
    this.metrics.requestCount++;
    this.metrics.failureCount++;
    this.metrics.latencies.push(duration);

    this.log('Request failed', {
      duration: `${duration.toFixed(2)}ms`,
      error: error.message,
      code: error.code,
      category: error.category,
    });
  }

  /**
   * Estimate token count for messages
   */
  private estimateTokens(messages: ChatMessage[]): number {
    let totalChars = 0;
    for (const msg of messages) {
      if (typeof msg.content === 'string') {
        totalChars += msg.content.length;
      } else {
        for (const part of msg.content) {
          if (part.type === 'text') {
            totalChars += part.text.length;
          }
        }
      }
      totalChars += msg.role.length + 10;
    }
    return Math.ceil(totalChars / 4);
  }

  /**
   * Sleep for specified milliseconds
   */
  private sleep(ms: number): Promise<void> {
    return new Promise(resolve => setTimeout(resolve, ms));
  }

  /**
   * Log message (if logging enabled)
   */
  private log(message: string, data?: Record<string, unknown>): void {
    if (this.config.logging?.enableDebug) {
      const logFn = this.config.logging.logFn || console.log;
      logFn(`[MiniMax Integration] ${message}`, data || '');
    }
  }
}

// ============================================================================
// Factory Functions
// ============================================================================

/**
 * Create MiniMax integration with sensible defaults
 *
 * @param apiKey - MiniMax API key
 * @param model - Model to use (default: 'MiniMax-M2.1')
 * @returns Configured MiniMaxIntegration instance
 */
export function createIntegration(
  apiKey: string,
  model: MiniMaxModel = 'MiniMax-M2.1'
): MiniMaxIntegration {
  return new MiniMaxIntegration({
    apiKey,
    model,
    enableRateLimit: true,
    rateLimit: {
      requestsPerMinute: 60,
      tokensPerMinute: 100_000,
      burstCapacity: 10_000,
    },
    retry: {
      maxRetries: 3,
      baseDelay: 1000,
      maxDelay: 30000,
    },
    metrics: {
      enableLatency: true,
      enableRequestCount: true,
      enableCostTracking: true,
    },
  });
}

/**
 * Get singleton integration from environment variables
 *
 * Reads MINIMAX_API_KEY and optionally MINIMAX_MODEL from environment
 *
 * @returns MiniMaxIntegration instance
 * @throws Error if MINIMAX_API_KEY is not set
 */
export function getIntegration(): MiniMaxIntegration {
  const apiKey = process.env.MINIMAX_API_KEY;
  if (!apiKey) {
    throw new Error('MINIMAX_API_KEY environment variable is not set');
  }

  const model = (process.env.MINIMAX_MODEL as MiniMaxModel) || 'MiniMax-M2.1';

  return createIntegration(apiKey, model);
}

// ============================================================================
// Exports
// ============================================================================

export type {
  IntegrationConfig,
  RequestResult,
  IntegrationMetrics,
  CostInfo,
};
