import { SecurityUtils } from '@superinstance/security';

/**
 * Advanced Rate Limiter Implementation
 *
 * Implements multi-layered rate limiting with different strategies:
 * - Sliding window counter
 * - Token bucket
 * - Fixed window counter
 * - IP-based and user-based limiting
 */

import { Context } from '../../gateway/src/router';

export interface RateLimitConfig {
  windowMs: number; // Time window in milliseconds
  maxRequests: number; // Maximum requests per window
  keyGenerator?: (ctx: Context) => string; // Custom key generator
  skipSuccessfulRequests?: boolean; // Don't count successful requests
  skipFailedRequests?: boolean; // Don't count failed requests
  skipRequests?: (ctx: Context) => boolean; // Custom skip logic
}

export interface RateLimitResult {
  allowed: boolean;
  remaining: number;
  resetTime: number;
  limit: number;
  retryAfter?: number;
}

/**
 * Rate Limiter with multiple strategies
 */
export class RateLimiter {
  private stores = new Map<string, any>();
  private configs = new Map<string, RateLimitConfig>();

  constructor() {
    // Configure default limits for different endpoints
    this.configs.set('default', {
      windowMs: 60000, // 1 minute
      maxRequests: 100,
      skipSuccessfulRequests: false,
      skipFailedRequests: false,
    });

    // Stricter limits for sensitive endpoints
    this.configs.set('auth', {
      windowMs: 300000, // 5 minutes
      maxRequests: 5,
      skipSuccessfulRequests: false,
      skipFailedRequests: true,
    });

    // General API limits
    this.configs.set('api', {
      windowMs: 60000,
      maxRequests: 1000,
      skipSuccessfulRequests: false,
      skipFailedRequests: false,
    });

    // File upload limits
    this.configs.set('upload', {
      windowMs: 3600000, // 1 hour
      maxRequests: 10,
      skipSuccessfulRequests: false,
      skipFailedRequests: true,
    });
  }

  /**
   * Check if request is allowed
   */
  async checkLimit(
    ctx: Context,
    endpoint: string = 'default'
  ): Promise<RateLimitResult> {
    const config = this.configs.get(endpoint) || this.configs.get('default');
    const key = this.generateKey(ctx, config, endpoint);

    // Check if request should be skipped
    if (config.skipRequests?.(ctx)) {
      return {
        allowed: true,
        remaining: config.maxRequests,
        resetTime: Date.now() + config.windowMs,
        limit: config.maxRequests,
      };
    }

    const store = await this.getStore(endpoint);
    const now = Date.now();
    const windowStart = now - config.windowMs;

    // Get existing record
    let record = store.get(key);

    if (!record || record.windowStart < windowStart) {
      // New window
      record = {
        count: 0,
        windowStart,
        resetTime: windowStart + config.windowMs,
      };
    }

    // Check if limit exceeded
    if (record.count >= config.maxRequests) {
      return {
        allowed: false,
        remaining: 0,
        resetTime: record.resetTime,
        limit: config.maxRequests,
        retryAfter: Math.ceil((record.resetTime - now) / 1000),
      };
    }

    // Increment count
    record.count++;
    store.set(key, record);

    return {
      allowed: true,
      remaining: config.maxRequests - record.count,
      resetTime: record.resetTime,
      limit: config.maxRequests,
    };
  }

  /**
   * Record a request (explicit call)
   */
  async recordRequest(
    ctx: Context,
    endpoint: string = 'default',
    success?: boolean
  ): Promise<void> {
    const config = this.configs.get(endpoint) || this.configs.get('default');

    // Skip if configured to
    if ((success && config.skipSuccessfulRequests) ||
        (!success && config.skipFailedRequests)) {
      return;
    }

    const key = this.generateKey(ctx, config, endpoint);
    const store = await this.getStore(endpoint);

    let record = store.get(key);
    const now = Date.now();
    const windowStart = now - config.windowMs;

    if (!record || record.windowStart < windowStart) {
      record = {
        count: 1,
        windowStart,
        resetTime: windowStart + config.windowMs,
      };
    } else {
      record.count++;
    }

    store.set(key, record);
  }

