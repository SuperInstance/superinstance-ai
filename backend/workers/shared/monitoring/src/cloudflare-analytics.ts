/**
 * Cloudflare Analytics Integration
 *
 * Integrates with Cloudflare Web Analytics and Workers Analytics
 * to export metrics and logs for monitoring dashboards.
 *
 * @module monitoring/cloudflare-analytics
 */

// ============================================================================
// Types
// ============================================================================()

/**
 * Cloudflare Analytics event
 */
export interface CFAnalyticsEvent {
  schema: string;
  payload: {
    site?: string;
    timestamp: number;
    metrics?: Record<string, number | string>;
    dimensions?: Record<string, string | number>;
  };
}

/**
 * Cloudflare Workers Analytics metadata
 */
export interface WorkersAnalyticsMetadata {
  account_id: string;
  script_name: string;
  namespace?: string;
  timestamp: number;
  metadata: Record<string, unknown>;
}

/**
 * Custom metrics for Cloudflare Analytics
 */
export interface CustomMetrics {
  counters: Record<string, number>;
  gauges: Record<string, number>;
  histograms: Record<string, number[]>;
  dimensions: Record<string, string>;
}

// ============================================================================
// Cloudflare Web Analytics Integration
// ============================================================================()

/**
 * Generate Cloudflare Web Analytics event
 */
export function generateAnalyticsEvent(
  eventType: string,
  payload: Record<string, string | number | boolean>
): CFAnalyticsEvent {
  return {
    schema: 'cf_analytics_event',
    payload: {
      timestamp: Date.now(),
      ...Object.fromEntries(
        Object.entries(payload).map(([k, v]) => [
          k,
          typeof v === 'boolean' ? (v ? 1 : 0) : v,
        ])
      ) as Record<string, number>,
    },
  };
}

/**
 * Generate request event for Cloudflare Analytics
 */
export function generateRequestEvent(
  url: string,
  method: string,
  status: number,
  duration: number,
  traceId?: string
): CFAnalyticsEvent {
  const urlObj = new URL(url);

  return generateAnalyticsEvent('http_request', {
    url_path: urlObj.pathname,
    url_query: urlObj.search,
    method,
    status,
    duration_ms: duration,
    trace_id: traceId || '',
  });
}

/**
 * Generate error event for Cloudflare Analytics
 */
export function generateErrorEvent(
  errorType: string,
  errorMessage: string,
  context?: Record<string, string | number>
): CFAnalyticsEvent {
  return generateAnalyticsEvent('error', {
    error_type: errorType,
    error_message: errorMessage.substring(0, 200), // Limit length
    ...context,
  });
}

/**
 * Generate custom metric event for Cloudflare Analytics
 */
export function generateMetricEvent(
  metricName: string,
  value: number,
  dimensions?: Record<string, string>
): CFAnalyticsEvent {
  return generateAnalyticsEvent('custom_metric', {
    metric_name: metricName,
    metric_value: value,
    ...dimensions,
  });
}

// ============================================================================
// Workers Analytics Integration
// ============================================================================()

/**
 * Export metrics for Cloudflare Workers Analytics
 * This uses the Workers Analytics Engine to export custom metrics
 */
export function exportWorkersMetrics(
  scriptName: string,
  accountId: string,
  customMetrics: CustomMetrics
): WorkersAnalyticsMetadata {
  return {
    account_id: accountId,
    script_name: scriptName,
    timestamp: Date.now(),
    metadata: {
      counters: customMetrics.counters,
      gauges: customMetrics.gauges,
      histogram_counts: Object.fromEntries(
        Object.entries(customMetrics.histograms).map(([k, v]) => [k, v.length])
      ),
      dimensions: customMetrics.dimensions,
    },
  };
}

/**
 * Create Workers Analytics compatible metric export
 */
