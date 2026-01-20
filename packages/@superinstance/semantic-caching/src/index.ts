/**
 * Semantic Caching with Cloudflare KV
 *
 * High-performance semantic caching system using Cloudflare KV
 * to achieve 90%+ cache hit rates and near-zero LLM costs
 */

export { SemanticCache } from './cache/semantic-cache.js';
export { CacheKeyGenerator } from './core/cache-key-generator.js';
export { CacheInvalidator } from './core/cache-invalidator.js';
export { CacheMonitor } from './monitoring/cache-monitor.js';
export { CloudflareKVAdapter } from './adapters/cloudflare-kv-adapter.js';

// Types and interfaces
export type {
  SemanticCacheConfig,
  CacheOptions,
  CacheMetrics,
  CacheEntry,
  SemanticKey,
  CacheEvent
} from './types/index.js';

// Utilities
export { SemanticSimilarity } from './utils/semantic-similarity.js';
export { CacheCompressor } from './utils/cache-compressor.js';
export { CacheValidator } from './utils/cache-validator.js';

// Constants
export const DEFAULT_CONFIG = {
  namespace: 'default',
  ttl: 3600000, // 1 hour
  maxSize: 1000,
  enableSemanticCaching: true,
  enableCompression: true,
  semanticThreshold: 0.8,
  maxSemanticKeys: 100,
  enableMetrics: true,
  enableLogging: true,
  logLevel: 'info' as const,
  enableTimeBasedInvalidation: true,
  enableSizeBasedInvalidation: true,
  enableSemanticInvalidation: true,
  compressionLevel: 6
};

// Quick start factory function
export function createSemanticCache(config: Partial<SemanticCacheConfig> = {}) {
  const finalConfig = { ...DEFAULT_CONFIG, ...config };
  return new SemanticCache(finalConfig);
}

// Pre-configured cache for AI responses
export function createAICache(namespace: string = 'ai-responses') {
  return createSemanticCache({
    namespace,
    ttl: 7200000, // 2 hours
    enableSemanticCaching: true,
    semanticThreshold: 0.7, // Lower threshold for more AI cache hits
    enableCompression: true,
    enableMetrics: true
  });
}

// Pre-configured cache for educational content
export function createEducationalCache(namespace: string = 'educational-content') {
  return createSemanticCache({
    namespace,
    ttl: 14400000, // 4 hours
    enableSemanticCaching: true,
    semanticThreshold: 0.75,
    enableCompression: true,
    tags: ['education', 'learning']
  });
}

// Pre-configured cache for simulation data
export function createSimulationCache(namespace: string = 'simulation-data') {
  return createSemanticCache({
    namespace,
    ttl: 1800000, // 30 minutes
    enableSemanticCaching: true,
    semanticThreshold: 0.85,
    enableCompression: true,
    maxSize: 5000000 // 5MB
  });
}

// Batch operations utility
export class CacheBatch {
  private cache: SemanticCache;
  private operations: Array<{
    key: string;
    factory: () => Promise<any>;
    options?: CacheOptions;
  }> = [];

  constructor(cache: SemanticCache) {
    this.cache = cache;
  }

  add(key: string, factory: () => Promise<any>, options?: CacheOptions): CacheBatch {
    this.operations.push({ key, factory, options });
    return this;
  }

  async execute(): Promise<Array<{ key: string; data: any; cached: boolean }>> {
    const results: Array<{ key: string; data: any; cached: boolean }> = [];

    for (const operation of this.operations) {
      const result = await this.cache.getOrSet(
        operation.key,
        operation.factory,
        operation.options
      );
      results.push({
        key: operation.key,
        data: result.data,
        cached: result.cached
      });
    }

    return results;
  }
}

// Cache decorator for automatic caching
export function cached(options: CacheOptions & { key?: string } = {}) {
  return function (target: any, propertyName: string, descriptor: PropertyDescriptor) {
    const originalMethod = descriptor.value;

    descriptor.value = async function (...args: any[]) {
      const cache = SemanticCache.getInstance();
      const cacheKey = options.key || `${target.constructor.name}.${propertyName}.${JSON.stringify(args)}`;

      return await cache.getOrSet(cacheKey, async () => {
        return await originalMethod.apply(this, args);
      }, options);
    };

    return descriptor;
  };
}

// Cache manager for managing multiple caches
export class CacheManager {
  private caches: Map<string, SemanticCache> = new Map();
  private defaultCache: SemanticCache;

  constructor(defaultConfig: Partial<SemanticCacheConfig> = {}) {
    this.defaultCache = createSemanticCache(defaultConfig);
  }

  getCache(namespace: string): SemanticCache {
    let cache = this.caches.get(namespace);
    if (!cache) {
      cache = createSemanticCache({ namespace, ...this.defaultCache.getConfig() });
      this.caches.set(namespace, cache);
    }
    return cache;
  }

  getDefaultCache(): SemanticCache {
    return this.defaultCache;
  }

  getAllCaches(): Map<string, SemanticCache> {
    return new Map(this.caches);
  }

  async shutdown(): Promise<void> {
    const shutdownPromises = Array.from(this.caches.values()).map(cache => cache.destroy());
    await Promise.all(shutdownPromises);
    this.caches.clear();
  }
}

// Default export
export default {
  SemanticCache,
  CacheKeyGenerator,
  CacheInvalidator,
  CacheMonitor,
  CloudflareKVAdapter,
  SemanticSimilarity,
  CacheCompressor,
  CacheValidator,
  createSemanticCache,
  createAICache,
  createEducationalCache,
  createSimulationCache,
  CacheBatch,
  cached,
  CacheManager,
  DEFAULT_CONFIG
};

// Global cache instance for convenience
declare global {
  var __semanticCacheInstance: SemanticCache | undefined;
}

if (typeof global !== 'undefined') {
  global.__semanticCacheInstance = undefined;
}

// Get or create global cache instance
export function getGlobalCache(): SemanticCache {
  if (!global.__semanticCacheInstance) {
    global.__semanticCacheInstance = createSemanticCache();
  }
  return global.__semanticCacheInstance;
}