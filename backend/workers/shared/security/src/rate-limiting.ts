/**
 * Advanced Rate Limiting and DDoS Protection
 *
 * Production-grade rate limiting for SuperInstance.AI
 * Implements sliding window, token bucket, and IP-based limiting
 */

import * as crypto from 'crypto';

export interface RateLimitConfig {
  windowMs: number; // Time window in milliseconds
  maxRequests: number; // Maximum requests per window
  skipFailedRequests?: boolean; // Don't count failed requests
  skipSuccessfulRequests?: boolean; // Don't count successful requests
  keyGenerator?: (request: Request) => string; // Custom key generator
  skip?: (request: Request) => boolean; // Skip rate limiting for certain requests
}

export interface RateLimitResult {
  allowed: boolean;
  limit: number;
  remaining: number;
  reset: number;
  retryAfter?: number;
}

export interface DDoSProtectionConfig {
  threshold: number; // Requests per minute to trigger DDoS protection
  banDurationMs: number; // How long to ban IP
  whitelist: string[]; // IPs to never ban
  blacklist: string[]; // IPs to always ban
}

/**
 * Sliding Window Rate Limiter
 */
export class SlidingWindowRateLimiter {
  private requests: Map<string, number[]> = new Map();
  private config: RateLimitConfig;

  constructor(config: RateLimitConfig) {
    this.config = config;
    this.startCleanupInterval();
  }

  /**
   * Check if request is allowed
   */
  async check(request: Request): Promise<RateLimitResult> {
    // Check if should skip
    if (this.config.skip && this.config.skip(request)) {
      return {
        allowed: true,
        limit: this.config.maxRequests,
        remaining: this.config.maxRequests,
        reset: Date.now() + this.config.windowMs,
      };
    }

    const key = this.getKey(request);
    const now = Date.now();
    const windowStart = now - this.config.windowMs;

    // Get existing timestamps for this key
    let timestamps = this.requests.get(key) || [];

    // Remove timestamps outside the current window
    timestamps = timestamps.filter(timestamp => timestamp > windowStart);

    // Check if limit exceeded
    const allowed = timestamps.length < this.config.maxRequests;

    if (allowed) {
      // Add current timestamp
      timestamps.push(now);
      this.requests.set(key, timestamps);
    }

    // Calculate result
    const resetTime = timestamps.length > 0
      ? timestamps[0] + this.config.windowMs
      : now + this.config.windowMs;

    const remaining = Math.max(0, this.config.maxRequests - timestamps.length);

    return {
      allowed,
      limit: this.config.maxRequests,
      remaining,
      reset: resetTime,
      retryAfter: allowed ? undefined : Math.ceil(this.config.windowMs / 1000),
    };
  }

  /**
   * Reset rate limit for a key
   */
  reset(key: string): void {
    this.requests.delete(key);
  }

  /**
   * Get rate limit key
   */
  private getKey(request: Request): string {
    if (this.config.keyGenerator) {
      return this.config.keyGenerator(request);
    }

    // Default: use IP address
    const ip = this.extractIpAddress(request);
    return `rate_limit:${ip}`;
  }

  /**
   * Extract IP address from request
   */
  private extractIpAddress(request: Request): string {
    return (
      request.headers.get('CF-Connecting-IP') ||
      request.headers.get('X-Forwarded-For')?.split(',')[0]?.trim() ||
      request.headers.get('X-Real-IP') ||
      'unknown'
    );
  }

  /**
   * Start cleanup interval
   */
  private startCleanupInterval(): void {
    // Clean up old data every minute
    setInterval(() => {
      this.cleanup();
    }, 60000);
  }

  /**
   * Clean up old data
   */
  private cleanup(): void {
    const now = Date.now();
    const windowStart = now - this.config.windowMs;

    for (const [key, timestamps] of this.requests.entries()) {
      const filtered = timestamps.filter(ts => ts > windowStart);

      if (filtered.length === 0) {
        this.requests.delete(key);
      } else {
        this.requests.set(key, filtered);
      }
    }
  }

  /**
   * Get statistics
   */
  getStats(): {
    totalKeys: number;
    totalRequests: number;
  } {
    let totalRequests = 0;

    for (const timestamps of this.requests.values()) {
      totalRequests += timestamps.length;
    }

    return {
      totalKeys: this.requests.size,
      totalRequests,
    };
  }
}

