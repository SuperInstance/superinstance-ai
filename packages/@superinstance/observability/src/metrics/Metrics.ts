/**
 * Metrics - OpenTelemetry Metrics Collection
 *
 * Provides metrics collection using OpenTelemetry SDK.
 * Supports counters, gauges, histograms, and up-down counters.
 */

import {
  metrics,
  MeterProvider,
  Meter,
  Counter,
  Histogram,
  Gauge,
  UpDownCounter,
  ObservableResult,
} from '@opentelemetry/api';
import { MeterProvider as SdkMeterProvider } from '@opentelemetry/sdk-metrics';

import type {
  ServiceIdentity,
  MetricOptions,
  HistogramMetricOptions,
  MetricsConfig,
  MetricType,
} from '../types';

// ============================================================================
// MetricsManager Class
// ============================================================================

export class MetricsManager {
  private meter: Meter;
  private meterProvider: MeterProvider | null;
  private config: Required<MetricsConfig>;
  private service: ServiceIdentity;
  private instruments: Map<string, Counter | Histogram | Gauge | UpDownCounter>;

  constructor(service: ServiceIdentity, config: MetricsConfig = {}) {
    this.service = service;
    this.config = {
      enabled: config.enabled ?? true,
      exporter: config.exporter ?? 'console',
      exportInterval: config.exportInterval ?? 60000,
      exportTimeout: config.exportTimeout ?? 30000,
      defaultDimensions: config.defaultDimensions ?? {},
    };

    this.instruments = new Map();

    // Initialize meter provider
    if (this.config.enabled) {
      this.meterProvider = new SdkMeterProvider({
        interval: this.config.exportInterval,
        exportTimeout: this.config.exportTimeout,
      });

      // Set global meter provider
      metrics.setGlobalMeterProvider(this.meterProvider);
    } else {
      this.meterProvider = null;
    }

    // Get meter
    this.meter = metrics.getMeter(
      '@superinstance/observability',
      service.version,
      {
        serviceName: service.name,
        serviceVersion: service.version,
        serviceEnvironment: service.environment,
      }
    );
  }

  // ========================================================================
  // Counter Metrics
  // ========================================================================

  /**
   * Create or get a counter metric
   */
  createCounter(options: MetricOptions): Counter {
    const key = `counter:${options.name}`;

    if (this.instruments.has(key)) {
      return this.instruments.get(key) as Counter;
    }

    const counter = this.meter.createCounter(options.name, {
      description: options.description,
      unit: options.unit || '1',
    });

    this.instruments.set(key, counter);

    return counter;
  }

  /**
   * Increment a counter
   */
  increment(
    name: string,
    value: number = 1,
    attributes?: Record<string, string | number | boolean>
  ): void {
    if (!this.config.enabled) return;

    const counter = this.createCounter({ name });
    const mergedAttributes = { ...this.config.defaultDimensions, ...attributes };

    counter.add(value, mergedAttributes);
  }

  /**
   * Decrement a counter (uses up-down counter)
   */
  decrement(
    name: string,
    value: number = 1,
    attributes?: Record<string, string | number | boolean>
  ): void {
    if (!this.config.enabled) return;

    const upDownCounter = this.createUpDownCounter({ name });
    const mergedAttributes = { ...this.config.defaultDimensions, ...attributes };

    upDownCounter.add(-value, mergedAttributes);
  }

  // ========================================================================
  // Gauge Metrics
  // ========================================================================

  /**
   * Create or get a gauge metric
   */
  createGauge(options: MetricOptions): Gauge {
    const key = `gauge:${options.name}`;

    if (this.instruments.has(key)) {
      return this.instruments.get(key) as Gauge;
    }

    const gauge = this.meter.createGauge(options.name, {
      description: options.description,
      unit: options.unit || '1',
    });

    this.instruments.set(key, gauge);

    return gauge;
  }

  /**
   * Set a gauge value
   */
  setGauge(
    name: string,
    value: number,
    attributes?: Record<string, string | number | boolean>
  ): void {
    if (!this.config.enabled) return;

    const gauge = this.createGauge({ name });
    const mergedAttributes = { ...this.config.defaultDimensions, ...attributes };

    gauge.set(value, mergedAttributes);
  }

  /**
   * Record a gauge value that changes over time
   */
  recordGauge(
    name: string,
    value: number,
    attributes?: Record<string, string | number | boolean>
  ): void {
    if (!this.config.enabled) return;

    this.setGauge(name, value, attributes);
  }

  // ========================================================================
  // Histogram Metrics
  // ========================================================================

