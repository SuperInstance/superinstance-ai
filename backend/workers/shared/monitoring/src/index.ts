/**
 * SuperInstance.AI Performance Monitoring Library
 *
 * Comprehensive monitoring and observability for Cloudflare Workers.
 * Provides distributed tracing, metrics collection, and performance tracking.
 *
 * Features:
 * - Distributed tracing with W3C trace context
 * - Request timing with percentile tracking (p50, p95, p99)
 * - Memory usage monitoring (where available)
 * - KV/D1 operation timing
 * - Custom business metrics
 * - Error rate tracking by type
 * - Health check endpoints
 * - Prometheus-compatible metrics export
 * - Performance budget alerts
 */

// ============================================================================
// Types and Interfaces
// ============================================================================

/**
 * Metric types for Prometheus compatibility
 */
export enum MetricType {
  COUNTER = 'counter',
  GAUGE = 'gauge',
  HISTOGRAM = 'histogram',
  SUMMARY = 'summary'
}

/**
 * Metric data structure
 */
export interface Metric {
  name: string;
  type: MetricType;
  help: string;
  value: number;
  labels?: Record<string, string>;
  timestamp?: number;
}

/**
 * Trace context for distributed tracing
 */
export interface TraceContext {
  traceId: string;
  spanId: string;
  parentSpanId?: string;
  sampled: boolean;
  baggage?: Record<string, string>;
}

/**
 * Span for distributed tracing
 */
export interface Span {
  traceId: string;
  spanId: string;
  parentSpanId?: string;
  name: string;
  startTime: number;
  endTime?: number;
  duration?: number;
  tags: Record<string, string | number | boolean>;
  status: 'ok' | 'error';
  error?: Error;
}

/**
 * Timing samples for percentile calculation
 */
export interface TimingSample {
  value: number;
  timestamp: number;
  labels?: Record<string, string>;
}

/**
 * Percentile values
 */
export interface Percentiles {
  p50: number;
  p90: number;
  p95: number;
  p99: number;
  p999?: number;
  min: number;
  max: number;
  avg: number;
  count: number;
}

/**
 * Memory usage snapshot
 */
export interface MemoryUsage {
  used: number;
  available: number;
  percentage: number;
  timestamp: number;
}

/**
 * Database operation timing
 */
export interface DatabaseOperation {
  operation: string;
  table: string;
  duration: number;
  success: boolean;
  error?: string;
  timestamp: number;
}

/**
 * Error tracking
 */
export interface ErrorRecord {
  type: string;
  message: string;
  stack?: string;
  endpoint?: string;
  userId?: string;
  traceId?: string;
  timestamp: number;
  count: number;
}

/**
 * Performance budget configuration
 */
export interface PerformanceBudget {
  maxLatency: number; // milliseconds
  maxErrorRate: number; // 0-1
  maxMemoryUsage: number; // percentage
  maxCpuTime: number; // milliseconds (estimated for Workers)
}

/**
 * Alert configuration
 */
export interface AlertConfig {
  name: string;
  budget: PerformanceBudget;
  cooldown: number; // milliseconds between alerts
  handler: (alert: PerformanceAlert) => void | Promise<void>;
}

/**
 * Performance alert
 */
export interface PerformanceAlert {
  name: string;
  severity: 'warning' | 'critical';
  message: string;
  metrics: Record<string, number>;
  timestamp: number;
}

/**
 * Monitoring configuration
 */
export interface MonitoringConfig {
  serviceName: string;
  environment: 'development' | 'staging' | 'production';
  enabled?: boolean;
  sampleRate?: number;
  maxSamples?: number;
  percentiles?: number[];
  budgets?: AlertConfig[];
}

/**
 * Health check result
 */
export interface HealthCheck {
  status: 'healthy' | 'degraded' | 'unhealthy';
  timestamp: number;
  uptime: number;
  checks: Record<string, {
    status: 'pass' | 'fail' | 'warn';
    message?: string;
    duration?: number;
  }>;
  metrics?: {
    requestCount: number;
    errorRate: number;
    avgLatency: number;
    memoryUsage?: number;
  };
}

// ============================================================================
// Distributed Tracing
// ============================================================================

/**
 * Generate a random span ID (16 hex characters)
 */
export function generateSpanId(): string {
  return Array.from(crypto.getRandomValues(new Uint8Array(8)))
    .map(b => b.toString(16).padStart(2, '0'))
    .join('');
}

/**
 * Generate a random trace ID (32 hex characters)
 */
export function generateTraceId(): string {
  return Array.from(crypto.getRandomValues(new Uint8Array(16)))
    .map(b => b.toString(16).padStart(2, '0'))
    .join('');
}

