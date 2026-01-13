/**
 * Performance Monitoring and Metrics Collection
 *
 * Production-grade performance monitoring for SuperInstance.AI
 *
 * Features:
 * - Request/response timing
 * - Database query performance
 * - Memory usage tracking
 * - Custom metrics
 * - Alerting thresholds
 * - Aggregated statistics
 */

export interface Metric {
  name: string;
  value: number;
  timestamp: number;
  labels?: Record<string, string>;
  unit?: string;
}

export interface MetricThreshold {
  name: string;
  warning: number;
  critical: number;
  comparison: 'greater' | 'less' | 'equal';
}

export interface PerformanceSnapshot {
  timestamp: number;
  memory: {
    used: number;
    total: number;
    percentage: number;
  };
  cpu: {
    usage: number;
  };
  requestCount: number;
  averageResponseTime: number;
  errorRate: number;
}

/**
 * Metrics collector
 */
export class MetricsCollector {
  private metrics: Map<string, Metric[]> = new Map();
  private thresholds: Map<string, MetricThreshold> = new Map();
  private alerts: Array<{ threshold: MetricThreshold; value: number; timestamp: number }> = [];
  private maxMetricsPerName: number = 10000;

  /**
   * Record a metric
   */
  record(name: string, value: number, labels?: Record<string, string>, unit?: string): void {
    const metric: Metric = {
      name,
      value,
      timestamp: Date.now(),
      labels,
      unit,
    };

    if (!this.metrics.has(name)) {
      this.metrics.set(name, []);
    }

    const metrics = this.metrics.get(name)!;
    metrics.push(metric);

    // Trim if too large
    if (metrics.length > this.maxMetricsPerName) {
      metrics.splice(0, metrics.length - this.maxMetricsPerName);
    }

    // Check thresholds
    this.checkThresholds(name, value);
  }

  /**
   * Set a threshold for a metric
   */
  setThreshold(threshold: MetricThreshold): void {
    this.thresholds.set(threshold.name, threshold);
  }

  /**
   * Check if metric value exceeds threshold
   */
  private checkThresholds(name: string, value: number): void {
    const threshold = this.thresholds.get(name);
    if (!threshold) return;

    let exceedsThreshold = false;

    switch (threshold.comparison) {
      case 'greater':
        exceedsThreshold = value >= threshold.critical;
        break;
      case 'less':
        exceedsThreshold = value <= threshold.critical;
        break;
      case 'equal':
        exceedsThreshold = value === threshold.critical;
        break;
    }

    if (exceedsThreshold) {
      this.alerts.push({
        threshold,
        value,
        timestamp: Date.now(),
      });

      console.warn(`[Metrics] Alert: ${name} = ${value} exceeds critical threshold of ${threshold.critical}`);
    }
  }

  /**
   * Get metrics for a name
   */
  get(name: string): Metric[] {
    return this.metrics.get(name) || [];
  }

  /**
   * Get all metrics
   */
  getAll(): Map<string, Metric[]> {
    return new Map(this.metrics);
  }

  /**
   * Get statistics for a metric
   */
  getStats(name: string): {
    count: number;
    min: number;
    max: number;
    avg: number;
    sum: number;
    p50: number;
    p95: number;
    p99: number;
  } | null {
    const metrics = this.metrics.get(name);
    if (!metrics || metrics.length === 0) return null;

    const values = metrics.map(m => m.value).sort((a, b) => a - b);
    const count = values.length;
    const sum = values.reduce((a, b) => a + b, 0);
    const avg = sum / count;

    return {
      count,
      min: values[0],
      max: values[count - 1],
      avg,
      sum,
      p50: values[Math.floor(count * 0.5)],
      p95: values[Math.floor(count * 0.95)],
      p99: values[Math.floor(count * 0.99)],
    };
  }

  /**
   * Get recent alerts
   */
  getAlerts(limit: number = 100): Array<{ threshold: MetricThreshold; value: number; timestamp: number }> {
    return this.alerts.slice(-limit);
  }

  /**
   * Clear metrics
   */
  clear(name?: string): void {
    if (name) {
      this.metrics.delete(name);
    } else {
      this.metrics.clear();
    }
  }

  /**
   * Export metrics in Prometheus format
   */
  exportPrometheus(): string {
    const lines: string[] = [];

    for (const [name, metrics] of this.metrics) {
      const stats = this.getStats(name);
      if (!stats) continue;

      // Export count
      lines.push(`${name}_count ${stats.count}`);

      // Export sum
      lines.push(`${name}_sum ${stats.sum}`);

      // Export avg
      lines.push(`${name}_avg ${stats.avg}`);

      // Export percentiles
      lines.push(`${name}_p50 ${stats.p50}`);
      lines.push(`${name}_p95 ${stats.p95}`);
      lines.push(`${name}_p99 ${stats.p99}`);
    }

    return lines.join('\n');
  }
}

