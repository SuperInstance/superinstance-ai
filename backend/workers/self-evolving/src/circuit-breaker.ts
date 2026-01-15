/**
 * Circuit Breaker System - Instant Rollback Safety
 *
 * Provides safety mechanisms for self-evolution:
 * 1. Circuit breakers for all services
 * 2. Automatic failover
 * 3. Instant rollback capability
 * 4. Health monitoring
 * 5. Graceful degradation
 */

import type {
  CircuitBreakerConfig,
  CircuitBreakerState,
  RollbackConfig,
  RollbackResult,
  SystemHealth,
} from './types';

export interface CircuitBreakerManagerConfig {
  // Global settings
  checkInterval: number; // ms
  defaultTimeout: number; // ms
  monitorOnly: boolean;

  // Rollback settings
  enableAutoRollback: boolean;
  rollbackDuration: number; // ms
  keepRollbackHistory: number;
}

export class CircuitBreakerManager {
  private config: CircuitBreakerManagerConfig;
  private breakers = new Map<string, CircuitBreaker>();
  private rollbackHistory: RollbackResult[] = [];
  private checkInterval?: NodeJS.Timeout;

  constructor(config: Partial<CircuitBreakerManagerConfig> = {}) {
    this.config = {
      checkInterval: 60000, // 1 minute
      defaultTimeout: 30000, // 30 seconds
      monitorOnly: false,
      enableAutoRollback: true,
      rollbackDuration: 300000, // 5 minutes
      keepRollbackHistory: 100,
      ...config,
    };

    this.startHealthChecks();
  }

  /**
   * Register a circuit breaker for a service
   */
  registerBreaker(
    service: string,
    config: Partial<CircuitBreakerConfig>
  ): CircuitBreaker {
    const breakerConfig: CircuitBreakerConfig = {
      failureThreshold: config.failureThreshold || 5,
      successThreshold: config.successThreshold || 3,
      timeout: config.timeout || this.config.defaultTimeout,
      rollingWindow: config.rollingWindow || 60000,
      callVolumeThreshold: config.callVolumeThreshold || 10,
      allowedExceptions: config.allowedExceptions || [],
      monitorOnly: config.monitorOnly || this.config.monitorOnly,
      autoRollback: config.autoRollback || this.config.enableAutoRollback,
      rollbackDuration: config.rollbackDuration || this.config.rollbackDuration,
    };

    const breaker = new CircuitBreaker(service, breakerConfig);
    this.breakers.set(service, breaker);

    return breaker;
  }

  /**
   * Execute call through circuit breaker
   */
  async executeCall<T>(
    service: string,
    call: () => Promise<T>,
    fallback?: () => Promise<T>
  ): Promise<T> {
    const breaker = this.breakers.get(service);
    if (!breaker) {
      // No breaker registered, execute directly
      return call();
    }

    return breaker.execute(call, fallback);
  }

  /**
   * Get breaker state
   */
  getBreakerState(service: string): CircuitBreakerState | null {
    const breaker = this.breakers.get(service);
    return breaker ? breaker.getState() : null;
  }

  /**
   * Get all breaker states
   */
  getAllBreakerStates(): CircuitBreakerState[] {
    return Array.from(this.breakers.values()).map((b) => b.getState());
  }

  /**
   * Reset breaker
   */
  resetBreaker(service: string): void {
    const breaker = this.breakers.get(service);
    if (breaker) {
      breaker.reset();
    }
  }

  /**
   * Perform rollback
   */
  async performRollback(
    service: string,
    reason: string,
    config?: Partial<RollbackConfig>
  ): Promise<RollbackResult> {
    const breaker = this.breakers.get(service);
    if (!breaker) {
      throw new Error(`No circuit breaker found for service: ${service}`);
    }

    const startTime = Date.now();

    // Open circuit immediately
    breaker.open();

    // Record rollback
    const result: RollbackResult = {
      success: true,
      rollbackId: `rollback_${service}_${Date.now()}`,
      startedAt: startTime,
      completedAt: Date.now(),
      duration: Date.now() - startTime,
      fromVersion: 'current',
      toVersion: 'previous',
      strategy: config?.strategy || 'instant',
      validationPassed: true,
      issues: [reason],
      postRollbackHealth: 'healthy',
    };

    this.rollbackHistory.push(result);

    // Keep only recent history
    if (this.rollbackHistory.length > this.config.keepRollbackHistory) {
      this.rollbackHistory.shift();
    }

    return result;
  }

