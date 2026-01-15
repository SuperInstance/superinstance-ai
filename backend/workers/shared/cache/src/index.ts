/**
 * SuperInstance.AI - Multi-Level Cache System
 *
 * Enterprise-grade caching with:
 * - L1: In-memory cache (fastest)
 * - L2: Cloudflare KV (distributed)
 * - L3: D1 Database (persistent)
 * - Automatic cache hierarchy management
 * - TTL support and cache invalidation
 * - Performance monitoring and metrics
 */

import { Context } from '../../gateway/src/router';

export interface CacheConfig {
  // TTL configurations (in seconds)
  defaultTTL: number;
  l1TTL: number;
  l2TTL: number;
  l3TTL: number;

  // Size limits
  l1MaxSize: number;
  l2MaxSize: number;
  l3MaxSize: number;

  // Performance settings
  enableCompression: boolean;
  enableMetrics: boolean;
  enableCacheWarmer: boolean;
}

export interface CacheEntry<T = unknown> {
  key: string;
  value: T;
  timestamp: number;
  ttl: number;
  accessCount: number;
  size: number;
  compressed?: boolean;
}

export interface CacheMetrics {
  hits: number;
  misses: number;
  evictions: number;
  compressionRatio: number;
  avgResponseTime: number;
  memoryUsage: number;
}

export interface CacheStats {
  totalKeys: number;
  totalSize: number;
  hitRate: number;
  evictionRate: number;
  topKeys: Array<{
    key: string;
    hits: number;
    size: number;
  }>;
}

/**
 * Multi-Level Cache Manager
 * Implements hierarchical caching with automatic fallback
 */
export class CacheManager {
  private config: Required<CacheConfig>;
  private l1Cache = new Map<string, CacheEntry>();
  private l1Keys = new Set<string>(); // Track LRU order separately
  private l2Cache: KVNamespace;
  private l3Cache: D1Database;
  private metrics = new Map<string, CacheMetrics>();
  private stats = new Map<string, CacheStats>();

  constructor(
    config: Partial<CacheConfig> = {},
    l2Cache?: KVNamespace,
    l3Cache?: D1Database
  ) {
    this.config = {
      defaultTTL: 300, // 5 minutes
      l1TTL: 60, // 1 minute
      l2TTL: 3600, // 1 hour
      l3TTL: 86400, // 24 hours
      l1MaxSize: 100 * 1024 * 1024, // 100MB
      l2MaxSize: 1024 * 1024 * 1024, // 1GB
      l3MaxSize: 10 * 1024 * 1024 * 1024, // 10GB
      enableCompression: true,
      enableMetrics: true,
      enableCacheWarmer: true,
      ...config
    };

    this.l2Cache = l2Cache || (globalThis as any).KV_CACHE;
    this.l3Cache = l3Cache || (globalThis as any).D1_CACHE;
  }

  /**
   * Get value from cache (L1 → L2 → L3 → fetch)
   */
  async get<T>(
    key: string,
    fetch: () => Promise<T>,
    options: {
      ttl?: number;
      forceLevel?: 1 | 2 | 3;
      skipCache?: boolean;
    } = {}
  ): Promise<T> {
    const startTime = Date.now();
    const { ttl = this.config.defaultTTL, forceLevel, skipCache = false } = options;

    try {
      // Check L1 cache first
      if (!skipCache && !forceLevel) {
        const l1Result = await this.getL1<T>(key);
        if (l1Result) {
          this.recordMetric(key, 'hit', 'L1');
          return l1Result;
        }
      }

      // Check L2 cache
      if (!skipCache && !forceLevel) {
        const l2Result = await this.getL2<T>(key);
        if (l2Result) {
          // Promote to L1
          await this.setL1(key, l2Result, Math.min(ttl, this.config.l1TTL));
          this.recordMetric(key, 'hit', 'L2');
          return l2Result;
        }
      }

      // Check L3 cache
      if (!skipCache && !forceLevel) {
        const l3Result = await this.getL3<T>(key);
        if (l3Result) {
          // Promote to L2 and L1
          await this.setL2(key, l3Result, Math.min(ttl, this.config.l2TTL));
          await this.setL1(key, l3Result, Math.min(ttl, this.config.l1TTL));
          this.recordMetric(key, 'hit', 'L3');
          return l3Result;
        }
      }

      // Cache miss - fetch from source
      const value = await fetch();

      // Store in all levels based on TTL
      await this.set(key, value, ttl);

      this.recordMetric(key, 'miss');
      return value;
    } catch (error) {
      this.recordMetric(key, 'error');
      throw error;
    } finally {
      this.recordResponseTime(key, Date.now() - startTime);
    }
  }

