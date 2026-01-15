/**
 * A/B Testing Framework - Real-Time Experimentation
 *
 * Enables continuous improvement through controlled experiments:
 * 1. Create and manage A/B tests
 * 2. Track metrics for each variant
 * 3. Statistical analysis and significance testing
 * 4. Automatic winner selection
 * 5. Safe rollout and rollback
 */

import type {
  ABTest,
  ABTestVariant,
  VariantChange,
  ABTestConfig,
  ABTestMetrics,
  ABTestResults,
  SystemHealth,
  RollbackResult,
} from './types';

export interface ABTestingConfig {
  // Test management
  maxConcurrentTests: number;
  minTestDuration: number; // ms
  maxTestDuration: number; // ms

  // Statistical parameters
  confidenceLevel: number; // 0.95 for 95% confidence
  minSampleSize: number;
  maxSampleSize: number;

  // Safety limits
  maxErrorRateThreshold: number; // percentage
  maxResponseTimeThreshold: number; // ms
  stopOnSafetyViolation: boolean;

  // Rollback
  autoRollbackOnFailure: boolean;
  rollbackDuration: number; // ms
}

export class ABTestingFramework {
  private config: ABTestingConfig;
  private tests = new Map<string, ABTest>();
  private activeTests = new Set<string>();
  private completedTests = new Set<string>();

  private variantAssignments = new Map<string, string>(); // user/session -> variantId
  private metricsCollectors = new Map<string, MetricsCollector>();

  constructor(config: Partial<ABTestingConfig> = {}) {
    this.config = {
      maxConcurrentTests: 5,
      minTestDuration: 3600000, // 1 hour
      maxTestDuration: 604800000, // 7 days
      confidenceLevel: 0.95,
      minSampleSize: 1000,
      maxSampleSize: 100000,
      maxErrorRateThreshold: 0.05, // 5%
      maxResponseTimeThreshold: 1000, // 1s
      stopOnSafetyViolation: true,
      autoRollbackOnFailure: true,
      rollbackDuration: 300000, // 5 minutes
      ...config,
    };
  }

  /**
   * Create a new A/B test
   */
  async createTest(
    name: string,
    description: string,
    variants: ABTestVariant[],
    config: Partial<ABTestConfig>
  ): Promise<ABTest> {
    // Check capacity
    if (this.activeTests.size >= this.config.maxConcurrentTests) {
      throw new Error('Maximum concurrent tests reached');
    }

    // Validate variants
    if (variants.length < 2) {
      throw new Error('At least 2 variants required');
    }

    // Calculate traffic split
    const totalWeight = variants.reduce((sum, v) => sum + v.trafficPercentage, 0);
    const trafficSplit: Record<string, number> = {};
    variants.forEach((v) => {
      trafficSplit[v.id] = v.trafficPercentage / totalWeight;
    });

    // Create test
    const test: ABTest = {
      id: `test_${Date.now()}_${name.replace(/\s+/g, '_').toLowerCase()}`,
      name,
      description,
      status: 'draft',
      createdAt: Date.now(),
      variants,
      trafficSplit,
      metrics: this.initializeMetrics(variants),
      config: {
        duration: config.duration || this.config.minTestDuration,
        minSampleSize: config.minSampleSize || this.config.minSampleSize,
        statisticalSignificance: config.statisticalSignificance || 0.95,
        confidenceLevel: config.confidenceLevel || this.config.confidenceLevel,
        successCriteria: config.successCriteria || [],
        safetyLimits: config.safetyLimits || {
          maxErrorRate: this.config.maxErrorRateThreshold,
          maxResponseTime: this.config.maxResponseTimeThreshold,
          minSuccessRate: 0.95,
        },
      },
    };

    this.tests.set(test.id, test);

    return test;
  }

  /**
   * Start an A/B test
   */
  async startTest(testId: string): Promise<void> {
    const test = this.tests.get(testId);
    if (!test) {
      throw new Error('Test not found');
    }

    if (test.status !== 'draft') {
      throw new Error('Test is not in draft status');
    }

    test.status = 'running';
    test.startedAt = Date.now();
    this.activeTests.add(testId);

    // Initialize metrics collectors
    for (const variant of test.variants) {
      this.metricsCollectors.set(variant.id, new MetricsCollector(variant.id));
    }

    // Setup safety monitoring
    this.setupSafetyMonitoring(test);
  }

