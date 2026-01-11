/**
 * Concurrency Metrics Aggregation
 *
 * Provides unified metrics collection and reporting across all workers.
 * Tracks throughput, resource usage, and concurrency patterns.
 *
 * @module metrics
 */

import type { ConcurrencySnapshot } from './concurrency';

// ============================================================================
// Metrics Collection
// ============================================================================

/**
 * Unified metrics snapshot across all workers.
 */
export interface UnifiedMetrics {
  timestamp: number;
  gateway: WorkerMetrics | null;
  batchProcessor: WorkerMetrics | null;
  gpuOrchestrator: WorkerMetrics | null;
  aggregated: AggregatedMetrics;
}

/**
 * Metrics for a single worker/service.
 */
export interface WorkerMetrics {
  activeRequests: number;
  queuedRequests: number;
  completedRequests: number;
  failedRequests: number;
  cancelledRequests: number;
  peakConcurrency: number;
  avgWaitTime: number;
  avgExecutionTime: number;
  successRate: number;
  throughput: number; // requests per second
}

/**
 * Aggregated metrics across all workers.
 */
export interface AggregatedMetrics {
  totalActive: number;
  totalQueued: number;
  totalCompleted: number;
  totalFailed: number;
  totalCancelled: number;
  peakConcurrency: number;
  avgWaitTime: number;
  avgExecutionTime: number;
  overallSuccessRate: number;
  totalThroughput: number;
  workerCount: number;
}

/**
 * Metrics history for trend analysis.
 */
export interface MetricsHistory {
  snapshots: UnifiedMetrics[];
  period: '1m' | '5m' | '15m' | '1h' | '24h';
  maxSnapshots: number;
}

/**
 * Throughput statistics.
 */
export interface ThroughputStats {
  current: number; // requests per second
  peak: number;
  average: number;
  trend: 'increasing' | 'stable' | 'decreasing';
}

// ============================================================================
// Metrics Collector
// ============================================================================

/**
 * Collects and aggregates metrics from all workers.
 */
export class MetricsCollector {
  private history: MetricsHistory;
  private previousSnapshots: Map<string, ConcurrencySnapshot> = new Map();
  private startTime: number = Date.now();

  constructor(maxHistory: number = 100) {
    this.history = {
      snapshots: [],
      period: '5m',
      maxSnapshots: maxHistory,
    };
  }

  /**
   * Collect metrics from all workers.
   */
  async collect(
    fetcher: (worker: string) => Promise<ConcurrencySnapshot | null>
  ): Promise<UnifiedMetrics> {
    const timestamp = Date.now();

    // Collect from each worker
    const gateway = await this.safeFetch('gateway', fetcher);
    const batchProcessor = await this.safeFetch('batch-processor', fetcher);
    const gpuOrchestrator = await this.safeFetch('gpu-orchestrator', fetcher);

    // Calculate aggregated metrics
    const aggregated = this.aggregate([gateway, batchProcessor, gpuOrchestrator]);

    const snapshot: UnifiedMetrics = {
      timestamp,
      gateway: gateway ? this.toWorkerMetrics(gateway, 'gateway') : null,
      batchProcessor: batchProcessor ? this.toWorkerMetrics(batchProcessor, 'batch-processor') : null,
      gpuOrchestrator: gpuOrchestrator ? this.toWorkerMetrics(gpuOrchestrator, 'gpu-orchestrator') : null,
      aggregated,
    };

    // Add to history
    this.addToHistory(snapshot);

    // Update previous snapshots for delta calculations
    if (gateway) this.previousSnapshots.set('gateway', gateway);
    if (batchProcessor) this.previousSnapshots.set('batch-processor', batchProcessor);
    if (gpuOrchestrator) this.previousSnapshots.set('gpu-orchestrator', gpuOrchestrator);

    return snapshot;
  }

  /**
   * Safely fetch metrics from a worker.
   */
  private async safeFetch(
    worker: string,
    fetcher: (worker: string) => Promise<ConcurrencySnapshot | null>
  ): Promise<ConcurrencySnapshot | null> {
    try {
      return await fetcher(worker);
    } catch {
      return null;
    }
  }

