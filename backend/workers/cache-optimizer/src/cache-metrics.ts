import { SecurityUtils } from '@superinstance/security';

/**
 * Cache Metrics Aggregation
 *
 * Collects and aggregates metrics from all workers' cache implementations
 * for centralized monitoring and alerting.
 */

// ============================================================================
// Types
// ============================================================================

export interface AggregatedCacheMetrics {
  timestamp: number;
  workers: {
    session: WorkerCacheMetrics;
    escalation: WorkerCacheMetrics;
    memory: WorkerCacheMetrics;
    gateway: WorkerCacheMetrics;
  };
  summary: CacheSummary;
}

export interface WorkerCacheMetrics {
  hits: number;
  misses: number;
  hitRate: number;
  l1Hits: number;
  l2Hits: number;
  l1HitRate: number;
  staleHits: number;
  coalescedRequests: number;
  backgroundRefreshes: number;
  invalidations: number;
}

export interface CacheSummary {
  totalHits: number;
  totalMisses: number;
  overallHitRate: number;
  totalL1Hits: number;
  totalL2Hits: number;
  totalCoalescedRequests: number;
  totalInvalidations: number;
  health: 'healthy' | 'degraded' | 'unhealthy';
  issues: string[];
}

export interface CacheAlert {
  severity: 'info' | 'warning' | 'critical';
  worker: string;
  metric: string;
  message: string;
  timestamp: number;
}

// ============================================================================
// Metrics Aggregator
// ============================================================================

export class CacheMetricsAggregator {
  private metricsHistory: AggregatedCacheMetrics[] = [];
  private maxHistorySize = 1440; // 24 hours of minute-by-minute data
  private alertThresholds = {
    minHitRate: 0.5,
    minL1HitRate: 0.3,
    maxMissRate: 0.5,
    maxStaleRate: 0.2,
  };

  /**
   * Aggregate metrics from all workers
   */
  aggregate(metrics: {
    session?: Partial<WorkerCacheMetrics>;
    escalation?: Partial<WorkerCacheMetrics>;
    memory?: Partial<WorkerCacheMetrics>;
    gateway?: Partial<WorkerCacheMetrics>;
  }): AggregatedCacheMetrics {
    const timestamp = Date.now();

    // Normalize worker metrics with defaults
    const workers = {
      session: this.normalizeWorkerMetrics(metrics.session),
      escalation: this.normalizeWorkerMetrics(metrics.escalation),
      memory: this.normalizeWorkerMetrics(metrics.memory),
      gateway: this.normalizeWorkerMetrics(metrics.gateway),
    };

    // Calculate summary
    const summary = this.calculateSummary(workers);

    const result: AggregatedCacheMetrics = {
      timestamp,
      workers,
      summary,
    };

    // Add to history
    this.addToHistory(result);

    return result;
  }

  /**
   * Get current metrics summary
   */
  getCurrent(): AggregatedCacheMetrics | null {
    return this.metricsHistory[this.metricsHistory.length - 1] || null;
  }

  /**
   * Get metrics history
   */
  getHistory(minutes = 60): AggregatedCacheMetrics[] {
    return this.metricsHistory.slice(-minutes);
  }

  /**
   * Get trend for a specific metric
   */
  getTrend(
    metric: keyof WorkerCacheMetrics,
    worker: keyof AggregatedCacheMetrics['workers'],
    minutes = 60
  ): {
    current: number;
    average: number;
    min: number;
    max: number;
    trend: 'up' | 'down' | 'stable';
  } {
    const history = this.getHistory(minutes);

    const values = history.map(h => h.workers[worker][metric] as number);

    const current = values[values.length - 1] || 0;
    const average = values.reduce((a, b) => a + b, 0) / values.length;
    const min = Math.min(...values);
    const max = Math.max(...values);

    // Determine trend
    const recentAverage = values.slice(-10).reduce((a, b) => a + b, 0) / Math.min(10, values.length);
    const olderAverage = values.slice(0, -10).reduce((a, b) => a + b, 0) / Math.max(1, values.length - 10);

    let trend: 'up' | 'down' | 'stable' = 'stable';
    const changePercent = olderAverage > 0 ? (recentAverage - olderAverage) / olderAverage : 0;

    if (changePercent > 0.05) trend = 'up';
    else if (changePercent < -0.05) trend = 'down';

    return { current, average, min, max, trend };
  }

