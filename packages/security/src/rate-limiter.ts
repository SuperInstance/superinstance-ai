/**
 * Rate Limiting and DDoS Protection
 *
 * Implements multiple rate limiting strategies to prevent abuse
 */

export interface RateLimitResult {
  allowed: boolean;
  remaining: number;
  resetTime: number;
  retryAfter?: number;
  error?: string;
}

export interface RateLimitConfig {
  maxRequests: number;
  windowMs: number;
  skipSuccessfulRequests?: boolean;
  skipFailedRequests?: boolean;
}

export class RateLimiter {
  private requests: Map<string, number[]> = new Map();
  private config: RateLimitConfig;

  constructor(config: RateLimitConfig) {
    this.config = config;
  }

  /**
   * Check if request is allowed
   */
  check(identifier: string): RateLimitResult {
    const now = Date.now();
    const windowStart = now - this.config.windowMs;

    // Get existing requests for this identifier
    let timestamps = this.requests.get(identifier) || [];

    // Remove old timestamps outside the window
    timestamps = timestamps.filter(timestamp => timestamp > windowStart);

    // Check if limit exceeded
    if (timestamps.length >= this.config.maxRequests) {
      const oldestRequest = timestamps[0];
      const retryAfter = Math.ceil((oldestRequest + this.config.windowMs - now) / 1000);

      return {
        allowed: false,
        remaining: 0,
        resetTime: oldestRequest + this.config.windowMs,
        retryAfter,
        error: 'Rate limit exceeded',
      };
    }

    // Add current request
    timestamps.push(now);
    this.requests.set(identifier, timestamps);

    return {
      allowed: true,
      remaining: this.config.maxRequests - timestamps.length,
      resetTime: now + this.config.windowMs,
    };
  }

  /**
   * Reset rate limit for identifier
   */
  reset(identifier: string): void {
    this.requests.delete(identifier);
  }

  /**
   * Clean up old entries
   */
  cleanup(): void {
    const now = Date.now();
    const windowStart = now - this.config.windowMs;

    for (const [identifier, timestamps] of this.requests.entries()) {
      const filtered = timestamps.filter(timestamp => timestamp > windowStart);
      if (filtered.length === 0) {
        this.requests.delete(identifier);
      } else {
        this.requests.set(identifier, filtered);
      }
    }
  }
}

/**
 * Sliding Window Rate Limiter
 */
export class SlidingWindowRateLimiter {
  private windows: Map<string, { count: number; resetTime: number }> = new Map();
  private config: RateLimitConfig;

  constructor(config: RateLimitConfig) {
    this.config = config;
  }

  check(identifier: string): RateLimitResult {
    const now = Date.now();
    const window = this.windows.get(identifier);

    if (!window || now > window.resetTime) {
      // Create new window
      this.windows.set(identifier, {
        count: 1,
        resetTime: now + this.config.windowMs,
      });

      return {
        allowed: true,
        remaining: this.config.maxRequests - 1,
        resetTime: now + this.config.windowMs,
      };
    }

    if (window.count >= this.config.maxRequests) {
      const retryAfter = Math.ceil((window.resetTime - now) / 1000);

      return {
        allowed: false,
        remaining: 0,
        resetTime: window.resetTime,
        retryAfter,
        error: 'Rate limit exceeded',
      };
    }

    window.count++;

    return {
      allowed: true,
      remaining: this.config.maxRequests - window.count,
      resetTime: window.resetTime,
    };
  }

  reset(identifier: string): void {
    this.windows.delete(identifier);
  }
}

/**
 * Token Bucket Rate Limiter
 */
export class TokenBucketRateLimiter {
  private buckets: Map<string, { tokens: number; lastRefill: number }> = new Map();
  private config: RateLimitConfig;
  private refillRate: number; // tokens per ms

  constructor(config: RateLimitConfig) {
    this.config = config;
    this.refillRate = config.maxRequests / config.windowMs;
  }

  check(identifier: string): RateLimitResult {
    const now = Date.now();
    let bucket = this.buckets.get(identifier);

    if (!bucket) {
      bucket = {
        tokens: this.config.maxRequests,
        lastRefill: now,
      };
    }

    // Refill tokens
    const timePassed = now - bucket.lastRefill;
    const tokensToAdd = Math.floor(timePassed * this.refillRate);
    bucket.tokens = Math.min(this.config.maxRequests, bucket.tokens + tokensToAdd);
    bucket.lastRefill = now;

    // Check if tokens available
    if (bucket.tokens < 1) {
      const retryAfter = Math.ceil((1 - bucket.tokens) / this.refillRate / 1000);

      return {
        allowed: false,
        remaining: 0,
        resetTime: now + retryAfter * 1000,
        retryAfter,
        error: 'Rate limit exceeded',
      };
    }

    // Consume token
    bucket.tokens--;
    this.buckets.set(identifier, bucket);

    return {
      allowed: true,
      remaining: Math.floor(bucket.tokens),
      resetTime: now + this.config.windowMs,
    };
  }

  reset(identifier: string): void {
    this.buckets.delete(identifier);
  }
}

/**
 * IP Ban Manager
 */
export class IPBanManager {
  private bannedIPs: Map<string, { bannedAt: number; duration: number; reason: string }> = new Map();