/**
 * Extract trace context from headers
 */
export function extractTraceContext(headers: Headers): TraceContext | null {
  const traceParent = headers.get('traceparent');
  if (!traceParent) return null;

  // W3C trace context format: version-traceId-parentId-flags
  const parts = traceParent.split('-');
  if (parts.length < 4) return null;

  return {
    traceId: parts[1],
    spanId: parts[2],
    sampled: parts[3].endsWith('01'),
  };
}

/**
 * Create trace context headers
 */
export function createTraceHeaders(traceContext: TraceContext): HeadersInit {
  const headers = new Headers();
  headers.set('traceparent', `00-${traceContext.traceId}-${traceContext.spanId}-${traceContext.sampled ? '01' : '00'}`);

  // Add baggage if present
  if (traceContext.baggage && Object.keys(traceContext.baggage).length > 0) {
    const baggage = Object.entries(traceContext.baggage)
      .map(([k, v]) => `${encodeURIComponent(k)}=${encodeURIComponent(v)}`)
      .join('&');
    headers.set('baggage', baggage);
  }

  return Object.fromEntries(headers.entries());
}

/**
 * Create a new span
 */
export function createSpan(name: string, parentContext?: TraceContext): Span {
  const traceId = parentContext?.traceId || generateTraceId();
  const spanId = generateSpanId();

  return {
    traceId,
    spanId,
    parentSpanId: parentContext?.spanId,
    name,
    startTime: Date.now(),
    tags: {},
    status: 'ok',
  };
}

/**
 * Finish a span and record its duration
 */
export function finishSpan(span: Span, tags?: Record<string, string | number | boolean>, error?: Error): Span {
  span.endTime = Date.now();
  span.duration = span.endTime - span.startTime;
  if (tags) span.tags = { ...span.tags, ...tags };
  if (error) {
    span.status = 'error';
    span.error = error;
  }
  return span;
}

// ============================================================================
// Metrics Store
// ============================================================================

/**
 * Metrics storage with percentile calculation
 */
class MetricsStore {
  private config: MonitoringConfig;
  private counters: Map<string, number> = new Map();
  private gauges: Map<string, number> = new Map();
  private histograms: Map<string, TimingSample[]> = new Map();
  private errors: Map<string, ErrorRecord> = new Map();
  private dbOperations: DatabaseOperation[] = [];
  private memorySnapshots: MemoryUsage[] = [];
  private spans: Span[] = [];

  constructor(config: MonitoringConfig) {
    this.config = {
      ...config,
      enabled: config.enabled ?? true,
      sampleRate: config.sampleRate ?? 1.0,
      maxSamples: config.maxSamples ?? 10000,
      percentiles: config.percentiles ?? [0.5, 0.9, 0.95, 0.99, 0.999],
    };
  }

  /**
   * Record a counter metric (always increments)
   */
  incrementCounter(name: string, value: number = 1, labels?: Record<string, string>): void {
    if (!this.config.enabled) return;

    const key = labels ? `${name}:${JSON.stringify(labels)}` : name;
    this.counters.set(key, (this.counters.get(key) || 0) + value);
  }

  /**
   * Set a gauge metric (can go up or down)
   */
  setGauge(name: string, value: number, labels?: Record<string, string>): void {
    if (!this.config.enabled) return;

    const key = labels ? `${name}:${JSON.stringify(labels)}` : name;
    this.gauges.set(key, value);
  }

  /**
   * Record a timing sample for histogram/percentile calculation
   */
  recordTiming(name: string, duration: number, labels?: Record<string, string>): void {
    if (!this.config.enabled) return;
    if (Math.random() > this.config.sampleRate!) return;

    const key = labels ? `${name}:${JSON.stringify(labels)}` : name;
    const samples = this.histograms.get(key) || [];

    samples.push({
      value: duration,
      timestamp: Date.now(),
      labels,
    });

    // Trim to max samples (keep recent)
    if (samples.length > this.config.maxSamples!) {
      samples.splice(0, samples.length - this.config.maxSamples!);
    }

    this.histograms.set(key, samples);
  }