/**
 * Token Bucket Rate Limiter
 */
export class TokenBucketRateLimiter {
  private buckets: Map<string, { tokens: number; lastRefill: number }> = new Map();
  private capacity: number;
  private refillRate: number; // Tokens per second
  private refillInterval: number;

  constructor(capacity: number, refillRate: number) {
    this.capacity = capacity;
    this.refillRate = refillRate;
    this.refillInterval = 1000 / refillRate; // ms per token
    this.startCleanupInterval();
  }

  /**
   * Check if request is allowed
   */
  async check(request: Request, tokens = 1): Promise<RateLimitResult> {
    const key = this.getKey(request);
    const now = Date.now();

    // Get or create bucket
    let bucket = this.buckets.get(key);

    if (!bucket) {
      bucket = { tokens: this.capacity, lastRefill: now };
      this.buckets.set(key, bucket);
    }

    // Refill tokens
    const timeSinceLastRefill = now - bucket.lastRefill;
    const tokensToAdd = Math.floor(timeSinceLastRefill / this.refillInterval);
    bucket.tokens = Math.min(this.capacity, bucket.tokens + tokensToAdd);
    bucket.lastRefill = now;

    // Check if enough tokens
    const allowed = bucket.tokens >= tokens;

    if (allowed) {
      bucket.tokens -= tokens;
    }

    return {
      allowed,
      limit: this.capacity,
      remaining: bucket.tokens,
      reset: now + (this.capacity - bucket.tokens) * this.refillInterval,
      retryAfter: allowed ? undefined : Math.ceil(tokens * this.refillInterval / 1000),
    };
  }

  /**
   * Get rate limit key
   */
  private getKey(request: Request): string {
    const ip = this.extractIpAddress(request);
    return `token_bucket:${ip}`;
  }

  /**
   * Extract IP address from request
   */
  private extractIpAddress(request: Request): string {
    return (
      request.headers.get('CF-Connecting-IP') ||
      request.headers.get('X-Forwarded-For')?.split(',')[0]?.trim() ||
      request.headers.get('X-Real-IP') ||
      'unknown'
    );
  }

  /**
   * Start cleanup interval
   */
  private startCleanupInterval(): void {
    setInterval(() => {
      this.cleanup();
    }, 60000);
  }

  /**
   * Clean up old buckets
   */
  private cleanup(): void {
    const now = Date.now();
    const expiryTime = now - 60000; // 1 minute

    for (const [key, bucket] of this.buckets.entries()) {
      if (bucket.lastRefill < expiryTime && bucket.tokens === this.capacity) {
        this.buckets.delete(key);
      }
    }
  }
}

/**
 * DDoS Protection
 */
export class DDoSProtection {
  private requestCounts: Map<string, number[]> = new Map();
  private bannedIps: Map<string, number> = new Map(); // ip -> banExpiry
  private config: DDoSProtectionConfig;

  constructor(config: DDoSProtectionConfig) {
    this.config = {
      threshold: 1000, // 1000 requests per minute
      banDurationMs: 300000, // 5 minutes
      whitelist: [],
      blacklist: [],
      ...config,
    };

    this.startCleanupInterval();
  }

  /**
   * Check if IP is banned
   */
  isBanned(ip: string): boolean {
    // Check whitelist first
    if (this.config.whitelist.includes(ip)) {
      return false;
    }

    // Check blacklist
    if (this.config.blacklist.includes(ip)) {
      return true;
    }

    // Check if temporarily banned
    const banExpiry = this.bannedIps.get(ip);
    if (banExpiry) {
      if (Date.now() > banExpiry) {
        // Ban expired
        this.bannedIps.delete(ip);
        return false;
      }
      return true;
    }

    return false;
  }

  /**
   * Ban an IP address
   */
  banIp(ip: string, duration?: number): void {
    const banDuration = duration || this.config.banDurationMs;
    this.bannedIps.set(ip, Date.now() + banDuration);
  }

  /**
   * Unban an IP address
   */
  unbanIp(ip: string): void {
    this.bannedIps.delete(ip);
  }

