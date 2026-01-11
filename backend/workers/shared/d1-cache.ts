/**
 * D1 Query Result Cache Utility
 *
 * Provides a shared caching layer for D1 database query results.
 * Reduces database load for frequently accessed, slow-changing data.
 *
 * FEATURES:
 * - TTL-based cache expiration
 * - Prefix-based cache invalidation
 * - Automatic cleanup of expired entries
 * - Type-safe cache access
 *
 * USAGE:
 * ```ts
 * import { d1Cache } from './shared/d1-cache';
 *
 * // Get cached result or fetch
 * const stats = await d1Cache.get(
 *   `student:${studentId}:stats`,
 *   () => getStudentStats(db, studentId),
 *   30000 // 30 second TTL
 * );
 *
 * // Invalidate related entries
 * d1Cache.invalidate(`student:${studentId}`);
 *
 * // Cleanup expired entries
 * d1Cache.cleanup();
 * ```
 *
 * PERFORMANCE NOTES:
 * - Cache hit rate target: >80% for frequently accessed data
 * - Memory usage: ~1KB per cached entry (varies by data size)
 * - Recommended TTLs: 30s for stats, 5min for profiles, 1h for reference data
 */

// ============================================================================
// TYPES
// ============================================================================

interface CacheEntry<T> {
  data: T;
  timestamp: number;
  ttl: number;
  hits: number;
}

interface CacheStats {
  size: number;
  hits: number;
  misses: number;
  hitRate: number;
  totalEntries: number;
  memoryEstimateBytes: number;
}

// ============================================================================
// CACHE CONFIGURATION
// ============================================================================

const DEFAULT_TTL = 60000; // 1 minute
const MAX_CACHE_SIZE = 1000; // Maximum number of entries
const CLEANUP_INTERVAL = 300000; // 5 minutes

// ============================================================================
// CACHE IMPLEMENTATION
// ============================================================================

class D1QueryCache {
  private cache = new Map<string, CacheEntry<unknown>>();
  private stats = {
    hits: 0,
    misses: 0,
  };

  /**
   * Get cached result or execute query
   *
   * @param key - Unique cache key
   * @param queryFn - Function to execute if cache miss
   * @param ttl - Time to live in milliseconds (default: 60000)
   * @returns Cached or freshly fetched data
   */
  async get<T>(
    key: string,
    queryFn: () => Promise<T>,
    ttl: number = DEFAULT_TTL
  ): Promise<T> {
    const entry = this.cache.get(key) as CacheEntry<T> | undefined;

    if (entry && Date.now() - entry.timestamp < entry.ttl) {
      entry.hits++;
      this.stats.hits++;
      return entry.data;
    }

    // Cache miss - execute query
    this.stats.misses++;
    const data = await queryFn();
    this.set(key, data, ttl);
    return data;
  }

  /**
   * Store value in cache
   *
   * @param key - Unique cache key
   * @param data - Data to cache
   * @param ttl - Time to live in milliseconds
   */
  set<T>(key: string, data: T, ttl: number = DEFAULT_TTL): void {
    // Enforce max cache size by removing oldest entries
    if (this.cache.size >= MAX_CACHE_SIZE) {
      const firstKey = this.cache.keys().next().value;
      if (firstKey) {
        this.cache.delete(firstKey);
      }
    }

    this.cache.set(key, {
      data,
      timestamp: Date.now(),
      ttl,
      hits: 0,
    });
  }

  /**
   * Get cached value without executing query on miss
   *
   * @param key - Unique cache key
   * @returns Cached data or null if not found/expired
   */
  getIfPresent<T>(key: string): T | null {
    const entry = this.cache.get(key) as CacheEntry<T> | undefined;

    if (entry && Date.now() - entry.timestamp < entry.ttl) {
      entry.hits++;
      this.stats.hits++;
      return entry.data;
    }

    return null;
  }

  /**
   * Invalidate cache entries by prefix
   *
   * @param prefix - Key prefix to match (e.g., "student:123:")
   */
  invalidate(prefix: string): void {
    for (const key of this.cache.keys()) {
      if (key.startsWith(prefix)) {
        this.cache.delete(key);
      }
    }
  }

  /**
   * Invalidate a specific key
   */
  delete(key: string): void {
    this.cache.delete(key);
  }

  /**
   * Clear all cached entries
   */
  clear(): void {
    this.cache.clear();
    this.stats.hits = 0;
    this.stats.misses = 0;
  }

  /**
   * Clean expired entries
   *
   * Should be called periodically (e.g., every 5 minutes)
   * Returns the number of entries removed
   */
  cleanup(): number {
    const now = Date.now();
    let removed = 0;

    for (const [key, entry] of this.cache.entries()) {
      if (now - entry.timestamp >= entry.ttl) {
        this.cache.delete(key);
        removed++;
      }
    }

    return removed;
  }

  /**
   * Get cache statistics
   */
  getStats(): CacheStats {
    const totalRequests = this.stats.hits + this.stats.misses;
    let totalSize = 0;

    for (const entry of this.cache.values()) {
      // Rough estimate: JSON stringified size
      totalSize += JSON.stringify(entry.data).length * 2; // UTF-16
    }

    return {
      size: this.cache.size,
      hits: this.stats.hits,
      misses: this.stats.misses,
      hitRate: totalRequests > 0 ? this.stats.hits / totalRequests : 0,
      totalEntries: this.cache.size,
      memoryEstimateBytes: totalSize,
    };
  }

  /**
   * Reset statistics counters
   */
  resetStats(): void {
    this.stats.hits = 0;
    this.stats.misses = 0;
  }
}

// ============================================================================
// EXPORTS
// ============================================================================

/**
 * Global D1 query cache instance
 * Shared across all workers for optimal memory utilization
 */
export const d1Cache = new D1QueryCache();

/**
 * Re-export cache class for creating isolated instances if needed
 */
export { D1QueryCache };

/**
 * Utility function to create cache keys with consistent formatting
 *
 * @param parts - Key parts to join
 * @returns Formatted cache key
 *
 * @example
 * cacheKey('student', studentId, 'stats') // "student:abc123:stats"
 */
export function cacheKey(...parts: (string | number)[]): string {
  return parts.join(':');
}

/**
 * Common TTL presets for different data types
 */
export const CACHE_TTL = {
  /** 5 seconds - Very frequently changing data */
  VERY_SHORT: 5000,
  /** 30 seconds - Stats, counters */
  SHORT: 30000,
  /** 1 minute - Default TTL */
  MEDIUM: 60000,
  /** 5 minutes - User profiles, sessions */
  LONG: 300000,
  /** 1 hour - Reference data, configurations */
  VERY_LONG: 3600000,
} as const;

/**
 * Start automatic cache cleanup interval
 * Call this once at worker initialization
 *
 * @param interval - Cleanup interval in milliseconds (default: 5 minutes)
 */
export function startAutoCleanup(interval: number = CLEANUP_INTERVAL): void {
  // Only set interval if not already set (for worker environments)
  if (typeof setInterval !== 'undefined') {
    setInterval(() => {
      const removed = d1Cache.cleanup();
      if (removed > 0) {
        console.log(`[D1 Cache] Cleaned up ${removed} expired entries`);
      }
    }, interval);
  }
}
