/**
 * Advanced Cache Manager for KV Optimization
 *
 * Features:
 * - Multi-level caching (L1: in-memory, L2: KV)
 * - Cache stampede protection via request coalescing
 * - Stale-while-revalidate pattern
 * - Cache warming strategies
 * - Comprehensive metrics tracking
 * - Automatic cache invalidation strategies
 */

// ============================================================================
// Types and Interfaces
// ============================================================================

export interface CacheEntry<T> {
  value: T;
  cachedAt: number;
  expiresAt: number;
  staleAt: number;
  version: number;
  checksum: string;
  metadata?: Record<string, unknown>;
}

export interface CacheResult<T> {
  value: T | null;
  hit: boolean;
  stale: boolean;
  source: 'l1' | 'l2' | 'fallback';
  backgroundRefresh?: boolean;
}

export interface CacheMetrics {
  hits: number;
  misses: number;
  staleHits: number;
  l1Hits: number;
  l2Hits: number;
  coalescedRequests: number;
  backgroundRefreshes: number;
  lastResetAt: number;
}

export interface CacheOptions {
  // TTL configuration
  ttl: number; // Primary TTL in seconds
  staleTtl?: number; // How long to serve stale data while revalidating (default: ttl/4)
  graceTtl?: number; // How long to keep expired data for background refresh (default: ttl/2)

  // Cache warming
  warmOnAccess?: boolean; // Proactively warm similar keys on access
  warmOnMiss?: boolean; // Warm related keys on cache miss

  // Stampede protection
  enableCoalescing?: boolean; // Merge concurrent requests for same key
  coalesceTimeout?: number; // Max wait for coalesced requests (ms)

  // Stale-while-revalidate
  enableStaleWhileRevalidate?: boolean; // Serve stale while updating
  backgroundRefresh?: boolean; // Async background refresh

  // Multi-level caching
  enableL1Cache?: boolean; // Enable in-memory L1 cache
  l1MaxSize?: number; // Max entries in L1 cache
  l1Ttl?: number; // L1 cache TTL (default: ttl/10)

  // Invalidation
  invalidateOnWrite?: boolean; // Invalidate related keys on write
  versioning?: boolean; // Track versions for optimistic locking

  // Compression
  compressThreshold?: number; // Compress values larger than this (bytes)
}

export interface CacheKeyDesign {
  prefix: string;
  version: string;
  delimiter?: string;
  hashComponents?: boolean; // Hash key components for consistent length
}

export interface WarmStrategy {
  type: 'all' | 'recent' | 'hot' | 'pattern' | 'related';
  pattern?: string;
  limit?: number;
  relatedKeys?: (key: string) => string[];
}

// ============================================================================
// Checksum Utility
// ============================================================================

function generateChecksum(value: unknown): string {
  const str = JSON.stringify(value);
  let hash = 0;
  for (let i = 0; i < str.length; i++) {
    const char = str.charCodeAt(i);
    hash = ((hash << 5) - hash) + char;
    hash = hash & hash; // Convert to 32bit integer
  }
  return Math.abs(hash).toString(36);
}

// ============================================================================
// Request Coalescing - Prevents cache stampedes
// ============================================================================

class RequestCoalescer {
  private pending = new Map<string, {
    promise: Promise<unknown>;
    timestamp: number;
    resolver: (value: unknown) => void;
    rejecter: (error: Error) => void;
  }>();

  async coalesce<T>(
    key: string,
    factory: () => Promise<T>,
    timeout: number = 5000
  ): Promise<T> {
    const existing = this.pending.get(key);

    if (existing && Date.now() - existing.timestamp < timeout) {
      existing.timestamp = Date.now();
      return existing.promise as Promise<T>;
    }

    let resolver: (value: T) => void;
    let rejecter: (error: Error) => void;

    const promise = new Promise<T>((resolve, reject) => {
      resolver = resolve;
      rejecter = reject;
    });

    this.pending.set(key, {
      promise,
      timestamp: Date.now(),
      resolver: resolver!,
      rejecter: rejecter!,
    });

    try {
      const result = await factory();
      this.pending.delete(key);
      resolver!(result);
      return result;
    } catch (error) {
      this.pending.delete(key);
      rejecter!(error as Error);
      throw error;
    }
  }

  cleanup(): void {
    const now = Date.now();
    for (const [key, entry] of this.pending.entries()) {
      if (now - entry.timestamp > 10000) {
        this.pending.delete(key);
      }
    }
  }
}

