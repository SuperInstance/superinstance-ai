/**
 * SuperInstance.AI Performance Dashboard
 *
 * Real-time performance monitoring with metrics collection,
 * visualization, and alerting capabilities.
 *
 * Created by: Agent Gamma
 * Date: 2026-01-14
 * Status: Phase 2 Implementation
 */

import { performance } from 'perf_hooks';

// Performance Metrics Types
interface PerformanceMetrics {
  timestamp: number;
  responseTimes: {
    average: number;
    p95: number;
    p99: number;
    min: number;
    max: number;
  };
  throughput: {
    requestsPerSecond: number;
    totalRequests: number;
  };
  errorRates: {
    totalErrors: number;
    errorRate: number;
  };
  memoryUsage: {
    used: number;
    total: number;
    percentage: number;
  };
  systemLoad: {
    cpu: number;
    memory: number;
  };
}

interface AlertThreshold {
  responseTime: {
    warning: number;
    critical: number;
  };
  errorRate: {
    warning: number;
    critical: number;
  };
  memoryUsage: {
    warning: number;
    critical: number;
  };
  throughput: {
    minWarning: number;
  };
}

interface AlertRule {
  id: string;
  name: string;
  condition: (metrics: PerformanceMetrics) => boolean;
  severity: 'warning' | 'critical';
  message: string;
  lastTriggered?: number;
  cooldownMs: number;
}

// Performance Dashboard
export class PerformanceDashboard {
  private metrics: PerformanceMetrics[] = [];
  private alerts: AlertRule[] = [];
  private alertHistory: Array<{
    timestamp: number;
    rule: AlertRule;
    metrics: PerformanceMetrics;
  }> = [];
  private metricsRetentionHours: number = 24;
  private maxMetricsEntries: number = 1000;

  constructor() {
    this.initializeAlertRules();
    this.startMonitoring();
  }

  /**
   * Initialize alert rules
   */
  private initializeAlertRules(): void {
    this.alerts = [
      {
        id: 'high-response-time',
        name: 'High Response Time',
        condition: (metrics) => metrics.responseTimes.p95 > 100,
        severity: 'warning',
        message: 'P95 response time exceeded 100ms',
        cooldownMs: 300000 // 5 minutes
      },
      {
        id: 'critical-response-time',
        name: 'Critical Response Time',
        condition: (metrics) => metrics.responseTimes.p95 > 200,
        severity: 'critical',
        message: 'P95 response time exceeded 200ms',
        cooldownMs: 60000 // 1 minute
      },
      {
        id: 'high-error-rate',
        name: 'High Error Rate',
        condition: (metrics) => metrics.errorRates.errorRate > 5,
        severity: 'warning',
        message: 'Error rate exceeded 5%',
        cooldownMs: 300000
      },
      {
        id: 'critical-error-rate',
        name: 'Critical Error Rate',
        condition: (metrics) => metrics.errorRates.errorRate > 10,
        severity: 'critical',
        message: 'Error rate exceeded 10%',
        cooldownMs: 60000
      },
      {
        id: 'high-memory-usage',
        name: 'High Memory Usage',
        condition: (metrics) => metrics.memoryUsage.percentage > 80,
        severity: 'warning',
        message: 'Memory usage exceeded 80%',
        cooldownMs: 300000
      },
      {
        id: 'critical-memory-usage',
        name: 'Critical Memory Usage',
        condition: (metrics) => metrics.memoryUsage.percentage > 90,
        severity: 'critical',
        message: 'Memory usage exceeded 90%',
        cooldownMs: 60000
      },
      {
        id: 'low-throughput',
        name: 'Low Throughput',
        condition: (metrics) => metrics.throughput.requestsPerSecond < 10,
        severity: 'warning',
        message: 'Throughput below 10 requests/second',
        cooldownMs: 300000
      }
    ];
  }

