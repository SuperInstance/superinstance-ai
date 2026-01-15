/**
 * Circuit Breaker Pattern Implementation
 *
 * Prevents cascading failures by wrapping external service calls with automatic
 * failure detection and graceful degradation.
 *
 * States:
 * - CLOSED: Normal operation, requests pass through
 * - OPEN: Circuit is tripped, requests fail fast
 * - HALF_OPEN: Testing if service has recovered
 *
 * Features:
 * - Automatic state transitions
 * - Configurable thresholds
 * - Sliding window failure tracking
 * - Fallback responses
 * - Metrics and monitoring
 * - Multiple breaker strategies
 *
 * @module resilience/CircuitBreaker
 */

// ============================================================================
// Type Definitions
// ============================================================================

export enum CircuitState {
  CLOSED = 'closed',
  OPEN = 'open',
  HALF_OPEN = 'half_open',
}

export enum BreakerStrategy {
  /** Count consecutive failures */
  CONSECUTIVE_FAILURES = 'consecutive_failures',
  /** Count failures in a sliding time window */
  SLIDING_WINDOW = 'sliding_window',
  /** Track failure rate percentage */
  FAILURE_RATE = 'failure_rate',
}

export interface CircuitBreakerConfig {
  /** Name/identifier for this circuit breaker */
  name: string;
  /** Strategy for determining when to trip */
  strategy: BreakerStrategy;
  /** Number of failures before tripping (for CONSECUTIVE_FAILURES) */
  failureThreshold?: number;
  /** Failure rate percentage to trip (for FAILURE_RATE) */
  failureRateThreshold?: number;
  /** Minimum requests before checking rate (for FAILURE_RATE) */
  minimumRequests?: number;
  /** Sliding window size in milliseconds (for SLIDING_WINDOW) */
  windowSize?: number;
  /** Number of failures allowed in window (for SLIDING_WINDOW) */
  windowFailureThreshold?: number;
  /** How long to stay open before attempting recovery (ms) */
  timeoutMs: number;
  /** How long to stay in half-open before closing again (ms) */
  halfOpenTimeout?: number;
  /** Maximum successful calls in half-open before closing */
  halfOpenMaxCalls?: number;
  /** Whether to reset failure count on successful call */
  resetOnSuccess?: boolean;
  /** Fallback function to use when circuit is open */
  fallback?: FallbackFunction;
  /** Monitoring callback for state changes */
  onStateChange?: StateChangeCallback;
}

export type FallbackFunction = <T>(
  error: Error,
  context: ExecutionContext
) => T | Promise<T>;

export type StateChangeCallback = (
  fromState: CircuitState,
  toState: CircuitState,
  context: StateChangeContext
) => void;

export interface StateChangeContext {
  breakerName: string;
  timestamp: number;
  reason?: string;
  metrics: CircuitMetrics;
}

export interface ExecutionContext {
  operationName: string;
  args: unknown[];
  startTime: number;
}

export interface CircuitMetrics {
  state: CircuitState;
  totalRequests: number;
  totalSuccesses: number;
  totalFailures: number;
  consecutiveFailures: number;
  consecutiveSuccesses: number;
  lastFailureTime?: number;
  lastSuccessTime?: number;
  stateChangedAt?: number;
  failureRate: number;
  windowFailures: number;
  windowSuccesses: number;
}

export interface CallResult<T> {
  success: boolean;
  data?: T;
  error?: Error;
  duration: number;
  fromFallback: boolean;
  circuitState: CircuitState;
}

// ============================================================================
// Error Types
// ============================================================================

export class CircuitBreakerError extends Error {
  constructor(
    message: string,
    public readonly breakerName: string,
    public readonly state: CircuitState
  ) {
    super(message);
    this.name = 'CircuitBreakerError';
  }
}

export class CircuitOpenError extends CircuitBreakerError {
  constructor(breakerName: string, public readonly timeUntilReset: number) {
    super(`Circuit breaker '${breakerName}' is open`, breakerName, CircuitState.OPEN);
    this.name = 'CircuitOpenError';
  }
}