  /**
   * Check for alerts based on metrics
   */
  checkAlerts(): CacheAlert[] {
    const current = this.getCurrent();
    if (!current) return [];

    const alerts: CacheAlert[] = [];
    const timestamp = Date.now();

    // Check overall health
    if (current.summary.health === 'unhealthy') {
      alerts.push({
        severity: 'critical',
        worker: 'all',
        metric: 'health',
        message: 'Overall cache health is unhealthy',
        timestamp,
      });
    } else if (current.summary.health === 'degraded') {
      alerts.push({
        severity: 'warning',
        worker: 'all',
        metric: 'health',
        message: 'Overall cache health is degraded',
        timestamp,
      });
    }

    // Check individual workers
    for (const [workerName, workerMetrics] of Object.entries(current.workers)) {
      // Low hit rate
      if (workerMetrics.hitRate < this.alertThresholds.minHitRate) {
        alerts.push({
          severity: 'warning',
          worker: workerName,
          metric: 'hitRate',
          message: `Hit rate ${(workerMetrics.hitRate * 100).toFixed(1)}% is below threshold ${(this.alertThresholds.minHitRate * 100).toFixed(0)}%`,
          timestamp,
        });
      }

      // Low L1 hit rate
      if (workerMetrics.l1HitRate < this.alertThresholds.minL1HitRate && workerMetrics.hits > 100) {
        alerts.push({
          severity: 'info',
          worker: workerName,
          metric: 'l1HitRate',
          message: `L1 hit rate ${(workerMetrics.l1HitRate * 100).toFixed(1)}% could be improved`,
          timestamp,
        });
      }

      // High stale rate
      const staleRate = workerMetrics.hits > 0 ? workerMetrics.staleHits / workerMetrics.hits : 0;
      if (staleRate > this.alertThresholds.maxStaleRate) {
        alerts.push({
          severity: 'info',
          worker: workerName,
          metric: 'staleRate',
          message: `Stale hit rate ${(staleRate * 100).toFixed(1)}% is above normal`,
          timestamp,
        });
      }
    }

    return alerts;
  }

  /**
   * Get a Prometheus-compatible metrics export
   */
  getPrometheusMetrics(): string {
    const current = this.getCurrent();
    if (!current) return '';

    const lines: string[] = [];

    // Helper to format metric
    const formatMetric = (name: string, value: number, labels: Record<string, string> = {}) => {
      const labelStr = Object.entries(labels)
        .map(([k, v]) => `${k}="${v}"`)
        .join(',');
      return `cache_${name}{${labelStr}} ${value}`;
    };

    // Overall metrics
    lines.push(formatMetric('hits_total', current.summary.totalHits));
    lines.push(formatMetric('misses_total', current.summary.totalMisses));
    lines.push(formatMetric('hit_rate', current.summary.overallHitRate));
    lines.push(formatMetric('l1_hits_total', current.summary.totalL1Hits));
    lines.push(formatMetric('l2_hits_total', current.summary.totalL2Hits));

    // Per-worker metrics
    for (const [workerName, workerMetrics] of Object.entries(current.workers)) {
      lines.push(formatMetric('worker_hits_total', workerMetrics.hits, { worker: workerName }));
      lines.push(formatMetric('worker_misses_total', workerMetrics.misses, { worker: workerName }));
      lines.push(formatMetric('worker_hit_rate', workerMetrics.hitRate, { worker: workerName }));
      lines.push(formatMetric('worker_l1_hits_total', workerMetrics.l1Hits, { worker: workerName }));
      lines.push(formatMetric('worker_l2_hits_total', workerMetrics.l2Hits, { worker: workerName }));
      lines.push(formatMetric('worker_l1_hit_rate', workerMetrics.l1HitRate, { worker: workerName }));
      lines.push(formatMetric('worker_stale_hits_total', workerMetrics.staleHits, { worker: workerName }));
      lines.push(formatMetric('worker_coalesced_total', workerMetrics.coalescedRequests, { worker: workerName }));
      lines.push(formatMetric('worker_background_refreshes_total', workerMetrics.backgroundRefreshes, { worker: workerName }));
      lines.push(formatMetric('worker_invalidations_total', workerMetrics.invalidations, { worker: workerName }));
    }

    return lines.join('\n');
  }

  /**
   * Get a summary for logging
   */
  getLogSummary(): string {
    const current = this.getCurrent();
    if (!current) return 'No cache metrics available';

    const lines: string[] = [];
    lines.push('=== Cache Metrics Summary ===');
    lines.push(`Overall Hit Rate: ${(current.summary.overallHitRate * 100).toFixed(1)}%`);
    lines.push(`Health: ${current.summary.health.toUpperCase()}`);
    lines.push('');

    for (const [workerName, workerMetrics] of Object.entries(current.workers)) {
      lines.push(`${workerName.toUpperCase()}:`);
      lines.push(`  Hit Rate: ${(workerMetrics.hitRate * 100).toFixed(1)}%`);
      lines.push(`  L1 Hits: ${workerMetrics.l1Hits} (${(workerMetrics.l1HitRate * 100).toFixed(1)}% of hits)`);
      lines.push(`  L2 Hits: ${workerMetrics.l2Hits}`);
      lines.push(`  Stale Hits: ${workerMetrics.staleHits}`);
      lines.push(`  Coalesced: ${workerMetrics.coalescedRequests}`);
      lines.push(`  Invalidations: ${workerMetrics.invalidations}`);
    }

    if (current.summary.issues.length > 0) {
      lines.push('');
      lines.push('Issues:');
      for (const issue of current.summary.issues) {
        lines.push(`  - ${issue}`);
      }
    }

    return lines.join('\n');
  }

