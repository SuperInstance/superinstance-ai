/**
 * Rate Limiter Performance Benchmarks
 *
 * Performance validation for TokenBucketRateLimiter
 * Target: <1ms overhead per request
 *
 * Run: npx tsx benchmarks/minimax-performance/rate-limiting.bench.ts
 */

import { describe, bench, beforeAll, afterEach } from 'vitest';
import { PerformanceMonitor } from '@superinstance/performance-utils';

// ============================================================================
// TOKEN BUCKET RATE LIMITER
// ============================================================================

interface RateLimitConfig {
  rate: number; // tokens per interval
  interval: number; // milliseconds
  burst?: number; // maximum burst size
}

class TokenBucketRateLimiter {
  private tokens: number;
  private lastRefill: number;
  private monitor: PerformanceMonitor;

  constructor(private config: RateLimitConfig) {
    this.tokens = config.burst || config.rate;
    this.lastRefill = Date.now();
    this.monitor = new PerformanceMonitor();
    this.monitor.setSlowThreshold('checkLimit', 1); // 1ms target
  }

  /**
   * Check if request is allowed (main benchmark target)
   */
  async checkLimit(): Promise<{ allowed: boolean; tokensRemaining: number }> {
    return this.monitor.measureAsync('checkLimit', async () => {
      const now = Date.now();
      const elapsed = now - this.lastRefill;

      // Refill tokens based on elapsed time
      if (elapsed > this.config.interval) {
        const intervals = Math.floor(elapsed / this.config.interval);
        const tokensToAdd = intervals * this.config.rate;
        this.tokens = Math.min(this.tokens + tokensToAdd, this.config.burst || this.config.rate);
        this.lastRefill = now;
      }

      // Check if request is allowed
      if (this.tokens >= 1) {
        this.tokens--;
        return { allowed: true, tokensRemaining: this.tokens };
      }

      return { allowed: false, tokensRemaining: this.tokens };
    });
  }

  /**
   * Get current token count
   */
  getTokens(): number {
    return this.tokens;
  }

  /**
   * Reset rate limiter
   */
  reset(): void {
    this.tokens = this.config.burst || this.config.rate;
    this.lastRefill = Date.now();
  }

  /**
   * Get performance metrics
   */
  getMetrics() {
    return this.monitor.getMetrics('checkLimit');
  }
}

// ============================================================================
// SLIDING WINDOW RATE LIMITER (Alternative Implementation)
// ============================================================================

class SlidingWindowRateLimiter {
  private requests: number[] = [];
  private monitor: PerformanceMonitor;

  constructor(private config: RateLimitConfig) {
    this.monitor = new PerformanceMonitor();
    this.monitor.setSlowThreshold('checkLimit', 1); // 1ms target
  }

  /**
   * Check if request is allowed
   */
  async checkLimit(): Promise<{ allowed: boolean; tokensRemaining: number }> {
    return this.monitor.measureAsync('checkLimit', async () => {
      const now = Date.now();
      const windowStart = now - this.config.interval;

      // Remove old requests outside the window
      this.requests = this.requests.filter(time => time > windowStart);

      // Check if request is allowed
      if (this.requests.length < this.config.rate) {
        this.requests.push(now);
        return { allowed: true, tokensRemaining: this.config.rate - this.requests.length };
      }

      return { allowed: false, tokensRemaining: 0 };
    });
  }

  /**
   * Get current request count
   */
  getTokens(): number {
    const now = Date.now();
    const windowStart = now - this.config.interval;
    const activeRequests = this.requests.filter(time => time > windowStart).length;
    return this.config.rate - activeRequests;
  }

  /**
   * Reset rate limiter
   */
  reset(): void {
    this.requests = [];
  }

  /**
   * Get performance metrics
   */
  getMetrics() {
    return this.monitor.getMetrics('checkLimit');
  }
}

// ============================================================================
// FIXED COUNTER RATE LIMITER (Simple Implementation)
// ============================================================================

class FixedCounterRateLimiter {
  private count = 0;
  private windowStart: number;
  private monitor: PerformanceMonitor;

  constructor(private config: RateLimitConfig) {
    this.windowStart = Date.now();
    this.monitor = new PerformanceMonitor();
    this.monitor.setSlowThreshold('checkLimit', 1); // 1ms target
  }

  /**
   * Check if request is allowed
   */
  async checkLimit(): Promise<{ allowed: boolean; tokensRemaining: number }> {
    return this.monitor.measureAsync('checkLimit', async () => {
      const now = Date.now();
      const elapsed = now - this.windowStart;

      // Reset counter if interval has passed
      if (elapsed > this.config.interval) {
        this.count = 0;
        this.windowStart = now;
      }

      // Check if request is allowed
      if (this.count < this.config.rate) {
        this.count++;
        return { allowed: true, tokensRemaining: this.config.rate - this.count };
      }

      return { allowed: false, tokensRemaining: 0 };
    });
  }

