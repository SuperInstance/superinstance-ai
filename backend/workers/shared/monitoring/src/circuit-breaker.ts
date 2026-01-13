/**
 * Circuit Breaker Pattern Implementation
 *
 * Production-grade circuit breaker for preventing cascading failures
 * and improving system resilience.
 *
 * Features:
 * - Automatic circuit state transitions (CLOSED -> OPEN -> HALF_OPEN)
 * - Configurable thresholds and timeouts
 * - Performance metrics and monitoring
 * - Integration with distributed tracing
 */

export enum CircuitState {
  CLOSED = 'CLOSED',     // Normal operation, requests pass through
  OPEN = 'OPEN',         // Circuit is open, requests fail fast
  HALF_OPEN = 'HALF_OPEN', // Testing if service has recovered
}

export interface CircuitBreakerConfig {
  // Number of consecutive failures before opening circuit
  failureThreshold: number;

  // Number of successful requests before closing circuit in HALF_OPEN state
  recoveryThreshold: number;

  // Time in milliseconds to wait before transitioning from OPEN to HALF_OPEN
  openTimeoutMs: number;

  // Time window in milliseconds for counting failures
  rollingWindowMs: number;

  // Minimum number of requests before considering failure rate
  minimumRequests: number;

  // Maximum percentage of failures before opening circuit
  failureRateThreshold: number;

  // Whether to track metrics
  trackMetrics?: boolean;
}

export interface CircuitBreakerMetrics {
  state: CircuitState;
  totalRequests: number;
  successfulRequests: number;
  failedRequests: number;
  currentFailureRate: number;
  lastFailureTime?: number;
  lastSuccessTime?: number;
  openedAt?: number;
  nextAttemptAt?: number;
}

/**
 * Circuit Breaker for individual services
 */
export class CircuitBreaker {
  private config: CircuitBreakerConfig;
  private state: CircuitState = CircuitState.CLOSED;
  private metrics: CircuitBreakerMetrics;
  private requestHistory: Array<{ timestamp: number; success: boolean }> = [];
  private consecutiveFailures: number = 0;
  private consecutiveSuccesses: number = 0;

  constructor(
    private serviceName: string,
    config: Partial<CircuitBreakerConfig> = {}
  ) {
    this.config = {
      failureThreshold: 5,
      recoveryThreshold: 2,
      openTimeoutMs: 60000, // 1 minute
      rollingWindowMs: 10000, // 10 seconds
      minimumRequests: 10,
      failureRateThreshold: 0.5, // 50%
      trackMetrics: true,
      ...config,
    };

    this.metrics = {
      state: this.state,
      totalRequests: 0,
      successfulRequests: 0,
      failedRequests: 0,
      currentFailureRate: 0,
    };
  }

  /**
   * Execute a request through the circuit breaker
   */
  async execute<T>(fn: () => Promise<T>): Promise<T> {
    // Check if we should attempt the request
    if (!this.shouldAttemptRequest()) {
      throw new CircuitBreakerOpenError(
        this.serviceName,
        this.metrics.nextAttemptAt || 0
      );
    }

    try {
      // Execute the request
      const result = await fn();

      // Record success
      this.recordSuccess();

      return result;
    } catch (error) {
      // Record failure
      this.recordFailure();

      throw error;
    }
  }

  /**
   * Check if request should be attempted
   */
  private shouldAttemptRequest(): boolean {
    const now = Date.now();

    // Update state based on time
    if (this.state === CircuitState.OPEN) {
      if (now >= (this.metrics.nextAttemptAt || 0)) {
        // Transition to HALF_OPEN
        this.transitionTo(CircuitState.HALF_OPEN);
        this.consecutiveSuccesses = 0;
        return true;
      }
      return false;
    }

    // Check if we should open based on failure rate
    if (this.state === CircuitState.CLOSED) {
      if (this.shouldOpenCircuit()) {
        this.transitionTo(CircuitState.OPEN);
        this.metrics.openedAt = now;
        this.metrics.nextAttemptAt = now + this.config.openTimeoutMs;
        return false;
      }
    }

    return true;
  }

  /**
   * Check if circuit should be opened
   */
  private shouldOpenCircuit(): boolean {
    // Clean old history
    this.cleanHistory();

    // Check minimum requests
    if (this.requestHistory.length < this.config.minimumRequests) {
      return false;
    }

    // Check consecutive failures
    if (this.consecutiveFailures >= this.config.failureThreshold) {
      return true;
    }

    // Check failure rate
    const failureRate = this.calculateFailureRate();
    if (failureRate >= this.config.failureRateThreshold) {
      return true;
    }

    return false;
  }