  /**
   * Convert ConcurrencySnapshot to WorkerMetrics with throughput.
   */
  private toWorkerMetrics(
    snapshot: ConcurrencySnapshot,
    worker: string
  ): WorkerMetrics {
    const previous = this.previousSnapshots.get(worker);
    const elapsed = (Date.now() - this.startTime) / 1000; // seconds

    return {
      activeRequests: snapshot.activeRequests,
      queuedRequests: snapshot.queuedRequests,
      completedRequests: snapshot.completedRequests,
      failedRequests: snapshot.failedRequests,
      cancelledRequests: snapshot.cancelledRequests,
      peakConcurrency: snapshot.peakConcurrency,
      avgWaitTime: snapshot.avgWaitTime,
      avgExecutionTime: snapshot.avgExecutionTime,
      successRate: snapshot.successRate,
      throughput: elapsed > 0 ? snapshot.completedRequests / elapsed : 0,
    };
  }

  /**
   * Aggregate metrics from multiple workers.
   */
  private aggregate(metrics: (ConcurrencySnapshot | null)[]): AggregatedMetrics {
    const valid = metrics.filter((m): m is ConcurrencySnapshot => m !== null);
    const elapsed = (Date.now() - this.startTime) / 1000;

    return {
      totalActive: valid.reduce((sum, m) => sum + m.activeRequests, 0),
      totalQueued: valid.reduce((sum, m) => sum + m.queuedRequests, 0),
      totalCompleted: valid.reduce((sum, m) => sum + m.completedRequests, 0),
      totalFailed: valid.reduce((sum, m) => sum + m.failedRequests, 0),
      totalCancelled: valid.reduce((sum, m) => sum + m.cancelledRequests, 0),
      peakConcurrency: Math.max(...valid.map((m) => m.peakConcurrency), 0),
      avgWaitTime: this.average(valid, (m) => m.avgWaitTime),
      avgExecutionTime: this.average(valid, (m) => m.avgExecutionTime),
      overallSuccessRate: this.average(valid, (m) => m.successRate),
      totalThroughput: elapsed > 0 ? valid.reduce((sum, m) => sum + m.completedRequests, 0) / elapsed : 0,
      workerCount: valid.length,
    };
  }

  /**
   * Calculate average of a metric across all workers.
   */
  private average(
    metrics: ConcurrencySnapshot[],
    selector: (m: ConcurrencySnapshot) => number
  ): number {
    if (metrics.length === 0) return 0;
    const sum = metrics.reduce((sum, m) => sum + selector(m), 0);
    return sum / metrics.length;
  }

  /**
   * Add snapshot to history.
   */
  private addToHistory(snapshot: UnifiedMetrics): void {
    this.history.snapshots.push(snapshot);

    // Trim to max size
    while (this.history.snapshots.length > this.history.maxSnapshots) {
      this.history.snapshots.shift();
    }
  }

  /**
   * Get metrics history.
   */
  getHistory(): MetricsHistory {
    return this.history;
  }

  /**
   * Get throughput statistics.
   */
  getThroughputStats(): ThroughputStats {
    const snapshots = this.history.snapshots;
    if (snapshots.length < 2) {
      return {
        current: 0,
        peak: 0,
        average: 0,
        trend: 'stable',
      };
    }

    const current = snapshots[snapshots.length - 1].aggregated.totalThroughput;
    const peak = Math.max(...snapshots.map((s) => s.aggregated.totalThroughput));
    const average = snapshots.reduce((sum, s) => sum + s.aggregated.totalThroughput, 0) / snapshots.length;

    // Determine trend
    const recent = snapshots.slice(-10);
    const firstHalf = recent.slice(0, Math.floor(recent.length / 2));
    const secondHalf = recent.slice(Math.floor(recent.length / 2));

    const firstAvg = firstHalf.reduce((sum, s) => sum + s.aggregated.totalThroughput, 0) / firstHalf.length;
    const secondAvg = secondHalf.reduce((sum, s) => sum + s.aggregated.totalThroughput, 0) / secondHalf.length;

    let trend: 'increasing' | 'stable' | 'decreasing' = 'stable';
    if (secondAvg > firstAvg * 1.1) trend = 'increasing';
    else if (secondAvg < firstAvg * 0.9) trend = 'decreasing';

    return { current, peak, average, trend };
  }

