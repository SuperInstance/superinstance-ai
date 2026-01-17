/**
 * Configuration Types for MiniMax Integration
 *
 * Complete configuration for MiniMax API integration
 * Includes rate limiting, caching, streaming, and monitoring
 *
 * @see /docs/research/minimax/ROUND_6_MINIMAX_SYNTHESIS.md
 * @priority P0 - Required for production deployment
 */

// ============================================================================
// Core Configuration
// ============================================================================

/**
 * Main MiniMax configuration
 */
export interface MiniMaxConfig {
  /** API key (required) */
  apiKey: string;

  /** Base URL (optional, defaults to MiniMax API) */
  baseURL?: string;

  /** Model selection (defaults to MiniMax-M2.1) */
  model?: MiniMaxModel;

  /** Request timeout in milliseconds (default: 60000) */
  timeout?: number;

  /** Enable rate limiting (default: true) */
  enableRateLimit?: boolean;

  /** Enable semantic caching (default: true) */
  enableCache?: boolean;

  /** Enable metrics collection (default: true) */
  enableMetrics?: boolean;
}

/**
 * Supported AI models across all providers
 * Includes MiniMax, z.ai GLM, and OpenAI models
 */
export type MiniMaxModel =
  // MiniMax models
  | 'MiniMax-M2.1'
  | 'MiniMax-VL-01'
  | 'MiniMax-Speech-2.6'
  // z.ai GLM models
  | 'glm-4'
  | 'glm-4-plus'
  | 'glm-4v-plus'
  | 'glm-4-flash'
  | 'glm-4-air'
  // OpenAI models
  | 'gpt-4o'
  | 'gpt-4o-mini'
  | 'gpt-4-turbo'
  | 'gpt-4'
  | 'gpt-3.5-turbo'
  | 'o1-preview'
  | 'o1-mini';

/**
 * Model information
 */
export interface ModelInfo {
  name: MiniMaxModel;
  contextWindow: number;
  maxTokens: number;
  supportsStreaming: boolean;
  supportsVision: boolean;
  supportsSpeech: boolean;
  pricing: ModelPricing;
}

/**
 * Model pricing information
 */
export interface ModelPricing {
  inputCostPerMillion: number;
  outputCostPerMillion: number;
  currency: 'USD';
}

// ============================================================================
// Rate Limiting Configuration
// ============================================================================

/**
 * Rate limit configuration
 */
export interface RateLimitConfig {
  /** Maximum requests per minute (default: 60) */
  requestsPerMinute?: number;

  /** Maximum tokens per minute (default: 100000) */
  tokensPerMinute?: number;

  /** Rate limit strategy */
  strategy?: 'token-bucket' | 'sliding-window' | 'fixed-window';

  /** Enable adaptive rate limiting (default: true) */
  enableAdaptive?: boolean;

  /** Backoff multiplier when rate limited (default: 2) */
  backoffMultiplier?: number;

  /** Maximum backoff time in milliseconds (default: 60000) */
  maxBackoffMs?: number;
}

/**
 * Rate limit information
 */
export interface RateLimitInfo {
  requestsRemaining: number;
  tokensRemaining: number;
  resetTime: number;
  isAdaptiveMode: boolean;
  currentLimit: number;
}

// ============================================================================
// Retry Configuration
// ============================================================================

/**
 * Retry configuration
 */
export interface RetryConfig {
  /** Maximum number of retries (default: 3) */
  maxRetries?: number;

  /** Initial retry delay in milliseconds (default: 1000) */
  initialDelayMs?: number;

  /** Retry backoff multiplier (default: 2) */
  backoffMultiplier?: number;

  /** Maximum retry delay in milliseconds (default: 30000) */
  maxDelayMs?: number;

  /** HTTP status codes to retry */
  retryableStatusCodes?: number[];

  /** Error types to retry */
  retryableErrors?: string[];

  /** Enable jitter to prevent thundering herd (default: true) */
  enableJitter?: boolean;
}

/**
 * Retry information
 */
export interface RetryInfo {
  attempt: number;
  maxRetries: number;
  delayMs: number;
  canRetry: boolean;
}

// ============================================================================
// Cache Configuration
// ============================================================================

/**
 * Cache configuration
 */