export function createWorkersAnalyticsExport(
  serviceName: string,
  metrics: {
    requestCount: number;
    errorCount: number;
    avgLatency: number;
    p95Latency: number;
    activeRequests: number;
  },
  dimensions?: Record<string, string>
): Record<string, string | number> {
  return {
    service: serviceName,
    timestamp: Date.now(),
    metrics_request_count: metrics.requestCount,
    metrics_error_count: metrics.errorCount,
    metrics_avg_latency_ms: metrics.avgLatency,
    metrics_p95_latency_ms: metrics.p95Latency,
    metrics_active_requests: metrics.activeRequests,
    ...dimensions,
  };
}

// ============================================================================
// Metrics Transformation
// ============================================================================()

/**
 * Transform Prometheus metrics to Cloudflare Analytics format
 */
export function transformPrometheusToCFAnalytics(
  prometheusText: string,
  serviceName: string
): CFAnalyticsEvent[] {
  const events: CFAnalyticsEvent[] = [];
  const lines = prometheusText.split('\n');

  for (const line of lines) {
    // Skip comments and empty lines
    if (line.startsWith('#') || !line.trim()) continue;

    // Parse metric line (simplified)
    const [metricPart, valuePart] = line.split(' ');
    if (!valuePart) continue;

    const value = parseFloat(valuePart);
    if (isNaN(value)) continue;

    // Extract metric name and labels
    const match = metricPart.match(/^(\w+)\{(.*)\}$/) ||
                 metricPart.match(/^(\w+)$/);

    if (match) {
      const metricName = match[1];
      const labels = match[2] ? parseLabels(match[2]) : {};

      events.push(generateMetricEvent(metricName, value, {
        service: serviceName,
        ...labels,
      }));
    }
  }

  return events;
}

/**
 * Parse metric labels from Prometheus format
 */
function parseLabels(labelsStr: string): Record<string, string> {
  const labels: Record<string, string> = {};

  for (const part of labelsStr.split(',')) {
    const [key, ...valueParts] = part.split('=');
    if (valueParts.length > 0) {
      const value = valueParts.join('=').replace(/^"|"$/g, '');
      labels[key] = value;
    }
  }

  return labels;
}

/**
 * Transform logs to Cloudflare Analytics events
 */
export function transformLogsToCFAnalytics(
  logs: Array<{
    level: string;
    message: string;
    timestamp: number;
    context?: Record<string, unknown>;
  }>,
  serviceName: string
): CFAnalyticsEvent[] {
  return logs.map(log =>
    generateAnalyticsEvent('log', {
      log_level: log.level,
      message: log.message.substring(0, 200),
      service: serviceName,
      ...log.context,
    })
  );
}

// ============================================================================
// Cloudflare R2/Workers KV Log Export
// ============================================================================()

/**
 * Create a log exporter for R2 storage
 */
export function createR2LogExporter(bucket: R2Bucket) {
  return {
    /**
     * Export metrics to R2
     */
    async exportMetrics(
      key: string,
      data: string | Uint8Array,
      metadata?: Record<string, string>
    ): Promise<boolean> {
      try {
        await bucket.put(key, data, {
          customMetadata: metadata,
          httpMetadata: {
            contentType: 'application/json',
            cacheControl: 'max-age=3600',
          },
        });
        return true;
      } catch {
        return false;
      }
    },

    /**
     * Export metrics batch
     */
    async exportBatch(
      prefix: string,
      metrics: Array<{ key: string; data: string | Uint8Array }>
    ): Promise<{ succeeded: string[]; failed: string[] }> {
      const succeeded: string[] = [];
      const failed: string[] = [];

      for (const metric of metrics) {
        const success = await this.exportMetrics(
          `${prefix}/${metric.key}`,
          metric.data
        );
        if (success) {
          succeeded.push(metric.key);
        } else {
          failed.push(metric.key);
        }
      }

      return { succeeded, failed };
    },
  };
}

/**
 * Create a log exporter for Workers KV
 */