  /**
   * Set value in cache (L1 → L2 → L3)
   */
  async set(
    key: string,
    value: unknown,
    ttl?: number
  ): Promise<void> {
    const effectiveTTL = ttl || this.config.defaultTTL;

    try {
      // Always set in L1
      await this.setL1(key, value, Math.min(effectiveTTL, this.config.l1TTL));

      // Set in L2 if TTL > L1 TTL
      if (effectiveTTL > this.config.l1TTL) {
        await this.setL2(key, value, Math.min(effectiveTTL, this.config.l2TTL));
      }

      // Set in L3 if TTL > L2 TTL
      if (effectiveTTL > this.config.l2TTL) {
        await this.setL3(key, value, Math.min(effectiveTTL, this.config.l3TTL));
      }
    } catch (error) {
      console.error(`Cache set error for key ${key}:`, error);
      // Don't throw - cache failures shouldn't break the application
    }
  }

  /**
   * Delete from all cache levels
   */
  async delete(key: string): Promise<void> {
    try {
      this.l1Cache.delete(key);
      if (this.l2Cache) {
        await this.l2Cache.delete(key);
      }
      if (this.l3Cache) {
        await this.l3Cache.prepare(`DELETE FROM cache WHERE key = ?`).bind(key).run();
      }
    } catch (error) {
      console.error(`Cache delete error for key ${key}:`, error);
    }
  }

  /**
   * Clear all cache
   */
  async clear(): Promise<void> {
    try {
      this.l1Cache.clear();
      if (this.l2Cache) {
        await this.l2Cache.deleteAll();
      }
      if (this.l3Cache) {
        await this.l3Cache.prepare(`DELETE FROM cache`).run();
      }
    } catch (error) {
      console.error('Cache clear error:', error);
    }
  }

  /**
   * Get cache statistics
   */
  getStats(): CacheStats {
    const l1Stats = this.getL1Stats();
    const totalHits = Array.from(this.metrics.values()).reduce((sum, m) => sum + m.hits, 0);
    const totalMisses = Array.from(this.metrics.values()).reduce((sum, m) => sum + m.misses, 0);
    const hitRate = totalHits + totalMisses > 0 ? totalHits / (totalHits + totalMisses) : 0;

    return {
      totalKeys: l1Stats.totalKeys,
      totalSize: l1Stats.totalSize,
      hitRate,
      evictionRate: l1Stats.evictionRate,
      topKeys: l1Stats.topKeys
    };
  }

