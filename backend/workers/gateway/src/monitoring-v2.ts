/**
 * Enhanced Monitoring Module for Gateway
 *
 * Integrates with the shared monitoring library to provide
 * comprehensive performance tracking, distributed tracing,
 * and health monitoring for the API Gateway.
 */

import type { Env } from './types';
import {
  getMonitoring,
  type MonitoringManager,
  type MonitoringConfig,
  type MonitoringContext,
  type PerformanceBudget,
  type AlertConfig,
  type HealthCheck,
  createMonitoredKV,
} from '../../../shared/monitoring/src/index';

// ============================================================================
// Configuration
// ============================================================================

const DEFAULT_PERFORMANCE_BUDGETS: AlertConfig[] = [
  {
    name: 'api_latency',
    budget: {
      maxLatency: 1000, // 1 second
      maxErrorRate: 0.01, // 1%
      maxMemoryUsage: 80, // 80%
      maxCpuTime: 5000, // 5 seconds
    },
    cooldown: 60000, // 1 minute
    handler: async (alert) => {
      console.warn(`[Alert] ${alert.name}: ${alert.message}`, alert.metrics);
      // Could send to alerting service (PagerDuty, Slack, etc.)
    },
  },
  {
    name: 'worker_health',
    budget: {
      maxLatency: 5000,
      maxErrorRate: 0.05,
      maxMemoryUsage: 90,
      maxCpuTime: 10000,
    },
    cooldown: 120000, // 2 minutes
    handler: async (alert) => {
      console.error(`[Alert] ${alert.name}: ${alert.message}`, alert.metrics);
    },
  },
];

// ============================================================================
// Monitoring State
// ============================================================================

let monitoringManager: MonitoringManager | null = null;

/**
 * Initialize monitoring manager
 */
export function initializeMonitoring(env: Env): MonitoringManager {
  if (monitoringManager) {
    return monitoringManager;
  }

  const config: MonitoringConfig = {
    serviceName: 'gateway-worker',
    environment: (env.ENVIRONMENT || 'development') as 'development' | 'staging' | 'production',
    enabled: true,
    sampleRate: env.ENVIRONMENT === 'production' ? 0.1 : 1.0, // Sample 10% in production
    maxSamples: 10000,
    budgets: DEFAULT_PERFORMANCE_BUDGETS,
  };

  monitoringManager = getMonitoring(config);

  // Wrap KV with monitoring
  if (env.RATE_LIMIT_KV) {
    (env as any).MONITORED_RATE_LIMIT_KV = createMonitoredKV(env.RATE_LIMIT_KV, monitoringManager);
  }

  return monitoringManager;
}

/**
 * Get monitoring manager instance
 */
export function getMonitoringManager(): MonitoringManager | null {
  return monitoringManager;
}

// ============================================================================
// Context Extension
// ============================================================================

export interface GatewayContext extends MonitoringContext {
  env: Env;
  metrics: {
    recordRequest: (method: string, path: string, status: number) => void;
    recordRequestDuration: (path: string, duration: number) => void;
    recordRateLimitHit: (endpoint: string) => void;
    recordAuthFailure: (reason: string) => void;
    recordError: (type: string, endpoint: string) => void;
    recordWorkerHealth: (worker: string, healthy: boolean) => void;
    recordKVOperation: (operation: string, key: string, duration: number) => void;
    recordD1Operation: (operation: string, table: string, duration: number) => void;
  };
  auth?: {
    userId?: string;
    sessionId?: string;
    serviceAccount?: boolean;
  };
}

// ============================================================================
// Metrics Factory
// ============================================================================

export function createMetricsProxy(manager: MonitoringManager): GatewayContext['metrics'] {
  return {
    recordRequest: (method: string, path: string, status: number) => {
      manager.recordRequest(method, path, status);
    },

    recordRequestDuration: (path: string, duration: number) => {
      manager.getStore().recordTiming('http_request_duration', duration, { path });
    },

    recordRateLimitHit: (endpoint: string) => {
      manager.getStore().incrementCounter('rate_limit_hits_total', 1, { endpoint });
    },

    recordAuthFailure: (reason: string) => {
      manager.getStore().incrementCounter('auth_failures_total', 1, { reason });
    },

    recordError: (type: string, endpoint: string) => {
      manager.getStore().incrementCounter('errors_total', 1, { type, endpoint });
    },

    recordWorkerHealth: (worker: string, healthy: boolean) => {
      manager.getStore().setGauge('worker_health_status', healthy ? 1 : 0, { worker });
    },

    recordKVOperation: (operation: string, key: string, duration: number) => {
      manager.getStore().recordTiming(`kv_${operation}`, duration, { key: sanitizeKey(key) });
    },

    recordD1Operation: (operation: string, table: string, duration: number) => {
      manager.getStore().recordDatabaseOperation({
        operation,
        table,
        duration,
        success: true,
        timestamp: Date.now(),
      });
    },
  };
}