  /**
   * Reset metrics history
   */
  resetHistory(): void {
    this.metricsHistory = [];
  }

  /**
   * Set alert thresholds
   */
  setAlertThresholds(thresholds: Partial<typeof CacheMetricsAggregator.prototype.alertThresholds>): void {
    this.alertThresholds = { ...this.alertThresholds, ...thresholds };
  }

  // ========================================================================
  // Private Methods
  // ========================================================================

  private normalizeWorkerMetrics(metrics?: Partial<WorkerCacheMetrics>): WorkerCacheMetrics {
    return {
      hits: metrics?.hits ?? 0,
      misses: metrics?.misses ?? 0,
      hitRate: metrics?.hitRate ?? 0,
      l1Hits: metrics?.l1Hits ?? 0,
      l2Hits: metrics?.l2Hits ?? 0,
      l1HitRate: metrics?.l1HitRate ?? 0,
      staleHits: metrics?.staleHits ?? 0,
      coalescedRequests: metrics?.coalescedRequests ?? 0,
      backgroundRefreshes: metrics?.backgroundRefreshes ?? 0,
      invalidations: metrics?.invalidations ?? 0,
    };
  }

  private calculateSummary(workers: AggregatedCacheMetrics['workers']): CacheSummary {
    const totalHits = Object.values(workers).reduce((sum, w) => sum + w.hits, 0);
    const totalMisses = Object.values(workers).reduce((sum, w) => sum + w.misses, 0);
    const totalRequests = totalHits + totalMisses;

    const totalL1Hits = Object.values(workers).reduce((sum, w) => sum + w.l1Hits, 0);
    const totalL2Hits = Object.values(workers).reduce((sum, w) => sum + w.l2Hits, 0);
    const totalCoalesced = Object.values(workers).reduce((sum, w) => sum + w.coalescedRequests, 0);
    const totalInvalidations = Object.values(workers).reduce((sum, w) => sum + w.invalidations, 0);

    const overallHitRate = totalRequests > 0 ? totalHits / totalRequests : 0;

    // Determine health status
    let health: 'healthy' | 'degraded' | 'unhealthy' = 'healthy';
    const issues: string[] = [];

    if (overallHitRate < 0.3) {
      health = 'unhealthy';
      issues.push('Overall hit rate below 30%');
    } else if (overallHitRate < 0.5) {
      health = 'degraded';
      issues.push('Overall hit rate below 50%');
    }

    // Check individual workers
    for (const [workerName, workerMetrics] of Object.entries(workers)) {
      if (workerMetrics.hitRate < 0.3) {
        health = health === 'healthy' ? 'degraded' : 'unhealthy';
        issues.push(`${workerName} hit rate below 30%`);
      }
    }

    return {
      totalHits,
      totalMisses,
      overallHitRate,
      totalL1Hits,
      totalL2Hits,
      totalCoalescedRequests: totalCoalesced,
      totalInvalidations: totalInvalidations,
      health,
      issues,
    };
  }

  private addToHistory(metrics: AggregatedCacheMetrics): void {
    this.metricsHistory.push(metrics);

    // Keep history bounded
    if (this.metricsHistory.length > this.maxHistorySize) {
      this.metricsHistory.shift();
    }
  }
}

// ============================================================================
// Singleton Instance
// ============================================================================

let globalAggregator: CacheMetricsAggregator | null = null;

export function getCacheMetricsAggregator(): CacheMetricsAggregator {
  if (!globalAggregator) {
    globalAggregator = new CacheMetricsAggregator();
  }
  return globalAggregator;
}

// ============================================================================
// Cloudflare Worker Export for Metrics Endpoint
// ============================================================================

export async function handleMetricsRequest(request: Request): Promise<Response> {
  const aggregator = getCacheMetricsAggregator();

  // Check if Prometheus format is requested
  const accept = request.headers.get('Accept') || '';

  if (accept.includes('application/openmetrics-text')) {
    return new Response(aggregator.getPrometheusMetrics(), {
      headers: { 'Content-Type': 'application/openmetrics-text' },
    });
  }

  // JSON format
  const current = aggregator.getCurrent();
  const alerts = aggregator.checkAlerts();

  return new Response(JSON.stringify({
    current,
    alerts,
    summary: aggregator.getLogSummary(),
  }), {
    headers: { 'Content-Type': 'application/json' },
  });
}
