/**
 * KV Repository Base Implementation
 *
 * Provides a base implementation for key-value storage operations.
 * Handles caching strategies, TTL management, and bulk operations.
 *
 * @module repository/base/KVRepository
 */

import type {
  IKVRepository,
  ICacheRepository,
  KVListResult,
  CacheStats,
} from '../types.js';

// ============================================================================
// Cache Entry Types
// ============================================================================

interface CacheEntry<T> {
  value: T;
  expiresAt: number | null;
  createdAt: number;
  accessCount: number;
  lastAccessed: number;
  size: number;
}

// ============================================================================
// KV Repository Implementation
// ============================================================================

/**
 * Base KV Repository
 * Implements common key-value storage operations
 */
export class KVRepository<TEntity = unknown> implements IKVRepository<TEntity> {
  protected memoryCache: Map<string, CacheEntry<TEntity>> = new Map();
  protected maxCacheSize: number = 1000;
  protected cacheEnabled: boolean = true;

  constructor(
    protected kv: KVNamespace,
    options?: {
      maxCacheSize?: number;
      cacheEnabled?: boolean;
    }
  ) {
    if (options?.maxCacheSize !== undefined) {
      this.maxCacheSize = options.maxCacheSize;
    }
    if (options?.cacheEnabled !== undefined) {
      this.cacheEnabled = options.cacheEnabled;
    }
  }

  // ========================================================================
  // CRUD Operations
  // ========================================================================

  /**
   * Get value by key
   */
  async get<T = TEntity>(key: string): Promise<T | null> {
    // Check memory cache first
    if (this.cacheEnabled) {
      const cached = this.getFromCache<T>(key);
      if (cached !== null) {
        return cached;
      }
    }

    // Fetch from KV
    try {
      const value = await this.kv.get(key, 'json');
      if (value !== null) {
        // Cache the result
        if (this.cacheEnabled) {
          this.setToCache(key, value as TEntity);
        }
        return value as T;
      }
      return null;
    } catch (error) {
      console.error('KV get error:', error);
      return null;
    }
  }

  /**
   * Set value with optional TTL
   */
  async set(key: string, value: TEntity, ttl?: number): Promise<boolean> {
    try {
      // Store in KV
      await this.kv.put(key, JSON.stringify(value), {
        expirationTtl: ttl ? Math.floor(ttl / 1000) : undefined,
      });

      // Update cache
      if (this.cacheEnabled) {
        this.setToCache(key, value, ttl);
      }

      return true;
    } catch (error) {
      console.error('KV set error:', error);
      return false;
    }
  }

  /**
   * Delete key
   */
  async delete(key: string): Promise<boolean> {
    try {
      await this.kv.delete(key);

      // Remove from cache
      if (this.cacheEnabled) {
        this.memoryCache.delete(key);
      }

      return true;
    } catch (error) {
      console.error('KV delete error:', error);
      return false;
    }
  }

  /**
   * Check if key exists
   */
  async exists(key: string): Promise<boolean> {
    // Check cache first
    if (this.cacheEnabled && this.memoryCache.has(key)) {
      const entry = this.memoryCache.get(key)!;
      if (entry.expiresAt === null || entry.expiresAt > Date.now()) {
        return true;
      }
    }

    // Check KV
    try {
      const value = await this.kv.get(key);
      return value !== null;
    } catch (error) {
      console.error('KV exists error:', error);
      return false;
    }
  }

  /**
   * List keys with prefix
   */
  async list(prefix?: string, limit = 100, cursor?: string): Promise<KVListResult> {
    try {
      const result = await this.kv.list({
        prefix,
        limit,
        cursor,
      });

      return {
        keys: result.keys.map(k => k.name),
        cursor: result.cursor,
        complete: result.list_complete,
      };
    } catch (error) {
      console.error('KV list error:', error);
      return {
        keys: [],
        complete: true,
      };
    }
  }

