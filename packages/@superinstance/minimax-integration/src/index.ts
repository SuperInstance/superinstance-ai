/**
 * @superinstance/minimax-integration
 *
 * MiniMax AI integration for SuperInstance.AI
 *
 * Features:
 * - 92% cost savings vs GPT-4o/Claude 3.5
 * - OpenAI-compatible API
 * - Streaming support
 * - Cost tracking and savings calculation
 * - Rate limiting with <1ms overhead
 * - 245K token context window (M2.1)
 *
 * @see docs/research/minimax/ROUND_6_MINIMAX_SYNTHESIS.md
 * @priority P0 - PLAYABLE VERSION
 */

// Main client
export {
  MiniMaxClient,
  createMiniMaxClient,
  getMiniMaxClient,
} from './minimax-client';

// Types - Core (re-export from minimax-client for backwards compatibility)
export type {
  MiniMaxConfig,
  ChatMessage,
  ChatCompletionOptions as ChatCompletionRequest,
} from './minimax-client';

// Types - Extended (NEW for playable version)
export {
  // Types from api-types
  ChatMessageRole,
  MessageContent,
  MessageContentPart,
  ChatCompletionResponse,
  CompletionChoice as ChatCompletionChoice,
  UsageMetrics,
  MiniMaxAPIError,
  MiniMaxError,
} from './types/api-types';

export {
  // Types from config-types
  MiniMaxModel,
  ModelInfo,
  MODEL_CAPABILITIES,
} from './types/config-types';

// Rate limiting (NEW for playable version)
export {
  // Rate limiting types
  PriorityLevel as Priority,
  CircuitBreakerConfig,
  RequestMetadata,
  RateLimitMetrics,
  RateLimitConfig,
} from './rate-limit/types';

export {
  // Rate limiting classes
  TokenBucket,
  RateLimitManager,
} from './rate-limit/TokenBucket';

// Error handling (NEW for playable version)
export * from './error';

// Integration facade (NEW for playable version)
export {
  MiniMaxIntegration,
  createIntegration,
  getIntegration,
} from './integration';

export type {
  IntegrationConfig,
  RequestResult,
  IntegrationMetrics,
  CostInfo,
} from './integration';

// Pricing and utilities
export {
  MINIMAX_PRICING,
  PREMIUM_MODEL_PRICING,
  calculateSavings,
} from './minimax-client';

// Re-export OpenAI for convenience
export { OpenAI } from 'openai';

// OpenAI Provider (default provider)
export {
  OpenAIClient,
  createOpenAIClient,
  getDefaultOpenAIModel,
  getOpenAIModels,
  getOpenAIModelInfo,
  OPENAI_MODEL_CAPABILITIES,
} from './providers/openai-provider';

export type {
  OpenAIConfig,
  OpenAIModel,
  OpenAIModelInfo,
} from './providers/openai-provider';

// Z.AI Provider (alternative to MiniMax)
export {
  ZAIClient,
  createZAIClient,
  getZAIClient,
  calculateZAISavings,
  ZAI_MODEL_CAPABILITIES,
  ZAI_CONFIG,
} from './providers/zai-provider';

export type {
  ZAIConfig,
  ZAIModel,
  ZAIModelInfo,
} from './providers/zai-provider';

// JWT token generation for Zhipu AI authentication
export {
  parseZhipuAPIKey,
  generateZhipuToken,
  isTokenExpired,
  ZhipuTokenManager,
} from './jwt';
