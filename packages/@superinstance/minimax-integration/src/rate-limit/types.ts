/**
 * Rate Limiting Types for MiniMax Integration
 *
 * High-performance rate limiting with token bucket algorithm
 * Target: <1ms overhead, <100μs token bucket check
 *
 * @see /docs/research/minimax/ROUND_6_MINIMAX_SYNTHESIS.md
 * @priority P1 - Required for production deployment
 */

// ============================================================================
// Priority Levels
// ============================================================================

/**
 * Request priority levels
 */
export enum PriorityLevel {
  CRITICAL = 0,
  HIGH = 1,
  NORMAL = 2,
  LOW = 3,
}

/**
 * Priority labels
 */
export const PRIORITY_LABELS: Record<PriorityLevel, string> = {
  [PriorityLevel.CRITICAL]: 'CRITICAL',
  [PriorityLevel.HIGH]: 'HIGH',
  [PriorityLevel.NORMAL]: 'NORMAL',
  [PriorityLevel.LOW]: 'LOW',
};

// ============================================================================
// Token Bucket State
// ============================================================================

/**
 * Token bucket state
 */
export interface TokenBucketState {
  /** Current token count */
  tokens: number;

  /** Maximum token capacity */
  capacity: number;

  /** Refill rate (tokens per second) */
  refillRate: number;

  /** Last refill timestamp (milliseconds) */
  lastRefillTime: number;

  /** Is bucket in burst mode? */
  isBurstMode: boolean;

  /** Burst mode end time (milliseconds) */
  burstEndTime: number;
}

// ============================================================================
// Circuit Breaker State
// ============================================================================

/**
 * Circuit breaker states
 */
export enum CircuitBreakerState {
  CLOSED = 'CLOSED',
  OPEN = 'OPEN',
  HALF_OPEN = 'HALF_OPEN',
}

/**
 * Circuit breaker state
 */
export interface CircuitBreakerStateInfo {
  /** Current state */
  state: CircuitBreakerState;

  /** Failure count */
  failureCount: number;

  /** Success count */
  successCount: number;

  /** Failure threshold */
  failureThreshold: number;

  /** Success threshold for recovery */
  successThreshold: number;

  /** Last state change timestamp */
  lastStateChangeTime: number;

  /** Open state timeout (milliseconds) */
  openTimeoutMs: number;
}

// ============================================================================
// Rate Limit Configuration
// ============================================================================

/**
 * Rate limit configuration
 */
export interface RateLimitConfig {
  /** Maximum requests per minute */
  requestsPerMinute: number;

  /** Maximum tokens per minute */
  tokensPerMinute: number;

  /** Burst capacity (tokens) */
  burstCapacity?: number;

  /** Refill interval (milliseconds) */
  refillIntervalMs?: number;

  /** Enable circuit breaker */
  enableCircuitBreaker?: boolean;

  /** Circuit breaker configuration */
  circuitBreaker?: CircuitBreakerConfig;
}

/**
 * Circuit breaker configuration
 */
export interface CircuitBreakerConfig {
  /** Failure threshold to open circuit */
  failureThreshold: number;

  /** Success threshold to close circuit */
  successThreshold: number;

  /** Open state timeout (milliseconds) */
  openTimeoutMs: number;

  /** Half-open max attempts */
  halfOpenMaxAttempts: number;
}

// ============================================================================
// Request Metadata
// ============================================================================

/**
 * Request metadata for tracking
 */
export interface RequestMetadata {
  /** Unique request ID */
  requestId: string;

  /** User ID (if applicable) */
  userId?: string;

  /** Session ID (if applicable) */
  sessionId?: string;

  /** Endpoint/operation being called */
  endpoint?: string;

  /** Estimated token count */
  estimatedTokens?: number;

  /** Request priority */
  priority?: PriorityLevel;

  /** Request timestamp */
  timestamp: number;

  /** Custom metadata */
  metadata?: Record<string, unknown>;
}

/**
 * Priority request with metadata
 */
export interface PriorityRequest extends RequestMetadata {
  /** Priority level */
  priority: PriorityLevel;

  /** Request promise resolver */
  resolve: (value: boolean) => void;

  /** Request promise rejecter */
  reject: (error: Error) => void;
}

// ============================================================================
// Rate Limit Metrics
// ============================================================================

/**
 * Rate limit metrics
 */
export interface RateLimitMetrics {
  /** Total requests tracked */
  totalRequests: number;

  /** Allowed requests */
  allowedRequests: number;

  /** Rejected requests */
  rejectedRequests: number;

  /** Throttled requests */
  throttledRequests: number;

  /** Current token count */
  currentTokens: number;

  /** Current circuit breaker state */
  circuitBreakerState?: CircuitBreakerState;

  /** Requests in queue */
  queuedRequests: number;

  /** Metrics timestamp */
  timestamp: number;
}

// ============================================================================
// Type Guards
// ============================================================================

/**
 * Check if value is PriorityLevel
 */
export function isPriorityLevel(value: unknown): value is PriorityLevel {
  return (
    typeof value === 'number' &&
    Object.values(PriorityLevel).includes(value)
  );
}

/**
 * Check if value is valid RequestMetadata
 */
export function isRequestMetadata(value: unknown): value is RequestMetadata {
  return (
    typeof value === 'object' &&
    value !== null &&
    'requestId' in value &&
    'timestamp' in value
  );
}

// ============================================================================
// Utility Functions
// ============================================================================

/**
 * Create request metadata
 */
export function createRequestMetadata(
  requestId: string,
  options?: Partial<RequestMetadata>
): RequestMetadata {
  return {
    requestId,
    timestamp: Date.now(),
    priority: options.priority ?? PriorityLevel.NORMAL,
    estimatedTokens: options.estimatedTokens,
    userId: options.userId,
    sessionId: options.sessionId,
    endpoint: options.endpoint,
    metadata: options.metadata,
  };
}

/**
 * Get priority label
 */
export function getPriorityLabel(priority: PriorityLevel): string {
  return PRIORITY_LABELS[priority];
}

/**
 * Check if request should be allowed
 */
export function isRequestAllowed(
  currentState: TokenBucketState,
  tokensRequired: number
): boolean {
  return currentState.tokens >= tokensRequired;
}

/**
 * Calculate refill tokens
 */
export function calculateRefillTokens(
  state: TokenBucketState,
  currentTime: number
): number {
  const elapsedMs = currentTime - state.lastRefillTime;
  const elapsedSeconds = elapsedMs / 1000;
  const refillTokens = elapsedSeconds * state.refillRate;
  return Math.floor(refillTokens);
}

/**
 * Format metrics for logging
 */
export function formatMetrics(metrics: RateLimitMetrics): string {
  return [
    `Total Requests: ${metrics.totalRequests}`,
    `Allowed: ${metrics.allowedRequests}`,
    `Rejected: ${metrics.rejectedRequests}`,
    `Throttled: ${metrics.throttledRequests}`,
    `Tokens: ${metrics.currentTokens}`,
    `Circuit Breaker: ${metrics.circuitBreakerState || 'N/A'}`,
    `Queued: ${metrics.queuedRequests}`,
  ].join(' | ');
}