/**
 * Sanitize keys for metrics
 */
function sanitizeKey(key: string): string {
  return key
    .replace(/session:[a-f0-9-]+/i, 'session:*')
    .replace(/rate_limit:[^:]+/i, 'rate_limit:*')
    .substring(0, 50);
}

// ============================================================================
// Enhanced Metrics Handler
// ============================================================================

export interface MetricsResponse {
  service: string;
  environment: string;
  uptime: number;
  timestamp: number;
  metrics: {
    http: {
      requests: Record<string, number>;
      errors: Record<string, number>;
      latency: {
        p50: number;
        p90: number;
        p95: number;
        p99: number;
        avg: number;
      };
    };
    workers: Record<string, {
      healthy: boolean;
      latency?: number;
      errorRate: number;
    }>;
    rateLimit: {
      hits: Record<string, number>;
    };
    auth: {
      failures: Record<string, number>;
    };
    cache: {
      hitRate: number;
      hits: number;
      misses: number;
    };
  };
  alerts: Array<{
    name: string;
    severity: string;
    message: string;
    timestamp: number;
  }>;
}

/**
 * Get enhanced metrics as JSON
 */
export function getEnhancedMetrics(manager: MonitoringManager, env: Env): MetricsResponse {
  const httpPercentiles = manager.getStore().calculatePercentiles('http_request_duration') || {
    p50: 0, p90: 0, p95: 0, p99: 0, avg: 0,
  };

  // Get worker health from metrics
  const workerMetrics: Record<string, { healthy: boolean; latency?: number; errorRate: number }> = {};

  const workers = ['session', 'memory', 'escalation', 'training', 'godot', 'asset_3d', 'asset_audio', 'asset_2d', 'bazaar', 'gamification', 'godot_gen', 'mcp'];

  for (const worker of workers) {
    const workerHealth = manager.getStore().calculatePercentiles(`worker_${worker}_health`);
    workerMetrics[worker] = {
      healthy: true, // Would be determined by actual health checks
      latency: workerHealth?.p95,
      errorRate: manager.getStore().getErrorRate(undefined, `/${worker}`),
    };
  }

  return {
    service: 'gateway-worker',
    environment: env.ENVIRONMENT || 'development',
    uptime: 0, // Would be tracked
    timestamp: Date.now(),
    metrics: {
      http: {
        requests: {}, // Would be populated from counters
        errors: {},
        latency: {
          p50: httpPercentiles.p50,
          p90: httpPercentiles.p90,
          p95: httpPercentiles.p95,
          p99: httpPercentiles.p99,
          avg: httpPercentiles.avg,
        },
      },
      workers: workerMetrics,
      rateLimit: {
        hits: {},
      },
      auth: {
        failures: {},
      },
      cache: {
        hitRate: 0,
        hits: 0,
        misses: 0,
      },
    },
    alerts: [],
  };
}

// ============================================================================
// Enhanced Health Check
// ============================================================================

export interface EnhancedHealthCheck extends HealthCheck {
  service: string;
  version: string;
  region?: string;
  dependencies: {
    name: string;
    type: 'worker' | 'kv' | 'durable_object' | 'd1' | 'r2';
    status: 'pass' | 'fail' | 'warn';
    latency?: number;
    error?: string;
  }[];
  performance: {
    latencyP95: number;
    errorRate: number;
    activeConnections: number;
    throughputPerSecond: number;
  };
  alerts: Array<{
    name: string;
    severity: 'warning' | 'critical';
    message: string;
  }>;
}

/**
 * Perform enhanced health check
 */
