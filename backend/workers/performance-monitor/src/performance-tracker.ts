/**
 * Advanced Performance Monitoring System
 *
 * Tracks:
 * - Real-time performance metrics
 * - SLA compliance
 * - Performance regression detection
 * - Proactive optimization alerts
 * - Anomaly detection
 */

import type {
  SLAMonitor,
  SLAViolation,
  Region,
} from './types';

// ============================================================================
// Types and Interfaces
// ============================================================================

export interface PerformanceMetric {
  timestamp: number;
  region: string;
  responseTime: number;
  throughput: number;
  errorRate: number;
  cpu: number;
  memory: number;
  networkIn: number;
  networkOut: number;
  cacheHitRate: number;
}

export interface PerformanceBaseline {
  region: string;
  metric: string;
  p50: number;
  p95: number;
  p99: number;
  mean: number;
  stdDev: number;
  min: number;
  max: number;
  lastUpdated: number;
}

export interface AnomalyDetection {
  metric: string;
  region: string;
  severity: 'low' | 'medium' | 'high' | 'critical';
  type: 'spike' | 'drop' | 'trend' | 'anomaly';
  currentValue: number;
  expectedValue: number;
  deviation: number;
  confidence: number;
  timestamp: number;
}

export interface RegressionDetection {
  region: string;
  metric: string;
  baselineValue: number;
  currentValue: number;
  regressionPercent: number;
  severity: 'minor' | 'moderate' | 'major' | 'critical';
  timestamp: number;
}

// ============================================================================
// Performance Metrics Collector
// ============================================================================

class MetricsCollector {
  private metrics = new Map<string, PerformanceMetric[]>();
  private maxMetrics = 10000;

  record(metric: PerformanceMetric): void {
    let metrics = this.metrics.get(metric.region);
    if (!metrics) {
      metrics = [];
      this.metrics.set(metric.region, metrics);
    }

    metrics.push(metric);

    if (metrics.length > this.maxMetrics) {
      metrics.shift();
    }
  }

  getMetrics(region: string, limit?: number): PerformanceMetric[] {
    const metrics = this.metrics.get(region) ?? [];
    return limit ? metrics.slice(-limit) : metrics;
  }

  getRecentMetrics(region: string, duration: number): PerformanceMetric[] {
    const metrics = this.metrics.get(region) ?? [];
    const cutoff = Date.now() - duration;
    return metrics.filter(m => m.timestamp > cutoff);
  }

  getAllMetrics(): Map<string, PerformanceMetric[]> {
    return new Map(this.metrics);
  }

  clear(region?: string): void {
    if (region) {
      this.metrics.delete(region);
    } else {
      this.metrics.clear();
    }
  }
}

// ============================================================================
// Performance Baseline Manager
// ============================================================================

class BaselineManager {
  private baselines = new Map<string, PerformanceBaseline>();
  private calculationWindow = 1440; // 24 hours of minute data

  /**
   * Calculate baseline from historical metrics
   */
  calculateBaseline(
    region: string,
    metric: keyof PerformanceMetric,
    metrics: PerformanceMetric[]
  ): PerformanceBaseline {
    const values = metrics
      .map(m => m[metric])
      .filter(v => typeof v === 'number') as number[];

    if (values.length === 0) {
      return this.getEmptyBaseline(region, metric as string);
    }

    const sorted = [...values].sort((a, b) => a - b);
    const sum = values.reduce((s, v) => s + v, 0);
    const mean = sum / values.length;

    const variance = values.reduce((s, v) => s + Math.pow(v - mean, 2), 0) / values.length;
    const stdDev = Math.sqrt(variance);

    return {
      region,
      metric: metric as string,
      p50: sorted[Math.floor(sorted.length * 0.5)],
      p95: sorted[Math.floor(sorted.length * 0.95)],
      p99: sorted[Math.floor(sorted.length * 0.99)],
      mean,
      stdDev,
      min: sorted[0],
      max: sorted[sorted.length - 1],
      lastUpdated: Date.now(),
    };
  }

  /**
   * Get baseline for metric
   */
  getBaseline(region: string, metric: string): PerformanceBaseline | null {
    return this.baselines.get(`${region}:${metric}`) ?? null;
  }

  /**
   * Set baseline
   */
  setBaseline(baseline: PerformanceBaseline): void {
    this.baselines.set(`${baseline.region}:${baseline.metric}`, baseline);
  }

