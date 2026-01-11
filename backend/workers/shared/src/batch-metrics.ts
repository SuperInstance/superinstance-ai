/**
 * Batch Metrics and Monitoring
 *
 * Provides centralized metrics collection and monitoring for all
 * batch operations across workers. Integrates with Cloudflare Analytics
 * and supports custom metrics export.
 *
 * Features:
 * - Request counting and aggregation
 * - Latency tracking (p50, p95, p99)
 * - Error rate monitoring
 * - Batch size distribution
 * - Coalescing effectiveness
 * - Metrics export for monitoring systems
 */

// ============================================================================
// Types
// ============================================================================

interface MetricBucket {
  count: number;
  totalTimeMs: number;
  errors: number;
  minTimeMs: number;
  maxTimeMs: number;
  batchSizes: number[];
}

interface BatchMetricsSnapshot {
  timestamp: number;
  workerType: string;
  endpoint: string;
  totalRequests: number;
  totalOperations: number;
  avgBatchSize: number;
  avgLatencyMs: number;
  p50LatencyMs: number;
  p95LatencyMs: number;
  p99LatencyMs: number;
  errorRate: number;
  coalescingEffectiveness: number;
}

interface MetricsSummary {
  byWorker: Record<string, WorkerMetrics>;
  globalMetrics: GlobalMetrics;
}

interface WorkerMetrics {
  workerType: string;
  totalBatches: number;
  totalOperations: number;
  avgBatchSize: number;
  avgLatencyMs: number;
  errorRate: number;
  byEndpoint: Record<string, EndpointMetrics>;
}

interface EndpointMetrics {
  endpoint: string;
  totalRequests: number;
  totalOperations: number;
  avgBatchSize: number;
  avgLatencyMs: number;
  errorRate: number;
}

interface GlobalMetrics {
  totalBatches: number;
  totalOperations: number;
  totalRequests: number;
  globalAvgBatchSize: number;
  globalAvgLatencyMs: number;
  globalErrorRate: number;
  estimatedRequestReduction: number;
}

// ============================================================================
// Metrics Collector Class
// ============================================================================

/**
 * Centralized metrics collector for batch operations
 */
export class BatchMetricsCollector {
  private metrics: Map<string, MetricBucket>;
  private coalescingStats: Map<string, { totalCoalesced: number; totalRequests: number }>;
  private startTime: number;

  constructor() {
    this.metrics = new Map();
    this.coalescingStats = new Map();
    this.startTime = Date.now();
  }

  /**
   * Record a batch request
   */
  recordRequest(
    workerType: string,
    endpoint: string,
    operationCount: number,
    latencyMs: number,
    success: boolean
  ): void {
    const key = `${workerType}:${endpoint}`;

    let bucket = this.metrics.get(key);
    if (!bucket) {
      bucket = {
        count: 0,
        totalTimeMs: 0,
        errors: 0,
        minTimeMs: Infinity,
        maxTimeMs: 0,
        batchSizes: [],
      };
      this.metrics.set(key, bucket);
    }

    bucket.count++;
    bucket.totalTimeMs += latencyMs;
    bucket.batchSizes.push(operationCount);

    if (!success) {
      bucket.errors++;
    }

    if (latencyMs < bucket.minTimeMs) {
      bucket.minTimeMs = latencyMs;
    }
    if (latencyMs > bucket.maxTimeMs) {
      bucket.maxTimeMs = latencyMs;
    }
  }

  /**
   * Record coalescing event
   */
  recordCoalescing(workerType: string, endpoint: string, coalescedCount: number): void {
    const key = `${workerType}:${endpoint}`;

    let stats = this.coalescingStats.get(key);
    if (!stats) {
      stats = { totalCoalesced: 0, totalRequests: 0 };
      this.coalescingStats.set(key, stats);
    }

    stats.totalCoalesced += coalescedCount;
    stats.totalRequests++;
  }

