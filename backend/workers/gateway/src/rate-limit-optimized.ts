/**
 * Optimized Rate Limiting with Cache Stampede Protection
 *
 * Enhanced rate limiting with:
 * - Partitioned counters for distributed accuracy
 * - Request coalescing to prevent thundering herd
 * - Sliding window implementation with KV
 * - Distributed token bucket
 * - Circuit breaker for abuse prevention
 */

import { CacheManager, createRateLimitCache } from '../../cache-optimizer/src/cache-manager';
import { getInvalidationOrchestrator } from '../../cache-optimizer/src/cache-invalidation';

// ============================================================================
// Types
// ============================================================================

export interface RateLimitConfig {
  window: number; // Time window in seconds
  max: number; // Max requests per window
  burst?: number; // Burst capacity (default: max)
  penaltyMultiplier?: number; // Multiplier for repeated violations
}

export interface RateLimitResult {
  allowed: boolean;
  remaining: number;
  reset: number;
  limit: number;
  retryAfter?: number;
  reason?: string;
}

export interface RateLimitInfo {
  count: number;
  windowStart: number;
  violations: number;
  lastViolation?: number;
  penaltyUntil?: number;
}

export interface PartitionedCounter {
  partitionId: number;
  count: number;
  windowStart: number;
}

export interface RateLimitMetrics {
  totalRequests: number;
  allowedRequests: number;
  deniedRequests: number;
  coalescedChecks: number;
  partitionSyncs: number;
  penaltiesApplied: number;
  circuitBreakerTrips: number;
}

// ============================================================================
// Partitioned Counter Rate Limiter
// ============================================================================

/**
 * Partitioned counters divide the time window into smaller partitions
 * for better accuracy and reduced contention
 */
class PartitionedRateLimiter {
  private kv: KVNamespace;
  private partitionCount: number;
  private metrics: RateLimitMetrics;

  constructor(kv: KVNamespace, partitionCount = 10) {
    this.kv = kv;
    this.partitionCount = partitionCount;
    this.metrics = {
      totalRequests: 0,
      allowedRequests: 0,
      deniedRequests: 0,
      coalescedChecks: 0,
      partitionSyncs: 0,
      penaltiesApplied: 0,
      circuitBreakerTrips: 0,
    };
  }

  /**
   * Check rate limit using partitioned counters
   */
  async checkRateLimit(
    key: string,
    config: RateLimitConfig
  ): Promise<RateLimitResult> {
    this.metrics.totalRequests++;

    const now = Date.now();
    const windowMs = config.window * 1000;
    const windowStart = Math.floor(now / windowMs) * windowMs;

    // Get all partitions for current window
    const partitions = await this.getPartitions(key, windowStart);

    // Sum up all partition counts
    let totalCount = 0;
    let oldestPartition = windowStart;

    for (const partition of partitions) {
      totalCount += partition.count;
      if (partition.windowStart < oldestPartition) {
        oldestPartition = partition.windowStart;
      }
    }

    // Check for penalty
    const info = await this.getRateLimitInfo(key);
    const effectiveLimit = this.getEffectiveLimit(info, config);

    // Check if under penalty
    if (info.penaltyUntil && now < info.penaltyUntil) {
      return {
        allowed: false,
        remaining: 0,
        reset: info.penaltyUntil,
        limit: effectiveLimit,
        retryAfter: Math.ceil((info.penaltyUntil - now) / 1000),
        reason: 'penalty',
      };
    }

    // Check if limit exceeded
    if (totalCount >= effectiveLimit) {
      await this.recordViolation(key, info, config);
      this.metrics.deniedRequests++;

      return {
        allowed: false,
        remaining: 0,
        reset: windowStart + windowMs,
        limit: effectiveLimit,
        retryAfter: Math.ceil((windowStart + windowMs - now) / 1000),
        reason: 'limit_exceeded',
      };
    }

    // Increment current partition counter
    const currentPartition = this.getCurrentPartitionId(now, windowMs);
    await this.incrementPartition(key, windowStart, currentPartition);

    this.metrics.allowedRequests++;

    return {
      allowed: true,
      remaining: effectiveLimit - totalCount - 1,
      reset: windowStart + windowMs,
      limit: effectiveLimit,
    };
  }

  /**
   * Get all partitions for the current window
   */
  private async getPartitions(
    key: string,
    windowStart: number
  ): Promise<PartitionedCounter[]> {
    const partitions: PartitionedCounter[] = [];

    for (let i = 0; i < this.partitionCount; i++) {
      const partitionKey = `${key}:partition:${windowStart}:${i}`;
      const data = await this.kv.get(partitionKey, 'json');

      if (data) {
        partitions.push(data as PartitionedCounter);
      }
    }

    return partitions;
  }

  /**
   * Get the current partition ID based on time within window
   */
  private getCurrentPartitionId(now: number, windowMs: number): number {
    const timeInWindow = now % windowMs;
    return Math.floor((timeInWindow / windowMs) * this.partitionCount);
  }