export interface CacheConfig {
  /** Enable in-memory cache (default: true) */
  enableMemory?: boolean;

  /** Enable semantic cache with Vectorize (default: true) */
  enableVectorize?: boolean;

  /** Cache TTL in milliseconds (default: 3600000 = 1 hour) */
  ttlMs?: number;

  /** Maximum cache size in MB (default: 100) */
  maxSizeMb?: number;

  /** Similarity threshold for semantic cache (0-1, default: 0.85) */
  similarityThreshold?: number;

  /** Maximum number of cached entries (default: 10000) */
  maxEntries?: number;
}

/**
 * Cached response
 */
export interface CachedResponse {
  response: string;
  timestamp: number;
  ttl: number;
  similarity?: number;
  costSaved?: number;
}

// ============================================================================
// Streaming Configuration
// ============================================================================

/**
 * Streaming configuration
 */
export interface StreamingConfig {
  /** Enable streaming (default: true) */
  enabled?: boolean;

  /** Buffer strategy (default: 'balanced') */
  bufferStrategy?: 'immediate' | 'balanced' | 'smooth';

  /** Flush interval in milliseconds (default: 50) */
  flushIntervalMs?: number;

  /** Maximum buffer size in characters (default: 1000) */
  maxBufferSize?: number;

  /** Enable graceful interruption (default: true) */
  enableInterruption?: boolean;

  /** Interruption grace period in milliseconds (default: 100) */
  interruptionGraceMs?: number;
}

// ============================================================================
// Monitoring Configuration
// ============================================================================

/**
 * Monitoring configuration
 */
export interface MonitoringConfig {
  /** Enable metrics collection (default: true) */
  enableMetrics?: boolean;

  /** Enable distributed tracing (default: true) */
  enableTracing?: boolean;

  /** Enable logging (default: true) */
  enableLogging?: boolean;

  /** Metrics export interval in milliseconds (default: 60000) */
  exportIntervalMs?: number;

  /** Log level (default: 'info') */
  logLevel?: 'debug' | 'info' | 'warn' | 'error';
}

/**
 * Performance configuration
 */
export interface PerformanceConfig {
  /** Alert on P95 latency threshold (ms) */
  p95LatencyThresholdMs?: number;

  /** Alert on P99 latency threshold (ms) */
  p99LatencyThresholdMs?: number;

  /** Alert on error rate threshold (0-1) */
  errorRateThreshold?: number;

  /** Alert on cache hit rate below threshold (0-1) */
  cacheHitRateThreshold?: number;
}

// ============================================================================
// Cost Tracking Configuration
// ============================================================================

/**
 * Cost tracking configuration
 */
export interface CostTrackingConfig {
  /** Enable cost tracking (default: true) */
  enabled?: boolean;

  /** Daily cost budget (default: 100) */
  dailyBudget?: number;

  /** Alert when budget exceeds threshold (0-1, default: 0.8) */
  budgetAlertThreshold?: number;

  /** Currency (default: 'USD') */
  currency?: 'USD' | 'EUR' | 'CNY';
}

// ============================================================================
// Validation
// ============================================================================

/**
 * Validate MiniMax configuration
 */
export function validateConfig(config: MiniMaxConfig): {
  valid: boolean;
  errors: string[];
  warnings: string[];
} {
  const errors: string[] = [];
  const warnings: string[] = [];

  if (!config.apiKey) {
    errors.push('API key is required');
  }

  if (config.apiKey && config.apiKey.length < 10) {
    errors.push('API key appears invalid (too short)');
  }

  if (config.model && !['MiniMax-M2.1', 'MiniMax-VL-01', 'MiniMax-Speech-2.6',
                          'glm-4', 'glm-4-plus', 'glm-4v-plus', 'glm-4-flash', 'glm-4-air'].includes(config.model)) {
    errors.push(`Unknown model: ${config.model}`);
  }

  if (config.timeout && (config.timeout < 1000 || config.timeout > 300000)) {
    warnings.push('Timeout should be between 1000ms and 300000ms');
  }

  return {
    valid: errors.length === 0,
    errors,
    warnings,
  };
}

/**
 * Get default configuration
 */
