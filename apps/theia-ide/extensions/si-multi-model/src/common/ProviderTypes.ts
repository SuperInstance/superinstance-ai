/**
 * ProviderTypes - Type definitions and interfaces for the Multi-Model Router
 *
 * This file defines the core types used throughout the si-multi-model extension
 * for configuring and managing AI provider routing, fallback chains, and monitoring.
 */

/**
 * Supported AI provider identifiers
 */
export enum ProviderId {
  OPENAI = 'openai',
  ANTHROPIC = 'anthropic',
  ZHIPU = 'zhipu',
  DEEPSEEK = 'deepseek',
  GROQ = 'groq',
  CLOUDFLARE = 'cloudflare',
  OLLAMA = 'ollama',
  MANUS = 'manus',
}

/**
 * Provider health status indicators
 */
export type ProviderHealthStatus = 'healthy' | 'degraded' | 'down' | 'unknown';

/**
 * Model capability categories
 */
export enum ModelCapability {
  CHAT = 'chat',
  COMPLETION = 'completion',
  EMBEDDING = 'embedding',
  CODE = 'code',
  REASONING = 'reasoning',
  VISION = 'vision',
  FUNCTION_CALLING = 'function_calling',
}

/**
 * Pricing tier classification
 */
export enum PricingTier {
  PREMIUM = 'premium',      // $10+ per million tokens
  STANDARD = 'standard',    // $1-$10 per million tokens
  BUDGET = 'budget',        // $0.10-$1 per million tokens
  FREE = 'free',            // Free tier available
  LOCAL = 'local',          // Local inference, no API cost
}

/**
 * Individual model configuration
 */
export interface ModelConfig {
  id: string;
  name: string;
  displayName: string;
  providerId: ProviderId;
  capabilities: ModelCapability[];
  contextWindow: number;
  maxTokens: number;
  inputCostPerMillion: number;
  outputCostPerMillion: number;
  supportsStreaming: boolean;
  supportsFunctionCalling: boolean;
  available: boolean;
}

/**
 * Provider configuration
 */
export interface ProviderConfig {
  id: ProviderId;
  name: string;
  displayName: string;
  description: string;
  enabled: boolean;
  apiKey?: string;
  apiEndpoint?: string;
  models: ModelConfig[];
  priority: number;
  costPerToken: {
    input: number;
    output: number;
  };
  avgLatency: number;
  healthStatus: ProviderHealthStatus;
  lastHealthCheck?: Date;
  pricingTier: PricingTier;
  rateLimit?: {
    requestsPerMinute: number;
    tokensPerMinute: number;
  };
  region?: string;
  customConfig?: Record<string, unknown>;
}

/**
 * Fallback condition types
 */
export enum FallbackConditionType {
  ERROR = 'error',
  TIMEOUT = 'timeout',
  RATE_LIMIT = 'rate_limit',
  RETRY_COUNT = 'retry_count',
  COST_THRESHOLD = 'cost_threshold',
  LATENCY_THRESHOLD = 'latency_threshold',
  CONTENT_FILTER = 'content_filter',
}

/**
 * Fallback condition for triggering provider fallback
 */
export interface FallbackCondition {
  type: FallbackConditionType;
  threshold?: number;
  errorMessage?: string;
  enabled: boolean;
}

/**
 * Fallback chain configuration
 */
export interface FallbackChain {
  id: string;
  name: string;
  description: string;
  primaryProvider: ProviderId;
  fallbackProviders: ProviderId[];
  conditions: FallbackCondition[];
  maxRetries: number;
  retryDelay: number;
  enabled: boolean;
}

/**
 * Request statistics for a provider
 */
export interface ProviderStats {
  providerId: ProviderId;
  totalRequests: number;
  successfulRequests: number;
  failedRequests: number;
  totalTokens: {
    input: number;
    output: number;
  };
  totalCost: number;
  avgLatency: number;
  minLatency: number;
  maxLatency: number;
  p50Latency: number;
  p95Latency: number;
  p99Latency: number;
  lastRequestTime?: Date;
}

/**
 * Usage statistics summary
 */