  /**
   * Update all baselines
   */
  updateBaselines(metrics: MetricsCollector): void {
    for (const [region, regionMetrics] of metrics.getAllMetrics()) {
      if (regionMetrics.length < 100) continue;

      const metricKeys: (keyof PerformanceMetric)[] = [
        'responseTime',
        'throughput',
        'errorRate',
        'cpu',
        'memory',
        'cacheHitRate',
      ];

      for (const key of metricKeys) {
        const baseline = this.calculateBaseline(region, key, regionMetrics);
        this.setBaseline(baseline);
      }
    }
  }

  private getEmptyBaseline(region: string, metric: string): PerformanceBaseline {
    return {
      region,
      metric,
      p50: 0,
      p95: 0,
      p99: 0,
      mean: 0,
      stdDev: 0,
      min: 0,
      max: 0,
      lastUpdated: Date.now(),
    };
  }
}

// ============================================================================
// Anomaly Detector
// ============================================================================

class AnomalyDetector {
  private collector: MetricsCollector;
  private baselineManager: BaselineManager;
  private thresholds = {
    spike: 3, // 3 standard deviations
    drop: 0.5, // 50% drop
    trend: 0.1, // 10% trend
  };

  constructor(collector: MetricsCollector, baselineManager: BaselineManager) {
    this.collector = collector;
    this.baselineManager = baselineManager;
  }

  /**
   * Detect anomalies in recent metrics
   */
  detectAnomalies(region: string): AnomalyDetection[] {
    const anomalies: AnomalyDetection[] = [];
    const recentMetrics = this.collector.getRecentMetrics(region, 3600000); // 1 hour

    if (recentMetrics.length < 10) return anomalies;

    const metricKeys: (keyof PerformanceMetric)[] = [
      'responseTime',
      'throughput',
      'errorRate',
      'cpu',
      'memory',
    ];

    for (const key of metricKeys) {
      const anomaly = this.detectMetricAnomaly(region, key, recentMetrics);
      if (anomaly) {
        anomalies.push(anomaly);
      }
    }

    return anomalies;
  }

  private detectMetricAnomaly(
    region: string,
    metric: keyof PerformanceMetric,
    metrics: PerformanceMetric[]
  ): AnomalyDetection | null {
    const baseline = this.baselineManager.getBaseline(region, metric as string);
    if (!baseline) return null;

    const recent = metrics.slice(-10);
    const current = recent[recent.length - 1];
    const currentValue = current[metric] as number;

    // Check for spike
    if (currentValue > baseline.mean + this.thresholds.spike * baseline.stdDev) {
      return {
        metric: metric as string,
        region,
        severity: this.getSpikeSeverity(currentValue, baseline),
        type: 'spike',
        currentValue,
        expectedValue: baseline.mean,
        deviation: (currentValue - baseline.mean) / baseline.stdDev,
        confidence: this.calculateConfidence(currentValue, baseline),
        timestamp: Date.now(),
      };
    }

    // Check for drop
    if (currentValue < baseline.mean * this.thresholds.drop) {
      return {
        metric: metric as string,
        region,
        severity: 'medium',
        type: 'drop',
        currentValue,
        expectedValue: baseline.mean,
        deviation: (baseline.mean - currentValue) / baseline.stdDev,
        confidence: this.calculateConfidence(currentValue, baseline),
        timestamp: Date.now(),
      };
    }

    // Check for trend
    const trend = this.detectTrend(recent.map(m => m[metric] as number));
    if (Math.abs(trend) > this.thresholds.trend) {
      return {
        metric: metric as string,
        region,
        severity: trend > 0 ? 'medium' : 'low',
        type: 'trend',
        currentValue,
        expectedValue: baseline.mean,
        deviation: trend,
        confidence: 0.7,
        timestamp: Date.now(),
      };
    }

    return null;
  }

  private getSpikeSeverity(current: number, baseline: PerformanceBaseline): AnomalyDetection['severity'] {
    const deviation = (current - baseline.mean) / baseline.stdDev;

    if (deviation > 5) return 'critical';
    if (deviation > 4) return 'high';
    if (deviation > 3) return 'medium';
    return 'low';
  }

  private calculateConfidence(current: number, baseline: PerformanceBaseline): number {
    const zScore = Math.abs((current - baseline.mean) / baseline.stdDev);
    return Math.min(1, zScore / 5);
  }

