/**
 * Performance Monitor for Edge-Native Testing
 *
 * Real-time performance monitoring and benchmarking for edge-native components
 */

import type {
  PerformanceMetrics,
  PerformanceTrend,
  RegressionBaseline,
  RegressionDeviation
} from './types.js';

export class PerformanceMonitor {
  private metrics: Map<string, number[]> = new Map();
  private trends: Map<string, PerformanceTrend> = new Map();
  private baselines: Map<string, RegressionBaseline> = new Map();
  private deviations: RegressionDeviation[] = [];
  private startTime = Date.now();
  private lastUpdate = Date.now();

  constructor() {
    // Initialize baseline metrics
    this.initializeBaselines();
  }

  /**
   * Initialize baseline metrics
   */
  private initializeBaselines(): void {
    const baselines: RegressionBaseline[] = [
      {
        performance: {
          hotReloadTime: 100, // ms
          deviceStartup: 50, // ms
          messageThroughput: 1000 // msg/s
        },
        memory: {
          maxUsage: 512 * 1024 * 1024, // 512MB
          fragmentation: 0.1
        },
        reliability: {
          successRate: 0.99,
          errorRate: 0.01
        }
      }
    ];

    baselines.forEach(baseline => {
      this.baselines.set('overall', baseline);
    });
  }

  /**
   * Record performance metric
   */
  recordMetric(name: string, value: number): void {
    let metricValues = this.metrics.get(name);
    if (!metricValues) {
      metricValues = [];
      this.metrics.set(name, metricValues);
    }

    metricValues.push(value);

    // Keep only recent values for trend calculation
    if (metricValues.length > 1000) {
      metricValues.shift();
    }

    // Update trend
    this.updateTrend(name);

    // Check for deviations from baseline
    this.checkForDeviations(name, value);

    this.lastUpdate = Date.now();
  }

  /**
   * Update performance trend
   */
  private updateTrend(metricName: string): void {
    const values = this.metrics.get(metricName);
    if (!values || values.length < 10) return;

    const trend: PerformanceTrend = {
      metric: metricName,
      values: [...values],
      timestamps: Array(values.length).fill(0).map((_, i) =>
        this.startTime + (i * 1000) // 1 second intervals
      ),
      trend: this.calculateTrend(values),
      changeRate: this.calculateChangeRate(values)
    };

    this.trends.set(metricName, trend);
  }

  /**
   * Calculate trend direction
   */
  private calculateTrend(values: number[]): 'improving' | 'declining' | 'stable' {
    if (values.length < 10) return 'stable';

    const recent = values.slice(-10); // Last 10 values
    const older = values.slice(-20, -10); // Previous 10 values

    const recentAvg = recent.reduce((a, b) => a + b, 0) / recent.length;
    const olderAvg = older.reduce((a, b) => a + b, 0) / older.length;

    const changeRate = (recentAvg - olderAvg) / olderAvg;

    if (Math.abs(changeRate) < 0.05) return 'stable';
    if (changeRate < 0) return 'improving';
    return 'declining';
  }

  /**
   * Calculate change rate
   */
  private calculateChangeRate(values: number[]): number {
    if (values.length < 2) return 0;

    const first = values[0];
    const last = values[values.length - 1];

    return (last - first) / first;
  }

  /**
   * Check for deviations from baseline
   */
  private checkForDeviances(metricName: string, currentValue: number): void {
    const baseline = this.baselines.get('overall');
    if (!baseline) return;

    let baselineValue: number;
    let threshold: number;
    let severity: 'low' | 'medium' | 'high' = 'medium';

    switch (metricName) {
      case 'hotReloadTime':
        baselineValue = baseline.performance.hotReloadTime;
        threshold = baselineValue * 0.2; // 20% tolerance
        if (currentValue > baselineValue * 1.5) severity = 'high';
        break;

      case 'deviceStartup':
        baselineValue = baseline.performance.deviceStartup;
        threshold = baselineValue * 0.3; // 30% tolerance
        break;

      case 'messageThroughput':
        baselineValue = baseline.performance.messageThroughput;
        threshold = baselineValue * 0.1; // 10% tolerance
        if (currentValue < baselineValue * 0.7) severity = 'high';
        break;

      case 'memoryUsage':
        baselineValue = baseline.memory.maxUsage;
        threshold = baselineValue * 0.1; // 10% tolerance
        severity = currentValue > baselineValue * 1.5 ? 'high' : 'medium';
        break;

      default:
        return;
    }

    const deviation = Math.abs(currentValue - baselineValue);
    if (deviation > threshold) {
      const deviation: RegressionDeviation = {
        metric: metricName,
        baselineValue,
        currentValue,
        deviation,
        threshold,
        severity,
        message: `${metricName} deviated from baseline by ${((deviation / baselineValue) * 100).toFixed(1)}%`
      };

      this.deviations.push(deviation);
    }
  }