  /**
   * Get metrics summary
   */
  getSummary(): MetricsSummary {
    const byWorker: Record<string, WorkerMetrics> = {};
    let totalBatches = 0;
    let totalOperations = 0;
    let totalRequests = 0;
    let totalLatencyMs = 0;
    let totalErrors = 0;

    for (const [key, bucket] of this.metrics.entries()) {
      const [workerType, endpoint] = key.split(':');

      const avgLatency = bucket.count > 0 ? bucket.totalTimeMs / bucket.count : 0;
      const avgBatchSize = bucket.count > 0
        ? bucket.batchSizes.reduce((sum, size) => sum + size, 0) / bucket.batchSizes.length
        : 0;

      totalBatches += bucket.count;
      totalOperations += bucket.batchSizes.reduce((sum, size) => sum + size, 0);
      totalRequests += bucket.count;
      totalLatencyMs += bucket.totalTimeMs;
      totalErrors += bucket.errors;

      if (!byWorker[workerType]) {
        byWorker[workerType] = {
          workerType,
          totalBatches: 0,
          totalOperations: 0,
          avgBatchSize: 0,
          avgLatencyMs: 0,
          errorRate: 0,
          byEndpoint: {},
        };
      }

      byWorker[workerType].totalBatches += bucket.count;
      byWorker[workerType].totalOperations += bucket.batchSizes.reduce((sum, size) => sum + size, 0);
      byWorker[workerType].byEndpoint[endpoint] = {
        endpoint,
        totalRequests: bucket.count,
        totalOperations: bucket.batchSizes.reduce((sum, size) => sum + size, 0),
        avgBatchSize,
        avgLatencyMs: avgLatency,
        errorRate: bucket.count > 0 ? bucket.errors / bucket.count : 0,
      };
    }

    // Calculate worker-level aggregates
    for (const worker of Object.values(byWorker)) {
      const avgBatchSize = worker.totalBatches > 0
        ? worker.totalOperations / worker.totalBatches
        : 0;

      // Calculate weighted average latency
      let weightedLatency = 0;
      let totalWeight = 0;
      for (const endpoint of Object.values(worker.byEndpoint)) {
        weightedLatency += endpoint.avgLatencyMs * endpoint.totalRequests;
        totalWeight += endpoint.totalRequests;
      }

      worker.avgBatchSize = avgBatchSize;
      worker.avgLatencyMs = totalWeight > 0 ? weightedLatency / totalWeight : 0;
      worker.errorRate = totalErrors > 0 ? totalErrors / totalRequests : 0;
    }

    const globalAvgBatchSize = totalBatches > 0 ? totalOperations / totalBatches : 0;
    const globalAvgLatency = totalRequests > 0 ? totalLatencyMs / totalRequests : 0;
    const globalErrorRate = totalRequests > 0 ? totalErrors / totalRequests : 0;

    // Calculate request reduction from batching
    let totalCoalesced = 0;
    let totalCoalesceRequests = 0;
    for (const stats of this.coalescingStats.values()) {
      totalCoalesced += stats.totalCoalesced;
      totalCoalesceRequests += stats.totalRequests;
    }

    const estimatedRequestReduction = totalCoalesceRequests > 0
      ? Math.round((totalCoalesced / (totalCoalesced + totalCoalesceRequests)) * 100)
      : 0;

    return {
      byWorker,
      globalMetrics: {
        totalBatches,
        totalOperations,
        totalRequests,
        globalAvgBatchSize,
        globalAvgLatencyMs: globalAvgLatency,
        globalErrorRate: globalErrorRate,
        estimatedRequestReduction,
      },
    };
  }

  /**
   * Get metrics for a specific worker
   */
  getWorkerMetrics(workerType: string): WorkerMetrics | undefined {
    const summary = this.getSummary();
    return summary.byWorker[workerType];
  }

  /**
   * Get percentiles from an array of numbers
   */
  private getPercentile(values: number[], p: number): number {
    if (values.length === 0) return 0;

    const sorted = [...values].sort((a, b) => a - b);
    const index = Math.ceil((p / 100) * sorted.length) - 1;
    return sorted[Math.max(0, index)];
  }

  /**
   * Reset all metrics
   */
  reset(): void {
    this.metrics.clear();
    this.coalescingStats.clear();
    this.startTime = Date.now();
  }

  /**
   * Get uptime in milliseconds
   */
  getUptimeMs(): number {
    return Date.now() - this.startTime;
  }
}

// ============================================================================
// Global Metrics Instance
// ============================================================================

const globalMetricsCollector = new BatchMetricsCollector();

export function getMetricsCollector(): BatchMetricsCollector {
  return globalMetricsCollector;
}

// ============================================================================
// Middleware for Automatic Metrics Collection
// ============================================================================

/**
 * Wrap a batch handler to automatically collect metrics
 */
export function withBatchMetrics(
  workerType: string,
  endpoint: string,
  handler: (request: Request, env: any) => Promise<Response>
): (request: Request, env: any) => Promise<Response> {
  return async (request: Request, env: any) => {
    const startTime = Date.now();
    let operationCount = 0;
    let success = false;

    try {
      const response = await handler(request, env);

      // Try to extract operation count from response
      try {
        const clonedResponse = response.clone();
        const body = await clonedResponse.json();
        if (body.stats) {
          operationCount = body.stats.totalOperations || body.stats.totalRequests || 0;
        }
      } catch {
        // Couldn't parse response body
      }

      success = response.status < 400;
      return response;
    } finally {
      const latencyMs = Date.now() - startTime;
      getMetricsCollector().recordRequest(
        workerType,
        endpoint,
        operationCount,
        latencyMs,
        success
      );
    }
  };
}

