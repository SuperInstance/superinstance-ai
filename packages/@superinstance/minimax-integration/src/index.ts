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
 * - 245K token context window (M2.1)
 *
 * @see docs/research/minimax/ROUND_6_MINIMAX_SYNTHESIS.md
 * @priority P0 - Immediate implementation
 */

// Main client
export {
  MiniMaxClient,
  createMiniMaxClient,
  getMiniMaxClient,
} from './minimax-client';

// Types
export type {
  MiniMaxConfig,
  ChatMessage,
  ChatCompletionOptions,
  UsageMetrics,
} from './minimax-client';

// Pricing and utilities
export {
  MINIMAX_PRICING,
  PREMIUM_MODEL_PRICING,
  calculateSavings,
} from './minimax-client';

// Re-export OpenAI for convenience
export { OpenAI } from 'openai';