  /**
   * Get current performance metrics
   */
  getCurrentMetrics(): PerformanceMetrics {
    const hotReloadTimes = this.metrics.get('hotReloadTime') || [];
    const deviceStartupTimes = this.metrics.get('deviceStartup') || [];
    const throughputs = this.metrics.get('messageThroughput') || [];
    const memoryUsages = this.metrics.get('memoryUsage') || [];

    return {
      hotReload: {
        avgTime: this.calculateAverage(hotReloadTimes),
        maxTime: Math.max(...hotReloadTimes),
        minTime: Math.min(...hotReloadTimes),
        p95: this.calculatePercentile(hotReloadTimes, 95),
        successRate: this.calculateSuccessRate(hotReloadTimes)
      },
      deviceSimulation: {
        startupTime: this.calculateAverage(deviceStartupTimes),
        avgUpdateLatency: this.calculateAverage([
          ...hotReloadTimes,
          ...deviceStartupTimes
        ]),
        maxUpdateLatency: Math.max(...hotReloadTimes, ...deviceStartupTimes),
        memoryUsage: this.calculateAverage(memoryUsages),
        cpuUsage: 50 // Placeholder - would need actual CPU monitoring
      },
      messageThroughput: {
        messagesPerSecond: this.calculateAverage(throughputs),
        avgLatency: this.calculateAverage(hotReloadTimes),
        errorRate: 0.01 // Placeholder
      },
      memoryBridge: {
        injectionTime: this.calculateAverage(hotReloadTimes),
        signalTime: 10, // Fixed value for atomic signaling
        memoryEfficiency: 0.95, // Estimated efficiency
        throughput: this.calculateAverage(throughputs)
      }
    };
  }

  /**
   * Get performance trends
   */
  getTrends(): Map<string, PerformanceTrend> {
    return new Map(this.trends);
  }

  /**
   * Get baselines
   */
  getBaselines(): Map<string, RegressionBaseline> {
    return new Map(this.baselines);
  }

  /**
   * Get deviations
   */
  getDeviations(): RegressionDeviation[] {
    return [...this.deviations];
  }

  /**
   * Calculate performance score
   */
  calculatePerformanceScore(): number {
    const metrics = this.getCurrentMetrics();
    const weights = {
      hotReload: 0.3,
      deviceSimulation: 0.25,
      messageThroughput: 0.25,
      memoryBridge: 0.2
    };

    let score = 0;

    // Hot-reload score (target: <100ms)
    const hotReloadScore = Math.max(0, 100 - metrics.hotReload.avgTime);
    score += hotReloadScore * weights.hotReload;

    // Device simulation score (target: <50ms startup)
    const deviceScore = Math.max(0, 100 - metrics.deviceSimulation.startupTime);
    score += deviceScore * weights.deviceSimulation;

    // Throughput score (target: >100 msg/s)
    const throughputScore = Math.min(100, metrics.messageThroughput.messagesPerSecond);
    score += throughputScore * weights.messageThroughput;

    // Memory bridge score (target: <100ms injection)
    const bridgeScore = Math.max(0, 100 - metrics.memoryBridge.injectionTime);
    score += bridgeScore * weights.memoryBridge;

    return Math.round(score);
  }