  /**
   * Start performance monitoring
   */
  private startMonitoring(): void {
    // Sample metrics every 30 seconds
    setInterval(() => {
      this.collectMetrics();
    }, 30000);

    // Clean old metrics every hour
    setInterval(() => {
      this.cleanupOldMetrics();
    }, 3600000);
  }

  /**
   * Collect performance metrics
   */
  private collectMetrics(): void {
    const metrics = this.gatherSystemMetrics();
    this.addMetrics(metrics);
    this.checkAlerts(metrics);
  }

  /**
   * Gather system metrics
   */
  private gatherSystemMetrics(): PerformanceMetrics {
    const responseTimes = this.gatherResponseTimes();
    const memoryUsage = this.getMemoryUsage();
    const systemLoad = this.getSystemLoad();

    return {
      timestamp: Date.now(),
      responseTimes,
      throughput: this.calculateThroughput(),
      errorRates: this.calculateErrorRates(),
      memoryUsage,
      systemLoad
    };
  }

  /**
   * Gather response time metrics
   */
  private gatherResponseTimes(): PerformanceMetrics['responseTimes'] {
    // This would be populated by actual request timing
    // For now, return mock data for demonstration
    const mockTimes = Array.from({ length: 100 }, () =>
      Math.random() * 150 + 10 // Random times between 10-160ms
    ).sort((a, b) => a - b);

    const average = mockTimes.reduce((sum, time) => sum + time, 0) / mockTimes.length;
    const p95 = mockTimes[Math.floor(mockTimes.length * 0.95)];
    const p99 = mockTimes[Math.floor(mockTimes.length * 0.99)];
    const min = mockTimes[0];
    const max = mockTimes[mockTimes.length - 1];

    return { average, p95, p99, min, max };
  }

  /**
   * Get memory usage
   */
  private getMemoryUsage(): PerformanceMetrics['memoryUsage'] {
    const used = process.memoryUsage().heapUsed;
    const total = require('os').totalmem();
    const percentage = (used / total) * 100;

    return {
      used,
      total,
      percentage
    };
  }

  /**
   * Get system load
   */
  private getSystemLoad(): PerformanceMetrics['systemLoad'] {
    // Mock CPU load (would use actual system monitoring in production)
    const cpu = Math.random() * 100;
    const memory = this.getMemoryUsage().percentage;

    return { cpu, memory };
  }

  /**
   * Calculate throughput
   */
  private calculateThroughput(): PerformanceMetrics['throughput'] {
    // Mock throughput calculation
    const requestsPerSecond = Math.random() * 100 + 50;
    const totalRequests = Math.floor(requestsPerSecond * 3600); // Per hour

    return { requestsPerSecond, totalRequests };
  }

  /**
   * Calculate error rates
   */
  private calculateErrorRates(): PerformanceMetrics['errorRates'] {
    // Mock error rate calculation
    const errorRate = Math.random() * 3; // 0-3% error rate
    const totalErrors = Math.floor(errorRate * 1000 / 3); // Mock total errors

    return {
      totalErrors,
      errorRate
    };
  }

  /**
   * Add metrics to collection
   */
  private addMetrics(metrics: PerformanceMetrics): void {
    this.metrics.push(metrics);

    // Limit metrics collection size
    if (this.metrics.length > this.maxMetricsEntries) {
      this.metrics.shift();
    }
  }

  /**
   * Check alert conditions
   */
  private checkAlerts(metrics: PerformanceMetrics): void {
    const now = Date.now();

    for (const rule of this.alerts) {
      // Check cooldown
      if (rule.lastTriggered && now - rule.lastTriggered < rule.cooldownMs) {
        continue;
      }

      // Check condition
      if (rule.condition(metrics)) {
        this.triggerAlert(rule, metrics);
        rule.lastTriggered = now;
      }
    }
  }