  private detectTrend(values: number[]): number {
    if (values.length < 3) return 0;

    const n = values.length;
    let sumX = 0;
    let sumY = 0;
    let sumXY = 0;
    let sumX2 = 0;

    for (let i = 0; i < n; i++) {
      sumX += i;
      sumY += values[i];
      sumXY += i * values[i];
      sumX2 += i * i;
    }

    const slope = (n * sumXY - sumX * sumY) / (n * sumX2 - sumX * sumX);
    const avgValue = sumY / n;

    return slope / avgValue; // Normalize by average
  }
}

// ============================================================================
// Regression Detector
// ============================================================================

class RegressionDetector {
  private baselineManager: BaselineManager;
  private regressionThreshold = 0.1; // 10% regression threshold

  constructor(baselineManager: BaselineManager) {
    this.baselineManager = baselineManager;
  }

  /**
   * Detect performance regressions
   */
  detectRegressions(region: string, currentMetrics: PerformanceMetric[]): RegressionDetection[] {
    const regressions: RegressionDetection[] = [];

    if (currentMetrics.length === 0) return regressions;

    const latest = currentMetrics[currentMetrics.length - 1];

    const metricKeys: (keyof PerformanceMetric)[] = [
      'responseTime',
      'throughput',
      'errorRate',
      'cacheHitRate',
    ];

    for (const key of metricKeys) {
      const baseline = this.baselineManager.getBaseline(region, key as string);
      if (!baseline) continue;

      const currentValue = latest[key] as number;
      const baselineValue = baseline.p95; // Compare against p95 baseline

      // For responseTime and errorRate, increase is bad
      // For throughput and cacheHitRate, decrease is bad
      const isInverseMetric = key === 'responseTime' || key === 'errorRate';
      const regressionPercent = isInverseMetric
        ? (currentValue - baselineValue) / baselineValue
        : (baselineValue - currentValue) / baselineValue;

      if (regressionPercent > this.regressionThreshold) {
        regressions.push({
          region,
          metric: key as string,
          baselineValue,
          currentValue,
          regressionPercent: regressionPercent * 100,
          severity: this.getRegressionSeverity(regressionPercent),
          timestamp: Date.now(),
        });
      }
    }

    return regressions;
  }

  private getRegressionSeverity(regressionPercent: number): RegressionDetection['severity'] {
    if (regressionPercent > 0.5) return 'critical';
    if (regressionPercent > 0.3) return 'major';
    if (regressionPercent > 0.2) return 'moderate';
    return 'minor';
  }
}

// ============================================================================
// SLA Monitor
// ============================================================================

export class SLAMonitor {
  private sla: SLAMonitor;
  private violations: SLAViolation[] = [];
  private uptimeTracking = new Map<string, { up: number; total: number }>();

  constructor(config: {
    uptimeTarget: number;
    responseTimeTarget: number;
    errorRateTarget: number;
    dataFreshnessTarget: number;
  }) {
    this.sla = {
      uptimeTarget: config.uptimeTarget,
      responseTimeTarget: config.responseTimeTarget,
      errorRateTarget: config.errorRateTarget,
      dataFreshnessTarget: config.dataFreshnessTarget,
      currentUptime: 100,
      currentResponseTime: 0,
      currentErrorRate: 0,
      currentDataFreshness: 0,
      violations: [],
    };
  }

  /**
   * Check SLA compliance
   */
  checkCompliance(metrics: PerformanceMetric[]): SLAViolation[] {
    const newViolations: SLAViolation[] = [];

    for (const metric of metrics) {
      // Check response time
      if (metric.responseTime > this.sla.responseTimeTarget) {
        newViolations.push({
          type: 'response_time',
          severity: this.getResponseTimeSeverity(metric.responseTime),
          threshold: this.sla.responseTimeTarget,
          actual: metric.responseTime,
          timestamp: Date.now(),
          duration: 0,
        });
      }

      // Check error rate
      if (metric.errorRate > this.sla.errorRateTarget) {
        newViolations.push({
          type: 'error_rate',
          severity: metric.errorRate > this.sla.errorRateTarget * 2 ? 'critical' : 'warning',
          threshold: this.sla.errorRateTarget,
          actual: metric.errorRate,
          timestamp: Date.now(),
          duration: 0,
        });
      }
    }

    this.violations.push(...newViolations);
    this.sla.violations = [...this.violations];

    return newViolations;
  }

  private getResponseTimeSeverity(responseTime: number): SLAViolation['severity'] {
    if (responseTime > this.sla.responseTimeTarget * 3) return 'critical';
    if (responseTime > this.sla.responseTimeTarget * 2) return 'warning';
    return 'warning';
  }