  /**
   * Get current count
   */
  getTokens(): number {
    const now = Date.now();
    const elapsed = now - this.windowStart;
    if (elapsed > this.config.interval) {
      return this.config.rate;
    }
    return this.config.rate - this.count;
  }

  /**
   * Reset rate limiter
   */
  reset(): void {
    this.count = 0;
    this.windowStart = Date.now();
  }

  /**
   * Get performance metrics
   */
  getMetrics() {
    return this.monitor.getMetrics('checkLimit');
  }
}

// ============================================================================
// BENCHMARK CONFIGURATION
// ============================================================================

const RATE_LIMIT_CONFIGS = {
  strict: { rate: 10, interval: 1000, burst: 10 }, // 10 req/sec
  moderate: { rate: 100, interval: 1000, burst: 100 }, // 100 req/sec
  lenient: { rate: 1000, interval: 1000, burst: 1000 }, // 1000 req/sec
  bursty: { rate: 100, interval: 1000, burst: 200 }, // 200 burst
} as const;

// ============================================================================
// BENCHMARKS
// ============================================================================

describe('Rate Limiter Performance Comparison', () => {
  describe('Token Bucket Rate Limiter', () => {
    let limiter: TokenBucketRateLimiter;

    afterEach(() => {
      limiter?.reset();
    });

    bench('check limit (strict: 10 req/sec)', async () => {
      limiter = new TokenBucketRateLimiter(RATE_LIMIT_CONFIGS.strict);
      await limiter.checkLimit();
    }, { iterations: 1000 });

    bench('check limit (moderate: 100 req/sec)', async () => {
      limiter = new TokenBucketRateLimiter(RATE_LIMIT_CONFIGS.moderate);
      await limiter.checkLimit();
    }, { iterations: 1000 });

    bench('check limit (lenient: 1000 req/sec)', async () => {
      limiter = new TokenBucketRateLimiter(RATE_LIMIT_CONFIGS.lenient);
      await limiter.checkLimit();
    }, { iterations: 1000 });

    bench('burst handling (200 burst capacity)', async () => {
      limiter = new TokenBucketRateLimiter(RATE_LIMIT_CONFIGS.bursty);
      // Simulate burst
      for (let i = 0; i < 50; i++) {
        await limiter.checkLimit();
      }
    }, { iterations: 100 });

    bench('token refill calculation', async () => {
      limiter = new TokenBucketRateLimiter(RATE_LIMIT_CONFIGS.moderate);
      // Simulate time passing
      await new Promise(resolve => setTimeout(resolve, 100));
      await limiter.checkLimit();
    }, { iterations: 1000 });
  });

  describe('Sliding Window Rate Limiter', () => {
    let limiter: SlidingWindowRateLimiter;

    afterEach(() => {
      limiter?.reset();
    });

    bench('check limit (strict: 10 req/sec)', async () => {
      limiter = new SlidingWindowRateLimiter(RATE_LIMIT_CONFIGS.strict);
      await limiter.checkLimit();
    }, { iterations: 1000 });

    bench('check limit (moderate: 100 req/sec)', async () => {
      limiter = new SlidingWindowRateLimiter(RATE_LIMIT_CONFIGS.moderate);
      await limiter.checkLimit();
    }, { iterations: 1000 });

    bench('check limit (lenient: 1000 req/sec)', async () => {
      limiter = new SlidingWindowRateLimiter(RATE_LIMIT_CONFIGS.lenient);
      await limiter.checkLimit();
    }, { iterations: 1000 });

    bench('window cleanup (old request removal)', async () => {
      limiter = new SlidingWindowRateLimiter(RATE_LIMIT_CONFIGS.moderate);
      // Add some requests
      for (let i = 0; i < 50; i++) {
        await limiter.checkLimit();
      }
      // Wait for window to pass
      await new Promise(resolve => setTimeout(resolve, 1100));
      // Check limit (should trigger cleanup)
      await limiter.checkLimit();
    }, { iterations: 100 });
  });

  describe('Fixed Counter Rate Limiter', () => {
    let limiter: FixedCounterRateLimiter;

    afterEach(() => {
      limiter?.reset();
    });

    bench('check limit (strict: 10 req/sec)', async () => {
      limiter = new FixedCounterRateLimiter(RATE_LIMIT_CONFIGS.strict);
      await limiter.checkLimit();
    }, { iterations: 1000 });

    bench('check limit (moderate: 100 req/sec)', async () => {
      limiter = new FixedCounterRateLimiter(RATE_LIMIT_CONFIGS.moderate);
      await limiter.checkLimit();
    }, { iterations: 1000 });

    bench('check limit (lenient: 1000 req/sec)', async () => {
      limiter = new FixedCounterRateLimiter(RATE_LIMIT_CONFIGS.lenient);
      await limiter.checkLimit();
    }, { iterations: 1000 });

    bench('window reset (interval boundary)', async () => {
      limiter = new FixedCounterRateLimiter(RATE_LIMIT_CONFIGS.moderate);
      // Exhaust limit
      for (let i = 0; i < 100; i++) {
        await limiter.checkLimit();
      }
      // Wait for reset
      await new Promise(resolve => setTimeout(resolve, 1100));
      // Should be allowed again
      await limiter.checkLimit();
    }, { iterations: 100 });
  });

  describe('Algorithm Comparison', () => {
    bench('Token Bucket vs Sliding Window vs Fixed Counter', async () => {
      const tokenBucket = new TokenBucketRateLimiter(RATE_LIMIT_CONFIGS.moderate);
      const slidingWindow = new SlidingWindowRateLimiter(RATE_LIMIT_CONFIGS.moderate);
      const fixedCounter = new FixedCounterRateLimiter(RATE_LIMIT_CONFIGS.moderate);

      await Promise.all([
        tokenBucket.checkLimit(),
        slidingWindow.checkLimit(),
        fixedCounter.checkLimit(),
      ]);
    }, { iterations: 1000 });
  });

  describe('Concurrency Performance', () => {
    bench('concurrent checks (10 parallel)', async () => {
      const limiter = new TokenBucketRateLimiter(RATE_LIMIT_CONFIGS.moderate);
      await Promise.all(
        Array.from({ length: 10 }, () => limiter.checkLimit())
      );
    }, { iterations: 100 });

    bench('concurrent checks (100 parallel)', async () => {
      const limiter = new TokenBucketRateLimiter(RATE_LIMIT_CONFIGS.moderate);
      await Promise.all(
        Array.from({ length: 100 }, () => limiter.checkLimit())
      );
    }, { iterations: 10 });
  });

  describe('Memory Efficiency', () => {
    bench('memory overhead (1000 requests)', async () => {
      const limiter = new TokenBucketRateLimiter(RATE_LIMIT_CONFIGS.moderate);
      for (let i = 0; i < 1000; i++) {
        await limiter.checkLimit();
      }
    }, { iterations: 10 });

    bench('memory overhead with burst', async () => {
      const limiter = new TokenBucketRateLimiter(RATE_LIMIT_CONFIGS.bursty);
      // Exhaust burst capacity
      for (let i = 0; i < 200; i++) {
        await limiter.checkLimit();
      }
    }, { iterations: 10 });
  });
});