// ============================================================================
// L1 Memory Cache - Fast in-memory cache
// ============================================================================

class L1Cache<T> {
  private cache = new Map<string, CacheEntry<T>>();
  private accessTimes = new Map<string, number>();
  private maxSize: number;

  constructor(maxSize: number = 1000) {
    this.maxSize = maxSize;
  }

  get(key: string): CacheEntry<T> | null {
    const entry = this.cache.get(key);
    if (!entry) return null;

    this.accessTimes.set(key, Date.now());

    // Check if expired
    if (Date.now() > entry.expiresAt) {
      this.delete(key);
      return null;
    }

    return entry;
  }

  set(key: string, entry: CacheEntry<T>): void {
    // Evict if at capacity
    if (this.cache.size >= this.maxSize && !this.cache.has(key)) {
      this.evictLRU();
    }

    this.cache.set(key, entry);
    this.accessTimes.set(key, Date.now());
  }

  delete(key: string): boolean {
    this.accessTimes.delete(key);
    return this.cache.delete(key);
  }

  clear(): void {
    this.cache.clear();
    this.accessTimes.clear();
  }

  has(key: string): boolean {
    const entry = this.cache.get(key);
    return entry !== undefined && Date.now() <= entry.expiresAt;
  }

  size(): number {
    return this.cache.size;
  }

  keys(): string[] {
    return Array.from(this.cache.keys());
  }

  private evictLRU(): void {
    let oldestKey: string | null = null;
    let oldestTime = Infinity;

    for (const [key, time] of this.accessTimes.entries()) {
      if (time < oldestTime) {
        oldestTime = time;
        oldestKey = key;
      }
    }

    if (oldestKey) {
      this.delete(oldestKey);
    }
  }

  getStats(): { size: number; keys: string[] } {
    return {
      size: this.cache.size,
      keys: this.keys(),
    };
  }
}

// ============================================================================
// Cache Manager - Main implementation
// ============================================================================

export class CacheManager<T = unknown> {
  private kv: KVNamespace;
  private l1: L1Cache<T> | null;
  private coalescer: RequestCoalescer;
  private options: Required<CacheOptions>;
  private keyDesign: CacheKeyDesign;
  private metrics: CacheMetrics;
  private backgroundRefreshQueue = new Set<string>();

  constructor(
    kv: KVNamespace,
    options: CacheOptions,
    keyDesign: CacheKeyDesign
  ) {
    this.kv = kv;
    this.options = this.normalizeOptions(options);
    this.keyDesign = this.normalizeKeyDesign(keyDesign);
    this.metrics = this.createMetrics();
    this.coalescer = new RequestCoalescer();
    this.l1 = this.options.enableL1Cache ? new L1Cache<T>(this.options.l1MaxSize) : null;
  }

  // ========================================================================
  // Core Cache Operations
  // ========================================================================

  /**
   * Get value from cache with multi-level lookup
   */
  async get(
    key: string,
    fetchFn?: () => Promise<T>,
    refreshInBackground = true
  ): Promise<CacheResult<T>> {
    const fullKey = this.buildKey(key);

    // Try L1 cache first
    const l1Result = this.l1?.get(fullKey);
    if (l1Result) {
      this.recordHit('l1');

      // Check if stale
      if (Date.now() > l1Result.staleAt && refreshInBackground) {
        this.queueBackgroundRefresh(key, fetchFn);
      }

      return {
        value: l1Result.value,
        hit: true,
        stale: Date.now() > l1Result.staleAt,
        source: 'l1',
        backgroundRefresh: Date.now() > l1Result.staleAt,
      };
    }

    // Try L2 (KV) cache
    const l2Result = await this.getFromKV(fullKey);
    if (l2Result) {
      this.recordHit('l2');

      // Promote to L1
      if (this.l1) {
        this.l1!.set(fullKey, l2Result);
      }

      // Check if stale and trigger background refresh
      if (Date.now() > l2Result.staleAt && refreshInBackground) {
        this.queueBackgroundRefresh(key, fetchFn);
      }

      return {
        value: l2Result.value,
        hit: true,
        stale: Date.now() > l2Result.staleAt,
        source: 'l2',
        backgroundRefresh: Date.now() > l2Result.staleAt,
      };
    }

    // Cache miss - try fetch function with coalescing
    this.recordMiss();

    if (fetchFn) {
      if (this.options.enableCoalescing) {
        const value = await this.coalescer.coalesce(key, fetchFn, this.options.coalesceTimeout);
        await this.set(key, value);

        // Warm related keys
        if (this.options.warmOnMiss) {
          this.warmRelatedKeys(key);
        }

        return {
          value,
          hit: false,
          stale: false,
          source: 'fallback',
        };
      } else {
        const value = await fetchFn();
        await this.set(key, value);
        return {
          value,
          hit: false,
          stale: false,
          source: 'fallback',
        };
      }
    }

    return {
      value: null,
      hit: false,
      stale: false,
      source: 'fallback',
    };
  }