  /**
   * Trigger alert
   */
  private triggerAlert(rule: AlertRule, metrics: PerformanceMetrics): void {
    const alert = {
      timestamp: Date.now(),
      rule,
      metrics
    };

    this.alertHistory.push(alert);

    // Log alert
    const prefix = rule.severity === 'critical' ? '🚨 CRITICAL' : '⚠️ WARNING';
    console.log(`${prefix}: ${rule.message}`);
    console.log(`  Time: ${new Date(alert.timestamp).toISOString()}`);
    console.log(`  Metrics: JSON.stringify(metrics, null, 2)}`);

    // In production, this would send notifications
    this.sendAlertNotification(alert);
  }

  /**
   * Send alert notification
   */
  private sendAlertNotification(alert: {
    timestamp: number;
    rule: AlertRule;
    metrics: PerformanceMetrics;
  }): void {
    // Mock notification - in production, integrate with Slack, email, etc.
    console.log(`📧 Alert notification sent for: ${alert.rule.name}`);
  }

  /**
   * Clean up old metrics
   */
  private cleanupOldMetrics(): void {
    const cutoffTime = Date.now() - (this.metricsRetentionHours * 60 * 60 * 1000);
    this.metrics = this.metrics.filter(metric => metric.timestamp > cutoffTime);
    this.alertHistory = this.alertHistory.filter(alert => alert.timestamp > cutoffTime);
  }

  /**
   * Get current metrics summary
   */
  getCurrentMetrics(): PerformanceMetrics | null {
    return this.metrics.length > 0 ? this.metrics[this.metrics.length - 1] : null;
  }

  /**
   * Get metrics history
   */
  getMetricsHistory(hours: number = 1): PerformanceMetrics[] {
    const cutoffTime = Date.now() - (hours * 60 * 60 * 1000);
    return this.metrics.filter(metric => metric.timestamp > cutoffTime);
  }

  /**
   * Get alerts summary
   */
  getAlertsSummary(): {
    total: number;
    critical: number;
    warning: number;
    recent: Array<{
      timestamp: number;
      rule: AlertRule;
    }>;
  } {
    const recent = this.alertHistory.slice(-10).map(alert => ({
      timestamp: alert.timestamp,
      rule: alert.rule
    }));

    return {
      total: this.alertHistory.length,
      critical: this.alertHistory.filter(alert => alert.rule.severity === 'critical').length,
      warning: this.alertHistory.filter(alert => alert.rule.severity === 'warning').length,
      recent
    };
  }

  /**
   * Generate performance report
   */
  generateReport(hours: number = 24): {
    summary: PerformanceMetrics;
    trends: {
      responseTimeTrend: 'improving' | 'stable' | 'degrading';
      errorRateTrend: 'improving' | 'stable' | 'degrading';
      throughputTrend: 'improving' | 'stable' | 'degrading';
    };
    alerts: any;
    recommendations: string[];
  } {
    const metrics = this.getMetricsHistory(hours);
    if (metrics.length === 0) {
      throw new Error('No metrics available for the specified time period');
    }

    const latestMetrics = metrics[metrics.length - 1];
    const summary = this.calculateSummary(metrics);
    const trends = this.calculateTrends(metrics);
    const alerts = this.getAlertsSummary();
    const recommendations = this.generateRecommendations(summary, trends);

    return {
      summary: latestMetrics,
      trends,
      alerts,
      recommendations
    };
  }

  /**
   * Calculate metrics summary
   */
  private calculateSummary(metrics: PerformanceMetrics[]): PerformanceMetrics {
    const average = this.calculateAverage(metrics);

    return {
      timestamp: Date.now(),
      responseTimes: {
        average: average.responseTimes.average,
        p95: average.responseTimes.p95,
        p99: average.responseTimes.p99,
        min: Math.min(...metrics.map(m => m.responseTimes.min)),
        max: Math.max(...metrics.map(m => m.responseTimes.max))
      },
      throughput: {
        requestsPerSecond: average.throughput.requestsPerSecond,
        totalRequests: metrics.reduce((sum, m) => sum + m.throughput.totalRequests, 0)
      },
      errorRates: {
        totalErrors: metrics.reduce((sum, m) => sum + m.errorRates.totalErrors, 0),
        errorRate: average.errorRates.errorRate
      },
      memoryUsage: average.memoryUsage,
      systemLoad: average.systemLoad
    };
  }

