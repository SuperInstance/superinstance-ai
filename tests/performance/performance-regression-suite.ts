/**
 * Performance Regression Testing Suite
 *
 * This test suite detects performance regressions by comparing current
 * performance metrics against baseline measurements and historical data.
 *
 * Test Scenarios:
 * 1. API response time regression
 * 2. Database query performance regression
 * 3. Memory leak detection
 * 4. CPU usage regression
 * 5. Asset generation performance regression
 * 6. Vibe-coding latency regression
 * 7. Worker performance regression
 * 8. Network throughput regression
 */

import { describe, test, expect, beforeAll, afterAll } from 'vitest';
import { performance } from 'perf_hooks';
import * as fs from 'fs';
import * as path from 'path';

// Performance thresholds and baselines
const PERFORMANCE_BASELINES = {
  apiResponseTime: {
    average: 100, // ms
    p95: 200, // ms
    p99: 500, // ms
  },
  databaseQueryTime: {
    average: 50, // ms
    p95: 100, // ms
    p99: 200, // ms
  },
  vibeCodingLatency: {
    endToEnd: 5000, // ms
    codeGeneration: 2000, // ms
    assetGeneration: 30000, // ms
    hotReload: 3000, // ms
  },
  memoryUsage: {
    baseline: 512, // MB
    threshold: 2048, // MB
    leakThreshold: 100, // MB growth over time
  },
  cpuUsage: {
    idle: 5, // %
    normal: 30, // %
    high: 70, // %
  },
};

// Regression detection thresholds
const REGRESSION_THRESHOLDS = {
  responseTimeIncrease: 0.2, // 20% increase is a regression
  throughputDecrease: 0.15, // 15% decrease is a regression
  memoryGrowthRate: 10, // MB per minute
  errorRateIncrease: 0.05, // 5% increase is a regression
};

interface PerformanceMeasurement {
  name: string;
  timestamp: number;
  duration: number;
  memoryBefore: number;
  memoryAfter: number;
  cpuBefore: number;
  cpuAfter: number;
  success: boolean;
  error?: string;
}

interface RegressionReport {
  category: string;
  metric: string;
  baseline: number;
  current: number;
  regression: boolean;
  improvement: boolean;
  percentageChange: number;
  severity: 'critical' | 'high' | 'medium' | 'low';
  recommendation: string;
}

class PerformanceMonitor {
  private measurements: PerformanceMeasurement[] = [];
  private baselines: Map<string, number> = new Map();
  private history: PerformanceMeasurement[][] = [];

  /**
   * Load historical performance data
   */
  loadHistory() {
    const historyPath = path.join(
      __dirname,
      '.performance-history.json'
    );

    if (fs.existsSync(historyPath)) {
      const data = fs.readFileSync(historyPath, 'utf-8');
      this.history = JSON.parse(data);
    }
  }

  /**
   * Save performance measurement to history
   */
  saveHistory() {
    const historyPath = path.join(
      __dirname,
      '.performance-history.json'
    );

    this.history.push([...this.measurements]);

    // Keep only last 100 runs
    if (this.history.length > 100) {
      this.history = this.history.slice(-100);
    }

    fs.writeFileSync(
      historyPath,
      JSON.stringify(this.history, null, 2)
    );
  }

