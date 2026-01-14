import { SecurityUtils } from '@superinstance/security';

/**
 * Performance Monitor Worker
 *
 * Main entry point for the performance monitoring system.
 * Handles:
 * - Real-time performance metrics tracking
 * - SLA compliance monitoring
 * - Performance regression detection
 * - Proactive optimization alerts
 * - Anomaly detection
 */

import {
  PerformanceMonitor,
  createPerformanceMonitor,
} from './performance-tracker';
import type { PerformanceMetric } from './performance-tracker';

// ============================================================================
// Environment
// ============================================================================

interface Env {
  // KV Namespaces
  KV_METRICS: KVNamespace;
  KV_BASELINES: KVNamespace;
  KV_ALERTS: KVNamespace;

  // D1 Database
  DB: D1Database;

  // Durable Objects
  MONITOR_DO: DurableObjectNamespace;
}

// ============================================================================
// Performance Monitor Service
// ============================================================================

export class PerformanceMonitorService {
  private monitor: PerformanceMonitor;
  private metrics: Map<string, PerformanceMetric[]> = new Map();

  constructor(env: Env) {
    this.monitor = createPerformanceMonitor();
  }

  /**
   * Record performance metric
   */
  recordMetric(metric: PerformanceMetric): void {
    this.monitor.record(metric);

    // Store in memory
    let metrics = this.metrics.get(metric.region);
    if (!metrics) {
      metrics = [];
      this.metrics.set(metric.region, metrics);
    }
    metrics.push(metric);

    // Keep only recent metrics
    if (metrics.length > 10000) {
      metrics.shift();
    }
  }

  /**
   * Record batch of metrics
   */
  recordMetrics(metrics: PerformanceMetric[]): void {
    for (const metric of metrics) {
      this.recordMetric(metric);
    }
  }

  /**
   * Run performance analysis
   */
  analyze(): {
    anomalies: any[];
    regressions: any[];
    slaViolations: any[];
    slaStatus: any;
  } {
    return this.monitor.analyze();
  }

  /**
   * Get metrics for region
   */
  getMetrics(region: string, duration?: number): PerformanceMetric[] {
    return this.monitor.getMetrics(region, duration);
  }

  /**
   * Get baseline for metric
   */
  getBaseline(region: string, metric: string) {
    return this.monitor.getBaseline(region, metric);
  }

  /**
   * Get all baselines
   */
  getAllBaselines(region: string) {
    const baselines: any[] = [];
    const metrics = ['responseTime', 'throughput', 'errorRate', 'cpu', 'memory', 'cacheHitRate'];

    for (const metric of metrics) {
      const baseline = this.monitor.getBaseline(region, metric);
      if (baseline) {
        baselines.push(baseline);
      }
    }

    return baselines;
  }

  /**
   * Update performance baselines
   */
  updateBaselines(): void {
    this.monitor.updateBaselines();
  }

  /**
   * Get SLA status
   */
  getSLAStatus() {
    return this.monitor.getStatus();
  }

  /**
   * Clear old data
   */
  clearOldData(maxAge?: number): void {
    this.monitor.clearOldData(maxAge);
  }

  /**
   * Get performance summary
   */
  getSummary(): {
    totalRegions: number;
    totalMetrics: number;
    slaCompliant: boolean;
    activeAnomalies: number;
    activeRegressions: number;
    uptime: number;
    avgResponseTime: number;
    avgErrorRate: number;
  } {
    const analysis = this.monitor.analyze();
    const slaStatus = this.monitor.getStatus();

    let totalMetrics = 0;
    for (const metrics of this.metrics.values()) {
      totalMetrics += metrics.length;
    }

    // Calculate averages
    let totalResponseTime = 0;
    let totalErrorRate = 0;
    let count = 0;

    for (const metrics of this.metrics.values()) {
      for (const metric of metrics) {
        totalResponseTime += metric.responseTime;
        totalErrorRate += metric.errorRate;
        count++;
      }
    }

    return {
      totalRegions: this.metrics.size,
      totalMetrics,
      slaCompliant: slaStatus.currentUptime >= slaStatus.uptimeTarget,
      activeAnomalies: analysis.anomalies.length,
      activeRegressions: analysis.regressions.length,
      uptime: slaStatus.currentUptime,
      avgResponseTime: count > 0 ? totalResponseTime / count : 0,
      avgErrorRate: count > 0 ? totalErrorRate / count : 0,
    };
  }
}