export interface UsageStats {
  period: 'hour' | 'day' | 'week' | 'month' | 'all';
  startDate: Date;
  endDate: Date;
  totalRequests: number;
  totalTokens: {
    input: number;
    output: number;
    total: number;
  };
  totalCost: number;
  providerBreakdown: ProviderStats[];
  topModels: {
    modelId: string;
    requests: number;
    tokens: number;
    cost: number;
  }[];
  costOverTime: {
    timestamp: Date;
    cost: number;
    tokens: number;
  }[];
}

/**
 * Latency measurement data point
 */
export interface LatencyDataPoint {
  timestamp: Date;
  providerId: ProviderId;
  modelId: string;
  latency: number;
  success: boolean;
  errorType?: string;
}

/**
 * Model test request
 */
export interface ModelTestRequest {
  providerId: ProviderId;
  modelId: string;
  prompt: string;
  maxTokens?: number;
  temperature?: number;
  stream?: boolean;
}

/**
 * Model test response
 */
export interface ModelTestResponse {
  providerId: ProviderId;
  modelId: string;
  success: boolean;
  latency: number;
  tokens: {
    input: number;
    output: number;
    total: number;
  };
  cost: number;
  response?: string;
  error?: string;
}

/**
 * Provider health check result
 */
export interface HealthCheckResult {
  providerId: ProviderId;
  status: ProviderHealthStatus;
  timestamp: Date;
  latency: number;
  error?: string;
  details?: {
    apiKeyValid: boolean;
    endpointReachable: boolean;
    modelsAvailable: string[];
    rateLimitRemaining?: number;
  };
}

/**
 * Multi-model router configuration
 */
export interface RouterConfig {
  defaultProvider: ProviderId;
  fallbackChains: FallbackChain[];
  providers: Record<ProviderId, ProviderConfig>;
  globalSettings: {
    maxRetries: number;
    retryDelay: number;
    timeout: number;
    enableCostOptimization: boolean;
    costAlertThreshold: number;
    enableLatencyTracking: boolean;
    enableHealthChecks: boolean;
    healthCheckInterval: number;
  };
}

/**
 * Cost comparison data
 */
export interface CostComparisonData {
  modelId: string;
  modelName: string;
  providerId: ProviderId;
  providerName: string;
  inputCostPerMillion: number;
  outputCostPerMillion: number;
  estimatedCostPer1KTokens: number;
  avgLatency: number;
  reliability: number;
}

/**
 * API key storage information (encrypted)
 */
export interface ApiKeyInfo {
  providerId: ProviderId;
  keyLast4?: string;
  keyName?: string;
  hasKey: boolean;
  expiresAt?: Date;
  createdAt: Date;
  lastValidated?: Date;
  validationStatus: 'valid' | 'invalid' | 'expired' | 'unknown';
}

/**
 * Routing decision result
 */
export interface RoutingDecision {
  selectedProvider: ProviderId;
  selectedModel: string;
  reason: string;
  estimatedCost: number;
  estimatedLatency: number;
  fallbackChain: string[];
}

/**
 * Provider capability matrix entry
 */
export interface ProviderCapability {
  providerId: ProviderId;
  capability: ModelCapability;
  supported: boolean;
  notes?: string;
}

/**
 * Alert types for the multi-model system
 */
export enum AlertType {
  HIGH_COST = 'high_cost',
  HIGH_LATENCY = 'high_latency',
  PROVIDER_DOWN = 'provider_down',
  API_KEY_EXPIRED = 'api_key_expired',
  RATE_LIMIT_APPROACHING = 'rate_limit_approaching',
  QUOTA_EXCEEDED = 'quota_exceeded',
}

/**
 * System alert
 */
export interface SystemAlert {
  id: string;
  type: AlertType;
  severity: 'info' | 'warning' | 'error' | 'critical';
  providerId?: ProviderId;
  message: string;
  timestamp: Date;
  acknowledged: boolean;
  dismissed: boolean;
  actionRequired: boolean;
}

/**
 * Export/Import format for configuration
 */
export interface ConfigExport {
  version: string;
  exportDate: Date;
  config: Omit<RouterConfig, 'providers'> & {
    providers: Record<ProviderId, Omit<ProviderConfig, 'apiKey'>>;
  };
}

/**
 * Provider usage quota information
 */
export interface UsageQuota {
  providerId: ProviderId;
  quotaType: 'daily' | 'monthly' | 'total';
  current: number;
  limit: number;
  resetDate?: Date;
  usagePercentage: number;
}