  /**
   * Calculate percentiles from timing samples
   */
  calculatePercentiles(name: string, labels?: Record<string, string>): Percentiles | null {
    const key = labels ? `${name}:${JSON.stringify(labels)}` : name;
    const samples = this.histograms.get(key);

    if (!samples || samples.length === 0) return null;

    // Sort samples by value
    const sorted = [...samples].sort((a, b) => a.value - b.value);
    const values = sorted.map(s => s.value);

    const getPercentile = (p: number): number => {
      const index = Math.ceil((p * (values.length - 1))) | 0;
      return values[index];
    };

    const sum = values.reduce((a, b) => a + b, 0);

    return {
      p50: getPercentile(0.5),
      p90: getPercentile(0.9),
      p95: getPercentile(0.95),
      p99: getPercentile(0.99),
      p999: getPercentile(0.999),
      min: values[0],
      max: values[values.length - 1],
      avg: sum / values.length,
      count: values.length,
    };
  }

  /**
   * Record an error
   */
  recordError(error: Error, context?: {
    type?: string;
    endpoint?: string;
    userId?: string;
    traceId?: string;
  }): void {
    if (!this.config.enabled) return;

    const errorType = context?.type || error.name || 'Error';
    const key = `${errorType}:${context?.endpoint || 'global'}`;

    const existing = this.errors.get(key);
    if (existing) {
      existing.count++;
      existing.timestamp = Date.now();
    } else {
      this.errors.set(key, {
        type: errorType,
        message: error.message,
        stack: error.stack,
        endpoint: context?.endpoint,
        userId: context?.userId,
        traceId: context?.traceId,
        timestamp: Date.now(),
        count: 1,
      });
    }
  }

  /**
   * Get error rate by type
   */
  getErrorRate(type?: string, endpoint?: string): number {
    let total = 0;
    let errors = 0;

    for (const record of this.errors.values()) {
      if (type && record.type !== type) continue;
      if (endpoint && record.endpoint !== endpoint) continue;
      errors += record.count;
    }

    for (const value of this.counters.values()) {
      total += value;
    }

    return total > 0 ? errors / total : 0;
  }

  /**
   * Record a database operation
   */
  recordDatabaseOperation(operation: DatabaseOperation): void {
    if (!this.config.enabled) return;

    this.dbOperations.push(operation);

    // Keep only recent operations
    if (this.dbOperations.length > 1000) {
      this.dbOperations.splice(0, this.dbOperations.length - 1000);
    }

    // Record as timing metric
    this.recordTiming(
      `db_${operation.operation}`,
      operation.duration,
      { table: operation.table, success: operation.success.toString() }
    );
  }

  /**
   * Record memory usage snapshot
   */
  recordMemoryUsage(usage: MemoryUsage): void {
    if (!this.config.enabled) return;

    this.memorySnapshots.push(usage);

    // Keep only recent snapshots
    if (this.memorySnapshots.length > 1000) {
      this.memorySnapshots.splice(0, this.memorySnapshots.length - 1000);
    }

    // Set current gauge
    this.setGauge('memory_usage_bytes', usage.used);
    this.setGauge('memory_usage_percentage', usage.percentage);
  }

  /**
   * Record a completed span
   */
  recordSpan(span: Span): void {
    if (!this.config.enabled) return;

    this.spans.push(span);

    // Keep only recent spans
    if (this.spans.length > 1000) {
      this.spans.splice(0, this.spans.length - 1000);
    }

    // Record as timing metric
    if (span.duration !== undefined) {
      this.recordTiming(span.name, span.duration, {
        status: span.status,
      });
    }
  }

  /**
   * Get all metrics as Prometheus format
   */
  getPrometheusMetrics(): string {
    const lines: string[] = [];

    // Add service info
    lines.push(`# SERVICE ${this.config.serviceName}`);
    lines.push(`# ENVIRONMENT ${this.config.environment}`);
    lines.push('');

    // Counters
    for (const [key, value] of this.counters.entries()) {
      const [name, labelsStr] = this.parseMetricKey(key);
      lines.push(`# HELP ${name} Counter metric`);
      lines.push(`# TYPE ${name} counter`);
      lines.push(`${name}${labelsStr} ${value}`);
      lines.push('');
    }

    // Gauges
    for (const [key, value] of this.gauges.entries()) {
      const [name, labelsStr] = this.parseMetricKey(key);
      lines.push(`# HELP ${name} Gauge metric`);
      lines.push(`# TYPE ${name} gauge`);
      lines.push(`${name}${labelsStr} ${value}`);
      lines.push('');
    }

    // Histograms with percentiles
    for (const [key] of this.histograms.entries()) {
      const percentiles = this.calculatePercentilesByKey(key);
      if (!percentiles) continue;

      const [name, labelsStr] = this.parseMetricKey(key);
      const baseName = name.replace('_duration', ''); // Remove _duration suffix if present

      lines.push(`# HELP ${baseName} Timing metric`);
      lines.push(`# TYPE ${baseName} summary`);

      lines.push(`${baseName}{quantile="0.5"${labelsStr}} ${percentiles.p50}`);
      lines.push(`${baseName}{quantile="0.9"${labelsStr}} ${percentiles.p90}`);
      lines.push(`${baseName}{quantile="0.95"${labelsStr}} ${percentiles.p95}`);
      lines.push(`${baseName}{quantile="0.99"${labelsStr}} ${percentiles.p99}`);
      lines.push(`${baseName}_count${labelsStr} ${percentiles.count}`);
      lines.push(`${baseName}_sum${labelsStr} ${percentiles.avg * percentiles.count}`);
      lines.push('');
    }

    return lines.join('\n');
  }