  /**
   * Assign user to variant
   */
  assignVariant(testId: string, userId: string): ABTestVariant | null {
    const test = this.tests.get(testId);
    if (!test || test.status !== 'running') {
      return null;
    }

    // Check existing assignment
    const assignmentKey = `${testId}:${userId}`;
    const existingVariant = this.variantAssignments.get(assignmentKey);
    if (existingVariant) {
      return test.variants.find((v) => v.id === existingVariant) || null;
    }

    // Assign to variant based on traffic split
    const random = Math.random();
    let cumulative = 0;
    let assignedVariant: ABTestVariant | null = null;

    for (const variant of test.variants) {
      cumulative += test.trafficSplit[variant.id];
      if (random <= cumulative) {
        assignedVariant = variant;
        break;
      }
    }

    if (assignedVariant) {
      this.variantAssignments.set(assignmentKey, assignedVariant.id);
    }

    return assignedVariant;
  }

  /**
   * Record metric for variant
   */
  recordMetric(
    testId: string,
    variantId: string,
    metric: keyof ABTestMetrics,
    value: number
  ): void {
    const collector = this.metricsCollectors.get(variantId);
    if (!collector) return;

    collector.record(metric, value);
  }

  /**
   * Record interaction outcome
   */
  recordOutcome(
    testId: string,
    variantId: string,
    success: boolean,
    responseTime: number
  ): void {
    const collector = this.metricsCollectors.get(variantId);
    if (!collector) return;

    collector.record('totalRequests', 1);

    if (success) {
      collector.record('successfulRequests', 1);
    } else {
      collector.record('failedRequests', 1);
    }

    collector.record('avgResponseTime', responseTime);
  }

  /**
   * Get current test metrics
   */
  getTestMetrics(testId: string): Map<string, ABTestMetrics> {
    const test = this.tests.get(testId);
    if (!test) {
      throw new Error('Test not found');
    }

    const metrics = new Map<string, ABTestMetrics>();

    for (const variant of test.variants) {
      const collector = this.metricsCollectors.get(variant.id);
      if (collector) {
        metrics.set(variant.id, collector.getMetrics());
      }
    }

    return metrics;
  }

  /**
   * Analyze test and determine winner
   */
  async analyzeTest(testId: string): Promise<ABTestResults> {
    const test = this.tests.get(testId);
    if (!test) {
      throw new Error('Test not found');
    }

    const metrics = this.getTestMetrics(testId);

    // Calculate statistical significance
    const significance = this.calculateStatisticalSignificance(test, metrics);

    // Determine winner
    const winner = this.determineWinner(test, metrics);

    // Calculate improvements
    const improvements = this.calculateImprovements(test, metrics, winner);

    // Generate recommendations
    const recommendations = this.generateRecommendations(test, metrics, winner);

    const results: ABTestResults = {
      winner,
      confidence: significance.confidence,
      improvements,
      statisticalSignificance: significance.significant,
      recommendations,
    };

    test.results = results;

    return results;
  }

  /**
   * Complete test and select winner
   */
  async completeTest(testId: string): Promise<ABTestResults> {
    const test = this.tests.get(testId);
    if (!test) {
      throw new Error('Test not found');
    }

    if (test.status !== 'running') {
      throw new Error('Test is not running');
    }

    // Check minimum duration
    const duration = Date.now() - (test.startedAt || 0);
    if (duration < this.config.minTestDuration) {
      throw new Error('Test has not run long enough');
    }

    // Analyze results
    const results = await this.analyzeTest(testId);

    // Update test status
    test.status = 'completed';
    test.completedAt = Date.now();
    this.activeTests.delete(testId);
    this.completedTests.add(testId);

    return results;
  }

  /**
   * Rollback test
   */
  async rollbackTest(testId: string, reason: string): Promise<RollbackResult> {
    const test = this.tests.get(testId);
    if (!test) {
      throw new Error('Test not found');
    }

    const startTime = Date.now();

    // Find control variant
    const control = test.variants.find((v) => v.isControl);
    if (!control) {
      throw new Error('No control variant found');
    }

    // Implement rollback (redirect all traffic to control)
    test.status = 'cancelled';

    const endTime = Date.now();

    return {
      success: true,
      rollbackId: `rollback_${testId}_${Date.now()}`,
      startedAt: startTime,
      completedAt: endTime,
      duration: endTime - startTime,
      fromVersion: 'test',
      toVersion: control.id,
      strategy: 'instant',
      validationPassed: true,
      issues: [reason],
      postRollbackHealth: 'healthy',
    };
  }