export class CircuitHalfOpenError extends CircuitBreakerError {
  constructor(breakerName: string) {
    super(
      `Circuit breaker '${breakerName}' is in half-open state`,
      breakerName,
      CircuitState.HALF_OPEN
    );
    this.name = 'CircuitHalfOpenError';
  }
}

// ============================================================================
// Circuit Breaker Implementation
// ============================================================================

export class CircuitBreaker {
  private config: Required<CircuitBreakerConfig>;
  private state: CircuitState = CircuitState.CLOSED;
  private stateChangedAt: number = Date.now();
  private metrics: CircuitMetrics;
  private failureWindow: number[] = [];
  private successWindow: number[] = [];
  private halfOpenCallCount: number = 0;
  private halfOpenTimer?: NodeJS.Timeout;

  constructor(config: CircuitBreakerConfig) {
    this.config = this.normalizeConfig(config);
    this.metrics = this.createInitialMetrics();
  }

  // ========================================================================
  // Public API
  // ========================================================================

  /**
   * Execute a function through the circuit breaker
   */
  async execute<T>(
    fn: () => T | Promise<T>,
    context: Partial<ExecutionContext> = {}
  ): Promise<T> {
    const execContext: ExecutionContext = {
      operationName: context.operationName || 'unknown',
      args: context.args || [],
      startTime: Date.now(),
    };

    this.metrics.totalRequests++;

    // Check if we should allow the request
    const shouldAllow = this.shouldAllowRequest();

    if (!shouldAllow) {
      this.metrics.totalFailures++;
      return this.handleFallback(execContext, new CircuitOpenError(this.config.name, this.getTimeUntilReset()));
    }

    // Execute the function
    try {
      const result = await fn();
      this.recordSuccess();
      return result;
    } catch (error) {
      this.recordFailure(error as Error);
      return this.handleFallback(execContext, error as Error);
    }
  }

  /**
   * Get current circuit breaker state
   */
  getState(): CircuitState {
    return this.state;
  }

  /**
   * Get current metrics
   */
  getMetrics(): CircuitMetrics {
    return { ...this.metrics };
  }

  /**
   * Reset the circuit breaker to closed state
   */
  reset(): void {
    const previousState = this.state;
    this.state = CircuitState.CLOSED;
    this.stateChangedAt = Date.now();
    this.metrics = this.createInitialMetrics();
    this.failureWindow = [];
    this.successWindow = [];
    this.halfOpenCallCount = 0;
    this.clearHalfOpenTimer();

    this.notifyStateChange(previousState, CircuitState.CLOSED, 'manual_reset');
  }

  /**
   * Manually trip the circuit breaker
   */
  trip(reason = 'manual_trip'): void {
    const previousState = this.state;
    this.state = CircuitState.OPEN;
    this.stateChangedAt = Date.now();
    this.clearHalfOpenTimer();

    this.notifyStateChange(previousState, CircuitState.OPEN, reason);
  }

  /**
   * Check if circuit is currently allowing requests
   */
  isClosed(): boolean {
    return this.state === CircuitState.CLOSED;
  }

  /**
   * Get time until circuit resets (in milliseconds)
   */
  getTimeUntilReset(): number {
    if (this.state !== CircuitState.OPEN) {
      return 0;
    }

    const elapsed = Date.now() - this.stateChangedAt;
    return Math.max(0, this.config.timeoutMs - elapsed);
  }

  // ========================================================================
  // Private Methods
  // ========================================================================

  /**
   * Determine if request should be allowed based on state
   */
  private shouldAllowRequest(): boolean {
    switch (this.state) {
      case CircuitState.CLOSED:
        return true;

      case CircuitState.OPEN:
        // Check if timeout has elapsed
        if (Date.now() - this.stateChangedAt >= this.config.timeoutMs) {
          this.transitionToHalfOpen();
          return true;
        }
        return false;

      case CircuitState.HALF_OPEN:
        // Allow limited number of calls in half-open state
        return this.halfOpenCallCount < this.config.halfOpenMaxCalls;
    }
  }