export function getDefaultConfig(): Required<MiniMaxConfig> {
  return {
    apiKey: '',
    baseURL: 'https://api.minimax.chat/v1',
    model: 'MiniMax-M2.1',
    timeout: 60000,
    enableRateLimit: true,
    enableCache: true,
    enableMetrics: true,
  };
}

/**
 * Merge user config with defaults
 */
export function mergeConfig(
  userConfig: MiniMaxConfig,
  defaults: Required<MiniMaxConfig> = getDefaultConfig()
): Required<MiniMaxConfig> {
  return {
    apiKey: userConfig.apiKey || defaults.apiKey,
    baseURL: userConfig.baseURL || defaults.baseURL,
    model: userConfig.model || defaults.model,
    timeout: userConfig.timeout || defaults.timeout,
    enableRateLimit: userConfig.enableRateLimit !== undefined ? userConfig.enableRateLimit : defaults.enableRateLimit,
    enableCache: userConfig.enableCache !== undefined ? userConfig.enableCache : defaults.enableCache,
    enableMetrics: userConfig.enableMetrics !== undefined ? userConfig.enableMetrics : defaults.enableMetrics,
  };
}

// ============================================================================
// Model Capabilities
// ============================================================================

/**
 * Model capability matrix
 */
export const MODEL_CAPABILITIES: Record<MiniMaxModel, ModelInfo> = {
  'MiniMax-M2.1': {
    name: 'MiniMax-M2.1',
    contextWindow: 245000,
    maxTokens: 8192,
    supportsStreaming: true,
    supportsVision: false,
    supportsSpeech: false,
    pricing: {
      inputCostPerMillion: 0.30,
      outputCostPerMillion: 1.20,
      currency: 'USD',
    },
  },
  'MiniMax-VL-01': {
    name: 'MiniMax-VL-01',
    contextWindow: 32000,
    maxTokens: 4096,
    supportsStreaming: true,
    supportsVision: true,
    supportsSpeech: false,
    pricing: {
      inputCostPerMillion: 0.30,
      outputCostPerMillion: 1.20,
      currency: 'USD',
    },
  },
  'MiniMax-Speech-2.6': {
    name: 'MiniMax-Speech-2.6',
    contextWindow: 8000,
    maxTokens: 4096,
    supportsStreaming: true,
    supportsVision: false,
    supportsSpeech: true,
    pricing: {
      inputCostPerMillion: 0.10,
      outputCostPerMillion: 0.10,
      currency: 'USD',
    },
  },
  // z.ai GLM models
  'glm-4': {
    name: 'GLM-4',
    contextWindow: 128000,
    maxTokens: 8192,
    supportsStreaming: true,
    supportsVision: false,
    supportsSpeech: false,
    pricing: {
      inputCostPerMillion: 0.50,
      outputCostPerMillion: 0.50,
      currency: 'USD',
    },
  },
  'glm-4-plus': {
    name: 'GLM-4 Plus',
    contextWindow: 128000,
    maxTokens: 8192,
    supportsStreaming: true,
    supportsVision: false,
    supportsSpeech: false,
    pricing: {
      inputCostPerMillion: 3.34,
      outputCostPerMillion: 3.34,
      currency: 'USD',
    },
  },
  'glm-4v-plus': {
    name: 'GLM-4V Plus',
    contextWindow: 32000,
    maxTokens: 4096,
    supportsStreaming: true,
    supportsVision: true,
    supportsSpeech: false,
    pricing: {
      inputCostPerMillion: 1.20,
      outputCostPerMillion: 1.20,
      currency: 'USD',
    },
  },
  'glm-4-flash': {
    name: 'GLM-4 Flash',
    contextWindow: 128000,
    maxTokens: 8192,
    supportsStreaming: true,
    supportsVision: false,
    supportsSpeech: false,
    pricing: {
      inputCostPerMillion: 0.00,
      outputCostPerMillion: 0.00,
      currency: 'USD',
    },
  },
  'glm-4-air': {
    name: 'GLM-4 Air',
    contextWindow: 128000,
    maxTokens: 8192,
    supportsStreaming: true,
    supportsVision: false,
    supportsSpeech: false,
    pricing: {
      inputCostPerMillion: 0.28,
      outputCostPerMillion: 0.28,
      currency: 'USD',
    },
  },
};