  /**
   * Get multiple values
   */
  async getMany<T = TEntity>(keys: string[]): Promise<Map<string, T>> {
    const results = new Map<string, T>();

    // Batch get using Promise.all
    await Promise.all(
      keys.map(async key => {
        const value = await this.get<T>(key);
        if (value !== null) {
          results.set(key, value);
        }
      })
    );

    return results;
  }

  /**
   * Set multiple values
   */
  async setMany(entries: Map<string, TEntity>, ttl?: number): Promise<number> {
    let set = 0;

    // Batch set
    await Promise.all(
      Array.from(entries.entries()).asyncMap(async ([key, value]) => {
        const success = await this.set(key, value, ttl);
        if (success) {
          set++;
        }
      })
    );

    return set;
  }

  /**
   * Delete multiple keys
   */
  async deleteMany(keys: string[]): Promise<number> {
    let deleted = 0;

    // Batch delete
    await Promise.all(
      keys.map(async key => {
        const success = await this.delete(key);
        if (success) {
          deleted++;
        }
      })
    );

    return deleted;
  }

  // ========================================================================
  // Cache Management
  // ========================================================================

  /**
   * Get value from memory cache
   */
  protected getFromCache<T>(key: string): T | null {
    const entry = this.memoryCache.get(key);

    if (!entry) {
      return null;
    }

    // Check expiration
    if (entry.expiresAt !== null && entry.expiresAt < Date.now()) {
      this.memoryCache.delete(key);
      return null;
    }

    // Update access stats
    entry.accessCount++;
    entry.lastAccessed = Date.now();

    return entry.value as T;
  }

  /**
   * Set value in memory cache
   */
  protected setToCache(key: string, value: TEntity, ttl?: number): void {
    // Enforce max cache size
    if (this.memoryCache.size >= this.maxCacheSize) {
      this.evictLRU();
    }

    const now = Date.now();
    const size = this.estimateSize(value);

    this.memoryCache.set(key, {
      value,
      expiresAt: ttl ? now + ttl : null,
      createdAt: now,
      accessCount: 0,
      lastAccessed: now,
      size,
    });
  }

  /**
   * Evict least recently used entry from cache
   */
  protected evictLRU(): void {
    let oldestKey: string | null = null;
    let oldestTime = Infinity;

    for (const [key, entry] of this.memoryCache.entries()) {
      if (entry.lastAccessed < oldestTime) {
        oldestTime = entry.lastAccessed;
        oldestKey = key;
      }
    }

    if (oldestKey) {
      this.memoryCache.delete(oldestKey);
    }
  }

  /**
   * Estimate size of value in bytes
   */
  protected estimateSize(value: unknown): number {
    try {
      return JSON.stringify(value).length * 2; // UTF-16
    } catch {
      return 0;
    }
  }

  /**
   * Clear memory cache
   */
  clearCache(): void {
    this.memoryCache.clear();
  }
}

// ============================================================================
// Cache Repository Implementation
// ============================================================================

/**
 * Enhanced KV Repository with caching strategies
 */