  /**
   * Calculate average metrics
   */
  private calculateAverage(metrics: PerformanceMetrics[]): PerformanceMetrics {
    const count = metrics.length;

    return {
      timestamp: 0,
      responseTimes: {
        average: metrics.reduce((sum, m) => sum + m.responseTimes.average, 0) / count,
        p95: metrics.reduce((sum, m) => sum + m.responseTimes.p95, 0) / count,
        p99: metrics.reduce((sum, m) => sum + m.responseTimes.p99, 0) / count,
        min: 0,
        max: 0
      },
      throughput: {
        requestsPerSecond: metrics.reduce((sum, m) => sum + m.throughput.requestsPerSecond, 0) / count,
        totalRequests: 0
      },
      errorRates: {
        totalErrors: 0,
        errorRate: metrics.reduce((sum, m) => sum + m.errorRates.errorRate, 0) / count
      },
      memoryUsage: {
        used: metrics.reduce((sum, m) => sum + m.memoryUsage.used, 0) / count,
        total: 0,
        percentage: metrics.reduce((sum, m) => sum + m.memoryUsage.percentage, 0) / count
      },
      systemLoad: {
        cpu: metrics.reduce((sum, m) => sum + m.systemLoad.cpu, 0) / count,
        memory: metrics.reduce((sum, m) => sum + m.systemLoad.memory, 0) / count
      }
    };
  }

  /**
   * Calculate trends
   */
  private calculateTrends(metrics: PerformanceMetrics[]): {
    responseTimeTrend: 'improving' | 'stable' | 'degrading';
    errorRateTrend: 'improving' | 'stable' | 'degrading';
    throughputTrend: 'improving' | 'stable' | 'degrading';
  } {
    if (metrics.length < 10) {
      return {
        responseTimeTrend: 'stable',
        errorRateTrend: 'stable',
        throughputTrend: 'stable'
      };
    }

    const half = Math.floor(metrics.length / 2);
    const firstHalf = metrics.slice(0, half);
    const secondHalf = metrics.slice(half);

    const firstHalfAvg = this.calculateAverage(firstHalf);
    const secondHalfAvg = this.calculateAverage(secondHalf);

    const responseTimeChange = ((secondHalfAvg.responseTimes.average - firstHalfAvg.responseTimes.average) / firstHalfAvg.responseTimes.average) * 100;
    const errorRateChange = ((secondHalfAvg.errorRates.errorRate - firstHalfAvg.errorRates.errorRate) / firstHalfAvg.errorRates.errorRate) * 100;
    const throughputChange = ((secondHalfAvg.throughput.requestsPerSecond - firstHalfAvg.throughput.requestsPerSecond) / firstHalfAvg.throughput.requestsPerSecond) * 100;

    return {
      responseTimeTrend: responseTimeChange < -5 ? 'improving' : responseTimeChange > 5 ? 'degrading' : 'stable',
      errorRateTrend: errorRateChange < -5 ? 'improving' : errorRateChange > 5 ? 'degrading' : 'stable',
      throughputTrend: throughputChange > 5 ? 'improving' : throughputChange < -5 ? 'degrading' : 'stable'
    };
  }

  /**
   * Generate recommendations
   */
  private generateRecommendations(summary: PerformanceMetrics, trends: any): string[] {
    const recommendations: string[] = [];

    // Response time recommendations
    if (summary.responseTimes.p95 > 100) {
      recommendations.push('Consider implementing caching strategies to reduce response times');
    }
    if (trends.responseTimeTrend === 'degrading') {
      recommendations.push('Response times are trending upwards - investigate recent changes');
    }

    // Error rate recommendations
    if (summary.errorRates.errorRate > 2) {
      recommendations.push('High error rate detected - investigate error logs and implement fixes');
    }
    if (trends.errorRateTrend === 'degrading') {
      recommendations.push('Error rates are increasing - review recent deployments');
    }

    // Memory recommendations
    if (summary.memoryUsage.percentage > 80) {
      recommendations.push('High memory usage - consider optimization or scaling');
    }

    // Throughput recommendations
    if (trends.throughputTrend === 'degrading') {
      recommendations.push('Throughput is decreasing - check for bottlenecks');
    }

    // General recommendations
    if (recommendations.length === 0) {
      recommendations.push('Performance is within acceptable parameters');
      recommendations.push('Continue monitoring for any changes');
    }

    return recommendations;
  }

