/**
 * @superinstance/semantic-cache
 *
 * Semantic caching for AI responses with 73% additional cost reduction
 *
 * Features:
 * - Cloudflare Vectorize integration for production
 * - Configurable similarity thresholds
 * - Automatic cache warming and expiration
 * - Cost tracking and savings metrics
 * - <50ms global latency with edge deployment
 *
 * Research: docs/research/minimax/ROUND_6_MINIMAX_SYNTHESIS.md
 * Priority: P0 - Immediate implementation
 * Expected ROI: 73% cache hit rate = 73% additional cost savings
 */

// Main cache implementations
export {
  SemanticCache,
  VectorizeSemanticCache,
  createSemanticCache,
  createSemanticCacheWithConfig,
  createVectorizeCache,
} from './semantic-cache';

// Types
export type {
  CacheConfig,
  CachedResponse,
  CacheResult,
  CacheMetrics,
} from './semantic-cache';