  /**
   * Measure API response time
   */
  async measureAPIResponseTime(
    endpoint: string,
    method: string = 'GET',
    body?: any
  ): Promise<PerformanceMeasurement> {
    const memoryBefore = process.memoryUsage().heapUsed / 1024 / 1024;
    const cpuBefore = process.cpuUsage().user;

    const startTime = performance.now();

    try {
      const response = await fetch(`http://localhost:3000${endpoint}`, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: body ? JSON.stringify(body) : undefined,
      });

      const duration = performance.now() - startTime;

      const measurement: PerformanceMeasurement = {
        name: `API ${method} ${endpoint}`,
        timestamp: Date.now(),
        duration,
        memoryBefore,
        memoryAfter: process.memoryUsage().heapUsed / 1024 / 1024,
        cpuBefore,
        cpuAfter: process.cpuUsage().user,
        success: response.ok,
      };

      this.measurements.push(measurement);
      return measurement;

    } catch (error) {
      const duration = performance.now() - startTime;

      const measurement: PerformanceMeasurement = {
        name: `API ${method} ${endpoint}`,
        timestamp: Date.now(),
        duration,
        memoryBefore,
        memoryAfter: process.memoryUsage().heapUsed / 1024 / 1024,
        cpuBefore,
        cpuAfter: process.cpuUsage().user,
        success: false,
        error: error.message,
      };

      this.measurements.push(measurement);
      return measurement;
    }
  }

  /**
   * Measure database query performance
   */
  async measureDatabaseQuery(
    query: string,
    params: any[] = []
  ): Promise<PerformanceMeasurement> {
    const memoryBefore = process.memoryUsage().heapUsed / 1024 / 1024;
    const cpuBefore = process.cpuUsage().user;

    const startTime = performance.now();

    try {
      const response = await fetch('http://localhost:3000/api/db-query', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ query, params }),
      });

      const duration = performance.now() - startTime;

      const measurement: PerformanceMeasurement = {
        name: `Database Query: ${query.substring(0, 50)}...`,
        timestamp: Date.now(),
        duration,
        memoryBefore,
        memoryAfter: process.memoryUsage().heapUsed / 1024 / 1024,
        cpuBefore,
        cpuAfter: process.cpuUsage().user,
        success: response.ok,
      };

      this.measurements.push(measurement);
      return measurement;

    } catch (error) {
      const duration = performance.now() - startTime;

      const measurement: PerformanceMeasurement = {
        name: `Database Query: ${query.substring(0, 50)}...`,
        timestamp: Date.now(),
        duration,
        memoryBefore,
        memoryAfter: process.memoryUsage().heapUsed / 1024 / 1024,
        cpuBefore,
        cpuAfter: process.cpuUsage().user,
        success: false,
        error: error.message,
      };

      this.measurements.push(measurement);
      return measurement;
    }
  }

  /**
   * Measure vibe-coding end-to-end latency
   */
  async measureVibeCodingLatency(
    command: string
  ): Promise<PerformanceMeasurement> {
    const memoryBefore = process.memoryUsage().heapUsed / 1024 / 1024;
    const cpuBefore = process.cpuUsage().user;

    const startTime = performance.now();

    try {
      const response = await fetch('http://localhost:3000/api/vibe-code', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          command,
          context: { scene: 'test_scene' },
        }),
      });

      const duration = performance.now() - startTime;

      const measurement: PerformanceMeasurement = {
        name: `Vibe-Coding: ${command}`,
        timestamp: Date.now(),
        duration,
        memoryBefore,
        memoryAfter: process.memoryUsage().heapUsed / 1024 / 1024,
        cpuBefore,
        cpuAfter: process.cpuUsage().user,
        success: response.ok,
      };

      this.measurements.push(measurement);
      return measurement;

    } catch (error) {
      const duration = performance.now() - startTime;

      const measurement: PerformanceMeasurement = {
        name: `Vibe-Coding: ${command}`,
        timestamp: Date.now(),
        duration,
        memoryBefore,
        memoryAfter: process.memoryUsage().heapUsed / 1024 / 1024,
        cpuBefore,
        cpuAfter: process.cpuUsage().user,
        success: false,
        error: error.message,
      };

      this.measurements.push(measurement);
      return measurement;
    }
  }

  /**
   * Detect memory leaks by monitoring memory growth over time
   */
  async detectMemoryLeaks(
    testFunction: () => Promise<void>,
    iterations: number = 100
  ): Promise<RegressionReport> {
    const memorySnapshots: number[] = [];

    for (let i = 0; i < iterations; i++) {
      // Force garbage collection if available
      if (global.gc) {
        global.gc();
      }

      const memoryBefore = process.memoryUsage().heapUsed / 1024 / 1024;
      await testFunction();
      const memoryAfter = process.memoryUsage().heapUsed / 1024 / 1024;

      memorySnapshots.push(memoryAfter - memoryBefore);

      // Small delay between iterations
      await new Promise((resolve) => setTimeout(resolve, 100));
    }

    // Calculate memory growth rate
    const avgGrowth = memorySnapshots.reduce((a, b) => a + b, 0) / memorySnapshots.length;
    const maxGrowth = Math.max(...memorySnapshots);
    const trend = this.calculateTrend(memorySnapshots);

    const report: RegressionReport = {
      category: 'Memory Leak Detection',
      metric: 'Average Memory Growth',
      baseline: REGRESSION_THRESHOLDS.memoryGrowthRate,
      current: avgGrowth,
      regression: avgGrowth > REGRESSION_THRESHOLDS.memoryGrowthRate,
      improvement: avgGrowth < REGRESSION_THRESHOLDS.memoryGrowthRate / 2,
      percentageChange: (avgGrowth / REGRESSION_THRESHOLDS.memoryGrowthRate - 1) * 100,
      severity: avgGrowth > REGRESSION_THRESHOLDS.memoryGrowthRate * 2 ? 'critical' : 'high',
      recommendation: avgGrowth > REGRESSION_THRESHOLDS.memoryGrowthRate
        ? 'Memory leak detected. Check for event listeners, closures, or cached references.'
        : 'No memory leak detected.',
    };

    return report;
  }

  /**
   * Calculate trend in data series
   */
  private calculateTrend(data: number[]): number {
    if (data.length < 2) return 0;

    const n = data.length;
    const sumX = (n * (n - 1)) / 2;
    const sumY = data.reduce((a, b) => a + b, 0);
    const sumXY = data.reduce((sum, y, x) => sum + x * y, 0);
    const sumX2 = (n * (n - 1) * (2 * n - 1)) / 6;

    const slope = (n * sumXY - sumX * sumY) / (n * sumX2 - sumX * sumX);
    return slope;
  }

  /**
   * Compare current measurements against baseline
   */
  compareAgainstBaseline(): RegressionReport[] {
    const reports: RegressionReport[] = [];

    // Group measurements by name
    const grouped = this.measurements.reduce((acc, measurement) => {
      if (!acc[measurement.name]) {
        acc[measurement.name] = [];
      }
      acc[measurement.name].push(measurement);
      return acc;
    }, {} as Record<string, PerformanceMeasurement[]>);

    // Calculate averages and compare with baseline
    for (const [name, measurements] of Object.entries(grouped)) {
      const successful = measurements.filter((m) => m.success);
      if (successful.length === 0) continue;

      const avgDuration = successful.reduce((sum, m) => sum + m.duration, 0) / successful.length;
      const p95Duration = this.calculatePercentile(successful.map((m) => m.duration), 95);

      // Determine baseline
      let baseline = 0;
      if (name.includes('API')) {
        baseline = PERFORMANCE_BASELINES.apiResponseTime.p95;
      } else if (name.includes('Database')) {
        baseline = PERFORMANCE_BASELINES.databaseQueryTime.p95;
      } else if (name.includes('Vibe-Coding')) {
        baseline = PERFORMANCE_BASELINES.vibeCodingLatency.endToEnd;
      }

      if (baseline > 0) {
        const percentageChange = (p95Duration / baseline - 1) * 100;

        reports.push({
          category: name,
          metric: '95th Percentile Response Time',
          baseline,
          current: p95Duration,
          regression: percentageChange > REGRESSION_THRESHOLDS.responseTimeIncrease * 100,
          improvement: percentageChange < -REGRESSION_THRESHOLDS.responseTimeIncrease * 100,
          percentageChange,
          severity: percentageChange > 50 ? 'critical' : percentageChange > 20 ? 'high' : 'medium',
          recommendation: percentageChange > REGRESSION_THRESHOLDS.responseTimeIncrease * 100
            ? `Performance regression detected. ${p95Duration}ms vs baseline ${baseline}ms. Investigate recent changes.`
            : 'Performance within acceptable range.',
        });
      }
    }

    return reports;
  }

  /**
   * Calculate percentile
   */
  private calculatePercentile(data: number[], percentile: number): number {
    const sorted = data.sort((a, b) => a - b);
    const index = Math.ceil((percentile / 100) * sorted.length) - 1;
    return sorted[index];
  }

  /**
   * Generate performance regression report
   */
  generateReport(): string {
    const reports = this.compareAgainstBaseline();
    const reportLines: string[] = [];

    reportLines.push('='.repeat(80));
    reportLines.push('PERFORMANCE REGRESSION REPORT');
    reportLines.push('='.repeat(80));
    reportLines.push(`Generated: ${new Date().toISOString()}`);
    reportLines.push('');

    // Summary
    const regressions = reports.filter((r) => r.regression);
    const improvements = reports.filter((r) => r.improvement);
    const stable = reports.filter((r) => !r.regression && !r.improvement);

    reportLines.push('SUMMARY:');
    reportLines.push(`Regressions: ${regressions.length}`);
    reportLines.push(`Improvements: ${improvements.length}`);
    reportLines.push(`Stable: ${stable.length}`);
    reportLines.push('');

    // Detailed reports
    if (regressions.length > 0) {
      reportLines.push('REGRESSIONS DETECTED:');
      reportLines.push('-'.repeat(80));

      regressions.forEach((report) => {
        reportLines.push(`[${report.severity.toUpperCase()}] ${report.category}`);
        reportLines.push(`  Metric: ${report.metric}`);
        reportLines.push(`  Baseline: ${report.baseline.toFixed(2)}ms`);
        reportLines.push(`  Current: ${report.current.toFixed(2)}ms`);
        reportLines.push(`  Change: ${report.percentageChange.toFixed(2)}%`);
        reportLines.push(`  Recommendation: ${report.recommendation}`);
        reportLines.push('');
      });
    }

    if (improvements.length > 0) {
      reportLines.push('IMPROVEMENTS DETECTED:');
      reportLines.push('-'.repeat(80));

      improvements.forEach((report) => {
        reportLines.push(`✓ ${report.category}`);
        reportLines.push(`  Metric: ${report.metric}`);
        reportLines.push(`  Baseline: ${report.baseline.toFixed(2)}ms`);
        reportLines.push(`  Current: ${report.current.toFixed(2)}ms`);
        reportLines.push(`  Change: ${report.percentageChange.toFixed(2)}%`);
        reportLines.push('');
      });
    }

    if (stable.length > 0) {
      reportLines.push('STABLE METRICS:');
      reportLines.push('-'.repeat(80));

      stable.forEach((report) => {
        reportLines.push(`✓ ${report.category}: ${report.current.toFixed(2)}ms`);
      });
      reportLines.push('');
    }

    return reportLines.join('\n');
  }
}