  /**
   * Parse metric key into name and labels
   */
  private parseMetricKey(key: string): [string, string] {
    const parts = key.split(':');
    const name = parts[0];
    if (parts.length > 1) {
      try {
        const labels = JSON.parse(parts.slice(1).join(':'));
        const labelsStr = Object.entries(labels)
          .map(([k, v]) => `${k}="${v}"`)
          .join(',');
        return [name, `{${labelsStr}}`];
      } catch {
        return [name, ''];
      }
    }
    return [name, ''];
  }

  /**
   * Calculate percentiles by key
   */
  private calculatePercentilesByKey(key: string): Percentiles | null {
    const samples = this.histograms.get(key);
    if (!samples || samples.length === 0) return null;

    const sorted = [...samples].sort((a, b) => a.value - b.value);
    const values = sorted.map(s => s.value);

    const getPercentile = (p: number): number => {
      const index = Math.ceil((p * (values.length - 1))) | 0;
      return values[index];
    };

    const sum = values.reduce((a, b) => a + b, 0);

    return {
      p50: getPercentile(0.5),
      p90: getPercentile(0.9),
      p95: getPercentile(0.95),
      p99: getPercentile(0.99),
      p999: getPercentile(0.999),
      min: values[0],
      max: values[values.length - 1],
      avg: sum / values.length,
      count: values.length,
    };
  }

  /**
   * Get all metrics
   */
  getAllMetrics(): Metric[] {
    const metrics: Metric[] = [];

    // Counters
    for (const [key, value] of this.counters.entries()) {
      const [name, labelsStr] = this.parseMetricKey(key);
      const labels = this.parseLabelsStr(labelsStr);
      metrics.push({
        name,
        type: MetricType.COUNTER,
        help: `Counter: ${name}`,
        value,
        labels,
      });
    }

    // Gauges
    for (const [key, value] of this.gauges.entries()) {
      const [name, labelsStr] = this.parseMetricKey(key);
      const labels = this.parseLabelsStr(labelsStr);
      metrics.push({
        name,
        type: MetricType.GAUGE,
        help: `Gauge: ${name}`,
        value,
        labels,
      });
    }

    // Histograms
    for (const [key] of this.histograms.entries()) {
      const percentiles = this.calculatePercentilesByKey(key);
      if (!percentiles) continue;

      const [name, labelsStr] = this.parseMetricKey(key);
      const labels = this.parseLabelsStr(labelsStr);

      metrics.push({
        name: `${name}_p50`,
        type: MetricType.GAUGE,
        help: `50th percentile for ${name}`,
        value: percentiles.p50,
        labels,
      });

      metrics.push({
        name: `${name}_p95`,
        type: MetricType.GAUGE,
        help: `95th percentile for ${name}`,
        value: percentiles.p95,
        labels,
      });

      metrics.push({
        name: `${name}_p99`,
        type: MetricType.GAUGE,
        help: `99th percentile for ${name}`,
        value: percentiles.p99,
        labels,
      });
    }

    return metrics;
  }

  /**
   * Parse labels string back to object
   */
  private parseLabelsStr(labelsStr: string): Record<string, string> | undefined {
    if (!labelsStr || labelsStr === '') return undefined;
    const match = labelsStr.match(/^\{(.+)\}$/);
    if (!match) return undefined;

    const result: Record<string, string> = {};
    for (const part of match[1].split(',')) {
      const [key, ...valueParts] = part.split('=');
      const value = valueParts.join('=').replace(/^"|"$/g, '');
      result[key] = value;
    }
    return result;
  }

  /**
   * Clear all metrics
   */
  clear(): void {
    this.counters.clear();
    this.gauges.clear();
    this.histograms.clear();
    this.errors.clear();
    this.dbOperations = [];
    this.memorySnapshots = [];
    this.spans = [];
  }

  /**
   * Get store configuration
   */
  getConfig(): MonitoringConfig {
    return { ...this.config };
  }
}