/**
 * Performance monitor
 */
export class PerformanceMonitor {
  private metrics: MetricsCollector;
  private requestCount: number = 0;
  private errorCount: number = 0;
  private responseTimes: number[] = [];
  private maxResponseTimes: number = 10000;

  constructor(metrics?: MetricsCollector) {
    this.metrics = metrics || new MetricsCollector();
  }

  /**
   * Record a request
   */
  recordRequest(duration: number, success: boolean): void {
    this.requestCount++;
    this.responseTimes.push(duration);

    if (this.responseTimes.length > this.maxResponseTimes) {
      this.responseTimes.splice(0, this.responseTimes.length - this.maxResponseTimes);
    }

    if (!success) {
      this.errorCount++;
    }

    this.metrics.record('request_duration', duration);
    this.metrics.record('request_count', this.requestCount);

    if (!success) {
      this.metrics.record('error_count', this.errorCount);
    }
  }

  /**
   * Get performance snapshot
   */
  getSnapshot(): PerformanceSnapshot {
    const avgResponseTime = this.responseTimes.length > 0
      ? this.responseTimes.reduce((a, b) => a + b, 0) / this.responseTimes.length
      : 0;

    const errorRate = this.requestCount > 0
      ? this.errorCount / this.requestCount
      : 0;

    return {
      timestamp: Date.now(),
      memory: this.getMemoryUsage(),
      cpu: { usage: 0 }, // Not available in Workers
      requestCount: this.requestCount,
      averageResponseTime: avgResponseTime,
      errorRate,
    };
  }

  /**
   * Get memory usage
   */
  private getMemoryUsage(): { used: number; total: number; percentage: number } {
    // In Cloudflare Workers, we can't directly measure memory
    // This is a placeholder
    return {
      used: 0,
      total: 128 * 1024 * 1024, // 128MB limit
      percentage: 0,
    };
  }

  /**
   * Get response time statistics
   */
  getResponseTimeStats(): {
    count: number;
    min: number;
    max: number;
    avg: number;
    p50: number;
    p95: number;
    p99: number;
  } | null {
    if (this.responseTimes.length === 0) return null;

    const sorted = [...this.responseTimes].sort((a, b) => a - b);
    const count = sorted.length;
    const sum = sorted.reduce((a, b) => a + b, 0);

    return {
      count,
      min: sorted[0],
      max: sorted[count - 1],
      avg: sum / count,
      p50: sorted[Math.floor(count * 0.5)],
      p95: sorted[Math.floor(count * 0.95)],
      p99: sorted[Math.floor(count * 0.99)],
    };
  }

  /**
   * Get error rate
   */
  getErrorRate(): number {
    return this.requestCount > 0 ? this.errorCount / this.requestCount : 0;
  }

  /**
   * Reset statistics
   */
  reset(): void {
    this.requestCount = 0;
    this.errorCount = 0;
    this.responseTimes = [];
  }

  /**
   * Get underlying metrics collector
   */
  getMetrics(): MetricsCollector {
    return this.metrics;
  }
}

/**
 * Request timing utility
 */
export class RequestTimer {
  private startTime: number;
  private endTime?: number;
  private labels: Record<string, string> = {};

  constructor(labels?: Record<string, string>) {
    this.startTime = performance.now();
    this.labels = labels || {};
  }

  /**
   * Stop the timer
   */
  stop(): number {
    this.endTime = performance.now();
    return this.duration;
  }

  /**
   * Get duration
   */
  get duration(): number {
    const end = this.endTime || performance.now();
    return end - this.startTime;
  }

  /**
   * Get labels
   */
  getLabels(): Record<string, string> {
    return this.labels;
  }

  /**
   * Add label
   */
  addLabel(key: string, value: string): void {
    this.labels[key] = value;
  }
}

/**
 * Database query tracker
 */
export class DatabaseQueryTracker {
  private queries: Array<{
    sql: string;
    duration: number;
    timestamp: number;
    success: boolean;
  }> = [];
  private maxQueries: number = 1000;

  /**
   * Track a query
   */
  track(sql: string, duration: number, success: boolean): void {
    this.queries.push({
      sql,
      duration,
      timestamp: Date.now(),
      success,
    });

    if (this.queries.length > this.maxQueries) {
      this.queries.splice(0, this.queries.length - this.maxQueries);
    }
  }