export function createKVLogExporter(namespace: KVNamespace) {
  return {
    /**
     * Export recent metrics to KV (with TTL)
     */
    async exportMetrics(
      key: string,
      value: string,
      ttl?: number
    ): Promise<boolean> {
      try {
        await namespace.put(key, value, {
          expirationTtl: ttl || 3600, // Default 1 hour
        });
        return true;
      } catch {
        return false;
      }
    },

    /**
     * Get recent metrics from KV
     */
    async getMetrics(key: string): Promise<string | null> {
      try {
        return await namespace.get(key, 'text');
      } catch {
        return null;
      }
    },

    /**
     * List metrics keys
     */
    async listKeys(prefix: string): Promise<string[]> {
      try {
        const list = await namespace.list({ prefix });
        return list.keys.map(k => k.name);
      } catch {
        return [];
      }
    },
  };
}

// ============================================================================
// Worker Analytics Signal Handler
// ============================================================================()

/**
 * Signal handler for Workers Analytics
 * Compatible with Workers Analytics Engine
 */
export class WorkersAnalyticsSignalHandler {
  private serviceName: string;
  private accountId: string;

  constructor(serviceName: string, accountId: string) {
    this.serviceName = serviceName;
    this.accountId = accountId;
  }

  /**
   * Handle signal event from Workers Analytics
   */
  handleSignal(event: {
    type: string;
    timestamp: number;
    data: unknown;
  }): WorkersAnalyticsMetadata | null {
    switch (event.type) {
      case 'metric':
        return this.handleMetric(event.data);
      case 'log':
        return this.handleLog(event.data);
      case 'trace':
        return this.handleTrace(event.data);
      default:
        return null;
    }
  }

  private handleMetric(data: unknown): WorkersAnalyticsMetadata {
    const metrics = data as CustomMetrics;
    return exportWorkersMetrics(this.serviceName, this.accountId, metrics);
  }

  private handleLog(data: unknown): WorkersAnalyticsMetadata {
    const log = data as { level: string; message: string };
    return exportWorkersMetrics(this.serviceName, this.accountId, {
      counters: {},
      gauges: {},
      histograms: {},
      dimensions: {
        log_level: log.level,
        message: log.message.substring(0, 100),
      },
    });
  }

  private handleTrace(data: unknown): WorkersAnalyticsMetadata {
    const trace = data as { traceId: string; spanId: string; duration: number };
    return exportWorkersMetrics(this.serviceName, this.accountId, {
      counters: {},
      gauges: { trace_duration_ms: trace.duration },
      histograms: {},
      dimensions: {
        trace_id: trace.traceId,
        span_id: trace.spanId,
      },
    });
  }
}

// ============================================================================
// Utility Functions
// ============================================================================()

/**
 * Create timestamp in Cloudflare format
 */
export function createCFAnalyticsTimestamp(): number {
  return Date.now();
}

/**
 * Sanitize metric name for Cloudflare Analytics
 */
export function sanitizeMetricName(name: string): string {
  return name
    .toLowerCase()
    .replace(/[^a-z0-9_]/g, '_')
    .replace(/_{2,}/g, '_')
    .substring(0, 50);
}

/**
 * Sanitize dimension name for Cloudflare Analytics
 */
export function sanitizeDimensionName(name: string): string {
  return name
    .toLowerCase()
    .replace(/[^a-z0-9_]/g, '_')
    .substring(0, 30);
}

/**
 * Validate Cloudflare Analytics event
 */
export function validateAnalyticsEvent(event: CFAnalyticsEvent): boolean {
  return (
    !!event.schema &&
    !!event.payload &&
    typeof event.payload.timestamp === 'number' &&
    event.payload.timestamp > 0
  );
}

/**
 * Batch events for efficient export
 */
export function batchAnalyticsEvents(
  events: CFAnalyticsEvent[],
  batchSize: number = 50
): CFAnalyticsEvent[][] {
  const batches: CFAnalyticsEvent[][] = [];

  for (let i = 0; i < events.length; i += batchSize) {
    batches.push(events.slice(i, i + batchSize));
  }

  return batches;
}