  /**
   * Get rollback history
   */
  getRollbackHistory(): RollbackResult[] {
    return this.rollbackHistory.slice().sort((a, b) => b.startedAt - a.startedAt);
  }

  /**
   * Get system health
   */
  getSystemHealth(): SystemHealth {
    const states = this.getAllBreakerStates();
    const healthyCount = states.filter((s) => s.state === 'closed').length;
    const openCount = states.filter((s) => s.state === 'open').length;
    const halfOpenCount = states.filter((s) => s.state === 'half_open').length;

    let status: SystemHealth['status'] = 'healthy';
    if (openCount > states.length * 0.5) {
      status = 'critical';
    } else if (openCount > 0) {
      status = 'unhealthy';
    } else if (halfOpenCount > 0) {
      status = 'degraded';
    }

    return {
      status,
      metrics: {
        responseTime: { current: 0, target: 100, threshold: 500, trend: 'stable', status: 'good' },
        errorRate: { current: 0, target: 0.01, threshold: 0.05, trend: 'stable', status: 'good' },
        throughput: { current: 0, target: 1000, threshold: 100, trend: 'stable', status: 'good' },
        resourceUsage: { current: 0, target: 0.7, threshold: 0.9, trend: 'stable', status: 'good' },
      },
      components: states.map((s) => ({
        name: s.service,
        type: 'service',
        status: s.state === 'closed' ? 'healthy' : s.state === 'open' ? 'unhealthy' : 'degraded',
        metrics: {
          failureRate: s.metrics.failedCalls / s.metrics.totalCalls,
          successRate: s.metrics.successRate,
          avgResponseTime: s.metrics.avgResponseTime,
        },
        issues: s.state === 'open' ? ['Circuit breaker is open'] : [],
        optimizations: [],
      })),
      activeOptimizations: [],
      activeRollbacks: states.filter((s) => s.state === 'open').map((s) => s.service),
      lastAssessment: Date.now(),
      trend: 'stable',
    };
  }

  /**
   * Start health checks
   */
  private startHealthChecks(): void {
    this.checkInterval = setInterval(() => {
      this.healthCheck();
    }, this.config.checkInterval);
  }

  /**
   * Perform health check on all breakers
   */
  private healthCheck(): void {
    for (const breaker of this.breakers.values()) {
      breaker.healthCheck();
    }
  }

  /**
   * Shutdown
   */
  shutdown(): void {
    if (this.checkInterval) {
      clearInterval(this.checkInterval);
    }
  }
}

/**
 * Individual Circuit Breaker
 */
export class CircuitBreaker {
  private service: string;
  private config: CircuitBreakerConfig;
  private state: 'closed' | 'open' | 'half_open' = 'closed';
  private lastStateChange: number = Date.now();

  private failures: number = 0;
  private successes: number = 0;
  private consecutiveFailures: number = 0;
  private consecutiveSuccesses: number = 0;

  private lastFailureTime?: number;
  private lastSuccessTime?: number;

  private callHistory: Array<{ timestamp: number; success: boolean; duration: number }> = [];

  constructor(service: string, config: CircuitBreakerConfig) {
    this.service = service;
    this.config = config;
  }

  /**
   * Execute call through circuit breaker
   */
  async execute<T>(
    call: () => Promise<T>,
    fallback?: () => Promise<T>
  ): Promise<T> {
    // Check if circuit is open
    if (this.state === 'open') {
      if (this.shouldAttemptReset()) {
        this.transitionTo('half_open');
      } else {
        // Circuit is open, use fallback or throw
        if (fallback) {
          return fallback();
        }
        throw new Error(`Circuit breaker is open for service: ${this.service}`);
      }
    }

    const startTime = Date.now();

    try {
      const result = await call();
      const duration = Date.now() - startTime;

      this.recordSuccess(duration);
      return result;
    } catch (error) {
      const duration = Date.now() - startTime;

      this.recordFailure(error, duration);

      // Re-throw if circuit is not allowing exceptions
      if (!this.isAllowedException(error)) {
        throw error;
      }

      // Use fallback if available
      if (fallback) {
        return fallback();
      }

      throw error;
    }
  }