// ============================================================================
// Monitoring Manager
// ============================================================================

/**
 * Main monitoring interface
 */
export class MonitoringManager {
  private store: MetricsStore;
  private startTime: number;
  private activeRequests: Set<string> = new Set();
  private alertCooldowns: Map<string, number> = new Map();

  constructor(config: MonitoringConfig) {
    this.store = new MetricsStore(config);
    this.startTime = Date.now();
  }

  /**
   * Get the metrics store
   */
  getStore(): MetricsStore {
    return this.store;
  }

  /**
   * Record an incoming request
   */
  recordRequest(method: string, path: string, statusCode: number, userId?: string): string {
    const requestId = crypto.randomUUID();

    // Track active requests
    this.activeRequests.add(requestId);

    // Update counters
    this.store.incrementCounter('http_requests_total', 1, {
      method,
      path: this.sanitizePath(path),
      status: statusCode.toString(),
      user_id: userId || 'anonymous',
    });

    // Update active gauge
    this.store.setGauge('http_requests_active', this.activeRequests.size);

    // Record error if status >= 400
    if (statusCode >= 400) {
      this.store.incrementCounter('http_errors_total', 1, {
        method,
        path: this.sanitizePath(path),
        status_code: statusCode.toString(),
        status_class: statusCode >= 500 ? '5xx' : '4xx',
      });
    }

    return requestId;
  }

  /**
   * Complete a request and record duration
   */
  completeRequest(requestId: string, duration: number, method: string, path: string, statusCode: number): void {
    this.activeRequests.delete(requestId);
    this.store.setGauge('http_requests_active', this.activeRequests.size);
    this.store.recordTiming('http_request_duration', duration, {
      method,
      path: this.sanitizePath(path),
      status: statusCode.toString(),
    });
  }

  /**
   * Sanitize path for metrics (remove IDs)
   */
  private sanitizePath(path: string): string {
    return path
      .replace(/\/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/gi, '/:uuid')
      .replace(/\/\d+/g, '/:id')
      .replace(/\/[a-f0-9]{16,}/g, '/:hash');
  }

  /**
   * Wrap a function with timing
   */
  async withTiming<T>(
    name: string,
    fn: () => Promise<T>,
    labels?: Record<string, string>,
    onError?: (error: Error) => void
  ): Promise<T> {
    const startTime = Date.now();

    try {
      const result = await fn();
      const duration = Date.now() - startTime;
      this.store.recordTiming(name, duration, { ...labels, success: 'true' });
      return result;
    } catch (error) {
      const duration = Date.now() - startTime;
      this.store.recordTiming(name, duration, { ...labels, success: 'false' });

      if (error instanceof Error) {
        this.store.recordError(error, { type: name });
        onError?.(error);
      }

      throw error;
    }
  }

  /**
   * Wrap KV operations with timing
   */
  async withKVTiming<T>(
    operation: 'get' | 'put' | 'delete' | 'list',
    fn: () => Promise<T>,
    key?: string
  ): Promise<T> {
    return this.withTiming(
      `kv_${operation}`,
      fn,
      key ? { key: this.sanitizeKey(key) } : undefined
    );
  }

  /**
   * Wrap D1 operations with timing
   */
  async withD1Timing<T>(
    operation: 'query' | 'execute' | 'batch',
    table: string,
    fn: () => Promise<T>
  ): Promise<T> {
    const startTime = Date.now();

    try {
      const result = await fn();
      const duration = Date.now() - startTime;

      this.store.recordDatabaseOperation({
        operation,
        table,
        duration,
        success: true,
        timestamp: Date.now(),
      });

      return result;
    } catch (error) {
      const duration = Date.now() - startTime;
      const err = error instanceof Error ? error : new Error(String(error));

      this.store.recordDatabaseOperation({
        operation,
        table,
        duration,
        success: false,
        error: err.message,
        timestamp: Date.now(),
      });

      throw error;
    }
  }

  /**
   * Sanitize KV key for metrics
   */
  private sanitizeKey(key: string): string {
    // Replace sensitive or variable parts
    return key
      .replace(/session:[a-f0-9-]+/i, 'session:*')
      .replace(/user:[^:]+/i, 'user:*')
      .replace(/[a-f0-9]{32}/gi, '*')
      .substring(0, 50); // Limit length
  }