  /**
   * Get resource usage recommendations.
   */
  getRecommendations(): {
    concurrencyAdjustments: Array<{ worker: string; current: number; recommended: number; reason: string }>;
    scalingSuggestions: string[];
  } {
    const latest = this.history.snapshots[this.history.snapshots.length - 1];
    if (!latest) {
      return { concurrencyAdjustments: [], scalingSuggestions: [] };
    }

    const adjustments: Array<{ worker: string; current: number; recommended: number; reason: string }> = [];
    const suggestions: string[] = [];

    // Check gateway
    if (latest.gateway) {
      const queueRatio = latest.gateway.queuedRequests / Math.max(1, latest.gateway.activeRequests);
      if (queueRatio > 2) {
        adjustments.push({
          worker: 'gateway',
          current: 10,
          recommended: Math.min(50, 10 + Math.ceil(queueRatio * 5)),
          reason: `High queue ratio (${queueRatio.toFixed(2)}), consider increasing concurrency`,
        });
      }
    }

    // Check GPU orchestrator
    if (latest.gpuOrchestrator) {
      if (latest.gpuOrchestrator.avgWaitTime > 5000) {
        suggestions.push('GPU wait times elevated, consider adding more GPU capacity');
      }
    }

    // Check batch processor
    if (latest.batchProcessor) {
      if (latest.batchProcessor.successRate < 0.95) {
        suggestions.push('Batch processor success rate below 95%, check for failing tasks');
      }
    }

    // Overall recommendations
    if (latest.aggregated.totalQueued > latest.aggregated.totalActive * 3) {
      suggestions.push('Overall queue backlog high, consider scaling up capacity');
    }

    return { concurrencyAdjustments: adjustments, scalingSuggestions: suggestions };
  }

  /**
   * Reset metrics history.
   */
  reset(): void {
    this.history.snapshots = [];
    this.previousSnapshots.clear();
    this.startTime = Date.now();
  }

  /**
   * Export metrics as JSON.
   */
  export(): string {
    return JSON.stringify({
      history: this.history,
      throughput: this.getThroughputStats(),
      recommendations: this.getRecommendations(),
      timestamp: Date.now(),
    }, null, 2);
  }
}

// ============================================================================
// Metrics Reporter
// ============================================================================

/**
 * Formats metrics for different outputs.
 */
export class MetricsReporter {
  /**
   * Format metrics as human-readable text.
   */
  static formatText(metrics: UnifiedMetrics): string {
    const lines: string[] = [
      '=== Concurrency Metrics Report ===',
      `Timestamp: ${new Date(metrics.timestamp).toISOString()}`,
      '',
      'Aggregated:',
      `  Active: ${metrics.aggregated.totalActive}`,
      `  Queued: ${metrics.aggregated.totalQueued}`,
      `  Completed: ${metrics.aggregated.totalCompleted}`,
      `  Failed: ${metrics.aggregated.totalFailed}`,
      `  Peak Concurrency: ${metrics.aggregated.peakConcurrency}`,
      `  Avg Wait Time: ${metrics.aggregated.avgWaitTime.toFixed(0)}ms`,
      `  Avg Execution Time: ${metrics.aggregated.avgExecutionTime.toFixed(0)}ms`,
      `  Success Rate: ${(metrics.aggregated.overallSuccessRate * 100).toFixed(1)}%`,
      `  Throughput: ${metrics.aggregated.totalThroughput.toFixed(2)} req/s`,
    ];

    if (metrics.gateway) {
      lines.push('', 'Gateway:', this.formatWorker(metrics.gateway, '  '));
    }

    if (metrics.batchProcessor) {
      lines.push('', 'Batch Processor:', this.formatWorker(metrics.batchProcessor, '  '));
    }

    if (metrics.gpuOrchestrator) {
      lines.push('', 'GPU Orchestrator:', this.formatWorker(metrics.gpuOrchestrator, '  '));
    }

    return lines.join('\n');
  }

  /**
   * Format worker metrics.
   */
  private static formatWorker(metrics: WorkerMetrics, indent: string): string {
    return [
      `${indent}Active: ${metrics.activeRequests}, Queued: ${metrics.queuedRequests}`,
      `${indent}Completed: ${metrics.completedRequests}, Failed: ${metrics.failedRequests}`,
      `${indent}Success Rate: ${(metrics.successRate * 100).toFixed(1)}%`,
      `${indent}Throughput: ${metrics.throughput.toFixed(2)} req/s`,
    ].join('\n');
  }

