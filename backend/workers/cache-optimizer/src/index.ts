/**
 * Cache Optimizer - Main Export
 *
 * Advanced KV cache optimization library for Cloudflare Workers
 */

// ============================================================================
// Cache Manager
// ============================================================================

export {
  CacheManager,
  createSessionCache,
  createThresholdsCache,
  createMemoryCache,
  createRateLimitCache,
} from './cache-manager';

export type {
  CacheEntry,
  CacheResult,
  CacheMetrics,
  CacheOptions,
  CacheKeyDesign,
  WarmStrategy,
} from './cache-manager';

// ============================================================================
// Cache Invalidation
// ============================================================================

export {
  InvalidationOrchestrator,
  getInvalidationOrchestrator,
  sessionInvalidationStrategy,
  thresholdsInvalidationStrategy,
  memoryInvalidationStrategy,
} from './cache-invalidation';

export type {
  InvalidationEvent,
  InvalidationStrategy,
  CacheTag,
  KeyDependency,
} from './cache-invalidation';

// ============================================================================
// Re-exports for convenience
// ============================================================================

export { default as TagCache } from './cache-invalidation';
export { default as DependencyGraph } from './cache-invalidation';
export { default as VersionTracker } from './cache-invalidation';
export { default as PredictivePreloader } from './cache-invalidation';

// ============================================================================
// Metrics
// ============================================================================

export {
  CacheMetricsAggregator,
  getCacheMetricsAggregator,
  handleMetricsRequest,
} from './cache-metrics';

export type {
  AggregatedCacheMetrics,
  WorkerCacheMetrics,
  CacheSummary,
  CacheAlert,
} from './cache-metrics';