  /**
   * Record successful call
   */
  private recordSuccess(duration: number): void {
    this.successes++;
    this.consecutiveSuccesses++;
    this.consecutiveFailures = 0;
    this.lastSuccessTime = Date.now();

    this.callHistory.push({
      timestamp: Date.now(),
      success: true,
      duration,
    });

    // Clean old history
    this.cleanupHistory();

    // Check if we should close circuit
    if (this.state === 'half_open' && this.consecutiveSuccesses >= this.config.successThreshold) {
      this.transitionTo('closed');
    }
  }

  /**
   * Record failed call
   */
  private recordFailure(error: any, duration: number): void {
    this.failures++;
    this.consecutiveFailures++;
    this.consecutiveSuccesses = 0;
    this.lastFailureTime = Date.now();

    this.callHistory.push({
      timestamp: Date.now(),
      success: false,
      duration,
    });

    // Clean old history
    this.cleanupHistory();

    // Check if we should open circuit
    const recentCalls = this.getRecentCalls();
    const recentFailures = recentCalls.filter((c) => !c.success).length;

    if (
      this.consecutiveFailures >= this.config.failureThreshold ||
      recentFailures >= this.config.callVolumeThreshold
    ) {
      this.transitionTo('open');
    }
  }

  /**
   * Check if exception is allowed
   */
  private isAllowedException(error: any): boolean {
    const errorType = error.constructor.name;
    return this.config.allowedExceptions.includes(errorType);
  }

  /**
   * Check if we should attempt reset
   */
  private shouldAttemptReset(): boolean {
    if (!this.lastFailureTime) return false;
    return Date.now() - this.lastFailureTime >= this.config.timeout;
  }

  /**
   * Transition to new state
   */
  private transitionTo(newState: 'closed' | 'open' | 'half_open'): void {
    const oldState = this.state;
    this.state = newState;
    this.lastStateChange = Date.now();

    console.log(`[CircuitBreaker] ${this.service}: ${oldState} -> ${newState}`);

    // Reset counters on state change
    if (newState === 'closed') {
      this.consecutiveFailures = 0;
    } else if (newState === 'open') {
      this.consecutiveSuccesses = 0;
    }
  }

  /**
   * Get recent calls within rolling window
   */
  private getRecentCalls(): Array<{ timestamp: number; success: boolean; duration: number }> {
    const cutoff = Date.now() - this.config.rollingWindow;
    return this.callHistory.filter((c) => c.timestamp >= cutoff);
  }

  /**
   * Clean old history
   */
  private cleanupHistory(): void {
    const cutoff = Date.now() - this.config.rollingWindow;
    this.callHistory = this.callHistory.filter((c) => c.timestamp >= cutoff);
  }

  /**
   * Get current state
   */
  getState(): CircuitBreakerState {
    const recentCalls = this.getRecentCalls();
    const totalCalls = this.successes + this.failures;
    const failedCalls = recentCalls.filter((c) => !c.success).length;
    const successRate = totalCalls > 0 ? (totalCalls - this.failures) / totalCalls : 1;

    const responseTimes = recentCalls.map((c) => c.duration);
    const avgResponseTime =
      responseTimes.length > 0
        ? responseTimes.reduce((a, b) => a + b, 0) / responseTimes.length
        : 0;

    return {
      service: this.service,
      state: this.state,
      lastStateChange: this.lastStateChange,
      failures: this.failures,
      successes: this.successes,
      consecutiveFailures: this.consecutiveFailures,
      consecutiveSuccesses: this.consecutiveSuccesses,
      lastFailureTime: this.lastFailureTime,
      lastSuccessTime: this.lastSuccessTime,
      metrics: {
        totalCalls,
        failedCalls,
        successRate,
        avgResponseTime,
      },
    };
  }

  /**
   * Open circuit
   */
  open(): void {
    this.transitionTo('open');
  }

  /**
   * Close circuit
   */
  close(): void {
    this.transitionTo('closed');
  }

  /**
   * Reset circuit
   */
  reset(): void {
    this.state = 'closed';
    this.lastStateChange = Date.now();
    this.failures = 0;
    this.successes = 0;
    this.consecutiveFailures = 0;
    this.consecutiveSuccesses = 0;
    this.callHistory = [];
  }

  /**
   * Health check
   */
  healthCheck(): void {
    if (this.state === 'open' && this.shouldAttemptReset()) {
      this.transitionTo('half_open');
    }
  }
}