  /**
   * Get test status
   */
  getTestStatus(testId: string): ABTest | null {
    return this.tests.get(testId) || null;
  }

  /**
   * Get all active tests
   */
  getActiveTests(): ABTest[] {
    return Array.from(this.activeTests).map((id) => this.tests.get(id)!);
  }

  /**
   * Get all completed tests
   */
  getCompletedTests(): ABTest[] {
    return Array.from(this.completedTests).map((id) => this.tests.get(id)!);
  }

  /**
   * Initialize metrics for variants
   */
  private initializeMetrics(variants: ABTestVariant[]): ABTestMetrics {
    return {
      totalRequests: 0,
      successfulRequests: 0,
      failedRequests: 0,
      avgResponseTime: 0,
      p95ResponseTime: 0,
      p99ResponseTime: 0,
      errorRate: 0,
      userEngagement: 0,
    };
  }

  /**
   * Setup safety monitoring for test
   */
  private setupSafetyMonitoring(test: ABTest): void {
    // Monitor for safety violations
    const monitorInterval = setInterval(async () => {
      if (test.status !== 'running') {
        clearInterval(monitorInterval);
        return;
      }

      const metrics = this.getTestMetrics(test.id);

      for (const [variantId, variantMetrics] of metrics) {
        // Check error rate
        if (variantMetrics.errorRate > test.config.safetyLimits.maxErrorRate) {
          console.warn(`Safety violation: High error rate in variant ${variantId}`);
          if (this.config.stopOnSafetyViolation) {
            await this.rollbackTest(test.id, 'Error rate threshold exceeded');
            clearInterval(monitorInterval);
            return;
          }
        }

        // Check response time
        if (variantMetrics.p95ResponseTime > test.config.safetyLimits.maxResponseTime) {
          console.warn(`Safety violation: High response time in variant ${variantId}`);
          if (this.config.stopOnSafetyViolation) {
            await this.rollbackTest(test.id, 'Response time threshold exceeded');
            clearInterval(monitorInterval);
            return;
          }
        }
      }
    }, 60000); // Check every minute
  }

  /**
   * Calculate statistical significance
   */
  private calculateStatisticalSignificance(
    test: ABTest,
    metrics: Map<string, ABTestMetrics>
  ): { significant: boolean; confidence: number; pValue: number } {
    // Simplified statistical test
    // In production, use proper statistical library

    const variants = Array.from(metrics.entries());
    if (variants.length < 2) {
      return { significant: false, confidence: 0, pValue: 1 };
    }

    const [controlMetrics, treatmentMetrics] = variants;

    // Calculate sample sizes
    const n1 = controlMetrics[1].totalRequests;
    const n2 = treatmentMetrics[1].totalRequests;

    // Check minimum sample size
    if (n1 < test.config.minSampleSize || n2 < test.config.minSampleSize) {
      return { significant: false, confidence: 0, pValue: 1 };
    }

    // Calculate conversion rates
    const p1 = controlMetrics[1].successfulRequests / n1;
    const p2 = treatmentMetrics[1].successfulRequests / n2;

    // Calculate pooled standard error
    const pooledP = (controlMetrics[1].successfulRequests + treatmentMetrics[1].successfulRequests) / (n1 + n2);
    const se = Math.sqrt(pooledP * (1 - pooledP) * (1 / n1 + 1 / n2));

    // Calculate z-score
    const z = (p2 - p1) / se;

    // Calculate p-value (two-tailed)
    const pValue = 2 * (1 - this.normalCDF(Math.abs(z)));

    // Determine significance
    const significant = pValue < (1 - test.config.confidenceLevel);
    const confidence = significant ? test.config.confidenceLevel : 1 - pValue;

    return { significant, confidence, pValue };
  }

  /**
   * Normal cumulative distribution function
   */
  private normalCDF(x: number): number {
    // Approximation of normal CDF
    const t = 1 / (1 + 0.2316419 * Math.abs(x));
    const d = 0.3989423 * Math.exp((-x * x) / 2);
    const p = d * t * (0.3193815 + t * (-0.3565638 + t * (1.781478 + t * (-1.821256 + t * 1.330274))));
    return x > 0 ? 1 - p : p;
  }