  /**
   * Health check
   */
  async healthCheck(): Promise<{
    healthy: boolean;
    levels: { l1: boolean; l2: boolean; l3: boolean };
    issues: string[];
  }> {
    const issues: string[] = [];
    const levels = {
      l1: true,
      l2: false,
      l3: false
    };

    try {
      // L1 health check
      const testKey = `health_check_${Date.now()}`;
      this.l1Cache.set(testKey, {
        key: testKey,
        value: 'test',
        timestamp: Date.now(),
        ttl: 60,
        accessCount: 0,
        size: 4
      });
      this.l1Cache.delete(testKey);
      levels.l1 = true;
    } catch (error) {
      issues.push(`L1 cache error: ${error.message}`);
      levels.l1 = false;
    }

    try {
      // L2 health check
      if (this.l2Cache) {
        await this.l2Cache.put(`health_check_${Date.now()}`, 'test');
        await this.l2Cache.delete(`health_check_${Date.now()}`);
        levels.l2 = true;
      }
    } catch (error) {
      issues.push(`L2 cache error: ${error.message}`);
      levels.l2 = false;
    }

    try {
      // L3 health check
      if (this.l3Cache) {
        await this.l3Cache.prepare(
          `INSERT INTO cache (key, value, timestamp, ttl) VALUES (?, ?, ?, ?)`
        ).bind(`health_check_${Date.now()}`, 'test', Date.now(), 60).run();
        await this.l3Cache.prepare(
          `DELETE FROM cache WHERE key = ?`
        ).bind(`health_check_${Date.now()}`).run();
        levels.l3 = true;
      }
    } catch (error) {
      issues.push(`L3 cache error: ${error.message}`);
      levels.l3 = false;
    }

    return {
      healthy: levels.l1 || levels.l2 || levels.l3,
      levels,
      issues
    };
  }

  // Private methods

  private async getL1<T>(key: string): Promise<T | null> {
    const entry = this.l1Cache.get(key);
    if (!entry) return null;

    // Check TTL
    if (Date.now() - entry.timestamp > entry.ttl * 1000) {
      this.l1Cache.delete(key);
      return null;
    }

    // Update access count and timestamp (LRU)
    entry.accessCount++;
    entry.timestamp = Date.now();

    // Update LRU tracking
    this.l1Keys.delete(key);
    this.l1Keys.add(key);

    return entry.value;
  }

  private async setL1(key: string, value: unknown, ttl: number): Promise<void> {
    // Estimate size first
    const size = this.estimateSize(value);

    // Check L1 size limit before adding
    if (this.l1Cache.size >= 10000 || size > this.config.l1MaxSize) {
      this.evictL1();
    }

    // Store entry
    this.l1Cache.set(key, {
      key,
      value,
      timestamp: Date.now(),
      ttl,
      accessCount: 0,
      size
    });

    // Update LRU tracking
    this.l1Keys.delete(key);
    this.l1Keys.add(key);

    // Check total size
    this.evictL1IfOversized();
  }

  private async getL2<T>(key: string): Promise<T | null> {
    if (!this.l2Cache) return null;

    try {
      const result = await this.l2Cache.get(key, { type: 'json' });
      return result as T || null;
    } catch (error) {
      return null;
    }
  }

  private async setL2(key: string, value: unknown, ttl: number): Promise<void> {
    if (!this.l2Cache) return;

    try {
      const expiration = Math.floor(Date.now() / 1000) + ttl;
      await this.l2Cache.put(key, JSON.stringify(value), { expirationTtl: ttl });
    } catch (error) {
      console.warn('L2 cache set error:', error);
    }
  }

  private async getL3<T>(key: string): Promise<T | null> {
    if (!this.l3Cache) return null;

    try {
      const result = await this.l3Cache.prepare(
        `SELECT value FROM cache WHERE key = ? AND timestamp > ?`
      ).bind(key, Date.now() - this.config.l3TTL * 1000).first();

      return result ? JSON.parse(result.value as string) : null;
    } catch (error) {
      return null;
    }
  }

  private async setL3(key: string, value: unknown, ttl: number): Promise<void> {
    if (!this.l3Cache) return;

    try {
      await this.l3Cache.prepare(
        `INSERT OR REPLACE INTO cache (key, value, timestamp, ttl) VALUES (?, ?, ?, ?)`
      ).bind(key, JSON.stringify(value), Date.now(), ttl).run();
    } catch (error) {
      console.warn('L3 cache set error:', error);
    }
  }

  private evictL1(): void {
    // Optimized LRU eviction: remove least recently used entries
    const toEvict = Math.ceil(this.l1Cache.size * 0.2); // Evict 20%

    // Get keys in LRU order (oldest first)
    const lruKeys = Array.from(this.l1Keys);

    for (let i = 0; i < toEvict && i < lruKeys.length; i++) {
      const key = lruKeys[i];
      this.l1Cache.delete(key);
      this.l1Keys.delete(key);
    }
  }

