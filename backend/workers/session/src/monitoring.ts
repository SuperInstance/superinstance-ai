/**
 * Monitoring Module for Session Worker
 *
 * Provides performance tracking, health monitoring, and metrics
 * for the session management worker.
 */

import type { Env } from './index';
import {
  getMonitoring,
  type MonitoringManager,
  type MonitoringConfig,
  type HealthCheck,
  createMonitoredKV,
  createMonitoredD1,
} from '../../../shared/monitoring/src/index';

// ============================================================================
// Configuration
// ============================================================================

const SESSION_PERFORMANCE_BUDGETS = [
  {
    name: 'session_create_latency',
    budget: {
      maxLatency: 500, // 500ms for session creation
      maxErrorRate: 0.01,
      maxMemoryUsage: 70,
      maxCpuTime: 1000,
    },
    cooldown: 60000,
    handler: async (alert) => {
      console.warn(`[Session Alert] ${alert.name}: ${alert.message}`);
    },
  },
  {
    name: 'session_store_latency',
    budget: {
      maxLatency: 100, // 100ms for KV operations
      maxErrorRate: 0.005,
      maxMemoryUsage: 70,
      maxCpuTime: 500,
    },
    cooldown: 30000,
    handler: async (alert) => {
      console.warn(`[Session Alert] ${alert.name}: ${alert.message}`);
    },
  },
];

// ============================================================================
// Monitoring State
// ============================================================================

let monitoringManager: MonitoringManager | null = null;
let startTime: number = Date.now();

/**
 * Initialize monitoring for session worker
 */
export function initializeMonitoring(env: Env): MonitoringManager {
  if (monitoringManager) {
    return monitoringManager;
  }

  const config: MonitoringConfig = {
    serviceName: 'session-worker',
    environment: (env as any).ENVIRONMENT || 'development',
    enabled: true,
    sampleRate: 1.0,
    maxSamples: 5000,
    budgets: SESSION_PERFORMANCE_BUDGETS,
  };

  monitoringManager = getMonitoring(config);

  // Wrap D1 and KV with monitoring
  if (env.SESSION_DB) {
    (env as any).MONITORED_SESSION_DB = createMonitoredD1(env.SESSION_DB, monitoringManager, 'sessions');
  }

  if (env.SESSION_CACHE) {
    (env as any).MONITORED_SESSION_CACHE = createMonitoredKV(env.SESSION_CACHE, monitoringManager);
  }

  return monitoringManager;
}

/**
 * Get monitoring instance
 */
export function getMonitoringInstance(): MonitoringManager | null {
  return monitoringManager;
}

// ============================================================================
// Metrics Recording
// ============================================================================

export interface SessionMetrics {
  recordSessionCreated: (userId: string, sessionId: string) => void;
  recordSessionDeleted: (sessionId: string) => void;
  recordSessionRetrieved: (sessionId: string, cacheHit: boolean) => void;
  recordWebSocketConnection: (sessionId: string) => void;
  recordWebSocketDisconnection: (sessionId: string, duration: number) => void;
  recordCacheOperation: (operation: string, hit: boolean, duration: number) => void;
  recordDatabaseOperation: (operation: string, duration: number) => void;
}

/**
 * Create session-specific metrics recorder
 */
export function createSessionMetrics(manager: MonitoringManager): SessionMetrics {
  return {
    recordSessionCreated: (userId: string, sessionId: string) => {
      manager.getStore().incrementCounter('session_created_total', 1, { user_id: userId });
      manager.getStore().setGauge('active_sessions', manager.getActiveRequestCount());
    },

    recordSessionDeleted: (sessionId: string) => {
      manager.getStore().incrementCounter('session_deleted_total', 1);
    },

    recordSessionRetrieved: (sessionId: string, cacheHit: boolean) => {
      manager.getStore().incrementCounter('session_retrieved_total', 1, { cache_hit: cacheHit.toString() });
      if (cacheHit) {
        manager.getStore().incrementCounter('cache_hits_total', 1);
      } else {
        manager.getStore().incrementCounter('cache_misses_total', 1);
      }
    },

    recordWebSocketConnection: (sessionId: string) => {
      manager.getStore().incrementCounter('websocket_connections_total', 1);
      manager.getStore().setGauge('active_websockets', manager.getActiveRequestCount());
    },

    recordWebSocketDisconnection: (sessionId: string, duration: number) => {
      manager.getStore().incrementCounter('websocket_disconnections_total', 1);
      manager.getStore().recordTiming('websocket_session_duration', duration);
    },

    recordCacheOperation: (operation: string, hit: boolean, duration: number) => {
      manager.getStore().recordTiming('cache_operation_duration', duration, {
        operation,
        hit: hit.toString(),
      });
    },

    recordDatabaseOperation: (operation: string, duration: number) => {
      manager.getStore().recordDatabaseOperation({
        operation,
        table: 'sessions',
        duration,
        success: duration < 1000, // Assume success if under 1 second
        timestamp: Date.now(),
      });
    },
  };
}