  /**
   * Record uptime for region
   */
  recordUptime(region: string, isUp: boolean): void {
    let tracking = this.uptimeTracking.get(region);
    if (!tracking) {
      tracking = { up: 0, total: 0 };
      this.uptimeTracking.set(region, tracking);
    }

    tracking.total++;
    if (isUp) tracking.up++;

    this.updateOverallUptime();
  }

  private updateOverallUptime(): void {
    let totalUp = 0;
    let total = 0;

    for (const tracking of this.uptimeTracking.values()) {
      totalUp += tracking.up;
      total += tracking.total;
    }

    this.sla.currentUptime = total > 0 ? (totalUp / total) * 100 : 100;
  }

  /**
   * Get SLA status
   */
  getStatus(): SLAMonitor {
    return { ...this.sla };
  }

  /**
   * Clear old violations
   */
  clearOldViolations(maxAge = 86400000): void { // 24 hours
    const cutoff = Date.now() - maxAge;
    this.violations = this.violations.filter(v => v.timestamp > cutoff);
    this.sla.violations = [...this.violations];
  }
}

// ============================================================================
// Main Performance Monitor
// ============================================================================

export class PerformanceMonitor {
  private collector: MetricsCollector;
  private baselineManager: BaselineManager;
  private anomalyDetector: AnomalyDetector;
  private regressionDetector: RegressionDetector;
  private slaMonitor: SLAMonitor;

  constructor(slaConfig: {
    uptimeTarget: number;
    responseTimeTarget: number;
    errorRateTarget: number;
    dataFreshnessTarget: number;
  }) {
    this.collector = new MetricsCollector();
    this.baselineManager = new BaselineManager();
    this.anomalyDetector = new AnomalyDetector(this.collector, this.baselineManager);
    this.regressionDetector = new RegressionDetector(this.baselineManager);
    this.slaMonitor = new SLAMonitor(slaConfig);
  }

  /**
   * Record performance metric
   */
  record(metric: PerformanceMetric): void {
    this.collector.record(metric);
    this.slaMonitor.recordUptime(metric.region, metric.errorRate < 1);
  }

  /**
   * Run performance analysis
   */
  analyze(): {
    anomalies: AnomalyDetection[];
    regressions: RegressionDetection[];
    slaViolations: SLAViolation[];
    slaStatus: SLAMonitor;
  } {
    const results = {
      anomalies: [] as AnomalyDetection[],
      regressions: [] as RegressionDetection[],
      slaViolations: [] as SLAViolation[],
      slaStatus: this.slaMonitor.getStatus(),
    };

    for (const [region] of this.collector.getAllMetrics()) {
      const recentMetrics = this.collector.getRecentMetrics(region, 3600000);

      results.anomalies.push(...this.anomalyDetector.detectAnomalies(region));
      results.regressions.push(...this.regressionDetector.detectRegressions(region, recentMetrics));
      results.slaViolations.push(...this.slaMonitor.checkCompliance(recentMetrics));
    }

    return results;
  }

  /**
   * Update baselines
   */
  updateBaselines(): void {
    this.baselineManager.updateBaselines(this.collector);
  }

  /**
   * Get metrics for region
   */
  getMetrics(region: string, duration?: number): PerformanceMetric[] {
    return duration
      ? this.collector.getRecentMetrics(region, duration)
      : this.collector.getMetrics(region);
  }

  /**
   * Get baseline for metric
   */
  getBaseline(region: string, metric: string): PerformanceBaseline | null {
    return this.baselineManager.getBaseline(region, metric);
  }

  /**
   * Clear old data
   */
  clearOldData(maxAge = 604800000): void { // 7 days
    for (const [region, metrics] of this.collector.getAllMetrics()) {
      const cutoff = Date.now() - maxAge;
      const filtered = metrics.filter(m => m.timestamp > cutoff);
      this.collector.clear(region);
      for (const metric of filtered) {
        this.collector.record(metric);
      }
    }

    this.slaMonitor.clearOldViolations(maxAge);
  }
}

// ============================================================================
// Factory Functions
// ============================================================================

export function createPerformanceMonitor(): PerformanceMonitor {
  return new PerformanceMonitor({
    uptimeTarget: 99.9, // 99.9% uptime
    responseTimeTarget: 200, // 200ms
    errorRateTarget: 0.01, // 0.01% error rate
    dataFreshnessTarget: 1000, // 1 second data freshness
  });
}