export class CacheRepository<TEntity = unknown>
  extends KVRepository<TEntity>
  implements ICacheRepository<TEntity>
{
  private hits = 0;
  private misses = 0;
  private latencies: number[] = [];

  constructor(kv: KVNamespace, options?: { maxCacheSize?: number; cacheEnabled?: boolean }) {
    super(kv, options);
  }

  // ========================================================================
  // Advanced Cache Operations
  // ========================================================================

  /**
   * Get with cache miss callback
   */
  async getOrSet<T = TEntity>(
    key: string,
    factory: () => Promise<T>,
    ttl?: number
  ): Promise<T> {
    const startTime = Date.now();

    // Try cache first
    const cached = await this.get<T>(key);
    if (cached !== null) {
      this.hits++;
      this.recordLatency(Date.now() - startTime);
      return cached;
    }

    this.misses++;

    // Call factory to get value
    const value = await factory();

    // Store in cache
    await this.set(key, value as TEntity, ttl);

    this.recordLatency(Date.now() - startTime);
    return value;
  }

  /**
   * Get with TTL
   */
  async getWithTTL<T = TEntity>(
    key: string
  ): Promise<{ value: T; ttl: number } | null> {
    const entry = this.memoryCache.get(key);

    if (!entry) {
      return null;
    }

    // Check expiration
    if (entry.expiresAt !== null && entry.expiresAt < Date.now()) {
      this.memoryCache.delete(key);
      return null;
    }

    const ttl = entry.expiresAt ? Math.max(0, entry.expiresAt - Date.now()) : -1;

    return {
      value: entry.value as T,
      ttl,
    };
  }

  /**
   * Invalidate cache by pattern
   */
  async invalidate(pattern: string): Promise<number> {
    let invalidated = 0;

    // Invalidate memory cache entries matching pattern
    for (const key of this.memoryCache.keys()) {
      if (this.matchesPattern(key, pattern)) {
        this.memoryCache.delete(key);
        invalidated++;
      }
    }

    // Invalidate KV entries
    try {
      const list = await this.kv.list();
      for (const key of list.keys) {
        if (this.matchesPattern(key.name, pattern)) {
          await this.kv.delete(key.name);
          invalidated++;
        }
      }
    } catch (error) {
      console.error('Cache invalidate error:', error);
    }

    return invalidated;
  }

  /**
   * Clear all cache
   */
  async clear(): Promise<void> {
    // Clear memory cache
    this.memoryCache.clear();

    // Reset statistics
    this.hits = 0;
    this.misses = 0;
    this.latencies = [];

    // Note: KV doesn't support clearing all keys at once
    // You would need to list and delete individually
  }

  /**
   * Get cache statistics
   */
  getStats(): CacheStats {
    const totalRequests = this.hits + this.misses;
    const hitRate = totalRequests > 0 ? this.hits / totalRequests : 0;

    const avgLatency =
      this.latencies.length > 0
        ? this.latencies.reduce((sum, lat) => sum + lat, 0) / this.latencies.length
        : 0;

    const totalMemory = Array.from(this.memoryCache.values()).reduce(
      (sum, entry) => sum + entry.size,
      0
    );

    return {
      size: this.memoryCache.size,
      hits: this.hits,
      misses: this.misses,
      hitRate,
      totalMemoryBytes: totalMemory,
      avgLatency,
    };
  }

  /**
   * Reset statistics
   */
  resetStats(): void {
    this.hits = 0;
    this.misses = 0;
    this.latencies = [];
  }

  // ========================================================================
  // Helper Methods
  // ========================================================================

  /**
   * Match key against pattern
   */
  private matchesPattern(key: string, pattern: string): boolean {
    // Simple wildcard matching
    const regex = new RegExp(
      '^' + pattern.replace(/\*/g, '.*').replace(/\?/g, '.') + '$'
    );
    return regex.test(key);
  }

  /**
   * Record operation latency
   */
  private recordLatency(ms: number): void {
    this.latencies.push(ms);

    // Keep only last 1000 measurements
    if (this.latencies.length > 1000) {
      this.latencies = this.latencies.slice(-1000);
    }
  }

  /**
   * Clean expired cache entries
   */
  async cleanExpired(): Promise<number> {
    let cleaned = 0;
    const now = Date.now();

    for (const [key, entry] of this.memoryCache.entries()) {
      if (entry.expiresAt !== null && entry.expiresAt < now) {
        this.memoryCache.delete(key);
        cleaned++;
      }
    }

    return cleaned;
  }
}

// ============================================================================
// Utility Functions
// ============================================================================

/**
 * Create a cache key from parts
 */
export function createCacheKey(...parts: (string | number)[]): string {
  return parts.join(':');
}

/**
 * Common cache key patterns
 */
export const CacheKeyPatterns = {
  USER_SESSION: (userId: string) => `session:${userId}`,
  USER_DATA: (userId: string) => `user:${userId}`,
  MEMORY: (studentId: string, memoryId: string) => `memory:${studentId}:${memoryId}`,
  TRACE: (sessionId: string, traceId: string) => `trace:${sessionId}:${traceId}`,
  ASSET: (type: string, id: string) => `asset:${type}:${id}`,
  EMBEDDING: (hash: string) => `embedding:${hash}`,
} as const;