export async function performEnhancedHealthCheck(
  manager: MonitoringManager,
  env: Env
): Promise<EnhancedHealthCheck> {
  const latency = manager.getStore().calculatePercentiles('http_request_duration');

  // Check dependencies
  const dependencies: EnhancedHealthCheck['dependencies'] = [];

  // Check KV
  try {
    const start = Date.now();
    await env.RATE_LIMIT_KV?.get('health_check');
    dependencies.push({
      name: 'rate_limit_kv',
      type: 'kv',
      status: 'pass',
      latency: Date.now() - start,
    });
  } catch (error) {
    dependencies.push({
      name: 'rate_limit_kv',
      type: 'kv',
      status: 'fail',
      error: error instanceof Error ? error.message : 'Unknown error',
    });
  }

  // Check workers
  const workers: Array<{ name: string; envKey: string }> = [
    { name: 'session', envKey: 'WORKER_SESSION_URL' },
    { name: 'memory', envKey: 'WORKER_MEMORY_URL' },
    { name: 'escalation', envKey: 'WORKER_ESCALATION_URL' },
    { name: 'training', envKey: 'WORKER_TRAINING_URL' },
    { name: 'godot', envKey: 'WORKER_GODOT_URL' },
    { name: 'bazaar', envKey: 'WORKER_BAZAAR_URL' },
    { name: 'gamification', envKey: 'WORKER_GAMIFICATION_URL' },
  ];

  for (const worker of workers) {
    const url = (env as any)[worker.envKey];
    if (!url) continue;

    try {
      const start = Date.now();
      const response = await fetch(`${url}/health`, {
        method: 'GET',
        signal: AbortSignal.timeout(5000),
      });
      dependencies.push({
        name: `worker_${worker.name}`,
        type: 'worker',
        status: response.ok ? 'pass' : 'fail',
        latency: Date.now() - start,
      });
    } catch (error) {
      dependencies.push({
        name: `worker_${worker.name}`,
        type: 'worker',
        status: 'fail',
        error: error instanceof Error ? error.message : 'Connection failed',
      });
    }
  }

  // Check for alerts
  const alerts = manager.checkPerformanceBudgets();

  return {
    service: 'gateway-worker',
    version: '1.0.0',
    region: env.ENVIRONMENT || 'unknown',
    status: alerts.some(a => a.severity === 'critical') ? 'unhealthy' :
           alerts.some(a => a.severity === 'warning') ? 'degraded' : 'healthy',
    timestamp: Date.now(),
    uptime: 0, // Would be calculated
    checks: {},
    dependencies,
    performance: {
      latencyP95: latency?.p95 || 0,
      errorRate: manager.getOverallErrorRate(),
      activeConnections: manager.getActiveRequestCount(),
      throughputPerSecond: 0, // Would be calculated
    },
    alerts: alerts.map(a => ({
      name: a.name,
      severity: a.severity,
      message: a.message,
    })),
    metrics: {
      requestCount: 0,
      errorRate: manager.getOverallErrorRate(),
      avgLatency: latency?.avg || 0,
    },
  };
}

// ============================================================================
// Middleware Integration
// ============================================================================

/**
 * Create monitoring middleware for itty-router
 */
export function createMonitoringMiddleware(manager: MonitoringManager) {
  return async (
    request: Request,
    env: Env,
    ctx: ExecutionContext
  ): Promise<{ request: Request; env: Env; ctx: ExecutionContext; monitoring: MonitoringManager }> => {
    // Initialize monitoring if not already done
    if (!monitoringManager) {
      initializeMonitoring(env);
    }

    // Extract trace context
    const traceParent = request.headers.get('traceparent');
    if (traceParent) {
      const parts = traceParent.split('-');
      if (parts.length >= 3) {
        ctx.requestId = parts[1]; // Use trace ID as request ID
      }
    }

    return {
      request,
      env,
      ctx,
      monitoring: manager,
    };
  };
}

// ============================================================================
// Re-exports from shared library
// ============================================================================

export {
  getMonitoring,
  type MonitoringManager,
  type MonitoringConfig,
  type MonitoringContext,
  type TraceContext,
  type Span,
  type PerformanceBudget,
  type AlertConfig,
  type HealthCheck,
  type Metric,
  type MetricType,
  generateTraceId,
  generateSpanId,
  extractTraceContext,
  createTraceHeaders,
  createSpan,
  finishSpan,
  createMonitoredKV,
  createMonitoredD1,
};