// ============================================================================
// Metrics Export Functions
// ============================================================================

/**
 * Export metrics in Prometheus format
 */
export function exportPrometheusMetrics(): string {
  const summary = getMetricsCollector().getSummary();
  const lines: string[] = [];

  // Global metrics
  lines.push('# HELP batch_total_requests Total number of batch requests');
  lines.push('# TYPE batch_total_requests counter');
  lines.push(`batch_total_requests ${summary.globalMetrics.totalRequests}`);

  lines.push('# HELP batch_total_operations Total number of operations processed in batches');
  lines.push('# TYPE batch_total_operations counter');
  lines.push(`batch_total_operations ${summary.globalMetrics.totalOperations}`);

  lines.push('# HELP batch_avg_size Average batch size');
  lines.push('# TYPE batch_avg_size gauge');
  lines.push(`batch_avg_size ${summary.globalMetrics.globalAvgBatchSize.toFixed(2)}`);

  lines.push('# HELP batch_avg_latency_ms Average batch request latency');
  lines.push('# TYPE batch_avg_latency_ms gauge');
  lines.push(`batch_avg_latency_ms ${summary.globalMetrics.globalAvgLatencyMs.toFixed(2)}`);

  lines.push('# HELP batch_error_rate Batch request error rate');
  lines.push('# TYPE batch_error_rate gauge');
  lines.push(`batch_error_rate ${summary.globalMetrics.globalErrorRate.toFixed(4)}`);

  lines.push('# HELP batch_request_reduction_percent Estimated request reduction from coalescing');
  lines.push('# TYPE batch_request_reduction_percent gauge');
  lines.push(`batch_request_reduction_percent ${summary.globalMetrics.estimatedRequestReduction}`);

  // Per-worker metrics
  for (const [workerType, metrics] of Object.entries(summary.byWorker)) {
    const safeWorkerType = workerType.replace(/[^a-zA-Z0-9_]/g, '_');

    lines.push(`batch_worker_requests_total{worker="${safeWorkerType}"} ${metrics.totalBatches}`);
    lines.push(`batch_worker_operations_total{worker="${safeWorkerType}"} ${metrics.totalOperations}`);
    lines.push(`batch_worker_avg_size{worker="${safeWorkerType}"} ${metrics.avgBatchSize.toFixed(2)}`);
    lines.push(`batch_worker_avg_latency_ms{worker="${safeWorkerType}"} ${metrics.avgLatencyMs.toFixed(2)}`);
    lines.push(`batch_worker_error_rate{worker="${safeWorkerType}"} ${metrics.errorRate.toFixed(4)}`);

    // Per-endpoint metrics
    for (const [endpoint, endpointMetrics] of Object.entries(metrics.byEndpoint)) {
      const safeEndpoint = endpoint.replace(/[^a-zA-Z0-9_]/g, '_');
      lines.push(`batch_endpoint_requests_total{worker="${safeWorkerType}",endpoint="${safeEndpoint}"} ${endpointMetrics.totalRequests}`);
      lines.push(`batch_endpoint_operations_total{worker="${safeWorkerType}",endpoint="${safeEndpoint}"} ${endpointMetrics.totalOperations}`);
      lines.push(`batch_endpoint_avg_size{worker="${safeWorkerType}",endpoint="${safeEndpoint}"} ${endpointMetrics.avgBatchSize.toFixed(2)}`);
      lines.push(`batch_endpoint_avg_latency_ms{worker="${safeWorkerType}",endpoint="${safeEndpoint}"} ${endpointMetrics.avgLatencyMs.toFixed(2)}`);
    }
  }

  return lines.join('\n');
}

/**
 * Export metrics in JSON format
 */
export function exportJsonMetrics(): string {
  const summary = getMetricsCollector().getSummary();

  return JSON.stringify({
    timestamp: Date.now(),
    uptimeMs: getMetricsCollector().getUptimeMs(),
    ...summary,
  }, null, 2);
}

/**
 * Export metrics in Cloudflare Analytics format
 */
export function exportCloudflareMetrics(): Array<{
  index: string;
  blobs: Array<{ value: number }>;
}> {
  const summary = getMetricsCollector().getSummary();

  return [
    {
      index: 'batch_metrics',
      blobs: [
        {
          value: summary.globalMetrics.totalRequests,
        },
        {
          value: summary.globalMetrics.totalOperations,
        },
        {
          value: summary.globalMetrics.globalAvgBatchSize,
        },
        {
          value: summary.globalMetrics.globalAvgLatencyMs,
        },
        {
          value: summary.globalMetrics.estimatedRequestReduction,
        },
      ],
    },
  ];
}