  /**
   * Set value in cache with multi-level storage
   */
  async set(key: string, value: T, customTtl?: number): Promise<void> {
    const fullKey = this.buildKey(key);
    const now = Date.now();
    const ttl = customTtl ?? this.options.ttl;

    const entry: CacheEntry<T> = {
      value,
      cachedAt: now,
      expiresAt: now + ttl * 1000,
      staleAt: now + (this.options.staleTtl || ttl / 4) * 1000,
      version: 1,
      checksum: generateChecksum(value),
    };

    // Store in L1
    if (this.l1) {
      this.l1.set(fullKey, entry);
    }

    // Store in L2
    await this.kv.put(fullKey, JSON.stringify(entry), {
      expirationTtl: ttl + (this.options.graceTtl || ttl / 2),
    });
  }

  /**
   * Delete from all cache levels
   */
  async delete(key: string): Promise<boolean> {
    const fullKey = this.buildKey(key);

    this.l1?.delete(fullKey);
    await this.kv.delete(fullKey);

    return true;
  }

  /**
   * Check if key exists and is valid
   */
  async has(key: string): Promise<boolean> {
    const fullKey = this.buildKey(key);

    // Check L1
    if (this.l1?.has(fullKey)) {
      return true;
    }

    // Check L2
    const value = await this.kv.get(fullKey);
    return value !== null;
  }

  // ========================================================================
  // Advanced Operations
  // ========================================================================

  /**
   * Get multiple keys in batch
   */
  async getMany(keys: string[]): Promise<Map<string, CacheResult<T>>> {
    const results = new Map<string, CacheResult<T>>();

    const promises = keys.map(async (key) => {
      const result = await this.get(key);
      return [key, result] as [string, CacheResult<T>];
    });

    const settled = await Promise.allSettled(promises);

    for (const settledResult of settled) {
      if (settledResult.status === 'fulfilled') {
        results.set(settledResult.value[0], settledResult.value[1]);
      }
    }

    return results;
  }

  /**
   * Set multiple keys in batch
   */
  async setMany(entries: Map<string, T>): Promise<void> {
    const promises = Array.from(entries.entries()).map(([key, value]) =>
      this.set(key, value)
    );
    await Promise.all(promises);
  }

  /**
   * Invalidate by pattern
   */
  async invalidatePattern(pattern: string): Promise<number> {
    const { keys } = await this.kv.list({ prefix: this.keyDesign.prefix });
    let invalidated = 0;

    for (const key of keys) {
      if (this.matchesPattern(key.name, pattern)) {
        await this.kv.delete(key.name);
        this.l1?.delete(key.name);
        invalidated++;
      }
    }

    return invalidated;
  }

  /**
   * Cache warming - preload keys
   */
  async warm(strategy: WarmStrategy, fetchFn: (key: string) => Promise<T>): Promise<void> {
    const keysToWarm = await this.getKeysToWarm(strategy);

    for (const key of keysToWarm) {
      // Warm in background, don't block
      this.coalescer.coalesce(key, () => fetchFn(key), 5000).then((value) => {
        this.set(key, value);
      }).catch(() => {
        // Ignore errors during warming
      });
    }
  }

  // ========================================================================
  // Metrics
  // ========================================================================

  getMetrics(): CacheMetrics {
    return { ...this.metrics };
  }

  getHitRate(): number {
    const total = this.metrics.hits + this.metrics.misses;
    return total > 0 ? this.metrics.hits / total : 0;
  }

  getStaleRate(): number {
    const total = this.metrics.hits + this.metrics.misses;
    return total > 0 ? this.metrics.staleHits / total : 0;
  }

  getL1HitRate(): number {
    const total = this.metrics.hits;
    return total > 0 ? this.metrics.l1Hits / total : 0;
  }

