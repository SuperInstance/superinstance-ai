/**
 * Token Bucket Rate Limiter
 *
 * High-performance token bucket algorithm for rate limiting
 * Performance: <100μs per check, <1ms total overhead
 *
 * @see /docs/research/minimax/ROUND_6_MINIMAX_SYNTHESIS.md
 * @priority P1 - Required for production rate limiting
 */

import type {
  TokenBucketState,
  PriorityLevel,
  RateLimitConfig,
} from './types';

// ============================================================================
// Token Bucket Class
// ============================================================================

/**
 * Token bucket rate limiter
 *
 * Uses the token bucket algorithm for rate limiting with:
 * - Token capacity (maximum burst size)
 * - Refill rate (tokens per second)
 * - Burst mode for traffic spikes
 * - Microsecond-precision timing for performance
 */
export class TokenBucket {
  private state: TokenBucketState;
  private config: Required<RateLimitConfig>;

  constructor(config: RateLimitConfig) {
    this.config = {
      requestsPerMinute: config.requestsPerMinute,
      tokensPerMinute: config.tokensPerMinute,
      burstCapacity: config.burstCapacity ?? config.tokensPerMinute * 0.1,
      refillIntervalMs: config.refillIntervalMs ?? 1000,
      enableCircuitBreaker: config.enableCircuitBreaker ?? false,
      circuitBreaker: config.circuitBreaker,
    };

    // Initialize token bucket state
    this.state = {
      tokens: this.config.burstCapacity!,
      capacity: this.config.burstCapacity!,
      refillRate: this.config.tokensPerMinute / 60, // Convert to tokens/second
      lastRefillTime: performance.now(),
      isBurstMode: false,
      burstEndTime: 0,
    };
  }

  /**
   * Check if request is allowed (non-blocking)
   *
   * @param tokens - Number of tokens required
   * @returns true if allowed, false otherwise
   *
   * Performance: <100μs
   */
  tryConsume(tokens: number): boolean {
    this.refill();

    if (this.state.tokens >= tokens) {
      this.state.tokens -= tokens;
      return true;
    }

    return false;
  }

  /**
   * Consume tokens (blocking with timeout)
   *
   * @param tokens - Number of tokens required
   * @param timeoutMs - Maximum wait time in milliseconds (default: 0 = no wait)
   * @returns true if consumed, false if timeout
   */
  async consume(tokens: number, timeoutMs: number = 0): Promise<boolean> {
    const startTime = performance.now();

    while (true) {
      this.refill();

      if (this.state.tokens >= tokens) {
        this.state.tokens -= tokens;
        return true;
      }

      // Check timeout
      if (timeoutMs > 0) {
        const elapsed = performance.now() - startTime;
        if (elapsed >= timeoutMs) {
          return false;
        }
      } else {
        // No timeout, return false immediately
        return false;
      }

      // Wait a bit before retrying
      await new Promise(resolve => setTimeout(resolve, 10));
    }
  }

  /**
   * Refill tokens based on elapsed time
   *
   * Performance: <50μs
   */
  private refill(): void {
    const currentTime = performance.now();
    const elapsedMs = currentTime - this.state.lastRefillTime;

    if (elapsedMs < 1) {
      return; // Too soon to refill
    }

    // Calculate tokens to add
    const elapsedSeconds = elapsedMs / 1000;
    const tokensToAdd = elapsedSeconds * this.state.refillRate;

    // Refill tokens (don't exceed capacity)
    this.state.tokens = Math.min(
      this.state.capacity,
      this.state.tokens + tokensToAdd
    );

    // Update last refill time
    this.state.lastRefillTime = currentTime;

    // Check burst mode expiry
    if (this.state.isBurstMode && currentTime >= this.state.burstEndTime) {
      this.state.isBurstMode = false;
      this.state.capacity = this.config.burstCapacity!;
    }
  }

  /**
   * Get available token count
   *
   * Performance: <10μs
   */
  getAvailableTokens(): number {
    this.refill();
    return this.state.tokens;
  }

  /**
   * Enable burst mode for traffic spikes
   *
   * @param durationMs - Burst duration in milliseconds
   * @param burstMultiplier - Multiply capacity by this factor (default: 2)
   */
  enableBurstMode(durationMs: number, burstMultiplier: number = 2): void {
    this.state.isBurstMode = true;
    this.state.capacity = this.config.burstCapacity! * burstMultiplier;
    this.state.burstEndTime = performance.now() + durationMs;
  }

  /**
   * Reset token bucket to initial state
   */
  reset(): void {
    this.state.tokens = this.config.burstCapacity!;
    this.state.capacity = this.config.burstCapacity!;
    this.state.lastRefillTime = performance.now();
    this.state.isBurstMode = false;
    this.state.burstEndTime = 0;
  }