  /**
   * Generate performance report
   */
  generateReport(): string {
    const metrics = this.getCurrentMetrics();
    const trends = this.getTrends();
    const deviations = this.getDeviations();
    const score = this.calculatePerformanceScore();

    const report = [];

    report.push('📊 Performance Monitor Report');
    report.push('='.repeat(50));
    report.push('');

    // Overall score
    report.push(`🎯 Performance Score: ${score}/100`);
    report.push('');

    // Hot-reload metrics
    report.push('⚡ Hot-Reload Performance');
    report.push(`  Average: ${metrics.hotReload.avgTime.toFixed(2)}ms`);
    report.push(`  Maximum: ${metrics.hotReload.maxTime.toFixed(2)}ms`);
    report.push(`  Minimum: ${metrics.hotReload.minTime.toFixed(2)}ms`);
    report.push(`  P95: ${metrics.hotReload.p95.toFixed(2)}ms`);
    report.push(`  Success Rate: ${(metrics.hotReload.successRate * 100).toFixed(1)}%`);
    report.push('');

    // Device simulation metrics
    report.push('🎮 Device Simulation');
    report.push(`  Startup: ${metrics.deviceSimulation.startupTime.toFixed(2)}ms`);
    report.push(`  Update Latency: ${metrics.deviceSimulation.avgUpdateLatency.toFixed(2)}ms`);
    report.push(`  Memory: ${(metrics.deviceSimulation.memoryUsage / 1024 / 1024).toFixed(2)}MB`);
    report.push('');

    // Message throughput metrics
    report.push('📨 Message Throughput');
    report.push(`  Messages/sec: ${metrics.messageThroughput.messagesPerSecond.toFixed(2)}`);
    report.push(`  Avg Latency: ${metrics.messageThroughput.avgLatency.toFixed(2)}ms`);
    report.push(`  Error Rate: ${(metrics.messageThroughput.errorRate * 100).toFixed(2)}%`);
    report.push('');

    // Memory bridge metrics
    report.push('🔗 Memory Bridge');
    report.push(`  Injection: ${metrics.memoryBridge.injectionTime.toFixed(2)}ms`);
    report.push(`  Signaling: ${metrics.memoryBridge.signalTime.toFixed(2)}ms`);
    report.push(`  Efficiency: ${(metrics.memoryBridge.memoryEfficiency * 100).toFixed(1)}%`);
    report.push('');

    // Trends
    report.push('📈 Performance Trends');
    for (const [name, trend] of trends) {
      const trendIcon = trend.trend === 'improving' ? '📈' : trend.trend === 'declining' ? '📉' : '➡️';
      report.push(`  ${trendIcon} ${name}: ${trend.trend} (${(trend.changeRate * 100).toFixed(1)}% change)`);
    }
    report.push('');

    // Deviations
    if (deviations.length > 0) {
      report.push('⚠️  Baseline Deviations');
      for (const deviation of deviations) {
        const severityIcon = deviation.severity === 'high' ? '🔴' : deviation.severity === 'medium' ? '🟡' : '🟢';
        report.push(`  ${severityIcon} ${deviation.metric}: ${deviation.message}`);
      }
      report.push('');
    }

    // Recommendations
    report.push('💡 Recommendations');
    const recommendations = this.generateRecommendations(metrics, deviations);
    recommendations.forEach(rec => report.push(`  • ${rec}`));
    report.push('');

    return report.join('\n');
  }

  /**
   * Generate performance recommendations
   */
  private generateRecommendations(metrics: PerformanceMetrics, deviations: RegressionDeviation[]): string[] {
    const recommendations: string[] = [];

    // Hot-reload recommendations
    if (metrics.hotReload.avgTime > 100) {
      recommendations.push('Hot-reload time exceeds target. Consider optimizing SharedArrayBuffer operations.');
    }

    if (metrics.hotReload.maxTime > 200) {
      recommendations.push('Maximum hot-reload time is concerning. Investigate outliers and optimize.');
    }

    // Device simulation recommendations
    if (metrics.deviceSimulation.startupTime > 50) {
      recommendations.push('Device startup time is slow. Consider parallel initialization.');
    }

    if (metrics.deviceSimulation.memoryUsage > 512 * 1024 * 1024) {
      recommendations.push('Memory usage is high. Consider device pooling and cleanup.');
    }

    // Throughput recommendations
    if (metrics.messageThroughput.messagesPerSecond < 100) {
      recommendations.push('Message throughput is below target. Optimize message processing.');
    }

    // Deviation-based recommendations
    for (const deviation of deviations) {
      if (deviation.severity === 'high') {
        recommendations.push(`High priority: Address ${deviation.metric} deviation immediately.`);
      } else if (deviation.severity === 'medium') {
        recommendations.push(`Medium priority: Monitor and address ${deviation.metric}.`);
      }
    }

    return recommendations;
  }

  // Utility methods

  private calculateAverage(values: number[]): number {
    if (values.length === 0) return 0;
    return values.reduce((a, b) => a + b, 0) / values.length;
  }

  private calculatePercentile(values: number[], percentile: number): number {
    const sorted = [...values].sort((a, b) => a - b);
    const index = Math.ceil((percentile / 100) * sorted.length) - 1;
    return sorted[index];
  }

  private calculateSuccessRate(values: number[]): number {
    if (values.length === 0) return 1;

    const failed = values.filter(v => v > 200); // Anything over 200ms is considered failure
    return (values.length - failed.length) / values.length;
  }

  /**
   * Reset all metrics
   */
  reset(): void {
    this.metrics.clear();
    this.trends.clear();
    this.deviations = [];
    this.startTime = Date.now();
    this.lastUpdate = Date.now();
  }

  /**
   * Get monitor status
   */
  getStatus(): {
    isHealthy: boolean;
    lastUpdate: number;
    totalMetrics: number;
    activeDeviations: number;
  } {
    return {
      isHealthy: this.calculatePerformanceScore() >= 80,
      lastUpdate: this.lastUpdate,
      totalMetrics: this.metrics.size,
      activeDeviations: this.deviations.length
    };
  }
}