  /**
   * Format metrics as Prometheus text.
   */
  static formatPrometheus(metrics: UnifiedMetrics): string {
    const lines: string[] = [];

    const addMetric = (name: string, value: number, labels: Record<string, string> = {}) => {
      const labelStr = Object.entries(labels)
        .map(([k, v]) => `${k}="${v}"`)
        .join(',');
      lines.push(`${name}{${labelStr}} ${value}`);
    };

    // Aggregated metrics
    addMetric('concurrency_active_total', metrics.aggregated.totalActive);
    addMetric('concurrency_queued_total', metrics.aggregated.totalQueued);
    addMetric('concurrency_completed_total', metrics.aggregated.totalCompleted);
    addMetric('concurrency_failed_total', metrics.aggregated.totalFailed);
    addMetric('concurrency_peak', metrics.aggregated.peakConcurrency);
    addMetric('concurrency_wait_time_ms', metrics.aggregated.avgWaitTime);
    addMetric('concurrency_execution_time_ms', metrics.aggregated.avgExecutionTime);
    addMetric('concurrency_success_rate', metrics.aggregated.overallSuccessRate);
    addMetric('throughput_requests_per_second', metrics.aggregated.totalThroughput);

    // Per-worker metrics
    if (metrics.gateway) {
      addMetric('worker_active', metrics.gateway.activeRequests, { worker: 'gateway' });
      addMetric('worker_throughput', metrics.gateway.throughput, { worker: 'gateway' });
    }

    if (metrics.batchProcessor) {
      addMetric('worker_active', metrics.batchProcessor.activeRequests, { worker: 'batch-processor' });
      addMetric('worker_throughput', metrics.batchProcessor.throughput, { worker: 'batch-processor' });
    }

    if (metrics.gpuOrchestrator) {
      addMetric('worker_active', metrics.gpuOrchestrator.activeRequests, { worker: 'gpu-orchestrator' });
      addMetric('worker_throughput', metrics.gpuOrchestrator.throughput, { worker: 'gpu-orchestrator' });
    }

    return lines.join('\n');
  }

  /**
   * Format metrics as HTML.
   */
  static formatHTML(metrics: UnifiedMetrics): string {
    return `
<!DOCTYPE html>
<html>
<head>
  <title>Concurrency Metrics</title>
  <style>
    body { font-family: system-ui; padding: 20px; }
    .metric { margin: 10px 0; padding: 10px; background: #f5f5f5; border-radius: 4px; }
    .worker { margin: 20px 0; padding: 15px; border: 1px solid #ddd; border-radius: 8px; }
    .label { font-weight: bold; color: #555; }
    .value { font-size: 1.2em; }
    .good { color: green; }
    .warning { color: orange; }
    .error { color: red; }
  </style>
</head>
<body>
  <h1>Concurrency Metrics Report</h1>
  <p>Generated: ${new Date(metrics.timestamp).toISOString()}</p>

  <div class="worker">
    <h2>Aggregated</h2>
    <div class="metric"><span class="label">Active:</span> <span class="value">${metrics.aggregated.totalActive}</span></div>
    <div class="metric"><span class="label">Queued:</span> <span class="value">${metrics.aggregated.totalQueued}</span></div>
    <div class="metric"><span class="label">Completed:</span> <span class="value">${metrics.aggregated.totalCompleted}</span></div>
    <div class="metric"><span class="label">Failed:</span> <span class="value ${metrics.aggregated.overallSuccessRate < 0.9 ? 'error' : 'good'}">${metrics.aggregated.totalFailed}</span></div>
    <div class="metric"><span class="label">Peak Concurrency:</span> <span class="value">${metrics.aggregated.peakConcurrency}</span></div>
    <div class="metric"><span class="label">Avg Wait Time:</span> <span class="value">${metrics.aggregated.avgWaitTime.toFixed(0)}ms</span></div>
    <div class="metric"><span class="label">Avg Execution Time:</span> <span class="value">${metrics.aggregated.avgExecutionTime.toFixed(0)}ms</span></div>
    <div class="metric"><span class="label">Success Rate:</span> <span class="value ${metrics.aggregated.overallSuccessRate < 0.95 ? 'warning' : 'good'}">${(metrics.aggregated.overallSuccessRate * 100).toFixed(1)}%</span></div>
    <div class="metric"><span class="label">Throughput:</span> <span class="value">${metrics.aggregated.totalThroughput.toFixed(2)} req/s</span></div>
  </div>

  ${metrics.gateway ? this.formatWorkerHTML('Gateway', metrics.gateway) : ''}
  ${metrics.batchProcessor ? this.formatWorkerHTML('Batch Processor', metrics.batchProcessor) : ''}
  ${metrics.gpuOrchestrator ? this.formatWorkerHTML('GPU Orchestrator', metrics.gpuOrchestrator) : ''}
</body>
</html>
    `;
  }