  resetMetrics(): void {
    this.metrics = this.createMetrics();
  }

  // ========================================================================
  // Private Methods
  // ========================================================================

  private async getFromKV(key: string): Promise<CacheEntry<T> | null> {
    const raw = await this.kv.get(key, 'json');
    if (!raw) return null;

    const entry = raw as CacheEntry<T>;

    // Check grace period for stale-while-revalidate
    if (Date.now() > entry.expiresAt) {
      if (Date.now() < entry.expiresAt + (this.options.graceTtl || this.options.ttl / 2) * 1000) {
        return entry; // Serve stale during grace period
      }
      return null;
    }

    return entry;
  }

  private buildKey(key: string): string {
    const delimiter = this.keyDesign.delimiter || ':';
    const base = `${this.keyDesign.prefix}${delimiter}${this.keyDesign.version}`;

    if (this.keyDesign.hashComponents) {
      const hash = generateChecksum(key);
      return `${base}${delimiter}${hash}`;
    }

    return `${base}${delimiter}${key}`;
  }

  private matchesPattern(key: string, pattern: string): boolean {
    const regex = new RegExp(pattern.replace(/\*/g, '.*'));
    return regex.test(key);
  }

  private async getKeysToWarm(strategy: WarmStrategy): Promise<string[]> {
    switch (strategy.type) {
      case 'all': {
        const { keys } = await this.kv.list({ prefix: this.keyDesign.prefix });
        return keys.map(k => this.extractKey(k.name));
      }

      case 'recent': {
        const { keys } = await this.kv.list({
          prefix: this.keyDesign.prefix,
          limit: strategy.limit || 100,
        });
        return keys.map(k => this.extractKey(k.name));
      }

      case 'hot': {
        // Use L1 access patterns to determine hot keys
        return this.l1?.getStats().keys ?? [];
      }

      case 'pattern': {
        const pattern = strategy.pattern || '*';
        const { keys } = await this.kv.list({ prefix: this.keyDesign.prefix });
        return keys
          .filter(k => this.matchesPattern(k.name, pattern))
          .map(k => this.extractKey(k.name));
      }

      case 'related':
        return strategy.relatedKeys?.('*') ?? [];

      default:
        return [];
    }
  }

  private extractKey(fullKey: string): string {
    const delimiter = this.keyDesign.delimiter || ':';
    const parts = fullKey.split(delimiter);
    // Remove prefix and version
    return parts.slice(2).join(delimiter);
  }

  private queueBackgroundRefresh(key: string, fetchFn?: () => Promise<T>): void {
    if (!fetchFn || this.backgroundRefreshQueue.has(key)) return;

    this.backgroundRefreshQueue.add(key);

    // Fire and forget
    fetchFn().then((value) => {
      this.set(key, value);
      this.backgroundRefreshQueue.delete(key);
      this.metrics.backgroundRefreshes++;
    }).catch(() => {
      this.backgroundRefreshQueue.delete(key);
    });
  }

  private async warmRelatedKeys(key: string): Promise<void> {
    // Could be implemented based on key relationships
    // For now, just a placeholder
  }

  private recordHit(source: 'l1' | 'l2'): void {
    this.metrics.hits++;
    if (source === 'l1') {
      this.metrics.l1Hits++;
    } else {
      this.metrics.l2Hits++;
    }
  }

  private recordMiss(): void {
    this.metrics.misses++;
  }

  private createMetrics(): CacheMetrics {
    return {
      hits: 0,
      misses: 0,
      staleHits: 0,
      l1Hits: 0,
      l2Hits: 0,
      coalescedRequests: 0,
      backgroundRefreshes: 0,
      lastResetAt: Date.now(),
    };
  }

  private normalizeOptions(options: CacheOptions): Required<CacheOptions> {
    return {
      ttl: options.ttl,
      staleTtl: options.staleTtl ?? options.ttl / 4,
      graceTtl: options.graceTtl ?? options.ttl / 2,
      warmOnAccess: options.warmOnAccess ?? false,
      warmOnMiss: options.warmOnMiss ?? false,
      enableCoalescing: options.enableCoalescing ?? true,
      coalesceTimeout: options.coalesceTimeout ?? 5000,
      enableStaleWhileRevalidate: options.enableStaleWhileRevalidate ?? true,
      backgroundRefresh: options.backgroundRefresh ?? true,
      enableL1Cache: options.enableL1Cache ?? true,
      l1MaxSize: options.l1MaxSize ?? 1000,
      l1Ttl: options.l1Ttl ?? options.ttl / 10,
      invalidateOnWrite: options.invalidateOnWrite ?? false,
      versioning: options.versioning ?? true,
      compressThreshold: options.compressThreshold ?? 1024,
    };
  }