  /**
   * Ban IP address
   */
  ban(ip: string, duration: number, reason: string): void {
    this.bannedIPs.set(ip, {
      bannedAt: Date.now(),
      duration,
      reason,
    });
  }

  /**
   * Check if IP is banned
   */
  isBanned(ip: string): { banned: boolean; reason?: string; remainingTime?: number } {
    const ban = this.bannedIPs.get(ip);

    if (!ban) {
      return { banned: false };
    }

    const now = Date.now();
    const elapsed = now - ban.bannedAt;

    if (elapsed > ban.duration) {
      this.bannedIPs.delete(ip);
      return { banned: false };
    }

    return {
      banned: true,
      reason: ban.reason,
      remainingTime: ban.duration - elapsed,
    };
  }

  /**
   * Unban IP address
   */
  unban(ip: string): void {
    this.bannedIPs.delete(ip);
  }

  /**
   * Clean up expired bans
   */
  cleanup(): void {
    const now = Date.now();

    for (const [ip, ban] of this.bannedIPs.entries()) {
      if (now - ban.bannedAt > ban.duration) {
        this.bannedIPs.delete(ip);
      }
    }
  }
}

/**
 * Rate Limit Middleware Factory
 */
export class RateLimitMiddleware {
  private limiters: Map<string, RateLimiter> = new Map();
  private ipBanManager = new IPBanManager();

  /**
   * Create rate limit middleware
   */
  static create(config: RateLimitConfig): RateLimiter {
    return new RateLimiter(config);
  }

  /**
   * Create sliding window rate limit middleware
   */
  static createSlidingWindow(config: RateLimitConfig): SlidingWindowRateLimiter {
    return new SlidingWindowRateLimiter(config);
  }

  /**
   * Create token bucket rate limit middleware
   */
  static createTokenBucket(config: RateLimitConfig): TokenBucketRateLimiter {
    return new TokenBucketRateLimiter(config);
  }
}

/**
 * Cloudflare Workers KV Rate Limiter
 */
export class CloudflareKVRateLimiter {
  private kv: KVNamespace;
  private config: RateLimitConfig;

  constructor(kv: KVNamespace, config: RateLimitConfig) {
    this.kv = kv;
    this.config = config;
  }

  async check(identifier: string): Promise<RateLimitResult> {
    const now = Date.now();
    const key = `ratelimit:${identifier}`;

    const data = await this.kv.get(key, 'json');
    const requests: number[] = data ? (data as { requests: number[] }).requests : [];

    const windowStart = now - this.config.windowMs;
    const validRequests = requests.filter(timestamp => timestamp > windowStart);

    if (validRequests.length >= this.config.maxRequests) {
      const oldestRequest = validRequests[0];
      const retryAfter = Math.ceil((oldestRequest + this.config.windowMs - now) / 1000);

      return {
        allowed: false,
        remaining: 0,
        resetTime: oldestRequest + this.config.windowMs,
        retryAfter,
        error: 'Rate limit exceeded',
      };
    }

    validRequests.push(now);
    await this.kv.put(key, JSON.stringify({ requests: validRequests }), {
      expirationTtl: Math.ceil(this.config.windowMs / 1000),
    });

    return {
      allowed: true,
      remaining: this.config.maxRequests - validRequests.length,
      resetTime: now + this.config.windowMs,
    };
  }

  async reset(identifier: string): Promise<void> {
    const key = `ratelimit:${identifier}`;
    await this.kv.delete(key);
  }
}

/**
 * Whitelist/Blacklist Manager
 */
export class AccessControlManager {
  private whitelist: Set<string> = new Set();
  private blacklist: Set<string> = new Set();

  /**
   * Add to whitelist
   */
  addToWhitelist(identifier: string): void {
    this.whitelist.add(identifier);
  }

  /**
   * Add to blacklist
   */
  addToBlacklist(identifier: string): void {
    this.blacklist.add(identifier);
  }

  /**
   * Remove from whitelist
   */
  removeFromWhitelist(identifier: string): void {
    this.whitelist.delete(identifier);
  }

  /**
   * Remove from blacklist
   */
  removeFromBlacklist(identifier: string): void {
    this.blacklist.delete(identifier);
  }

  /**
   * Check if identifier is allowed
   */
  isAllowed(identifier: string): { allowed: boolean; reason?: string } {
    // Blacklist takes precedence
    if (this.blacklist.has(identifier)) {
      return { allowed: false, reason: 'Identifier is blacklisted' };
    }

    // If whitelist is configured, only whitelisted identifiers are allowed
    if (this.whitelist.size > 0 && !this.whitelist.has(identifier)) {
      return { allowed: false, reason: 'Identifier not in whitelist' };
    }

    return { allowed: true };
  }

  /**
   * Get whitelist
   */
  getWhitelist(): string[] {
    return Array.from(this.whitelist);
  }

  /**
   * Get blacklist
   */
  getBlacklist(): string[] {
    return Array.from(this.blacklist);
  }
}

export default {
  RateLimiter,
  SlidingWindowRateLimiter,
  TokenBucketRateLimiter,
  IPBanManager,
  CloudflareKVRateLimiter,
  AccessControlManager,
};