  /**
   * Format worker metrics as HTML.
   */
  private static formatWorkerHTML(name: string, metrics: WorkerMetrics): string {
    return `
  <div class="worker">
    <h2>${name}</h2>
    <div class="metric"><span class="label">Active:</span> <span class="value">${metrics.activeRequests}</span></div>
    <div class="metric"><span class="label">Queued:</span> <span class="value">${metrics.queuedRequests}</span></div>
    <div class="metric"><span class="label">Completed:</span> <span class="value">${metrics.completedRequests}</span></div>
    <div class="metric"><span class="label">Success Rate:</span> <span class="value ${metrics.successRate < 0.95 ? 'warning' : 'good'}">${(metrics.successRate * 100).toFixed(1)}%</span></div>
    <div class="metric"><span class="label">Throughput:</span> <span class="value">${metrics.throughput.toFixed(2)} req/s</span></div>
  </div>
    `;
  }
}

// ============================================================================
// Concurrency Limit Calculator
// ============================================================================

/**
 * Calculates optimal concurrency limits based on metrics.
 */
export class ConcurrencyCalculator {
  /**
   * Calculate recommended concurrency based on current metrics.
   */
  static calculateRecommended(metrics: ConcurrencySnapshot): {
    recommended: number;
    reason: string;
    confidence: 'high' | 'medium' | 'low';
  } {
    const { activeRequests, queuedRequests, avgWaitTime, avgExecutionTime, successRate } = metrics;

    // Base recommendation on queue depth
    const queueRatio = queuedRequests / Math.max(1, activeRequests);
    let recommended = 10;
    let reason = '';
    let confidence: 'high' | 'medium' | 'low' = 'medium';

    if (queueRatio > 5) {
      // Severe queue backup
      recommended = Math.min(100, activeRequests * 2);
      reason = `Queue depth ratio very high (${queueRatio.toFixed(1)}x), significant increase recommended`;
      confidence = 'high';
    } else if (queueRatio > 2) {
      // Moderate queue backup
      recommended = Math.min(50, Math.ceil(activeRequests * 1.5));
      reason = `Queue depth ratio elevated (${queueRatio.toFixed(1)}x), moderate increase recommended`;
      confidence = 'high';
    } else if (queueRatio < 0.5 && activeRequests > 5) {
      // Very low queue, may be over-provisioned
      recommended = Math.max(5, Math.ceil(activeRequests * 0.8));
      reason = `Queue depth ratio low (${queueRatio.toFixed(1)}x), consider reducing concurrency`;
      confidence = 'medium';
    } else if (avgWaitTime > avgExecutionTime * 3) {
      // High wait times relative to execution
      recommended = Math.min(100, activeRequests + Math.ceil(activeRequests * 0.5));
      reason = `Wait time high relative to execution time (${(avgWaitTime / avgExecutionTime).toFixed(1)}x)`;
      confidence = 'medium';
    } else if (successRate < 0.9) {
      // Low success rate, may be overwhelming downstream
      recommended = Math.max(5, Math.ceil(activeRequests * 0.7));
      reason = `Success rate low (${(successRate * 100).toFixed(1)}%), reduce load`;
      confidence = 'high';
    } else {
      reason = 'Current concurrency appears balanced';
      recommended = activeRequests || 10;
      confidence = 'low';
    }

    return { recommended, reason, confidence };
  }

  /**
   * Calculate optimal batch size based on task duration.
   */
  static calculateOptimalBatchSize(avgTaskDuration: number, targetLatency: number = 5000): {
    optimalSize: number;
    reasoning: string;
  } {
    // Calculate how many tasks can run in parallel within target latency
    const optimalSize = Math.max(1, Math.floor(targetLatency / avgTaskDuration));

    return {
      optimalSize: Math.min(100, optimalSize),
      reasoning: `Based on ${avgTaskDuration}ms avg task duration and ${targetLatency}ms target latency`,
    };
  }
}

export default {
  MetricsCollector,
  MetricsReporter,
  ConcurrencyCalculator,
};