// ============================================================================
// Metrics Calculation Helpers
// ============================================================================

/**
 * Calculate estimated latency improvement from batching
 */
export function calculateLatencyImprovement(
  singleRequestLatencyMs: number,
  batchRequestLatencyMs: number,
  batchSize: number
): {
  originalTotalMs: number;
  batchedTotalMs: number;
  improvementMs: number;
  improvementPercent: number;
} {
  const originalTotalMs = singleRequestLatencyMs * batchSize;
  const batchedTotalMs = batchRequestLatencyMs;
  const improvementMs = originalTotalMs - batchedTotalMs;
  const improvementPercent = (improvementMs / originalTotalMs) * 100;

  return {
    originalTotalMs,
    batchedTotalMs,
    improvementMs,
    improvementPercent,
  };
}

/**
 * Calculate optimal batch size based on latency characteristics
 */
export function calculateOptimalBatchSize(
  baseLatencyMs: number,
  perItemOverheadMs: number,
  networkOverheadMs: number = 10
): {
  optimalSize: number;
  expectedLatencyMs: number;
  efficiency: number;
} {
  // Find the batch size that minimizes total time per item
  // Total time = networkOverhead + baseLatency + (perItemOverhead * batchSize)
  // Time per item = (networkOverhead + baseLatency) / batchSize + perItemOverhead

  let bestSize = 1;
  let bestEfficiency = 0;

  for (let size = 1; size <= 100; size++) {
    const totalTimeMs = networkOverheadMs + baseLatencyMs + (perItemOverheadMs * size);
    const timePerItem = totalTimeMs / size;
    const efficiency = 1 / timePerItem;

    if (efficiency > bestEfficiency) {
      bestEfficiency = efficiency;
      bestSize = size;
    }
  }

  const expectedLatencyMs = networkOverheadMs + baseLatencyMs + (perItemOverheadMs * bestSize);

  return {
    optimalSize: bestSize,
    expectedLatencyMs,
    efficiency: bestEfficiency,
  };
}

/**
 * Generate metrics report
 */
export function generateMetricsReport(): string {
  const summary = getMetricsCollector().getSummary();
  const lines: string[] = [];

  lines.push('=== Batch Processing Metrics Report ===');
  lines.push(`Generated: ${new Date().toISOString()}`);
  lines.push(`Uptime: ${Math.round(getMetricsCollector().getUptimeMs() / 1000)}s`);
  lines.push('');

  lines.push('--- Global Metrics ---');
  lines.push(`Total Batch Requests: ${summary.globalMetrics.totalRequests}`);
  lines.push(`Total Operations Processed: ${summary.globalMetrics.totalOperations}`);
  lines.push(`Average Batch Size: ${summary.globalMetrics.globalAvgBatchSize.toFixed(2)}`);
  lines.push(`Average Latency: ${summary.globalMetrics.globalAvgLatencyMs.toFixed(2)}ms`);
  lines.push(`Error Rate: ${(summary.globalMetrics.globalErrorRate * 100).toFixed(2)}%`);
  lines.push(`Estimated Request Reduction: ${summary.globalMetrics.estimatedRequestReduction}%`);
  lines.push('');

  lines.push('--- Per-Worker Metrics ---');
  for (const [workerType, metrics] of Object.entries(summary.byWorker)) {
    lines.push(`\n${workerType}:`);
    lines.push(`  Total Batches: ${metrics.totalBatches}`);
    lines.push(`  Total Operations: ${metrics.totalOperations}`);
    lines.push(`  Avg Batch Size: ${metrics.avgBatchSize.toFixed(2)}`);
    lines.push(`  Avg Latency: ${metrics.avgLatencyMs.toFixed(2)}ms`);
    lines.push(`  Error Rate: ${(metrics.errorRate * 100).toFixed(2)}%`);

    if (Object.keys(metrics.byEndpoint).length > 0) {
      lines.push(`  Endpoints:`);
      for (const [endpoint, endpointMetrics] of Object.entries(metrics.byEndpoint)) {
        lines.push(`    ${endpoint}:`);
        lines.push(`      Requests: ${endpointMetrics.totalRequests}`);
        lines.push(`      Operations: ${endpointMetrics.totalOperations}`);
        lines.push(`      Avg Size: ${endpointMetrics.avgBatchSize.toFixed(2)}`);
        lines.push(`      Avg Latency: ${endpointMetrics.avgLatencyMs.toFixed(2)}ms`);
      }
    }
  }

  return lines.join('\n');
}