// ============================================================================
// Cloudflare Worker Handlers
// ============================================================================

export default {
  async fetch(request: Request, env: Env, ctx: ExecutionContext): Promise<Response> {
    const url = new URL(request.url);
    const service = new PerformanceMonitorService(env);

    try {
      switch (url.pathname) {
        case '/record':
          return handleRecord(request, service);

        case '/record-batch':
          return handleRecordBatch(request, service);

        case '/analyze':
          return handleAnalyze(service);

        case '/metrics':
          return handleMetrics(request, service);

        case '/baselines':
          return handleBaselines(request, service);

        case '/sla':
          return handleSLA(service);

        case '/summary':
          return handleSummary(service);

        case '/update-baselines':
          return handleUpdateBaselines(service);

        default:
          return new Response('Not Found', {
        status: 404,
        headers: {
          ...SecurityUtils.createSecurityHeaders(),
        }
      }));
      }
    } catch (error) {
      return new Response(
        JSON.stringify({
          error: 'Internal Server Error',
          message: error instanceof Error ? error.message : String(error),
        }),
        {
          status: 500,
          headers: { 'Content-Type': 'application/json' },
        }
      );
    }
  },

  async scheduled(event: ScheduledEvent, env: Env, ctx: ExecutionContext): Promise<void> {
    const service = new PerformanceMonitorService(env);

    // Run performance analysis
    const analysis = service.analyze();

    // Log results
    console.log('[Performance Monitor] Analysis completed:', {
      anomalies: analysis.anomalies.length,
      regressions: analysis.regressions.length,
      slaViolations: analysis.slaViolations.length,
      timestamp: Date.now(),
    });

    // Update baselines periodically
    service.updateBaselines();

    // Clear old data
    service.clearOldData(604800000); // 7 days
  },
};

async function handleRecord(request: Request, service: PerformanceMonitorService): Promise<Response> {
  const metric = await request.json() as PerformanceMetric;

  service.recordMetric(metric);

  return new Response(JSON.stringify({ success: true }), {
    headers: { 'Content-Type': 'application/json' },
  });
}

async function handleRecordBatch(request: Request, service: PerformanceMonitorService): Promise<Response> {
  const metrics = await request.json() as PerformanceMetric[];

  service.recordMetrics(metrics);

  return new Response(JSON.stringify({
    success: true,
    count: metrics.length,
  }), {
    headers: { 'Content-Type': 'application/json' },
  });
}

function handleAnalyze(service: PerformanceMonitorService): Response {
  const analysis = service.analyze();

  return new Response(JSON.stringify(analysis, null, 2), {
    headers: { 'Content-Type': 'application/json' },
  });
}

function handleMetrics(request: Request, service: PerformanceMonitorService): Response {
  const url = new URL(request.url);
  const region = url.searchParams.get('region') ?? '';
  const duration = url.searchParams.get('duration');

  const metrics = service.getMetrics(
    region,
    duration ? parseInt(duration) : undefined
  );

  return new Response(JSON.stringify(metrics), {
    headers: { 'Content-Type': 'application/json' },
  });
}

function handleBaselines(request: Request, service: PerformanceMonitorService): Response {
  const url = new URL(request.url);
  const region = url.searchParams.get('region') ?? '';

  const baselines = service.getAllBaselines(region);

  return new Response(JSON.stringify(baselines), {
    headers: { 'Content-Type': 'application/json' },
  });
}

function handleSLA(service: PerformanceMonitorService): Response {
  const slaStatus = service.getSLAStatus();

  return new Response(JSON.stringify(slaStatus, null, 2), {
    headers: { 'Content-Type': 'application/json' },
  });
}

function handleSummary(service: PerformanceMonitorService): Response {
  const summary = service.getSummary();

  return new Response(JSON.stringify(summary, null, 2), {
    headers: { 'Content-Type': 'application/json' },
  });
}

function handleUpdateBaselines(service: PerformanceMonitorService): Response {
  service.updateBaselines();

  return new Response(JSON.stringify({ success: true }), {
    headers: { 'Content-Type': 'application/json' },
  });
}
