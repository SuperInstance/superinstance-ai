/**
 * Performance Monitor for Memory Bridge
 *
 * Real-time performance monitoring and reporting for memory bridge operations
 */

import type { PerformanceMetrics } from './types.js';

export interface PerformanceSample {
  timestamp: number;
  value: number;
  category: string;
  metadata?: unknown;
}

export interface PerformanceStats {
  count: number;
  min: number;
  max: number;
  avg: number;
  median: number;
  p95: number;
  p99: number;
  total: number;
}

export class PerformanceMonitor {
  private samples: Map<string, PerformanceSample[]> = new Map();
  private readonly maxSamples = 1000;
  private readonly alerts: PerformanceAlert[] = [];
  private readonly alertThresholds: Map<string, { min: number; max: number }> = new Map();

  constructor() {
    // Initialize default alert thresholds
    this.alertThresholds.set('injection_time', { min: 0, max: 100 }); // 100ms max
    this.alertThresholds.set('memory_usage', { min: 0, max: 90 }); // 90% max
    this.alertThresholds.set('signal_errors', { min: 0, max: 5 }); // 5 errors max
  }

  /**
   * Record a performance sample
   */
  recordSample(category: string, value: number, metadata?: unknown): void {
    const sample: PerformanceSample = {
      timestamp: Date.now(),
      value,
      category,
      metadata
    };

    // Get or create category array
    let categorySamples = this.samples.get(category);
    if (!categorySamples) {
      categorySamples = [];
      this.samples.set(category, categorySamples);
    }

    // Add sample
    categorySamples.push(sample);

    // Enforce sample limit
    if (categorySamples.length > this.maxSamples) {
      categorySamples.shift();
    }

    // Check for alerts
    this.checkForAlerts(category, sample);
  }

  /**
   * Get performance stats for a category
   */
  getStats(category: string): PerformanceStats | null {
    const samples = this.samples.get(category);
    if (!samples || samples.length === 0) {
      return null;
    }

    const values = samples.map(s => s.value).sort((a, b) => a - b);
    const count = values.length;
    const min = values[0];
    const max = values[count - 1];
    const avg = values.reduce((a, b) => a + b, 0) / count;
    const median = this.calculateMedian(values);
    const p95 = this.calculatePercentile(values, 95);
    const p99 = this.calculatePercentile(values, 99);
    const total = values.reduce((a, b) => a + b, 0);

    return {
      count,
      min,
      max,
      avg,
      median,
      p95,
      p99,
      total
    };
  }

  /**
   * Get all performance metrics
   */
  getPerformanceMetrics(): PerformanceMetrics {
    const injectionTime = this.getStats('injection_time');
    const memoryUsage = this.getStats('memory_usage');
    const signalErrors = this.getStats('signal_errors');

    return {
      avgInjectionTime: injectionTime?.avg || 0,
      lastInjectionTime: injectionTime?.max || 0,
      bufferUsage: memoryUsage?.avg || 0,
      messageQueueSize: this.getStats('queue_size')?.count || 0,
      totalInjections: this.getStats('injection_count')?.count || 0,
      totalErrors: (signalErrors?.count || 0) + (this.getStats('memory_errors')?.count || 0),
      memoryErrors: this.getStats('memory_errors')?.count || 0,
      signalErrors: signalErrors?.count || 0
    };
  }

  /**
   * Get performance summary
   */
  getPerformanceSummary(): {
    health: 'excellent' | 'good' | 'warning' | 'critical';
    score: number;
    alerts: PerformanceAlert[];
    recommendations: string[];
  } {
    const metrics = this.getPerformanceMetrics();
    const alerts = this.getAlerts();
    const recommendations: string[] = [];

    // Calculate performance score (0-100)
    let score = 100;

    // Deduct points for various metrics
    if (metrics.avgInjectionTime > 100) score -= 20;
    else if (metrics.avgInjectionTime > 50) score -= 10;

    if (metrics.bufferUsage > 90) score -= 30;
    else if (metrics.bufferUsage > 70) score -= 15;

    if (metrics.totalErrors > 10) score -= 25;
    else if (metrics.totalErrors > 5) score -= 15;

    // Determine health status
    let health: 'excellent' | 'good' | 'warning' | 'critical' = 'excellent';
    if (score < 30) health = 'critical';
    else if (score < 60) health = 'warning';
    else if (score < 80) health = 'good';

    // Generate recommendations
    if (metrics.avgInjectionTime > 100) {
      recommendations.push('Optimize code injection - consider reducing message size');
    }
    if (metrics.bufferUsage > 90) {
      recommendations.push('Memory usage high - consider increasing buffer size');
    }
    if (metrics.totalErrors > 5) {
      recommendations.push('High error rate - investigate error patterns');
    }

    return {
      health,
      score,
      alerts,
      recommendations
    };
  }