  /**
   * Get slow queries
   */
  getSlowQueries(thresholdMs: number = 1000): Array<{
    sql: string;
    duration: number;
    timestamp: number;
  }> {
    return this.queries
      .filter(q => q.duration > thresholdMs)
      .map(q => ({
        sql: q.sql,
        duration: q.duration,
        timestamp: q.timestamp,
      }));
  }

  /**
   * Get query statistics
   */
  getStats(): {
    total: number;
    successful: number;
    failed: number;
    avgDuration: number;
    slowQueries: number;
  } {
    const total = this.queries.length;
    const successful = this.queries.filter(q => q.success).length;
    const failed = total - successful;
    const avgDuration = total > 0
      ? this.queries.reduce((sum, q) => sum + q.duration, 0) / total
      : 0;
    const slowQueries = this.queries.filter(q => q.duration > 1000).length;

    return {
      total,
      successful,
      failed,
      avgDuration,
      slowQueries,
    };
  }

  /**
   * Clear queries
   */
  clear(): void {
    this.queries = [];
  }
}

/**
 * Global performance monitor instance
 */
export const globalPerformanceMonitor = new PerformanceMonitor();

/**
 * Global database query tracker instance
 */
export const globalQueryTracker = new DatabaseQueryTracker();

/**
 * Middleware to track request performance
 */
export function trackRequest(
  monitor: PerformanceMonitor = globalPerformanceMonitor
) {
  return async (
    request: Request,
    env: any,
    ctx: ExecutionContext
  ): Promise<Response> => {
    const timer = new RequestTimer({
      method: request.method,
      url: new URL(request.url).pathname,
    });

    try {
      const response = await (request as any).handler(request, env, ctx);
      const duration = timer.stop();

      monitor.recordRequest(duration, response.status < 400);

      return response;
    } catch (error) {
      const duration = timer.stop();
      monitor.recordRequest(duration, false);
      throw error;
    }
  };
}

/**
 * Decorator to track function performance
 */
export function trackPerformance(
  name?: string,
  monitor: PerformanceMonitor = globalPerformanceMonitor
) {
  return function (
    target: any,
    propertyKey: string,
    descriptor: PropertyDescriptor
  ) {
    const originalMethod = descriptor.value;
    const metricName = name || `${target.constructor.name}.${propertyKey}`;

    descriptor.value = async function (...args: any[]) {
      const timer = new RequestTimer({
        function: metricName,
      });

      try {
        const result = await originalMethod.apply(this, args);
        const duration = timer.stop();

        monitor.getMetrics().record(metricName, duration, timer.getLabels(), 'ms');

        return result;
      } catch (error) {
        const duration = timer.stop();

        monitor.getMetrics().record(`${metricName}_error`, duration, timer.getLabels(), 'ms');

        throw error;
      }
    };

    return descriptor;
  };
}

/**
 * Alerting system
 */
export class AlertingSystem {
  private alerts: Array<{
    id: string;
    severity: 'info' | 'warning' | 'error' | 'critical';
    message: string;
    timestamp: number;
    resolved: boolean;
    metadata?: Record<string, unknown>;
  }> = [];

  /**
   * Create an alert
   */
  createAlert(
    severity: 'info' | 'warning' | 'error' | 'critical',
    message: string,
    metadata?: Record<string, unknown>
  ): string {
    const alert = {
      id: crypto.randomUUID(),
      severity,
      message,
      timestamp: Date.now(),
      resolved: false,
      metadata,
    };

    this.alerts.push(alert);

    // Log based on severity
    switch (severity) {
      case 'critical':
      case 'error':
        console.error(`[Alert] ${severity.toUpperCase()}: ${message}`, metadata);
        break;
      case 'warning':
        console.warn(`[Alert] ${severity.toUpperCase()}: ${message}`, metadata);
        break;
      default:
        console.log(`[Alert] ${severity.toUpperCase()}: ${message}`, metadata);
    }

    return alert.id;
  }

  /**
   * Resolve an alert
   */
  resolveAlert(id: string): void {
    const alert = this.alerts.find(a => a.id === id);
    if (alert) {
      alert.resolved = true;
    }
  }

  /**
   * Get active alerts
   */
  getActiveAlerts(): Array<typeof this.alerts[0]> {
    return this.alerts.filter(a => !a.resolved);
  }

  /**
   * Get all alerts
   */
  getAllAlerts(): typeof this.alerts {
    return [...this.alerts];
  }

  /**
   * Clear old alerts
   */
  clearOldAlerts(olderThanMs: number = 24 * 60 * 60 * 1000): void {
    const cutoff = Date.now() - olderThanMs;
    this.alerts = this.alerts.filter(a => a.timestamp > cutoff || !a.resolved);
  }
}

/**
 * Global alerting system instance
 */
export const globalAlertingSystem = new AlertingSystem();
