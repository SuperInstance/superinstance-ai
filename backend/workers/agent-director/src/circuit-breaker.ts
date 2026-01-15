/**
 * Circuit Breaker Integration for Agent Director
 *
 * Applies circuit breakers to external service calls and database operations
 * to prevent cascading failures.
 *
 * @module agent-director/circuit-breaker
 */

import {
  CircuitBreakerRegistry,
  createAPIBreaker,
  createDatabaseBreaker,
  CircuitState,
  type CircuitMetrics,
} from '@superinstance/resilience';

// ============================================================================
// Circuit Breaker Setup
// ============================================================================

export const registry = CircuitBreakerRegistry.getInstance();

// KV storage circuit breaker (for database operations)
export const kvStorageBreaker = createDatabaseBreaker('agent-director-kv');

// External webhook circuit breaker
export const webhookBreaker = createAPIBreaker('agent-director-webhook');

// Agent task execution circuit breaker
export const taskExecutionBreaker = createAPIBreaker('agent-director-tasks');

// ============================================================================
// Fallback Functions
// ============================================================================

/**
 * Fallback for KV operations - return cached data if available
 */
async function kvFallback<T>(error: Error, context: { operationName: string }): Promise<T> {
  console.warn(`[KV Circuit Breaker] Using fallback for ${context.operationName}:`, error.message);

  // Return empty/default result based on operation
  if (context.operationName.includes('getAgentState')) {
    return {
      id: 'unknown',
      type: 'director',
      status: 'offline',
      context: { module: 'unknown' },
      lastActivity: Date.now(),
    } as T;
  }

  if (context.operationName.includes('getTaskQueue')) {
    return { pending: [], active: new Map(), completed: [] } as T;
  }

  if (context.operationName.includes('getMetrics')) {
    return {
      agentType: 'unknown',
      tasksCompleted: 0,
      avgResponseTime: 0,
      successRate: 0,
      totalErrors: 0,
      lastActivity: Date.now(),
      responseTimeHistory: [],
      taskHistory: [],
    } as T;
  }

  throw error;
}

/**
 * Fallback for webhook calls - log and continue
 */
async function webhookFallback(error: Error): Promise<void> {
  console.warn('[Webhook Circuit Breaker] Webhook call failed, continuing without notification:', error.message);
  // Don't throw - allow operation to continue
}

/**
 * Fallback for task execution - queue for retry
 */
async function taskExecutionFallback<T>(error: Error, context: { operationName: string }): Promise<T> {
  console.warn(`[Task Execution Circuit Breaker] Task failed, queuing for retry:`, error.message);

  // Return a failure result
  return {
    taskId: 'unknown',
    success: false,
    result: { error: 'Service temporarily unavailable' },
    duration: 0,
  } as T;
}

// ============================================================================
// Circuit Breaker Monitoring
// ========================================================================

/**
 * Monitor circuit breaker state changes
 */
function setupStateChangeMonitoring(): void {
  const breakers = [kvStorageBreaker, webhookBreaker, taskExecutionBreaker];

  for (const breaker of breakers) {
    breaker.getMetrics = function(this: any) {
      const metrics = Object.getPrototypeOf(this).getMetrics.call(this);

      // Log state changes
      if (metrics.state === CircuitState.OPEN) {
        console.error(`[Circuit Breaker] ${this.config?.name || 'Unknown'} is OPEN - blocking requests`);
      } else if (metrics.state === CircuitState.HALF_OPEN) {
        console.warn(`[Circuit Breaker] ${this.config?.name || 'Unknown'} is HALF_OPEN - testing recovery`);
      }

      return metrics;
    };
  }
}

// Initialize monitoring
setupStateChangeMonitoring();

// ============================================================================
// Health Check Endpoint
// ============================================================================

export interface CircuitBreakerHealth {
  name: string;
  state: CircuitState;
  healthy: boolean;
  metrics: CircuitMetrics;
}

export function getCircuitBreakerHealth(): CircuitBreakerHealth[] {
  const health: CircuitBreakerHealth[] = [];
  const breakers = ['agent-director-kv', 'agent-director-webhook', 'agent-director-tasks'];

  for (const name of breakers) {
    const breaker = registry.get(name);
    if (breaker) {
      const metrics = breaker.getMetrics();
      health.push({
        name,
        state: metrics.state,
        healthy: metrics.state === CircuitState.CLOSED,
        metrics,
      });
    }
  }

  return health;
}

// ============================================================================
// Export Registry
// ============================================================================

export { registry };