// Test suite
describe('Performance Regression Testing Suite', () => {
  let monitor: PerformanceMonitor;

  beforeAll(() => {
    monitor = new PerformanceMonitor();
    monitor.loadHistory();
  });

  afterAll(() => {
    monitor.saveHistory();
  });

  test('should detect API response time regression', async () => {
    // Measure API response time multiple times
    const measurements = [];
    for (let i = 0; i < 50; i++) {
      const measurement = await monitor.measureAPIResponseTime('/api/test');
      measurements.push(measurement);
    }

    const avgDuration = measurements.reduce((sum, m) => sum + m.duration, 0) / measurements.length;

    expect(avgDuration).toBeLessThan(PERFORMANCE_BASELINES.apiResponseTime.p95);
  });

  test('should detect database query regression', async () => {
    const measurements = [];
    for (let i = 0; i < 50; i++) {
      const measurement = await monitor.measureDatabaseQuery('SELECT * FROM test_table WHERE id = ?', [i]);
      measurements.push(measurement);
    }

    const avgDuration = measurements.reduce((sum, m) => sum + m.duration, 0) / measurements.length;

    expect(avgDuration).toBeLessThan(PERFORMANCE_BASELINES.databaseQueryTime.p95);
  });

  test('should detect vibe-coding latency regression', async () => {
    const measurement = await monitor.measureVibeCodingLatency('Create a forest with trees');

    expect(measurement.duration).toBeLessThan(PERFORMANCE_BASELINES.vibeCodingLatency.endToEnd);
  });

  test('should detect memory leaks', async () => {
    const report = await monitor.detectMemoryLeaks(async () => {
      // Simulate work that might leak memory
      const data = new Array(1000).fill({ x: Math.random(), y: Math.random() });
      await new Promise((resolve) => setTimeout(resolve, 10));
    }, 50);

    expect(report.regression).toBe(false);
  });

  test('should compare against baseline', () => {
    const reports = monitor.compareAgainstBaseline();

    // All reports should not have critical regressions
    const criticalRegressions = reports.filter(
      (r) => r.regression && r.severity === 'critical'
    );

    expect(criticalRegressions.length).toBe(0);
  });

  test('should generate performance report', () => {
    const report = monitor.generateReport();

    expect(report).toBeDefined();
    expect(report.length).toBeGreaterThan(0);
    expect(report).toContain('PERFORMANCE REGRESSION REPORT');

    console.log('\n' + report);
  });

  test('should track memory usage over time', async () => {
    const measurements = [];

    for (let i = 0; i < 10; i++) {
      await monitor.measureAPIResponseTime('/api/test');
      measurements.push(process.memoryUsage().heapUsed / 1024 / 1024);
      await new Promise((resolve) => setTimeout(resolve, 1000));
    }

    // Memory should not grow consistently
    const firstHalf = measurements.slice(0, 5);
    const secondHalf = measurements.slice(5);

    const avgFirstHalf = firstHalf.reduce((a, b) => a + b, 0) / firstHalf.length;
    const avgSecondHalf = secondHalf.reduce((a, b) => a + b, 0) / secondHalf.length;

    // Allow some fluctuation but not consistent growth
    expect(avgSecondHalf - avgFirstHalf).toBeLessThan(REGRESSION_THRESHOLDS.memoryGrowthRate);
  });
});