// ============================================================================
// Health Check
// ============================================================================

export interface SessionHealthCheck extends HealthCheck {
  sessions: {
    active: number;
    created_total: number;
    deleted_total: number;
  };
  websockets: {
    active: number;
    connections_total: number;
  };
  cache: {
    hit_rate: number;
    hits: number;
    misses: number;
  };
  database: {
    status: 'pass' | 'fail';
    latency?: number;
  };
}

/**
 * Perform session worker health check
 */
export async function performSessionHealthCheck(
  manager: MonitoringManager,
  env: Env
): Promise<SessionHealthCheck> {
  const checks: Record<string, { status: 'pass' | 'fail' | 'warn'; message?: string }> = {};

  // Check database
  let dbLatency: number | undefined;
  try {
    const start = Date.now();
    await env.SESSION_DB?.prepare('SELECT 1').first();
    dbLatency = Date.now() - start;
    checks.database = { status: 'pass' };
  } catch (error) {
    checks.database = {
      status: 'fail',
      message: error instanceof Error ? error.message : 'Database error',
    };
  }

  // Check cache
  try {
    const start = Date.now();
    await env.SESSION_CACHE?.put('health_check', 'ok', { expirationTtl: 10 });
    await env.SESSION_CACHE?.get('health_check');
    checks.cache = { status: 'pass' };
  } catch (error) {
    checks.cache = {
      status: 'warn',
      message: error instanceof Error ? error.message : 'Cache error',
    };
  }

  // Calculate cache hit rate
  const cacheHits = manager.getStore()['counters'].get('cache_hits_total') || 0;
  const cacheMisses = manager.getStore()['counters'].get('cache_misses_total') || 0;
  const hitRate = cacheHits + cacheMisses > 0 ? cacheHits / (cacheHits + cacheMisses) : 0;

  // Check performance budgets
  const alerts = manager.checkPerformanceBudgets();
  const overallStatus = alerts.some(a => a.severity === 'critical') ? 'unhealthy' :
                       alerts.some(a => a.severity === 'warning') ? 'degraded' : 'healthy';

  return {
    status: overallStatus,
    timestamp: Date.now(),
    uptime: Date.now() - startTime,
    checks,
    sessions: {
      active: manager.getActiveRequestCount(),
      created_total: manager.getStore()['counters'].get('session_created_total') || 0,
      deleted_total: manager.getStore()['counters'].get('session_deleted_total') || 0,
    },
    websockets: {
      active: manager.getActiveRequestCount(),
      connections_total: manager.getStore()['counters'].get('websocket_connections_total') || 0,
    },
    cache: {
      hit_rate: hitRate,
      hits: cacheHits,
      misses: cacheMisses,
    },
    database: {
      status: checks.database?.status || 'pass',
      latency: dbLatency,
    },
    metrics: {
      requestCount: manager.getStore()['counters'].get('http_requests_total') || 0,
      errorRate: manager.getOverallErrorRate(),
      avgLatency: manager.getAverageLatency(),
    },
  };
}

// ============================================================================
// Middleware
// ============================================================================

/**
 * Wrap request handler with monitoring
 */
export function withMonitoring<T extends Request>(
  manager: MonitoringManager,
  handler: (request: T, env: Env, ctx: ExecutionContext) => Promise<Response>
) {
  return async (request: T, env: Env, ctx: ExecutionContext): Promise<Response> => {
    const url = new URL(request.url);
    const startTime = Date.now();

    // Generate request ID
    const requestId = crypto.randomUUID();

    try {
      // Record request start
      manager.recordRequest(request.method, url.pathname, 0);

      // Execute handler
      const response = await handler(request, env, ctx);

      // Record metrics
      const duration = Date.now() - startTime;
      manager.completeRequest(requestId, duration, request.method, url.pathname, response.status);

      // Add monitoring headers
      response.headers.set('X-Request-ID', requestId);
      response.headers.set('X-Server-Timing', `total;dur=${duration}`);
      response.headers.set('X-Session-Worker-Version', '1.0.0');

      return response;
    } catch (error) {
      // Record error
      const duration = Date.now() - startTime;
      if (error instanceof Error) {
        manager.getStore().recordError(error, {
          type: error.name,
          endpoint: url.pathname,
        });
      }

      throw error;
    }
  };
}

// ============================================================================
// Re-exports
// ============================================================================

export { getMonitoring, type MonitoringManager, type MonitoringConfig };