  /**
   * Record a successful call
   */
  private recordSuccess(): void {
    const now = Date.now();
    this.metrics.totalSuccesses++;
    this.metrics.consecutiveSuccesses++;
    this.metrics.consecutiveFailures = 0;
    this.metrics.lastSuccessTime = now;
    this.successWindow.push(now);

    // Update sliding window
    this.updateWindows();

    // Reset failures if configured
    if (this.config.resetOnSuccess) {
      this.metrics.consecutiveFailures = 0;
    }

    // Handle half-open state
    if (this.state === CircuitState.HALF_OPEN) {
      this.halfOpenCallCount++;

      // If we've had enough successful calls in half-open, close the circuit
      if (this.halfOpenCallCount >= this.config.halfOpenMaxCalls) {
        this.transitionToClosed();
      }
    }

    this.updateMetrics();
  }

  /**
   * Record a failed call
   */
  private recordFailure(error: Error): void {
    const now = Date.now();
    this.metrics.totalFailures++;
    this.metrics.consecutiveFailures++;
    this.metrics.consecutiveSuccesses = 0;
    this.metrics.lastFailureTime = now;
    this.failureWindow.push(now);

    // Update sliding window
    this.updateWindows();

    // Check if we should trip the circuit
    if (this.shouldTripCircuit()) {
      this.transitionToOpen(error.message);
    }

    this.updateMetrics();
  }

  /**
   * Update sliding windows by removing old entries
   */
  private updateWindows(): void {
    const now = Date.now();
    const cutoff = now - this.config.windowSize;

    this.failureWindow = this.failureWindow.filter(time => time > cutoff);
    this.successWindow = this.successWindow.filter(time => time > cutoff);
  }

  /**
   * Determine if circuit should trip based on strategy
   */
  private shouldTripCircuit(): boolean {
    switch (this.config.strategy) {
      case BreakerStrategy.CONSECUTIVE_FAILURES:
        return this.metrics.consecutiveFailures >= this.config.failureThreshold;

      case BreakerStrategy.SLIDING_WINDOW:
        return this.failureWindow.length >= this.config.windowFailureThreshold;

      case BreakerStrategy.FAILURE_RATE:
        if (this.metrics.totalRequests < this.config.minimumRequests) {
          return false;
        }
        return this.metrics.failureRate >= this.config.failureRateThreshold;
    }
  }

  /**
   * Transition to open state
   */
  private transitionToOpen(reason: string): void {
    const previousState = this.state;
    if (previousState === CircuitState.OPEN) {
      return; // Already open
    }

    this.state = CircuitState.OPEN;
    this.stateChangedAt = Date.now();
    this.clearHalfOpenTimer();

    this.notifyStateChange(previousState, CircuitState.OPEN, reason);
  }

  /**
   * Transition to half-open state
   */
  private transitionToHalfOpen(): void {
    const previousState = this.state;
    if (previousState === CircuitState.HALF_OPEN) {
      return; // Already half-open
    }

    this.state = CircuitState.HALF_OPEN;
    this.stateChangedAt = Date.now();
    this.halfOpenCallCount = 0;

    // Set timer to close if no calls complete
    if (this.config.halfOpenTimeout) {
      this.halfOpenTimer = setTimeout(() => {
        if (this.state === CircuitState.HALF_OPEN) {
          this.transitionToOpen('half_open_timeout');
        }
      }, this.config.halfOpenTimeout);
    }

    this.notifyStateChange(previousState, CircuitState.HALF_OPEN, 'timeout_elapsed');
  }