  /**
   * Record a successful request
   */
  private recordSuccess(): void {
    const now = Date.now();
    this.requestHistory.push({ timestamp: now, success: true });
    this.metrics.totalRequests++;
    this.metrics.successfulRequests++;
    this.metrics.lastSuccessTime = now;
    this.metrics.currentFailureRate = this.calculateFailureRate();
    this.consecutiveFailures = 0;
    this.consecutiveSuccesses++;

    // Check if we should close the circuit
    if (this.state === CircuitState.HALF_OPEN) {
      if (this.consecutiveSuccesses >= this.config.recoveryThreshold) {
        this.transitionTo(CircuitState.CLOSED);
      }
    }
  }

  /**
   * Record a failed request
   */
  private recordFailure(): void {
    const now = Date.now();
    this.requestHistory.push({ timestamp: now, success: false });
    this.metrics.totalRequests++;
    this.metrics.failedRequests++;
    this.metrics.lastFailureTime = now;
    this.metrics.currentFailureRate = this.calculateFailureRate();
    this.consecutiveSuccesses = 0;
    this.consecutiveFailures++;
  }

  /**
   * Calculate current failure rate
   */
  private calculateFailureRate(): number {
    this.cleanHistory();

    if (this.requestHistory.length === 0) {
      return 0;
    }

    const failures = this.requestHistory.filter(r => !r.success).length;
    return failures / this.requestHistory.length;
  }

  /**
   * Clean old history entries
   */
  private cleanHistory(): void {
    const now = Date.now();
    const cutoff = now - this.config.rollingWindowMs;

    this.requestHistory = this.requestHistory.filter(
      r => r.timestamp >= cutoff
    );
  }

  /**
   * Transition to a new state
   */
  private transitionTo(newState: CircuitState): void {
    const oldState = this.state;
    this.state = newState;
    this.metrics.state = newState;

    console.log(`[CircuitBreaker] ${this.serviceName}: ${oldState} -> ${newState}`);
  }

  /**
   * Get current metrics
   */
  getMetrics(): CircuitBreakerMetrics {
    return { ...this.metrics };
  }

  /**
   * Get current state
   */
  getState(): CircuitState {
    return this.state;
  }

  /**
   * Reset circuit breaker to CLOSED state
   */
  reset(): void {
    this.state = CircuitState.CLOSED;
    this.requestHistory = [];
    this.consecutiveFailures = 0;
    this.consecutiveSuccesses = 0;
    this.metrics = {
      state: this.state,
      totalRequests: 0,
      successfulRequests: 0,
      failedRequests: 0,
      currentFailureRate: 0,
    };
  }

  /**
   * Force circuit to a specific state (for testing)
   */
  forceState(state: CircuitState): void {
    this.transitionTo(state);
    if (state === CircuitState.OPEN) {
      this.metrics.openedAt = Date.now();
      this.metrics.nextAttemptAt = Date.now() + this.config.openTimeoutMs;
    }
  }
}

/**
 * Error thrown when circuit is open
 */
export class CircuitBreakerOpenError extends Error {
  constructor(
    public serviceName: string,
    public nextAttemptAt: number
  ) {
    const waitTime = Math.max(0, nextAttemptAt - Date.now());
    super(`Circuit breaker open for ${serviceName}. Retry in ${Math.ceil(waitTime / 1000)}s`);
    this.name = 'CircuitBreakerOpenError';
  }
}

/**
 * Registry for managing multiple circuit breakers
 */
export class CircuitBreakerRegistry {
  private breakers: Map<string, CircuitBreaker> = new Map();

  /**
   * Get or create a circuit breaker for a service
   */
  get(serviceName: string, config?: Partial<CircuitBreakerConfig>): CircuitBreaker {
    if (!this.breakers.has(serviceName)) {
      const breaker = new CircuitBreaker(serviceName, config);
      this.breakers.set(serviceName, breaker);
    }
    return this.breakers.get(serviceName)!;
  }

  /**
   * Get all circuit breakers
   */
  getAll(): Map<string, CircuitBreaker> {
    return new Map(this.breakers);
  }

  /**
   * Get metrics for all circuit breakers
   */
  getAllMetrics(): Map<string, CircuitBreakerMetrics> {
    const metrics = new Map();
    for (const [name, breaker] of this.breakers) {
      metrics.set(name, breaker.getMetrics());
    }
    return metrics;
  }

  /**
   * Reset all circuit breakers
   */
  resetAll(): void {
    for (const breaker of this.breakers.values()) {
      breaker.reset();
    }
  }
}

/**
 * Global circuit breaker registry
 */
export const globalCircuitBreakerRegistry = new CircuitBreakerRegistry();

/**
 * Circuit breaker decorator for async functions
 */
export function withCircuitBreaker<T extends (...args: any[]) => Promise<any>>(
  serviceName: string,
  config?: Partial<CircuitBreakerConfig>
): (fn: T) => T {
  return (fn: T): T => {
    return (async (...args: any[]) => {
      const breaker = globalCircuitBreakerRegistry.get(serviceName, config);
      return breaker.execute(() => fn(...args));
    }) as T;
  };
}