  private evictL1IfOversized(): void {
    let totalSize = 0;
    for (const entry of this.l1Cache.values()) {
      totalSize += entry.size;
    }

    // Evict oldest entries until we're under size limit
    const lruKeys = Array.from(this.l1Keys);

    for (let i = 0; i < lruKeys.length && totalSize > this.config.l1MaxSize; i++) {
      const key = lruKeys[i];
      const entry = this.l1Cache.get(key);

      if (entry) {
        totalSize -= entry.size;
        this.l1Cache.delete(key);
        this.l1Keys.delete(key);
      }
    }
  }

  private estimateSize(value: unknown): number {
    if (typeof value === 'string') return value.length * 2; // UTF-16
    if (typeof value === 'number') return 8;
    if (typeof value === 'boolean') return 4;
    if (value === null || value === undefined) return 4;

    // Rough estimate for objects/arrays
    return JSON.stringify(value).length * 2;
  }

  private recordMetric(key: string, type: 'hit' | 'miss' | 'error', level?: string): void {
    if (!this.config.enableMetrics) return;

    const metricKey = level ? `${key}.${level}` : key;
    if (!this.metrics.has(metricKey)) {
      this.metrics.set(metricKey, {
        hits: 0,
        misses: 0,
        evictions: 0,
        compressionRatio: 0,
        avgResponseTime: 0,
        memoryUsage: 0
      });
    }

    const metric = this.metrics.get(metricKey)!;
    if (type === 'hit') metric.hits++;
    else if (type === 'miss') metric.misses++;
    else if (type === 'error') {
      // Error handling
    }
  }

  private recordResponseTime(key: string, responseTime: number): void {
    if (!this.config.enableMetrics) return;

    const metric = this.metrics.get(key);
    if (metric) {
      const currentAvg = metric.avgResponseTime;
      const count = metric.hits + metric.misses;
      metric.avgResponseTime = (currentAvg * count + responseTime) / (count + 1);
    }
  }

  private getL1Stats(): {
    totalKeys: number;
    totalSize: number;
    evictionRate: number;
    topKeys: Array<{ key: string; hits: number; size: number }>;
  } {
    let totalSize = 0;
    const keys: Array<{ key: string; hits: number; size: number }> = [];

    for (const [key, entry] of this.l1Cache.entries()) {
      totalSize += entry.size;
      keys.push({
        key,
        hits: entry.accessCount,
        size: entry.size
      });
    }

    keys.sort((a, b) => b.hits - a.hits);
    const topKeys = keys.slice(0, 10);

    return {
      totalKeys: this.l1Cache.size,
      totalSize,
      evictionRate: 0, // TODO: Track evictions
      topKeys
    };
  }
}

/**
 * Cache decorator for automatic caching
 */
export function cache(config: {
  key?: (args: unknown[]) => string;
  ttl?: number | ((args: unknown[]) => number);
  level?: 1 | 2 | 3;
}) {
  return function (
    target: object,
    propertyKey: string,
    descriptor: PropertyDescriptor
  ) {
    const originalMethod = descriptor.value;

    descriptor.value = async function (...args: unknown[]) {
      const cacheKey = config.key
        ? config.key(args)
        : `${target.constructor.name}.${propertyKey}.${JSON.stringify(args)}`;

      const ttl = typeof config.ttl === 'function'
        ? config.ttl(args)
        : config.ttl || 300;

      const cacheManager = (this as { cacheManager?: CacheManager }).cacheManager || new CacheManager();

      return cacheManager.get(cacheKey, () => originalMethod.apply(this, args), {
        ttl,
        forceLevel: config.level
      });
    };

    return descriptor;
  };
}

/**
 * Global cache instance
 */
export const cacheManager = new CacheManager({
  defaultTTL: 300,
  enableMetrics: true,
  enableCacheWarmer: true
});