  /**
   * Create or get a histogram metric
   */
  createHistogram(options: HistogramMetricOptions): Histogram {
    const key = `histogram:${options.name}`;

    if (this.instruments.has(key)) {
      return this.instruments.get(key) as Histogram;
    }

    const histogram = this.meter.createHistogram(options.name, {
      description: options.description,
      unit: options.unit || 'ms',
      advice: options.explicitBoundaries ? {
        explicitBucketBoundaries: options.explicitBoundaries,
      } : undefined,
    });

    this.instruments.set(key, histogram);

    return histogram;
  }

  /**
   * Record a histogram value
   */
  recordHistogram(
    name: string,
    value: number,
    attributes?: Record<string, string | number | boolean>
  ): void {
    if (!this.config.enabled) return;

    const histogram = this.createHistogram({ name });
    const mergedAttributes = { ...this.config.defaultDimensions, ...attributes };

    histogram.record(value, mergedAttributes);
  }

  /**
   * Record a duration in milliseconds
   */
  recordDuration(
    name: string,
    duration: number,
    attributes?: Record<string, string | number | boolean>
  ): void {
    this.recordHistogram(name, duration, attributes);
  }

  // ========================================================================
  // Up-Down Counter Metrics
  // ========================================================================

  /**
   * Create or get an up-down counter metric
   */
  createUpDownCounter(options: MetricOptions): UpDownCounter {
    const key = `updowncounter:${options.name}`;

    if (this.instruments.has(key)) {
      return this.instruments.get(key) as UpDownCounter;
    }

    const upDownCounter = this.meter.createUpDownCounter(options.name, {
      description: options.description,
      unit: options.unit || '1',
    });

    this.instruments.set(key, upDownCounter);

    return upDownCounter;
  }

  /**
   * Add to an up-down counter
   */
  addToUpDownCounter(
    name: string,
    value: number,
    attributes?: Record<string, string | number | boolean>
  ): void {
    if (!this.config.enabled) return;

    const upDownCounter = this.createUpDownCounter({ name });
    const mergedAttributes = { ...this.config.defaultDimensions, ...attributes };

    upDownCounter.add(value, mergedAttributes);
  }

  // ========================================================================
  // Async/Gauge Observers
  // ========================================================================

  /**
   * Create an observable gauge
   */
  createObservableGauge(
    name: string,
    callback: (observableResult: ObservableResult) => void,
    options?: Omit<MetricOptions, 'valueType'>
  ): void {
    if (!this.config.enabled) return;

    this.meter.createObservableGauge(name, {
      description: options?.description,
      unit: options?.unit || '1',
    }).setCallback(callback);
  }

  // ========================================================================
  // Predefined Metrics
  // ========================================================================

  /**
   * Record HTTP request count
   */
  recordHttpRequest(
    method: string,
    route: string,
    statusCode: number,
    attributes?: Record<string, string | number | boolean>
  ): void {
    this.increment('http_requests_total', 1, {
      'http.method': method,
      'http.route': route,
      'http.status_code': String(statusCode),
      'http.status_class': this.getStatusClass(statusCode),
      ...attributes,
    });
  }

  /**
   * Record HTTP request duration
   */
  recordHttpDuration(
    method: string,
    route: string,
    duration: number,
    attributes?: Record<string, string | number | boolean>
  ): void {
    this.recordDuration('http_request_duration_ms', duration, {
      'http.method': method,
      'http.route': route,
      ...attributes,
    });
  }

  /**
   * Record HTTP request size
   */
  recordHttpRequestSize(
    method: string,
    route: string,
    size: number,
    attributes?: Record<string, string | number | boolean>
  ): void {
    this.recordHistogram('http_request_size_bytes', size, {
      'http.method': method,
      'http.route': route,
      ...attributes,
    });
  }

  /**
   * Record HTTP response size
   */
  recordHttpResponseSize(
    method: string,
    route: string,
    size: number,
    attributes?: Record<string, string | number | boolean>
  ): void {
    this.recordHistogram('http_response_size_bytes', size, {
      'http.method': method,
      'http.route': route,
      ...attributes,
    });
  }

  /**
   * Record database query count
   */
  recordDbQuery(
    database: string,
    operation: string,
    table: string,
    attributes?: Record<string, string | number | boolean>
  ): void {
    this.increment('db_queries_total', 1, {
      'db.system': database,
      'db.operation': operation,
      'db.sql.table': table,
      ...attributes,
    });
  }

  /**
   * Record database query duration
   */
  recordDbQueryDuration(
    database: string,
    operation: string,
    duration: number,
    attributes?: Record<string, string | number | boolean>
  ): void {
    this.recordDuration('db_query_duration_ms', duration, {
      'db.system': database,
      'db.operation': operation,
      ...attributes,
    });
  }