  /**
   * Get current memory usage (estimated for Workers)
   */
  async getMemoryUsage(): Promise<MemoryUsage> {
    // Cloudflare Workers don't expose memory usage
    // This is an approximation based on stored data size
    const usage: MemoryUsage = {
      used: 0,
      available: 128 * 1024 * 1024, // 128MB limit
      percentage: 0,
      timestamp: Date.now(),
    };

    // Estimate based on metrics store size
    const metricsSize = JSON.stringify(this.store.getAllMetrics()).length;
    usage.used = metricsSize;
    usage.percentage = (usage.used / usage.available) * 100;

    return usage;
  }

  /**
   * Perform health check
   */
  async performHealthCheck(checks?: Record<string, () => Promise<{ status: 'pass' | 'fail' | 'warn'; message?: string }>>): Promise<HealthCheck> {
    const results: HealthCheck = {
      status: 'healthy',
      timestamp: Date.now(),
      uptime: Date.now() - this.startTime,
      checks: {
        self: { status: 'pass' },
      },
      metrics: {
        requestCount: this.getActiveRequestCount(),
        errorRate: this.getOverallErrorRate(),
        avgLatency: this.getAverageLatency(),
      },
    };

    // Run provided checks
    if (checks) {
      for (const [name, checkFn] of Object.entries(checks)) {
        try {
          const result = await checkFn();
          results.checks[name] = result;
          if (result.status === 'fail') {
            results.status = 'unhealthy';
          } else if (result.status === 'warn' && results.status === 'healthy') {
            results.status = 'degraded';
          }
        } catch (error) {
          results.checks[name] = {
            status: 'fail',
            message: error instanceof Error ? error.message : 'Unknown error',
          };
          results.status = 'unhealthy';
        }
      }
    }

    // Check performance budgets
    const alerts = this.checkPerformanceBudgets();
    if (alerts.some(a => a.severity === 'critical')) {
      results.status = 'unhealthy';
    } else if (alerts.some(a => a.severity === 'warning')) {
      results.status = 'degraded';
    }

    return results;
  }

  /**
   * Get active request count
   */
  getActiveRequestCount(): number {
    return this.activeRequests.size;
  }

  /**
   * Get overall error rate
   */
  getOverallErrorRate(): number {
    return this.store.getErrorRate();
  }

  /**
   * Get average latency
   */
  getAverageLatency(): number {
    const percentiles = this.store.calculatePercentiles('http_request_duration');
    return percentiles?.avg || 0;
  }

  /**
   * Check performance budgets and trigger alerts
   */
  checkPerformanceBudgets(budgets?: AlertConfig[]): PerformanceAlert[] {
    const configuredBudgets = budgets || this.store.getConfig().budgets || [];
    const alerts: PerformanceAlert[] = [];
    const now = Date.now();

    const avgLatency = this.getAverageLatency();
    const errorRate = this.getOverallErrorRate();
    const memoryUsage = (this.store.getConfig().maxSamples || 10000) / 1000; // Rough estimate

    for (const budgetConfig of configuredBudgets) {
      const budget = budgetConfig.budget;
      const alertKey = `${budgetConfig.name}_${now}`;

      // Check cooldown
      const lastAlert = this.alertCooldowns.get(budgetConfig.name);
      if (lastAlert && now - lastAlert < budgetConfig.cooldown) {
        continue;
      }

      const violations: Record<string, number> = {};

      if (avgLatency > budget.maxLatency) {
        violations.latency = avgLatency;
      }

      if (errorRate > budget.maxErrorRate) {
        violations.errorRate = errorRate;
      }

      if (memoryUsage > budget.maxMemoryUsage) {
        violations.memoryUsage = memoryUsage;
      }

      if (Object.keys(violations).length > 0) {
        const alert: PerformanceAlert = {
          name: budgetConfig.name,
          severity: Object.keys(violations).some(k => {
            if (k === 'latency') return violations[k]! > budget.maxLatency * 2;
            if (k === 'errorRate') return violations[k]! > budget.maxErrorRate * 2;
            return violations[k]! > budget.maxMemoryUsage * 2;
          }) ? 'critical' : 'warning',
          message: `Performance budget exceeded: ${Object.keys(violations).join(', ')}`,
          metrics: violations,
          timestamp: now,
        };

        alerts.push(alert);
        this.alertCooldowns.set(budgetConfig.name, now);

        // Trigger handler
        try {
          budgetConfig.handler(alert);
        } catch (error) {
          console.error('Alert handler error:', error);
        }
      }
    }

    return alerts;
  }

  /**
   * Get Prometheus metrics
   */
  getPrometheusMetrics(): string {
    return this.store.getPrometheusMetrics();
  }