  /**
   * Transition to closed state
   */
  private transitionToClosed(): void {
    const previousState = this.state;
    if (previousState === CircuitState.CLOSED) {
      return; // Already closed
    }

    this.state = CircuitState.CLOSED;
    this.stateChangedAt = Date.now();
    this.halfOpenCallCount = 0;
    this.clearHalfOpenTimer();

    this.notifyStateChange(previousState, CircuitState.CLOSED, 'recovery_successful');
  }

  /**
   * Handle fallback when circuit is open or call fails
   */
  private async handleFallback<T>(
    context: ExecutionContext,
    error: Error
  ): Promise<T> {
    if (this.config.fallback) {
      try {
        const result = await this.config.fallback(error, context);
        return result;
      } catch (fallbackError) {
        throw new CircuitBreakerError(
          `Fallback failed for '${this.config.name}': ${(fallbackError as Error).message}`,
          this.config.name,
          this.state
        );
      }
    }

    throw error;
  }

  /**
   * Notify state change listeners
   */
  private notifyStateChange(
    fromState: CircuitState,
    toState: CircuitState,
    reason: string
  ): void {
    if (this.config.onStateChange) {
      this.config.onStateChange(fromState, toState, {
        breakerName: this.config.name,
        timestamp: Date.now(),
        reason,
        metrics: this.getMetrics(),
      });
    }
  }

  /**
   * Clear half-open timer
   */
  private clearHalfOpenTimer(): void {
    if (this.halfOpenTimer) {
      clearTimeout(this.halfOpenTimer);
      this.halfOpenTimer = undefined;
    }
  }

  /**
   * Update calculated metrics
   */
  private updateMetrics(): void {
    this.metrics.state = this.state;
    this.metrics.stateChangedAt = this.stateChangedAt;

    // Calculate failure rate
    const totalCalls = this.metrics.totalSuccesses + this.metrics.totalFailures;
    this.metrics.failureRate = totalCalls > 0
      ? (this.metrics.totalFailures / totalCalls) * 100
      : 0;

    // Update window counts
    this.updateWindows();
    this.metrics.windowFailures = this.failureWindow.length;
    this.metrics.windowSuccesses = this.successWindow.length;
  }

  /**
   * Create initial metrics object
   */
  private createInitialMetrics(): CircuitMetrics {
    return {
      state: CircuitState.CLOSED,
      totalRequests: 0,
      totalSuccesses: 0,
      totalFailures: 0,
      consecutiveFailures: 0,
      consecutiveSuccesses: 0,
      failureRate: 0,
      windowFailures: 0,
      windowSuccesses: 0,
    };
  }

  /**
   * Normalize and validate configuration
   */
  private normalizeConfig(config: CircuitBreakerConfig): Required<CircuitBreakerConfig> {
    return {
      name: config.name,
      strategy: config.strategy || BreakerStrategy.CONSECUTIVE_FAILURES,
      failureThreshold: config.failureThreshold || 5,
      failureRateThreshold: config.failureRateThreshold || 50,
      minimumRequests: config.minimumRequests || 10,
      windowSize: config.windowSize || 60000,
      windowFailureThreshold: config.windowFailureThreshold || 5,
      timeoutMs: config.timeoutMs || 60000,
      halfOpenTimeout: config.halfOpenTimeout || 30000,
      halfOpenMaxCalls: config.halfOpenMaxCalls || 3,
      resetOnSuccess: config.resetOnSuccess ?? false,
      fallback: config.fallback || ((() => { throw new CircuitOpenError(config.name, 0); })),
      onStateChange: config.onStateChange,
    };
  }

  /**
   * Clean up resources
   */
  destroy(): void {
    this.clearHalfOpenTimer();
  }
}

// ============================================================================
// Circuit Breaker Registry
// ============================================================================

export class CircuitBreakerRegistry {
  private static instance: CircuitBreakerRegistry;
  private breakers: Map<string, CircuitBreaker> = new Map();

  private constructor() {}