  /**
   * Record AI/LLM token usage
   */
  recordAITokens(
    provider: string,
    model: string,
    promptTokens: number,
    completionTokens: number,
    attributes?: Record<string, string | number | boolean>
  ): void {
    this.increment('ai_tokens_total', promptTokens, {
      'ai.model.provider': provider,
      'ai.model.name': model,
      'ai.token.type': 'prompt',
      ...attributes,
    });

    this.increment('ai_tokens_total', completionTokens, {
      'ai.model.provider': provider,
      'ai.model.name': model,
      'ai.token.type': 'completion',
      ...attributes,
    });
  }

  /**
   * Record AI/LLM call duration
   */
  recordAICallDuration(
    provider: string,
    model: string,
    duration: number,
    attributes?: Record<string, string | number | boolean>
  ): void {
    this.recordDuration('ai_call_duration_ms', duration, {
      'ai.model.provider': provider,
      'ai.model.name': model,
      ...attributes,
    });
  }

  /**
   * Record agent action
   */
  recordAgentAction(
    agentType: string,
    action: string,
    status: string,
    duration: number,
    attributes?: Record<string, string | number | boolean>
  ): void {
    this.increment('agent_actions_total', 1, {
      'app.agent.type': agentType,
      'app.agent.action': action,
      'app.agent.status': status,
      ...attributes,
    });

    this.recordDuration('agent_action_duration_ms', duration, {
      'app.agent.type': agentType,
      'app.agent.action': action,
      ...attributes,
    });
  }

  // ========================================================================
  // System Metrics
  // ========================================================================

  /**
   * Start collecting system metrics (CPU, memory, etc.)
   */
  startSystemMetrics(): void {
    if (!this.config.enabled) return;

    // Memory usage
    this.createObservableGauge('process_memory_heap_used', (observable) => {
      const usage = process.memoryUsage();
      observable.observe(usage.heapUsed, {
        'process.memory.type': 'heap_used',
      });
    });

    this.createObservableGauge('process_memory_heap_total', (observable) => {
      const usage = process.memoryUsage();
      observable.observe(usage.heapTotal, {
        'process.memory.type': 'heap_total',
      });
    });

    this.createObservableGauge('process_memory_external', (observable) => {
      const usage = process.memoryUsage();
      observable.observe(usage.external, {
        'process.memory.type': 'external',
      });
    });

    // Event loop lag
    this.createObservableGauge('process_event_loop_lag', (observable) => {
      const start = process.hrtime.bigint();
      setImmediate(() => {
        const lag = Number(process.hrtime.bigint() - start) / 1e6; // Convert to ms
        observable.observe(lag);
      });
    });

    // Active handles
    this.createObservableGauge('process_active_handles', (observable) => {
      observable.observe(process._getActiveHandles()?.length || 0);
    });

    // Active requests
    this.createObservableGauge('process_active_requests', (observable) => {
      observable.observe(process._getActiveRequests()?.length || 0);
    });
  }

  // ========================================================================
  // Utility Methods
  // ========================================================================

  /**
   * Get HTTP status class from status code
   */
  private getStatusClass(statusCode: number): string {
    if (statusCode < 200) return '1xx';
    if (statusCode < 300) return '2xx';
    if (statusCode < 400) return '3xx';
    if (statusCode < 500) return '4xx';
    return '5xx';
  }

  /**
   * Shutdown metrics collection
   */
  async shutdown(): Promise<void> {
    if (this.meterProvider) {
      await this.meterProvider.shutdown();
    }
  }

  /**
   * Force flush metrics
   */
  async forceFlush(): Promise<void> {
    if (this.meterProvider) {
      await this.meterProvider.forceFlush();
    }
  }
}

// ============================================================================
// Factory Function
// ============================================================================

export function createMetricsManager(
  service: ServiceIdentity,
  config?: MetricsConfig
): MetricsManager {
  return new MetricsManager(service, config);
}

// ============================================================================
// Global Instance
// ============================================================================

let globalMetricsManager: MetricsManager | null = null;

export function initGlobalMetricsManager(
  service: ServiceIdentity,
  config?: MetricsConfig
): MetricsManager {
  if (!globalMetricsManager) {
    globalMetricsManager = new MetricsManager(service, config);
  }

  return globalMetricsManager;
}

export function getGlobalMetricsManager(): MetricsManager | null {
  return globalMetricsManager;
}

export function destroyGlobalMetricsManager(): void {
  globalMetricsManager = null;
}