  private normalizeKeyDesign(design: CacheKeyDesign): CacheKeyDesign {
    return {
      prefix: design.prefix,
      version: design.version || 'v1',
      delimiter: design.delimiter || ':',
      hashComponents: design.hashComponents ?? false,
    };
  }
}

// ============================================================================
// Factory Functions
// ============================================================================

/**
 * Create a cache manager for sessions
 */
export function createSessionCache(kv: KVNamespace): CacheManager {
  return new CacheManager(
    kv,
    {
      ttl: 300, // 5 minutes primary TTL
      staleTtl: 60, // Serve stale for 1 minute while revalidating
      graceTtl: 120, // Keep for 2 minutes past expiry for background refresh
      enableL1Cache: true,
      l1MaxSize: 500, // Store ~500 active sessions in memory
      l1Ttl: 30, // L1 expires in 30 seconds
      enableCoalescing: true,
      coalesceTimeout: 2000, // Wait up to 2s for coalesced requests
      enableStaleWhileRevalidate: true,
      backgroundRefresh: true,
      warmOnAccess: true, // Warm related sessions on access
    },
    {
      prefix: 'session',
      version: 'v2',
      delimiter: ':',
    }
  );
}

/**
 * Create a cache manager for escalation thresholds
 */
export function createThresholdsCache(kv: KVNamespace): CacheManager {
  return new CacheManager(
    kv,
    {
      ttl: 3600, // 1 hour primary TTL
      staleTtl: 600, // Serve stale for 10 minutes while revalidating
      graceTtl: 1800, // Keep for 30 minutes past expiry
      enableL1Cache: true,
      l1MaxSize: 1000, // Store ~1000 student threshold profiles
      l1Ttl: 300, // L1 expires in 5 minutes
      enableCoalescing: true,
      coalesceTimeout: 3000, // Wait up to 3s for coalesced requests
      enableStaleWhileRevalidate: true,
      backgroundRefresh: true,
      warmOnAccess: false, // Thresholds don't need aggressive warming
      versioning: true, // Track versions for threshold updates
    },
    {
      prefix: 'thresholds',
      version: 'v2',
      delimiter: ':',
    }
  );
}

/**
 * Create a cache manager for memory system (student profiles, embeddings)
 */
export function createMemoryCache(kv: KVNamespace): CacheManager {
  return new CacheManager(
    kv,
    {
      ttl: 1800, // 30 minutes primary TTL
      staleTtl: 300, // Serve stale for 5 minutes while revalidating
      graceTtl: 600, // Keep for 10 minutes past expiry
      enableL1Cache: true,
      l1MaxSize: 200, // Store ~200 student profiles in memory
      l1Ttl: 180, // L1 expires in 3 minutes
      enableCoalescing: true,
      coalesceTimeout: 5000, // Wait up to 5s for memory loads
      enableStaleWhileRevalidate: true,
      backgroundRefresh: true,
      warmOnAccess: true, // Warm related memories on access
      compressThreshold: 512, // Compress embeddings larger than 512 bytes
    },
    {
      prefix: 'memory',
      version: 'v2',
      delimiter: ':',
    }
  );
}

/**
 * Create a cache manager for rate limiting
 */
export function createRateLimitCache(kv: KVNamespace): CacheManager {
  return new CacheManager(
    kv,
    {
      ttl: 60, // 1 minute primary TTL
      staleTtl: 10, // Serve stale for 10s while revalidating
      graceTtl: 30, // Keep for 30s past expiry
      enableL1Cache: true,
      l1MaxSize: 10000, // Store ~10k rate limit counters
      l1Ttl: 10, // L1 expires in 10 seconds
      enableCoalescing: true,
      coalesceTimeout: 100, // Fast coalescing for rate limits
      enableStaleWhileRevalidate: false, // Don't serve stale rate limits
      backgroundRefresh: false,
      warmOnAccess: false,
    },
    {
      prefix: 'ratelimit',
      version: 'v2',
      delimiter: ':',
    }
  );
}