  static getInstance(): CircuitBreakerRegistry {
    if (!CircuitBreakerRegistry.instance) {
      CircuitBreakerRegistry.instance = new CircuitBreakerRegistry();
    }
    return CircuitBreakerRegistry.instance;
  }

  /**
   * Get or create a circuit breaker
   */
  get(name: string, config?: CircuitBreakerConfig): CircuitBreaker | undefined {
    if (config && !this.breakers.has(name)) {
      this.register(config);
    }
    return this.breakers.get(name);
  }

  /**
   * Register a new circuit breaker
   */
  register(config: CircuitBreakerConfig): CircuitBreaker {
    const breaker = new CircuitBreaker(config);
    this.breakers.set(config.name, breaker);
    return breaker;
  }

  /**
   * Unregister a circuit breaker
   */
  unregister(name: string): boolean {
    const breaker = this.breakers.get(name);
    if (breaker) {
      breaker.destroy();
      return this.breakers.delete(name);
    }
    return false;
  }

  /**
   * Get all registered breakers
   */
  getAll(): Map<string, CircuitBreaker> {
    return new Map(this.breakers);
  }

  /**
   * Get metrics for all breakers
   */
  getAllMetrics(): Map<string, CircuitMetrics> {
    const metrics = new Map<string, CircuitMetrics>();
    for (const [name, breaker] of this.breakers) {
      metrics.set(name, breaker.getMetrics());
    }
    return metrics;
  }

  /**
   * Reset all breakers
   */
  resetAll(): void {
    for (const breaker of this.breakers.values()) {
      breaker.reset();
    }
  }
}

// ============================================================================
// Factory Functions
// ============================================================================

/**
 * Create a circuit breaker with common presets
 */
export function createCircuitBreaker(config: CircuitBreakerConfig): CircuitBreaker {
  return CircuitBreakerRegistry.getInstance().register(config);
}

/**
 * Create a circuit breaker for external API calls
 */
export function createAPIBreaker(name: string): CircuitBreaker {
  return createCircuitBreaker({
    name,
    strategy: BreakerStrategy.CONSECUTIVE_FAILURES,
    failureThreshold: 5,
    timeoutMs: 30000,
    halfOpenMaxCalls: 2,
  });
}

/**
 * Create a circuit breaker for database connections
 */
export function createDatabaseBreaker(name: string): CircuitBreaker {
  return createCircuitBreaker({
    name,
    strategy: BreakerStrategy.SLIDING_WINDOW,
    windowSize: 60000,
    windowFailureThreshold: 10,
    timeoutMs: 60000,
    halfOpenMaxCalls: 5,
  });
}

/**
 * Create a circuit breaker for WebSocket connections
 */
export function createWebSocketBreaker(name: string): CircuitBreaker {
  return createCircuitBreaker({
    name,
    strategy: BreakerStrategy.FAILURE_RATE,
    failureRateThreshold: 50,
    minimumRequests: 10,
    timeoutMs: 15000,
    halfOpenMaxCalls: 1,
  });
}

// ============================================================================
// Decorator Helper
// ============================================================================

/**
 * Decorator to wrap a method with circuit breaker protection
 */
export function withCircuitBreaker(breakerName: string) {
  return function <T extends (...args: any[]) => any>(
    target: any,
    propertyKey: string,
    descriptor: PropertyDescriptor
  ) {
    const originalMethod = descriptor.value;

    descriptor.value = async function (...args: any[]) {
      const registry = CircuitBreakerRegistry.getInstance();
      const breaker = registry.get(breakerName);

      if (!breaker) {
        return originalMethod.apply(this, args);
      }

      return breaker.execute(() => originalMethod.apply(this, args), {
        operationName: `${target.constructor.name}.${propertyKey}`,
        args,
      });
    };

    return descriptor;
  };
}

// ============================================================================
// Exports
// ============================================================================

export {
  CircuitBreakerError,
  CircuitOpenError,
  CircuitHalfOpenError,
  CircuitBreakerRegistry,
};

export default CircuitBreaker;