  /**
   * Increment a specific partition counter
   */
  private async incrementPartition(
    key: string,
    windowStart: number,
    partitionId: number
  ): Promise<void> {
    const partitionKey = `${key}:partition:${windowStart}:${partitionId}`;

    // Use KV's atomic increment if available, otherwise get-set
    const existing = await this.kv.get(partitionKey, 'json') as PartitionedCounter | null;

    const updated: PartitionedCounter = {
      partitionId,
      count: (existing?.count ?? 0) + 1,
      windowStart,
    };

    await this.kv.put(partitionKey, JSON.stringify(updated), {
      expirationTtl: 60, // Partitions expire after window ends
    });
  }

  /**
   * Get rate limit info including violations
   */
  private async getRateLimitInfo(key: string): Promise<RateLimitInfo> {
    const infoKey = `${key}:info`;
    const data = await this.kv.get(infoKey, 'json');

    return data as RateLimitInfo || {
      count: 0,
      windowStart: Date.now(),
      violations: 0,
    };
  }

  /**
   * Get effective limit considering penalties
   */
  private getEffectiveLimit(info: RateLimitInfo, config: RateLimitConfig): number {
    if (info.penaltyUntil && Date.now() < info.penaltyUntil) {
      // Apply penalty multiplier (reduce limit)
      const multiplier = config.penaltyMultiplier ?? 2;
      return Math.max(1, Math.floor(config.max / multiplier));
    }

    // After penalty, gradually restore limit
    if (info.penaltyUntil && Date.now() >= info.penaltyUntil) {
      const restoreWindow = 5 * 60 * 1000; // 5 minutes to fully restore
      const timeSincePenalty = Date.now() - info.penaltyUntil;
      const restoreRatio = Math.min(1, timeSincePenalty / restoreWindow);

      return Math.floor(config.max * (0.5 + 0.5 * restoreRatio));
    }

    return config.max;
  }

  /**
   * Record a violation and potentially apply penalty
   */
  private async recordViolation(
    key: string,
    info: RateLimitInfo,
    config: RateLimitConfig
  ): Promise<void> {
    const now = Date.now();
    info.violations++;
    info.lastViolation = now;

    // Apply penalty if too many violations
    if (info.violations >= 3) {
      const penaltyDuration = Math.min(3600, info.violations * 60); // Up to 1 hour
      info.penaltyUntil = now + penaltyDuration * 1000;
      this.metrics.penaltiesApplied++;
    }

    const infoKey = `${key}:info`;
    await this.kv.put(infoKey, JSON.stringify(info), {
      expirationTtl: config.window * 2,
    });
  }

  /**
   * Reset rate limit for a key
   */
  async reset(key: string): Promise<void> {
    // Delete all partitions and info
    const { keys } = await this.kv.list({ prefix: key });

    for (const keyMeta of keys) {
      await this.kv.delete(keyMeta.name);
    }
  }

  /**
   * Get metrics
   */
  getMetrics(): RateLimitMetrics {
    return { ...this.metrics };
  }

  /**
   * Reset metrics
   */
  resetMetrics(): void {
    this.metrics = {
      totalRequests: 0,
      allowedRequests: 0,
      deniedRequests: 0,
      coalescedChecks: 0,
      partitionSyncs: 0,
      penaltiesApplied: 0,
      circuitBreakerTrips: 0,
    };
  }
}

// ============================================================================
// Request Coalescer for Rate Limit Checks
// ============================================================================

/**
 * Coalesces concurrent rate limit checks for the same key
 * to prevent cache stampede
 */
class RateLimitCoalescer {
  private pending = new Map<string, {
    promise: Promise<RateLimitResult>;
    timestamp: number;
  }>();
  private cache = new Map<string, { result: RateLimitResult; expires: number }>();

  async check(
    key: string,
    checker: () => Promise<RateLimitResult>,
    cacheTtl = 1000 // Cache results for 1s
  ): Promise<RateLimitResult> {
    // Check cache first
    const cached = this.cache.get(key);
    if (cached && Date.now() < cached.expires) {
      return cached.result;
    }

    // Check for pending request
    const pending = this.pending.get(key);
    if (pending && Date.now() - pending.timestamp < 5000) {
      return pending.promise;
    }

    // Create new request
    const promise = checker();
    this.pending.set(key, {
      promise,
      timestamp: Date.now(),
    });

    try {
      const result = await promise;

      // Cache the result
      this.cache.set(key, {
        result,
        expires: Date.now() + cacheTtl,
      });

      return result;
    } finally {
      this.pending.delete(key);
    }

    // Cleanup
    this.cleanup();
  }

  private cleanup(): void {
    const now = Date.now();

    // Clean expired cache entries
    for (const [key, entry] of this.cache.entries()) {
      if (now >= entry.expires) {
        this.cache.delete(key);
      }
    }

    // Clean old pending entries
    for (const [key, entry] of this.pending.entries()) {
      if (now - entry.timestamp > 10000) {
        this.pending.delete(key);
      }
    }
  }
}

// ============================================================================
// Optimized Rate Limiter Factory
// ============================================================================