  /**
   * Get recent samples for a category
   */
  getRecentSamples(category: string, count: number = 10): PerformanceSample[] {
    const samples = this.samples.get(category) || [];
    return samples.slice(-count);
  }

  /**
   * Get all samples for export
   */
  getAllSamples(): PerformanceSample[] {
    const allSamples: PerformanceSample[] = [];
    for (const samples of this.samples.values()) {
      allSamples.push(...samples);
    }
    return allSamples.sort((a, b) => b.timestamp - a.timestamp);
  }

  /**
   * Clear all samples
   */
  clearSamples(): void {
    this.samples.clear();
    this.alerts.length = 0;
  }

  /**
   * Set alert threshold
   */
  setAlertThreshold(category: string, min: number, max: number): void {
    this.alertThresholds.set(category, { min, max });
  }

  /**
   * Get alert thresholds
   */
  getAlertThresholds(): Map<string, { min: number; max: number }> {
    return new Map(this.alertThresholds);
  }

  /**
   * Get active alerts
   */
  getAlerts(): PerformanceAlert[] {
    return [...this.alerts];
  }

  /**
   * Clear alerts
   */
  clearAlerts(): void {
    this.alerts.length = 0;
  }

  /**
   * Check for performance alerts
   */
  private checkForAlerts(category: string, sample: PerformanceSample): void {
    const threshold = this.alertThresholds.get(category);
    if (!threshold) return;

    const { min, max } = threshold;
    let alertType: 'low' | 'high' | null = null;
    let severity: 'info' | 'warning' | 'critical' = 'info';

    if (sample.value < min) {
      alertType = 'low';
      severity = sample.value < min / 2 ? 'critical' : 'warning';
    } else if (sample.value > max) {
      alertType = 'high';
      severity = sample.value > max * 2 ? 'critical' : 'warning';
    }

    if (alertType) {
      const alert: PerformanceAlert = {
        id: `alert_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
        category,
        type: alertType,
        severity,
        value: sample.value,
        threshold,
        timestamp: sample.timestamp,
        message: this.generateAlertMessage(category, alertType, sample.value, threshold)
      };

      this.alerts.push(alert);

      // Keep only recent alerts
      if (this.alerts.length > 100) {
        this.alerts.shift();
      }

      // Log alert
      console.log(`🚨 ${severity.toUpperCase()} Alert: ${alert.message}`);
    }
  }

  /**
   * Generate alert message
   */
  private generateAlertMessage(category: string, type: 'low' | 'high', value: number, threshold: { min: number; max: number }): string {
    const direction = type === 'low' ? 'below minimum' : 'above maximum';
    return `${category} is ${direction} threshold: ${value.toFixed(2)} (expected: ${threshold.min.toFixed(2)}-${threshold.max.toFixed(2)})`;
  }

  /**
   * Calculate median
   */
  private calculateMedian(values: number[]): number {
    const sorted = [...values].sort((a, b) => a - b);
    const mid = Math.floor(sorted.length / 2);

    if (sorted.length % 2 === 0) {
      return (sorted[mid - 1] + sorted[mid]) / 2;
    }

    return sorted[mid];
  }

  /**
   * Calculate percentile
   */
  private calculatePercentile(values: number[], percentile: number): number {
    const sorted = [...values].sort((a, b) => a - b);
    const index = Math.ceil((percentile / 100) * sorted.length) - 1;
    return sorted[index];
  }
}

/**
 * Performance alert structure
 */
export interface PerformanceAlert {
  id: string;
  category: string;
  type: 'low' | 'high';
  severity: 'info' | 'warning' | 'critical';
  value: number;
  threshold: { min: number; max: number };
  timestamp: number;
  message: string;
}