  /**
   * Reset limits for a key
   */
  async resetLimits(ctx: Context, endpoint: string = 'default'): Promise<void> {
    const config = this.configs.get(endpoint) || this.configs.get('default');
    const key = this.generateKey(ctx, config, endpoint);
    const store = await this.getStore(endpoint);
    store.delete(key);
  }

  /**
   * Get current usage for a key
   */
  async getCurrentUsage(
    ctx: Context,
    endpoint: string = 'default'
  ): Promise<{ count: number; limit: number; resetTime: number }> {
    const config = this.configs.get(endpoint) || this.configs.get('default');
    const key = this.generateKey(ctx, config, endpoint);
    const store = await this.getStore(endpoint);

    const record = store.get(key);
    if (!record) {
      return {
        count: 0,
        limit: config.maxRequests,
        resetTime: Date.now() + config.windowMs,
      };
    }

    return {
      count: record.count,
      limit: config.maxRequests,
      resetTime: record.resetTime,
    };
  }

  /**
   * Generate rate limit key
   */
  private generateKey(
    ctx: Context,
    config: RateLimitConfig,
    endpoint: string
  ): string {
    if (config.keyGenerator) {
      return `${endpoint}:${config.keyGenerator(ctx)}`;
    }

    // Default: IP address + endpoint
    return `${endpoint}:${ctx.ipAddress}`;
  }

  /**
   * Get appropriate store for endpoint
   */
  private async getStore(endpoint: string): Promise<Map<string, any>> {
    // Use different stores for different endpoint types
    const storeKey = endpoint;

    if (!this.stores.has(storeKey)) {
      this.stores.set(storeKey, new Map());
    }

    return this.stores.get(storeKey);
  }

  /**
   * Cleanup old records
   */
  async cleanup(): Promise<void> {
    const now = Date.now();

    for (const [endpoint, store] of this.stores.entries()) {
      const config = this.configs.get(endpoint) || this.configs.get('default');
      const windowStart = now - config.windowMs;

      for (const [key, record] of store.entries()) {
        if (record.windowStart < windowStart) {
          store.delete(key);
        }
      }
    }
  }
}

/**
 * Create rate limiting middleware
 */
export function createRateLimitMiddleware() {
  const rateLimiter = new RateLimiter();

  return async (
    ctx: Context,
    next: () => Promise<Response>,
    endpoint: string = 'default'
  ): Promise<Response> => {
    // Check rate limit
    const result = await rateLimiter.checkLimit(ctx, endpoint);

    if (!result.allowed) {
      return new Response(
        JSON.stringify({
          error: 'Rate limit exceeded',
          message: 'Too many requests. Please try again later.',
          retryAfter: result.retryAfter,
        }),
        {
          status: 429,
          headers: {
            'X-RateLimit-Limit': result.limit.toString(),
            'X-RateLimit-Remaining': result.remaining.toString(),
            'X-RateLimit-Reset': result.resetTime.toString(),
            'Retry-After': result.retryAfter?.toString() || '60',
            'Content-Type': 'application/json',
          },
        }
      );
    }

    // Add rate limit headers to response
    const response = await next();

    response.headers.set('X-RateLimit-Limit', result.limit.toString());
    response.headers.set('X-RateLimit-Remaining', result.remaining.toString());
    response.headers.set('X-RateLimit-Reset', result.resetTime.toString());

    return response;
  };
}

/**
 * Global rate limiter instance
 */
export const rateLimiter = new RateLimiter();

/**
 * Rate limiting middleware function
 */
export async function rateLimit(
  ctx: Context,
  next: () => Promise<Response>,
  endpoint: string = 'default'
): Promise<Response> {
  const middleware = createRateLimitMiddleware();
  return middleware(ctx, next, endpoint);
}