  /**
   * Check request rate
   */
  checkRequestRate(request: Request): { allowed: boolean; reason?: string } {
    const ip = this.extractIpAddress(request);

    // Check if banned
    if (this.isBanned(ip)) {
      return {
        allowed: false,
        reason: 'IP is banned',
      };
    }

    // Track request
    const now = Date.now();
    const oneMinuteAgo = now - 60000;

    let timestamps = this.requestCounts.get(ip) || [];
    timestamps = timestamps.filter(ts => ts > oneMinuteAgo);
    timestamps.push(now);

    this.requestCounts.set(ip, timestamps);

    // Check if threshold exceeded
    if (timestamps.length > this.config.threshold) {
      this.banIp(ip);
      return {
        allowed: false,
        reason: 'Rate limit exceeded',
      };
    }

    return { allowed: true };
  }

  /**
   * Extract IP address from request
   */
  private extractIpAddress(request: Request): string {
    return (
      request.headers.get('CF-Connecting-IP') ||
      request.headers.get('X-Forwarded-For')?.split(',')[0]?.trim() ||
      request.headers.get('X-Real-IP') ||
      'unknown'
    );
  }

  /**
   * Start cleanup interval
   */
  private startCleanupInterval(): void {
    setInterval(() => {
      this.cleanup();
    }, 60000);
  }

  /**
   * Clean up old data
   */
  private cleanup(): void {
    const now = Date.now();
    const oneMinuteAgo = now - 60000;

    // Clean up request counts
    for (const [ip, timestamps] of this.requestCounts.entries()) {
      const filtered = timestamps.filter(ts => ts > oneMinuteAgo);

      if (filtered.length === 0) {
        this.requestCounts.delete(ip);
      } else {
        this.requestCounts.set(ip, filtered);
      }
    }

    // Clean up expired bans
    for (const [ip, expiry] of this.bannedIps.entries()) {
      if (now > expiry) {
        this.bannedIps.delete(ip);
      }
    }
  }

  /**
   * Get statistics
   */
  getStats(): {
    trackedIps: number;
    bannedIps: number;
    highRiskIps: number;
  } {
    let highRiskIps = 0;

    for (const timestamps of this.requestCounts.values()) {
      if (timestamps.length > this.config.threshold * 0.8) {
        highRiskIps++;
      }
    }

    return {
      trackedIps: this.requestCounts.size,
      bannedIps: this.bannedIps.size,
      highRiskIps,
    };
  }
}

/**
 * Advanced Rate Limiter with multiple strategies
 */
export class AdvancedRateLimiter {
  private slidingWindow: SlidingWindowRateLimiter;
  private tokenBucket: TokenBucketRateLimiter;
  private ddosProtection: DDoSProtection;

  constructor(
    slidingWindowConfig: RateLimitConfig,
    tokenBucketCapacity: number,
    tokenBucketRefillRate: number,
    ddosConfig: DDoSProtectionConfig
  ) {
    this.slidingWindow = new SlidingWindowRateLimiter(slidingWindowConfig);
    this.tokenBucket = new TokenBucketRateLimiter(tokenBucketCapacity, tokenBucketRefillRate);
    this.ddosProtection = new DDoSProtection(ddosConfig);
  }

  /**
   * Check request with all strategies
   */
  async check(request: Request): Promise<RateLimitResult & { ddosProtected: boolean }> {
    // Check DDoS protection first
    const ddosResult = this.ddosProtection.checkRequestRate(request);
    if (!ddosResult.allowed) {
      return {
        allowed: false,
        limit: 0,
        remaining: 0,
        reset: Date.now() + 300000,
        retryAfter: 300,
        ddosProtected: true,
      };
    }

    // Check sliding window rate limit
    const windowResult = await this.slidingWindow.check(request);
    if (!windowResult.allowed) {
      return {
        ...windowResult,
        ddosProtected: false,
      };
    }

    // Check token bucket
    const bucketResult = await this.tokenBucket.check(request);
    return {
      ...bucketResult,
      ddosProtected: false,
    };
  }

  /**
   * Get combined statistics
   */
  getStats(): {
    slidingWindow: ReturnType<SlidingWindowRateLimiter['getStats']>;
    tokenBucket: { buckets: number };
    ddos: ReturnType<DDoSProtection['getStats']>;
  } {
    return {
      slidingWindow: this.slidingWindow.getStats(),
      tokenBucket: {
        buckets: (this.tokenBucket as any).buckets?.size || 0,
      },
      ddos: this.ddosProtection.getStats(),
    };
  }
}