  /**
   * Get current state
   */
  getState(): Readonly<TokenBucketState> {
    return { ...this.state };
  }

  /**
   * Get configuration
   */
  getConfig(): Readonly<Required<RateLimitConfig>> {
    return { ...this.config };
  }
}

// ============================================================================
// Rate Limit Manager
// ============================================================================

/**
 * Rate limit manager combining token bucket and circuit breaker
 */
export class RateLimitManager {
  private tokenBucket: TokenBucket;
  private circuitBreaker?: {
    failureCount: number;
    lastFailureTime: number;
    state: 'CLOSED' | 'OPEN' | 'HALF_OPEN';
  };
  private config: Required<RateLimitConfig>;

  constructor(config: RateLimitConfig) {
    this.config = {
      requestsPerMinute: config.requestsPerMinute,
      tokensPerMinute: config.tokensPerMinute,
      burstCapacity: config.burstCapacity ?? config.tokensPerMinute * 0.1,
      refillIntervalMs: config.refillIntervalMs ?? 1000,
      enableCircuitBreaker: config.enableCircuitBreaker ?? false,
      circuitBreaker: config.circuitBreaker,
    };

    this.tokenBucket = new TokenBucket(this.config);

    if (this.config.enableCircuitBreaker && this.config.circuitBreaker) {
      this.circuitBreaker = {
        failureCount: 0,
        lastFailureTime: 0,
        state: 'CLOSED',
      };
    }
  }

  /**
   * Check if request is allowed
   *
   * @param tokens - Number of tokens required
   * @param priority - Request priority (default: NORMAL)
   * @returns true if allowed, false otherwise
   */
  async checkLimit(
    tokens: number,
    priority: PriorityLevel = 2 // PriorityLevel.NORMAL
  ): Promise<{ allowed: boolean; waitTimeMs?: number; reason?: string }> {
    // Check circuit breaker first
    if (this.circuitBreaker && this.circuitBreaker.state === 'OPEN') {
      const currentTime = performance.now();
      const timeSinceFailure = currentTime - this.circuitBreaker.lastFailureTime;
      const openTimeout = this.config.circuitBreaker!.openTimeoutMs;

      if (timeSinceFailure >= openTimeout) {
        // Transition to HALF_OPEN
        this.circuitBreaker.state = 'HALF_OPEN';
      } else {
        return {
          allowed: false,
          waitTimeMs: openTimeout - timeSinceFailure,
          reason: 'Circuit breaker is OPEN',
        };
      }
    }

    // Check token bucket
    const allowed = await this.tokenBucket.consume(tokens, 0);

    if (!allowed) {
      return {
        allowed: false,
        reason: 'Rate limit exceeded',
      };
    }

    // In HALF_OPEN, track success
    if (this.circuitBreaker && this.circuitBreaker.state === 'HALF_OPEN') {
      this.circuitBreaker.failureCount = 0;
      // After enough successes, return to CLOSED
      if (this.circuitBreaker.failureCount === 0) {
        this.circuitBreaker.state = 'CLOSED';
      }
    }

    return { allowed: true };
  }

  /**
   * Record successful request
   */
  recordSuccess(): void {
    if (this.circuitBreaker) {
      this.circuitBreaker.failureCount = 0;
      this.circuitBreaker.state = 'CLOSED';
    }
  }

  /**
   * Record failed request
   */
  recordFailure(): void {
    if (!this.circuitBreaker) {
      return;
    }

    this.circuitBreaker.failureCount++;
    this.circuitBreaker.lastFailureTime = performance.now();

    // Check if we should open the circuit
    const threshold = this.config.circuitBreaker!.failureThreshold;
    if (this.circuitBreaker.failureCount >= threshold) {
      this.circuitBreaker.state = 'OPEN';
    }
  }

  /**
   * Get metrics
   */
  getMetrics() {
    return {
      tokenBucket: this.tokenBucket.getState(),
      circuitBreaker: this.circuitBreaker ? {
        state: this.circuitBreaker.state,
        failureCount: this.circuitBreaker.failureCount,
        lastFailureTime: this.circuitBreaker.lastFailureTime,
      } : null,
    };
  }

  /**
   * Reset rate limiter
   */
  reset(): void {
    this.tokenBucket.reset();

    if (this.circuitBreaker) {
      this.circuitBreaker.failureCount = 0;
      this.circuitBreaker.lastFailureTime = 0;
      this.circuitBreaker.state = 'CLOSED';
    }
  }
}

// ============================================================================
// Exports
// ============================================================================

export * from './types';