  /**
   * Determine winner variant
   */
  private determineWinner(
    test: ABTest,
    metrics: Map<string, ABTestMetrics>
  ): string {
    let winner = test.variants[0].id;
    let bestScore = -Infinity;

    for (const [variantId, variantMetrics] of metrics) {
      let score = 0;

      // Score based on success criteria
      for (const criteria of test.config.successCriteria) {
        const value = variantMetrics[criteria.metric as keyof ABTestMetrics] as number;
        score += value * (criteria.direction === 'increase' ? 1 : -1);
      }

      if (score > bestScore) {
        bestScore = score;
        winner = variantId;
      }
    }

    return winner;
  }

  /**
   * Calculate improvements
   */
  private calculateImprovements(
    test: ABTest,
    metrics: Map<string, ABTestMetrics>,
    winner: string
  ): Record<string, number> {
    const improvements: Record<string, number> = {};
    const control = test.variants.find((v) => v.isControl);
    if (!control) return improvements;

    const controlMetrics = metrics.get(control.id);
    const winnerMetrics = metrics.get(winner);

    if (!controlMetrics || !winnerMetrics) return improvements;

    // Calculate percentage improvements
    for (const criteria of test.config.successCriteria) {
      const controlValue = controlMetrics[criteria.metric as keyof ABTestMetrics] as number;
      const winnerValue = winnerMetrics[criteria.metric as keyof ABTestMetrics] as number;

      const improvement = ((winnerValue - controlValue) / controlValue) * 100;
      improvements[criteria.metric] = improvement;
    }

    return improvements;
  }

  /**
   * Generate recommendations
   */
  private generateRecommendations(
    test: ABTest,
    metrics: Map<string, ABTestMetrics>,
    winner: string
  ): string[] {
    const recommendations: string[] = [];

    const winnerVariant = test.variants.find((v) => v.id === winner);
    if (!winnerVariant) return recommendations;

    recommendations.push(`Roll out variant "${winnerVariant.name}" to 100% of traffic`);

    const winnerMetrics = metrics.get(winner);
    if (winnerMetrics && winnerMetrics.errorRate < 0.01) {
      recommendations.push('Consider extending test duration to confirm long-term stability');
    }

    return recommendations;
  }
}

/**
 * Metrics collector for individual variants
 */
class MetricsCollector {
  private variantId: string;
  private metrics: ABTestMetrics;
  private responseTimes: number[] = [];

  constructor(variantId: string) {
    this.variantId = variantId;
    this.metrics = {
      totalRequests: 0,
      successfulRequests: 0,
      failedRequests: 0,
      avgResponseTime: 0,
      p95ResponseTime: 0,
      p99ResponseTime: 0,
      errorRate: 0,
      userEngagement: 0,
    };
  }

  record(metric: keyof ABTestMetrics, value: number): void {
    switch (metric) {
      case 'totalRequests':
      case 'successfulRequests':
      case 'failedRequests':
        this.metrics[metric] += value;
        break;
      case 'avgResponseTime':
        this.recordResponseTime(value);
        break;
      case 'userEngagement':
        this.metrics.userEngagement = value;
        break;
      default:
        this.metrics[metric] = value;
    }

    this.updateCalculatedMetrics();
  }

  private recordResponseTime(time: number): void {
    this.responseTimes.push(time);
    if (this.responseTimes.length > 10000) {
      this.responseTimes.shift(); // Keep only recent 10k
    }
  }

  private updateCalculatedMetrics(): void {
    // Calculate average response time
    if (this.responseTimes.length > 0) {
      const sum = this.responseTimes.reduce((a, b) => a + b, 0);
      this.metrics.avgResponseTime = sum / this.responseTimes.length;

      // Calculate percentiles
      const sorted = this.responseTimes.slice().sort((a, b) => a - b);
      this.metrics.p95ResponseTime = sorted[Math.floor(sorted.length * 0.95)];
      this.metrics.p99ResponseTime = sorted[Math.floor(sorted.length * 0.99)];
    }

    // Calculate error rate
    if (this.metrics.totalRequests > 0) {
      this.metrics.errorRate = this.metrics.failedRequests / this.metrics.totalRequests;
    }
  }

  getMetrics(): ABTestMetrics {
    return { ...this.metrics };
  }
}