/**
 * Rate limit middleware factory
 */
export function createRateLimitMiddleware(config: RateLimitConfig) {
  const limiter = new SlidingWindowRateLimiter(config);

  return async (request: Request): Promise<{ allowed: boolean; response?: Response }> => {
    const result = await limiter.check(request);

    if (!result.allowed) {
      return {
        allowed: false,
        response: new Response(
          JSON.stringify({
            error: 'Too many requests',
            retryAfter: result.retryAfter,
          }),
          {
            status: 429,
            headers: {
              'Content-Type': 'application/json',
              'Retry-After': result.retryAfter?.toString() || '60',
              'X-RateLimit-Limit': result.limit.toString(),
              'X-RateLimit-Remaining': result.remaining.toString(),
              'X-RateLimit-Reset': new Date(result.reset).toISOString(),
            },
          }
        ),
      };
    }

    return { allowed: true };
  };
}

/**
 * Default rate limit configurations
 */
export const DEFAULT_RATE_LIMITS = {
  // Strict limits for authentication endpoints
  auth: {
    windowMs: 60000, // 1 minute
    maxRequests: 5,
  },

  // Standard API limits
  api: {
    windowMs: 60000, // 1 minute
    maxRequests: 100,
  },

  // Lenient limits for public endpoints
  public: {
    windowMs: 60000, // 1 minute
    maxRequests: 1000,
  },

  // File upload limits
  fileUpload: {
    windowMs: 3600000, // 1 hour
    maxRequests: 10,
  },

  // Webhook limits
  webhook: {
    windowMs: 60000, // 1 minute
    maxRequests: 100,
  },
} as const;

/**
 * Default DDoS protection configuration
 */
export const DEFAULT_DDOS_CONFIG: DDoSProtectionConfig = {
  threshold: 1000, // 1000 requests per minute
  banDurationMs: 300000, // 5 minutes
  whitelist: [],
  blacklist: [],
};

/**
 * Create rate limiter for specific endpoint type
 */
export function createRateLimiterForEndpoint(
  endpointType: keyof typeof DEFAULT_RATE_LIMITS
): SlidingWindowRateLimiter {
  return new SlidingWindowRateLimiter(DEFAULT_RATE_LIMITS[endpointType]);
}

/**
 * IP-based rate limiter for Cloudflare Workers
 */
export class CloudflareRateLimiter {
  private kvNamespace: KVNamespace;
  private config: RateLimitConfig;

  constructor(kvNamespace: KVNamespace, config: RateLimitConfig) {
    this.kvNamespace = kvNamespace;
    this.config = config;
  }

  /**
   * Check rate limit using KV storage
   */
  async check(request: Request): Promise<RateLimitResult> {
    const key = this.getKey(request);
    const now = Date.now();
    const windowStart = now - this.config.windowMs;

    // Get existing data
    const existing = await this.kvNamespace.get(key, 'json') as number[] || [];

    // Filter timestamps within window
    const validTimestamps = existing.filter(ts => ts > windowStart);

    // Check if limit exceeded
    const allowed = validTimestamps.length < this.config.maxRequests;

    if (allowed) {
      // Add current timestamp
      validTimestamps.push(now);

      // Store in KV
      await this.kvNamespace.put(
        key,
        JSON.stringify(validTimestamps),
        { expirationTtl: Math.ceil(this.config.windowMs / 1000) }
      );
    }

    const resetTime = validTimestamps.length > 0
      ? validTimestamps[0] + this.config.windowMs
      : now + this.config.windowMs;

    return {
      allowed,
      limit: this.config.maxRequests,
      remaining: Math.max(0, this.config.maxRequests - validTimestamps.length),
      reset: resetTime,
      retryAfter: allowed ? undefined : Math.ceil(this.config.windowMs / 1000),
    };
  }

  /**
   * Get rate limit key
   */
  private getKey(request: Request): string {
    const ip = request.headers.get('CF-Connecting-IP') || 'unknown';
    return `rate_limit:${ip}`;
  }
}