  /**
   * Get all metrics as JSON
   */
  getMetricsAsJSON(): Record<string, unknown> {
    return {
      service: this.store.getConfig().serviceName,
      environment: this.store.getConfig().environment,
      uptime: Date.now() - this.startTime,
      activeRequests: this.activeRequests.size,
      percentiles: {
        http: this.store.calculatePercentiles('http_request_duration'),
        kv_get: this.store.calculatePercentiles('kv_get'),
        kv_put: this.store.calculatePercentiles('kv_put'),
        d1_query: this.store.calculatePercentiles('db_query'),
        d1_execute: this.store.calculatePercentiles('db_execute'),
      },
      errors: Array.from(this.store['errors'].values()),
      counters: Object.fromEntries(this.store['counters']),
      gauges: Object.fromEntries(this.store['gauges']),
      timestamp: Date.now(),
    };
  }

  /**
   * Clear all metrics
   */
  reset(): void {
    this.store.clear();
    this.activeRequests.clear();
    this.alertCooldowns.clear();
    this.startTime = Date.now();
  }
}

// ============================================================================
// Singleton Management
// ============================================================================

const instances = new Map<string, MonitoringManager>();

/**
 * Get or create a monitoring manager instance
 */
export function getMonitoring(config: MonitoringConfig): MonitoringManager {
  const key = `${config.serviceName}:${config.environment}`;

  let instance = instances.get(key);
  if (!instance) {
    instance = new MonitoringManager(config);
    instances.set(key, instance);
  }

  return instance;
}

/**
 * Remove a monitoring instance
 */
export function removeMonitoring(serviceName: string, environment: string): void {
  const key = `${serviceName}:${environment}`;
  instances.delete(key);
}

// ============================================================================
// Middleware Factory
// ============================================================================

/**
 * Context passed through middleware chain
 */
export interface MonitoringContext {
  traceContext: TraceContext | null;
  currentSpan: Span;
  requestId: string;
  startTime: number;
  method: string;
  path: string;
  userId?: string;
}

/**
 * Create monitoring middleware for Cloudflare Workers
 */
export function createMonitoringMiddleware(manager: MonitoringManager) {
  return async (
    request: Request,
    env: unknown,
    ctx: ExecutionContext,
    next: (context: MonitoringContext) => Promise<Response>
  ): Promise<Response> => {
    const url = new URL(request.url);
    const startTime = Date.now();

    // Extract or create trace context
    const traceContext = extractTraceContext(request.headers) || {
      traceId: generateTraceId(),
      spanId: generateSpanId(),
      sampled: true,
    };

    // Create root span for request
    const currentSpan = createSpan('http_request', traceContext);

    // Create monitoring context
    const monitoringContext: MonitoringContext = {
      traceContext,
      currentSpan,
      requestId: crypto.randomUUID(),
      startTime,
      method: request.method,
      path: url.pathname,
      userId: request.headers.get('X-User-ID') || undefined,
    };

    // Record request start
    manager.recordRequest(monitoringContext.method, monitoringContext.path, 0, monitoringContext.userId);

    try {
      // Process request
      const response = await next(monitoringContext);

      // Complete the span
      finishSpan(currentSpan, {
        'http.status_code': response.status,
        'http.method': request.method,
        'http.path': url.pathname,
      });

      // Record metrics
      const duration = Date.now() - startTime;
      manager.completeRequest(
        monitoringContext.requestId,
        duration,
        monitoringContext.method,
        monitoringContext.path,
        response.status
      );

      // Add tracing headers to response
      response.headers.set('X-Trace-Id', traceContext.traceId);
      response.headers.set('X-Request-Id', monitoringContext.requestId);
      response.headers.set('X-Server-Timing', `total;dur=${duration}`);

      return response;
    } catch (error) {
      // Record error
      if (error instanceof Error) {
        manager.getStore().recordError(error, {
          endpoint: monitoringContext.path,
          traceId: traceContext.traceId,
          userId: monitoringContext.userId,
        });

        // Complete span with error
        finishSpan(currentSpan, {
          'http.method': request.method,
          'http.path': url.pathname,
        }, error);
      }

      throw error;
    }
  };
}

// ============================================================================
// Utility Functions
// ============================================================================

/**
 * Create a D1 wrapper with automatic monitoring
 */
