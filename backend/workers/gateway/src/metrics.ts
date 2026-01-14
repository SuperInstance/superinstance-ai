import { SecurityUtils } from '@superinstance/security';

/**
 * Metrics Collection
 *
 * Observability metrics in Prometheus format
 */

import { Context } from './router';

/**
 * Metric types
 */
export enum MetricType {
  COUNTER = 'counter',
  GAUGE = 'gauge',
  HISTOGRAM = 'histogram',
  SUMMARY = 'summary'
}

/**
 * Metric interface
 */
export interface Metric {
  name: string;
  type: MetricType;
  help: string;
  value: number;
  labels?: Record<string, string>;
}

/**
 * Metrics store
 */
class MetricsStore {
  private metrics: Map<string, Metric[]> = new Map();

  /**
   * Add metric
   */
  add(metric: Metric): void {
    const key = metric.name;
    if (!this.metrics.has(key)) {
      this.metrics.set(key, []);
    }
    this.metrics.get(key)!.push(metric);
  }

  /**
   * Get all metrics
   */
  getAll(): Metric[] {
    const all: Metric[] = [];
    for (const metrics of this.metrics.values()) {
      all.push(...metrics);
    }
    return all;
  }

  /**
   * Clear metrics
   */
  clear(): void {
    this.metrics.clear();
  }

  /**
   * Format as Prometheus text
   */
  formatPrometheus(): string {
    const lines: string[] = [];

    // Group by metric name
    const grouped = new Map<string, Metric[]>();
    for (const metric of this.getAll()) {
      if (!grouped.has(metric.name)) {
        grouped.set(metric.name, []);
      }
      grouped.get(metric.name)!.push(metric);
    }

    // Format each metric
    for (const [name, metrics] of grouped.entries()) {
      const metric = metrics[0];

      // Help line
      lines.push(`# HELP ${name} ${metric.help}`);

      // Type line
      lines.push(`# TYPE ${name} ${metric.type}`);

      // Value lines
      for (const m of metrics) {
        const labels = m.labels
          ? `{${Object.entries(m.labels).map(([k, v]) => `${k}="${v}"`).join(',')}}`
          : '';
        lines.push(`${name}${labels} ${m.value}`);
      }

      lines.push('');
    }

    return lines.join('\n');
  }
}

const metricsStore = new MetricsStore();

/**
 * Record request counter
 */
export function recordRequest(
  method: string,
  endpoint: string,
  status: number,
  userId?: string
): void {
  metricsStore.add({
    name: 'http_requests_total',
    type: MetricType.COUNTER,
    help: 'Total number of HTTP requests',
    value: 1,
    labels: {
      method,
      endpoint,
      status: status.toString(),
      user_id: userId || 'anonymous'
    }
  });
}

/**
 * Record request duration
 */
export function recordRequestDuration(
  endpoint: string,
  duration: number,
  userId?: string
): void {
  metricsStore.add({
    name: 'http_request_duration_ms',
    type: MetricType.HISTOGRAM,
    help: 'HTTP request duration in milliseconds',
    value: duration,
    labels: {
      endpoint,
      user_id: userId || 'anonymous'
    }
  });
}

/**
 * Record active requests
 */
export function recordActiveRequests(count: number): void {
  metricsStore.add({
    name: 'http_requests_active',
    type: MetricType.GAUGE,
    help: 'Number of active HTTP requests',
    value: count
  });
}

/**
 * Record rate limit hits
 */
export function recordRateLimitHit(
  endpoint: string,
  userId?: string
): void {
  metricsStore.add({
    name: 'rate_limit_hits_total',
    type: MetricType.COUNTER,
    help: 'Total number of rate limit violations',
    value: 1,
    labels: {
      endpoint,
      user_id: userId || 'anonymous'
    }
  });
}

/**
 * Record authentication failures
 */
export function recordAuthFailure(reason: string): void {
  metricsStore.add({
    name: 'auth_failures_total',
    type: MetricType.COUNTER,
    help: 'Total number of authentication failures',
    value: 1,
    labels: {
      reason
    }
  });
}

/**
 * Record worker health
 */
export function recordWorkerHealth(
  worker: string,
  healthy: boolean
): void {
  metricsStore.add({
    name: 'worker_health',
    type: MetricType.GAUGE,
    help: 'Worker health status (1=healthy, 0=unhealthy)',
    value: healthy ? 1 : 0,
    labels: {
      worker
    }
  });
}

/**
 * Record error count
 */
export function recordError(
  type: string,
  endpoint: string
): void {
  metricsStore.add({
    name: 'errors_total',
    type: MetricType.COUNTER,
    help: 'Total number of errors',
    value: 1,
    labels: {
      type,
      endpoint
    }
  });
}

/**
 * Metrics endpoint handler
 */
export async function metricsHandler(ctx: Context): Promise<Response> {
  const prometheusText = metricsStore.formatPrometheus();

  return new Response(prometheusText, {
        status,
        headers: {
          ...SecurityUtils.createSecurityHeaders(),
          'Content-Type': 'text/plain; version=0.0.4; charset=utf-8'
        }
      }));
}

/**
 * Metrics middleware
 */
export async function metricsMiddleware(
  ctx: Context,
  next: () => Promise<Response>
): Promise<Response> {
  const startTime = Date.now();

  try {
    const response = await next();

    // Record metrics
    const duration = Date.now() - startTime;
    recordRequest(
      ctx.request.method,
      ctx.url.pathname,
      response.status,
      ctx.auth?.userId
    );
    recordRequestDuration(
      ctx.url.pathname,
      duration,
      ctx.auth?.userId
    );

    return response;
  } catch (error) {
    // Record error
    recordError('unhandled', ctx.url.pathname);

    throw error;
  }
}

/**
 * Reset metrics (for testing)
 */
export function resetMetrics(): void {
  metricsStore.clear();
}