  /**
   * Print dashboard summary
   */
  printDashboard(): void {
    const currentMetrics = this.getCurrentMetrics();
    const alerts = this.getAlertsSummary();

    if (!currentMetrics) {
      console.log('No metrics available yet');
      return;
    }

    console.log('='.repeat(60));
    console.log('📊 SUPERINSTANCE.AI PERFORMANCE DASHBOARD');
    console.log('='.repeat(60));
    console.log(`Last Updated: ${new Date(currentMetrics.timestamp).toISOString()}`);
    console.log('');

    // Response Times
    console.log('🚀 Response Times:');
    console.log(`  Average: ${currentMetrics.responseTimes.average.toFixed(2)}ms`);
    console.log(`  P95: ${currentMetrics.responseTimes.p95.toFixed(2)}ms`);
    console.log(`  P99: ${currentMetrics.responseTimes.p99.toFixed(2)}ms`);
    console.log(`  Min: ${currentMetrics.responseTimes.min.toFixed(2)}ms`);
    console.log(`  Max: ${currentMetrics.responseTimes.max.toFixed(2)}ms`);
    console.log('');

    // Throughput
    console.log('⚡ Throughput:');
    console.log(`  Requests/Second: ${currentMetrics.throughput.requestsPerSecond.toFixed(2)}`);
    console.log(`  Total Requests: ${currentMetrics.throughput.totalRequests.toLocaleString()}`);
    console.log('');

    // Error Rates
    console.log('❌ Error Rates:');
    console.log(`  Error Rate: ${currentMetrics.errorRates.errorRate.toFixed(2)}%`);
    console.log(`  Total Errors: ${currentMetrics.errorRates.totalErrors}`);
    console.log('');

    // Memory Usage
    console.log('💾 Memory Usage:');
    console.log(`  Used: ${(currentMetrics.memoryUsage.used / 1024 / 1024).toFixed(2)}MB`);
    console.log(`  Percentage: ${currentMetrics.memoryUsage.percentage.toFixed(2)}%`);
    console.log('');

    // Alerts
    console.log('🚨 Alerts Summary:');
    console.log(`  Total Alerts: ${alerts.total}`);
    console.log(`  Critical: ${alerts.critical}`);
    console.log(`  Warning: ${alerts.warning}`);
    if (alerts.recent.length > 0) {
      console.log('  Recent Alerts:');
      alerts.recent.slice(0, 3).forEach(alert => {
        const time = new Date(alert.timestamp).toLocaleTimeString();
        console.log(`    ${time} - ${alert.rule.name} (${alert.rule.severity})`);
      });
    }
    console.log('');

    // Recommendations
    const report = this.generateReport(1);
    console.log('💡 Recommendations:');
    report.recommendations.forEach(rec => {
      console.log(`  • ${rec}`);
    });

    console.log('='.repeat(60));
  }
}

/**
 * Initialize dashboard
 */
if (require.main === module) {
  const dashboard = new PerformanceDashboard();

  // Print dashboard every minute
  setInterval(() => {
    console.log('\n');
    dashboard.printDashboard();
  }, 60000);

  console.log('🚀 Performance dashboard started. Press Ctrl+C to stop.');

  // Handle graceful shutdown
  process.on('SIGINT', () => {
    console.log('\n👋 Stopping performance dashboard...');
    process.exit(0);
  });
}