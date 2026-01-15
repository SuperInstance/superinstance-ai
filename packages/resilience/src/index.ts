/**
 * Resilience Package - Circuit Breaker Pattern Implementation
 *
 * Provides production-ready circuit breakers for preventing cascading failures
 * in distributed systems.
 *
 * @module resilience
 */

// ============================================================================
// Circuit Breaker Exports
// ============================================================================

export {
  CircuitBreaker,
  CircuitBreakerRegistry,
  CircuitState,
  BreakerStrategy,
  createCircuitBreaker,
  createAPIBreaker,
  createDatabaseBreaker,
  createWebSocketBreaker,
  withCircuitBreaker,
  type CircuitBreakerConfig,
  type FallbackFunction,
  type StateChangeCallback,
  type ExecutionContext,
  type CircuitMetrics,
  type CallResult,
} from './CircuitBreaker.js';

export {
  CircuitBreakerError,
  CircuitOpenError,
  CircuitHalfOpenError,
} from './CircuitBreaker.js';

// ============================================================================
// Monitoring Exports
// ============================================================================

export {
  CircuitBreakerMonitoring,
  createMonitoring,
  getDefaultAlertRules,
  type AlertRule,
  type AlertCondition,
  type AlertSeverity,
  type AlertAction,
  type Alert,
  type SystemMetrics,
  type MonitoringConfig,
} from './monitoring.js';

// ============================================================================
// Convenience Exports
// ============================================================================

export { default } from './CircuitBreaker.js';
export { CircuitBreakerMonitoring as Monitoring } from './monitoring.js';