// ============================================================================
// PERFORMANCE ANALYSIS
// ============================================================================

describe('Rate Limiter Performance Analysis', () => {
  bench('overhead measurement', async () => {
    const limiter = new TokenBucketRateLimiter(RATE_LIMIT_CONFIGS.moderate);

    // Measure overhead
    const measurements: number[] = [];
    for (let i = 0; i < 100; i++) {
      const start = performance.now();
      await limiter.checkLimit();
      const end = performance.now();
      measurements.push(end - start);
    }

    const avgOverhead = measurements.reduce((a, b) => a + b, 0) / measurements.length;
    const p95Overhead = measurements.sort((a, b) => a - b)[Math.floor(measurements.length * 0.95)];

    // Verify targets
    if (avgOverhead > 1) {
      console.warn(`Average overhead ${avgOverhead.toFixed(3)}ms exceeds target 1ms`);
    }
    if (p95Overhead > 1) {
      console.warn(`P95 overhead ${p95Overhead.toFixed(3)}ms exceeds target 1ms`);
    }
  }, { iterations: 10 });

  bench('throughput measurement', async () => {
    const limiter = new TokenBucketRateLimiter(RATE_LIMIT_CONFIGS.moderate);

    const start = performance.now();
    let successCount = 0;

    for (let i = 0; i < 1000; i++) {
      const result = await limiter.checkLimit();
      if (result.allowed) {
        successCount++;
      }
    }

    const duration = performance.now() - start;
    const throughput = (successCount / duration) * 1000; // requests per second

    // Target: >1000 checks per second
    if (throughput < 1000) {
      console.warn(`Throughput ${throughput.toFixed(0)} checks/sec below target 1000 checks/sec`);
    }
  }, { iterations: 10 });
});

// ============================================================================
// EXPORT RESULTS
// ============================================================================

export function getRateLimiterBenchmarkResults() {
  return {
    configs: RATE_LIMIT_CONFIGS,
    implementations: {
      tokenBucket: 'TokenBucketRateLimiter',
      slidingWindow: 'SlidingWindowRateLimiter',
      fixedCounter: 'FixedCounterRateLimiter',
    },
    targets: {
      overhead: 1, // ms
      throughput: 1000, // checks per second
    },
  };
}

export { TokenBucketRateLimiter, SlidingWindowRateLimiter, FixedCounterRateLimiter };
export default RATE_LIMIT_CONFIGS;