export function createMonitoredD1(
  db: D1Database,
  manager: MonitoringManager,
  defaultTable?: string
): D1Database {
  return new Proxy(db, {
    get(target, prop) {
      const original = (target as any)[prop];

      if (prop === 'prepare') {
        return function (query: string) {
          const stmt = original.call(target, query);

          // Wrap statement methods
          return new Proxy(stmt, {
            get(stmtTarget, stmtProp) {
              const stmtOriginal = (stmtTarget as any)[stmtProp];

              if (stmtProp === 'first' || stmtProp === 'all' || stmtProp === 'run') {
                return async function (...args: unknown[]) {
                  const table = defaultTable || extractTableFromQuery(query);
                  return manager.withD1Timing(
                    stmtProp === 'run' ? 'execute' : 'query',
                    table,
                    () => stmtOriginal.apply(stmtTarget, args)
                  );
                };
              }

              if (typeof stmtOriginal === 'function') {
                return stmtOriginal.bind(stmtTarget);
              }

              return stmtOriginal;
            },
          });
        };
      }

      if (prop === 'batch' && typeof original === 'function') {
        return async function (statements: D1Statement[]) {
          return manager.withD1Timing('batch', defaultTable || 'unknown', () =>
            original.call(target, statements)
          );
        };
      }

      if (typeof original === 'function') {
        return original.bind(target);
      }

      return original;
    },
  });
}

/**
 * Extract table name from SQL query
 */
function extractTableFromQuery(query: string): string {
  const match = query.match(/FROM\s+(\w+)/i);
  return match ? match[1] : 'unknown';
}

/**
 * Create a KV wrapper with automatic monitoring
 */
export function createMonitoredKV(
  kv: KVNamespace,
  manager: MonitoringManager
): KVNamespace {
  return new Proxy(kv, {
    get(target, prop) {
      const original = (target as any)[prop];

      if (['get', 'put', 'delete'].includes(prop as string) && typeof original === 'function') {
        return async function (...args: unknown[]) {
          const key = typeof args[0] === 'string' ? args[0] : undefined;
          return manager.withKVTiming(
            prop as 'get' | 'put' | 'delete',
            () => original.apply(target, args),
            key
          );
        };
      }

      if (prop === 'list' && typeof original === 'function') {
        return async function (...args: unknown[]) {
          return manager.withKVTiming('list', () => original.apply(target, args));
        };
      }

      if (typeof original === 'function') {
        return original.bind(target);
      }

      return original;
    },
  });
}

// ============================================================================
// Export Everything
// ============================================================================

export {
  MetricsStore,
  MonitoringConfig,
  Metric,
  TraceContext,
  Span,
  TimingSample,
  Percentiles,
  MemoryUsage,
  DatabaseOperation,
  ErrorRecord,
  PerformanceBudget,
  AlertConfig,
  PerformanceAlert,
  HealthCheck,
  MonitoringContext,
};

// ============================================================================
// Production-Grade Components (Round 1)
// ============================================================================

// Re-export OpenTelemetry distributed tracing
export {
  OpenTelemetryTracer,
  initTracer,
  getTracer,
  createTraceMiddleware,
  traceAsync,
  PerformanceMeasurements,
  createTimer,
} from './opentelemetry.js';

// Re-export Circuit Breaker
export {
  CircuitBreaker,
  CircuitBreakerRegistry,
  CircuitBreakerOpenError,
  globalCircuitBreakerRegistry,
  withCircuitBreaker,
  CircuitState,
} from './circuit-breaker.js';

// Re-export Retry Mechanism
export {
  RetryMechanism,
  withRetry,
  retryWithCircuitBreaker,
  RetryError,
  MaxRetriesExceededError,
  isNetworkError,
  isTimeoutError,
  isRetryableHttpResponse,
  networkRetryConfig,
  databaseRetryConfig,
  externalApiRetryConfig,
  Retryable,
  batchRetry,
  retryWithTimeout,
} from './retry.js';

// Re-export Error Handling
export {
  AppError,
  NetworkError,
  DatabaseError,
  ExternalServiceError,
  ValidationError,
  AuthenticationError,
  AuthorizationError,
  ResourceExhaustionError,
  ConfigurationError,
  ErrorHandler,
  globalErrorHandler,
  withErrorHandling,
  createErrorBoundary,
  ErrorCategory,
  ErrorSeverity,
  FallbackStrategy,
} from './error-handling.js';

// Re-export Performance Monitoring
export {
  MetricsCollector,
  PerformanceMonitor,
  RequestTimer,
  DatabaseQueryTracker,
  trackRequest,
  trackPerformance,
  AlertingSystem,
  globalPerformanceMonitor,
  globalQueryTracker,
  globalAlertingSystem,
} from './performance.js';

// Re-export Database Optimization
export {
  QueryCache,
  QueryOptimizer,
  QueryHints,
  ConnectionPool,
  DatabaseConnection,
  createOptimizedConnection,
  CacheQuery,
} from './database-optimization.js';