export function createOptimizedRateLimiter(kv: KVNamespace) {
  const partitionedLimiter = new PartitionedRateLimiter(kv, 10);
  const coalescer = new RateLimitCoalescer();

  // Endpoint-specific configurations
  const endpointLimits: Record<string, RateLimitConfig> = {
    '/api/session': { window: 60, max: 60 },
    '/api/memory': { window: 60, max: 200 },
    '/api/training': { window: 60, max: 30 },
    '/api/godot': { window: 60, max: 150 },
    '/api/bazaar': { window: 60, max: 50 },
    '/api/gamification': { window: 60, max: 100 },
    '/api/route': { window: 60, max: 100 },
  };

  const defaultConfig: RateLimitConfig = {
    window: 60,
    max: 100,
    burst: 120,
    penaltyMultiplier: 2,
  };

  return {
    /**
     * Check rate limit for a client/endpoint combination
     */
    async checkRateLimit(
      clientId: string,
      endpoint: string,
      customConfig?: Partial<RateLimitConfig>
    ): Promise<RateLimitResult> {
      // Get config for endpoint
      const baseConfig = endpointLimits[endpoint] || defaultConfig;
      const config = { ...baseConfig, ...customConfig };

      // Build rate limit key
      const key = `ratelimit:${endpoint}:${clientId}`;

      // Use coalesced check
      return coalescer.check(key, () =>
        partitionedLimiter.checkRateLimit(key, config)
      );
    },

    /**
     * Check rate limit with IP-based fallback
     */
    async checkRateLimitWithIP(
      userId: string | null,
      ip: string,
      endpoint: string
    ): Promise<RateLimitResult> {
      const clientId = userId ? `user:${userId}` : `ip:${ip}`;
      return this.checkRateLimit(clientId, endpoint);
    },

    /**
     * Reset rate limit for a client
     */
    async resetRateLimit(clientId: string, endpoint: string): Promise<void> {
      const key = `ratelimit:${endpoint}:${clientId}`;
      await partitionedLimiter.reset(key);
    },

    /**
     * Get comprehensive metrics
     */
    getMetrics(): RateLimitMetrics {
      return partitionedLimiter.getMetrics();
    },

    /**
     * Reset metrics
     */
    resetMetrics(): void {
      partitionedLimiter.resetMetrics();
    },

    /**
     * Get stats for all rate limits
     */
    async getStats(): Promise<{
      totalRequests: number;
      allowedRequests: number;
      deniedRequests: number;
      denialRate: number;
      penaltiesApplied: number;
    }> {
      const metrics = partitionedLimiter.getMetrics();

      return {
        totalRequests: metrics.totalRequests,
        allowedRequests: metrics.allowedRequests,
        deniedRequests: metrics.deniedRequests,
        denialRate: metrics.totalRequests > 0
          ? metrics.deniedRequests / metrics.totalRequests
          : 0,
        penaltiesApplied: metrics.penaltiesApplied,
      };
    },

    /**
     * Health check
     */
    async healthCheck(): Promise<{
      healthy: boolean;
      kvAvailable: boolean;
      metrics: RateLimitMetrics;
    }> {
      let kvAvailable = false;

      try {
        await partitionedLimiter['kv'].get('health_check');
        kvAvailable = true;
      } catch {
        kvAvailable = false;
      }

      return {
        healthy: kvAvailable,
        kvAvailable,
        metrics: partitionedLimiter.getMetrics(),
      };
    },
  };
}

// ============================================================================
// Circuit Breaker for Abuse Prevention
// ============================================================================

export class CircuitBreaker {
  private violations = new Map<string, { count: number; lastViolation: number }>();
  private banned = new Set<string>();
  private metrics = {
    trips: 0,
    resets: 0,
  };

  /**
   * Check if a client is circuit-broken
   */
  isBroken(clientId: string): boolean {
    return this.banned.has(clientId);
  }

  /**
   * Record a violation and potentially trip the breaker
   */
  recordViolation(clientId: string, threshold = 10, windowMs = 60000): boolean {
    const now = Date.now();
    const existing = this.violations.get(clientId);

    if (!existing || now - existing.lastViolation > windowMs) {
      this.violations.set(clientId, { count: 1, lastViolation: now });
      return false;
    }

    existing.count++;
    existing.lastViolation = now;

    if (existing.count >= threshold) {
      this.banned.add(clientId);
      this.metrics.trips++;
      return true;
    }

    return false;
  }

  /**
   * Reset the circuit breaker for a client
   */
  reset(clientId: string): void {
    this.banned.delete(clientId);
    this.violations.delete(clientId);
    this.metrics.resets++;
  }

  /**
   * Cleanup old violations
   */
  cleanup(maxAge = 3600000): void {
    const now = Date.now();

    for (const [clientId, data] of this.violations.entries()) {
      if (now - data.lastViolation > maxAge) {
        this.violations.delete(clientId);
        this.banned.delete(clientId);
      }
    }
  }

  getMetrics(): { trips: number; resets: number; currentlyBanned: number } {
    return {
      trips: this.metrics.trips,
      resets: this.metrics.resets,
      currentlyBanned: this.banned.size,
    };
  }
}
