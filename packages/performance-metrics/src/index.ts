/**
 * Comprehensive Performance Metrics Framework
 *
 * Unified metrics collection and analysis across all agents for global performance optimization.
 * Features real-time aggregation, anomaly detection, and performance scoring.
 *
 * Agent Tau - Performance Integration Specialist
 * Date: 2026-01-14
 */

import { SecurityUtils } from '@superinstance/security';

/**
 * Metric types
 */
export enum MetricType {
  COUNTER = 'counter',
  GAUGE = 'gauge',
  HISTOGRAM = 'histogram',
  SUMMARY = 'summary'
}

/**
 * Metric dimension
 */
export interface MetricDimension {
  name: string;
  value: string;
}

/**
 * Performance metric
 */
export interface PerformanceMetric {
  id: string;
  name: string;
  type: MetricType;
  value: number;
  timestamp: number;
  dimensions: MetricDimension[];
  unit: string;
  tags: Record<string, string>;
}

/**
 * Performance score
 */
export interface PerformanceScore {
  agent: string;
  category: string;
  score: number;
  maxScore: number;
  breakdown: {
    latency: number;
    throughput: number;
    reliability: number;
    efficiency: number;
  };
  timestamp: number;
}

/**
 * Aggregated metrics
 */
export interface AggregatedMetrics {
  timeRange: {
    start: number;
    end: number;
  };
  agent: string;
  category: string;
  metrics: {
    [key: string]: {
      min: number;
      max: number;
      avg: number;
      p50: number;
      p95: number;
      p99: number;
      count: number;
    };
  };
  score: PerformanceScore;
}

/**
 * Performance target
 */
export interface PerformanceTarget {
  name: string;
  metric: string;
  target: number;
  warning: number;
  critical: number;
  agent: string;
  category: string;
}

/**
 * Performance metrics service
 */
export class PerformanceMetricsService {
  private metrics: PerformanceMetric[] = [];
  private scores: Map<string, PerformanceScore[]> = new Map();
  private targets: Map<string, PerformanceTarget> = new Map();
  private aggregators: Map<string, MetricAggregator> = new Map();
  private anomalyDetectors: Map<string, AnomalyDetector> = new Map();

  constructor() {
    this.initializeTargets();
    this.initializeAggregators();
    this.initializeAnomalyDetectors();
  }

  /**
   * Record a performance metric
   */
  recordMetric(metric: Omit<PerformanceMetric, 'id' | 'timestamp'>): void {
    const fullMetric: PerformanceMetric = {
      ...metric,
      id: crypto.randomUUID(),
      timestamp: Date.now()
    };

    this.metrics.push(fullMetric);

    // Update aggregators
    const aggregator = this.getAggregatorForMetric(fullMetric);
    if (aggregator) {
      aggregator.addMetric(fullMetric);
    }

    // Check for anomalies
    this.checkAnomalies(fullMetric);

    // Clean up old metrics
    this.cleanupOldMetrics();

    console.log(`[Metrics] Recorded ${fullMetric.name}: ${fullMetric.value} ${fullMetric.unit}`);
  }

  /**
   * Get aggregated metrics
   */
  getAggregatedMetrics(
    agent: string,
    category: string,
    timeRange: { start: number; end: number }
  ): AggregatedMetrics {
    const relevantMetrics = this.metrics.filter(m =>
      m.timestamp >= timeRange.start &&
      m.timestamp <= timeRange.end &&
      m.tags.agent === agent &&
      m.tags.category === category
    );

    const aggregated: { [key: string]: any[] } = {};

    // Group by metric name
    relevantMetrics.forEach(metric => {
      const key = metric.name;
      if (!aggregated[key]) {
        aggregated[key] = [];
      }
      aggregated[key].push(metric.value);
    });

    // Calculate statistics
    const metricsResult: { [key: string]: any } = {};
    Object.entries(aggregated).forEach(([name, values]) => {
      metricsResult[name] = this.calculateStatistics(values);
    });

    // Calculate performance score
    const score = this.calculatePerformanceScore(agent, category, metricsResult);

    return {
      timeRange,
      agent,
      category,
      metrics: metricsResult,
      score
    };
  }

  /**
   * Get performance scores for all agents
   */
  getAllScores(): PerformanceScore[] {
    const allScores: PerformanceScore[] = [];

    for (const [agentKey, agentScores] of this.scores) {
      allScores.push(...agentScores);
    }

    return allScores.sort((a, b) => b.score - a.score);
  }

  /**
   * Calculate performance score
   */
  calculatePerformanceScore(
    agent: string,
    category: string,
    metrics: { [key: string]: any }
  ): PerformanceScore {
    const relevantTargets = Array.from(this.targets.values())
      .filter(t => t.agent === agent && t.category === category);

    let latencyScore = 100;
    let throughputScore = 100;
    let reliabilityScore = 100;
    let efficiencyScore = 100;

    // Calculate scores based on metrics and targets
    relevantTargets.forEach(target => {
      const metricStats = metrics[target.metric];
      if (!metricStats) return;

      const currentValue = metricStats.avg;

      switch (target.metric) {
        case 'p99_latency':
        case 'avg_latency':
        case 'p95_latency':
          latencyScore = this.calculateScoreForTarget(
            currentValue,
            target.target,
            target.warning,
            target.critical,
            false // Lower is better
          );
          break;

        case 'requests_per_second':
        case 'throughput':
          throughputScore = this.calculateScoreForTarget(
            currentValue,
            target.target,
            target.warning,
            target.critical,
            true // Higher is better
          );
          break;

        case 'error_rate':
        case 'failure_rate':
          reliabilityScore = this.calculateScoreForTarget(
            currentValue,
            target.target,
            target.warning,
            target.critical,
            false // Lower is better
          );
          break;

        case 'cost_per_request':
        case 'cpu_utilization':
          efficiencyScore = this.calculateScoreForTarget(
            currentValue,
            target.target,
            target.warning,
            target.critical,
            false // Lower is better
          );
          break;
      }
    });

    const totalScore = Math.round(
      (latencyScore * 0.3 +
       throughputScore * 0.3 +
       reliabilityScore * 0.2 +
       efficiencyScore * 0.2)
    );

    const score: PerformanceScore = {
      agent,
      category,
      score: totalScore,
      maxScore: 100,
      breakdown: {
        latency: latencyScore,
        throughput: throughputScore,
        reliability: reliabilityScore,
        efficiency: efficiencyScore
      },
      timestamp: Date.now()
    };

    // Store score
    if (!this.scores.has(agent)) {
      this.scores.set(agent, []);
    }
    this.scores.get(agent)!.push(score);

    return score;
  }

  /**
   * Get performance trends
   */
  getPerformanceTrends(agent: string, category: string, timeRange: { start: number; end: number }): {
    timestamps: number[];
    scores: number[];
    metrics: { [key: string]: number[] };
  } {
    const metricsInRange = this.metrics.filter(m =>
      m.timestamp >= timeRange.start &&
      m.timestamp <= timeRange.end &&
      m.tags.agent === agent &&
      m.tags.category === category
    );

    // Group by time windows (1 hour windows)
    const timeWindows = this.groupMetricsByTimeWindow(metricsInRange, 3600000);

    const timestamps: number[] = [];
    const scores: number[] = [];
    const metrics: { [key: string]: number[] } = {};

    timeWindows.forEach((windowMetrics, index) => {
      const windowStart = timeRange.start + (index * 3600000);
      timestamps.push(windowStart);

      // Calculate score for this window
      const windowAggregated = this.aggregateMetrics(windowMetrics);
      const score = this.calculatePerformanceScore(agent, category, windowAggregated.metrics);
      scores.push(score.score);

      // Store individual metrics
      Object.keys(windowAggregated.metrics).forEach(metricName => {
        if (!metrics[metricName]) {
          metrics[metricName] = [];
        }
        metrics[metricName].push(windowAggregated.metrics[metricName].avg);
      });
    });

    return { timestamps, scores, metrics };
  }

  /**
   * Get anomaly detection results
   */
  getAnomalies(agent?: string, category?: string): {
    agent: string;
    category: string;
    metric: string;
    value: number;
    expected: number;
    severity: 'low' | 'medium' | 'high';
    timestamp: number;
  }[] {
    const anomalies: any[] = [];

    for (const [detectorKey, detector] of this.anomalyDetectors) {
      const detectorAnomalies = detector.getAnomalies();

      detectorAnomalies.forEach(anomaly => {
        if (!agent || anomaly.agent === agent) {
          if (!category || anomaly.category === category) {
            anomalies.push(anomaly);
          }
        }
      });
    }

    return anomalies.sort((a, b) => b.timestamp - a.timestamp);
  }

  /**
   * Set performance target
   */
  setTarget(target: PerformanceTarget): void {
    const key = `${target.agent}:${target.category}:${target.metric}`;
    this.targets.set(key, target);

    console.log(`[Metrics] Set target: ${target.name} = ${target.target} ${target.unit}`);
  }

  /**
   * Get all targets
   */
  getAllTargets(): PerformanceTarget[] {
    return Array.from(this.targets.values());
  }

  /**
   * Get targets for agent
   */
  getAgentTargets(agent: string): PerformanceTarget[] {
    return Array.from(this.targets.values())
      .filter(t => t.agent === agent);
  }

  /**
   * Get performance recommendations
   */
  getRecommendations(agent: string, category: string): {
    priority: 'high' | 'medium' | 'low';
    category: string;
    recommendation: string;
    impact: string;
    confidence: number;
  }[] {
    const recommendations: any[] = [];
    const aggregated = this.getAggregatedMetrics(agent, category, {
      start: Date.now() - 24 * 60 * 60 * 1000, // Last 24 hours
      end: Date.now()
    });

    // Check for low latency scores
    if (aggregated.score.breakdown.latency < 80) {
      recommendations.push({
        priority: 'high',
        category: 'latency',
        recommendation: 'Implement edge caching and CDN optimization',
        impact: 'Reduce response times by 30-50%',
        confidence: 0.9
      });
    }

    // Check for low throughput scores
    if (aggregated.score.breakdown.throughput < 80) {
      recommendations.push({
        priority: 'medium',
        category: 'throughput',
        recommendation: 'Implement connection pooling and request batching',
        impact: 'Increase throughput by 2-3x',
        confidence: 0.8
      });
    }

    // Check for low reliability scores
    if (aggregated.score.breakdown.reliability < 90) {
      recommendations.push({
        priority: 'high',
        category: 'reliability',
        recommendation: 'Implement circuit breakers and retry mechanisms',
        impact: 'Reduce error rate by 80%',
        confidence: 0.95
      });
    }

    // Check for low efficiency scores
    if (aggregated.score.breakdown.efficiency < 85) {
      recommendations.push({
        priority: 'medium',
        category: 'efficiency',
        recommendation: 'Optimize resource usage and implement auto-scaling',
        impact: 'Reduce costs by 20-40%',
        confidence: 0.85
      });
    }

    return recommendations.sort((a, b) => {
      const priorityOrder = { high: 3, medium: 2, low: 1 };
      return priorityOrder[b.priority] - priorityOrder[a.priority];
    });
  }

  /**
   * Export metrics in various formats
   */
  exportMetrics(format: 'json' | 'csv' | 'prometheus', filters?: {
    agent?: string;
    category?: string;
    timeRange?: { start: number; end: number };
  }): string {
    const relevantMetrics = this.filterMetrics(filters);

    switch (format) {
      case 'json':
        return JSON.stringify(relevantMetrics, null, 2);

      case 'csv':
        return this.exportToCsv(relevantMetrics);

      case 'prometheus':
        return this.exportToPrometheus(relevantMetrics);

      default:
        throw new Error(`Unsupported export format: ${format}`);
    }
  }

  /**
   * Filter metrics based on criteria
   */
  private filterMetrics(filters?: {
    agent?: string;
    category?: string;
    timeRange?: { start: number; end: number };
  }): PerformanceMetric[] {
    let filtered = this.metrics;

    if (filters?.agent) {
      filtered = filtered.filter(m => m.tags.agent === filters.agent);
    }

    if (filters?.category) {
      filtered = filtered.filter(m => m.tags.category === filters.category);
    }

    if (filters?.timeRange) {
      filtered = filtered.filter(m =>
        m.timestamp >= filters.timeRange!.start &&
        m.timestamp <= filters.timeRange!.end
      );
    }

    return filtered;
  }

  /**
   * Export to CSV format
   */
  private exportToCsv(metrics: PerformanceMetric[]): string {
    if (metrics.length === 0) return '';

    const headers = [
      'timestamp',
      'name',
      'type',
      'value',
      'unit',
      'agent',
      'category',
      'dimensions'
    ];

    const rows = metrics.map(m => [
      m.timestamp.toString(),
      m.name,
      m.type,
      m.value.toString(),
      m.unit,
      m.tags.agent || '',
      m.tags.category || '',
      m.dimensions.map(d => `${d.name}=${d.value}`).join(';')
    ]);

    return [headers, ...rows]
      .map(row => row.map(cell => `"${cell}"`).join(','))
      .join('\n');
  }

  /**
   * Export to Prometheus format
   */
  private exportToPrometheus(metrics: PerformanceMetric[]): string {
    const lines: string[] = [];

    // Group by metric name
    const grouped = metrics.reduce((acc, metric) => {
      const key = metric.name;
      if (!acc[key]) {
        acc[key] = [];
      }
      acc[key].push(metric);
      return acc;
    }, {} as { [key: string]: PerformanceMetric[] });

    // Export each metric
    Object.entries(grouped).forEach(([name, metricGroup]) => {
      const help = `# HELP ${name} ${name} metric`;
      const type = `# TYPE ${name} gauge`;

      lines.push(help);
      lines.push(type);

      // Export with labels
      metricGroup.forEach(metric => {
        const labels = Object.entries(metric.tags)
          .map(([k, v]) => `${k}="${v}"`)
          .join(',');

        lines.push(`${name}{${labels}} ${metric.value}`);
      });
    });

    return lines.join('\n');
  }

  /**
   * Calculate statistics for array of values
   */
  private calculateStatistics(values: number[]): {
    min: number;
    max: number;
    avg: number;
    p50: number;
    p95: number;
    p99: number;
    count: number;
  } {
    if (values.length === 0) {
      return {
        min: 0,
        max: 0,
        avg: 0,
        p50: 0,
        p95: 0,
        p99: 0,
        count: 0
      };
    }

    const sorted = [...values].sort((a, b) => a - b);
    const count = sorted.length;

    return {
      min: sorted[0],
      max: sorted[count - 1],
      avg: sorted.reduce((a, b) => a + b, 0) / count,
      p50: sorted[Math.floor(count * 0.5)],
      p95: sorted[Math.floor(count * 0.95)],
      p99: sorted[Math.floor(count * 0.99)],
      count
    };
  }

  /**
   * Calculate score based on target
   */
  private calculateScoreForTarget(
    value: number,
    target: number,
    warning: number,
    critical: number,
    higherIsBetter: boolean
  ): number {
    if (higherIsBetter) {
      if (value >= target) return 100;
      if (value >= warning) return 80;
      if (value >= critical) return 60;
      return 30;
    } else {
      if (value <= target) return 100;
      if (value <= warning) return 80;
      if (value <= critical) return 60;
      return 30;
    }
  }

  /**
   * Get aggregator for metric
   */
  private getAggregatorForMetric(metric: PerformanceMetric): MetricAggregator | null {
    const key = `${metric.tags.agent}:${metric.tags.category}`;
    return this.aggregators.get(key) || null;
  }

  /**
   * Check for anomalies
   */
  private checkAnomalies(metric: PerformanceMetric): void {
    for (const detector of this.anomalyDetectors.values()) {
      detector.checkMetric(metric);
    }
  }

  /**
   * Cleanup old metrics
   */
  private cleanupOldMetrics(): void {
    const cutoff = Date.now() - 7 * 24 * 60 * 60 * 1000; // 7 days
    this.metrics = this.metrics.filter(m => m.timestamp > cutoff);
  }

  /**
   * Initialize performance targets
   */
  private initializeTargets(): void {
    // Lambda targets
    this.targets.set('lambda:api:p99_latency', {
      name: 'API P99 Latency',
      metric: 'p99_latency',
      target: 100,
      warning: 200,
      critical: 500,
      agent: 'lambda',
      category: 'api'
    });

    this.targets.set('lambda:api:throughput', {
      name: 'API Throughput',
      metric: 'throughput',
      target: 1000,
      warning: 800,
      critical: 500,
      agent: 'lambda',
      category: 'api'
    });

    this.targets.set('lambda:api:error_rate', {
      name: 'API Error Rate',
      metric: 'error_rate',
      target: 0.01,
      warning: 0.02,
      critical: 0.05,
      agent: 'lambda',
      category: 'api'
    });

    // Xi targets
    this.targets.set('xi:model:latency', {
      name: 'Model Inference Latency',
      metric: 'p95_latency',
      target: 50,
      warning: 100,
      critical: 200,
      agent: 'xi',
      category: 'inference'
    });

    this.targets.set('xi:model:throughput', {
      name: 'Model Throughput',
      metric: 'requests_per_second',
      target: 500,
      warning: 300,
      critical: 100,
      agent: 'xi',
      category: 'inference'
    });

    // Global targets
    this.targets.set('global:cost_per_request', {
      name: 'Cost Per Request',
      metric: 'cost_per_request',
      target: 0.001,
      warning: 0.002,
      critical: 0.005,
      agent: 'global',
      category: 'cost'
    });
  }

  /**
   * Initialize aggregators
   */
  private initializeAggregators(): void {
    this.aggregators.set('lambda:api', new MetricAggregator());
    this.aggregators.set('xi:inference', new MetricAggregator());
    this.aggregators.set('global:cost', new MetricAggregator());
  }

  /**
   * Initialize anomaly detectors
   */
  private initializeAnomalyDetectors(): void {
    this.anomalyDetectors.set('lambda', new AnomalyDetector('lambda', 3));
    this.anomalyDetectors.set('xi', new AnomalyDetector('xi', 3));
    this.anomalyDetectors.set('global', new AnomalyDetector('global', 2));
  }

  /**
   * Group metrics by time window
   */
  private groupMetricsByTimeWindow(
    metrics: PerformanceMetric[],
    windowSize: number
  ): Map<number, PerformanceMetric[]> {
    const windows = new Map<number, PerformanceMetric[]>();

    metrics.forEach(metric => {
      const windowStart = Math.floor(metric.timestamp / windowSize) * windowSize;

      if (!windows.has(windowStart)) {
        windows.set(windowStart, []);
      }
      windows.get(windowStart)!.push(metric);
    });

    return windows;
  }

  /**
   * Aggregate metrics
   */
  private aggregateMetrics(metrics: PerformanceMetric[]): AggregatedMetrics {
    const agent = metrics[0]?.tags.agent || 'unknown';
    const category = metrics[0]?.tags.category || 'unknown';

    const grouped = metrics.reduce((acc, metric) => {
      const key = metric.name;
      if (!acc[key]) {
        acc[key] = [];
      }
      acc[key].push(metric.value);
      return acc;
    }, {} as { [key: string]: number[] });

    const metricsResult: { [key: string]: any } = {};
    Object.entries(grouped).forEach(([name, values]) => {
      metricsResult[name] = this.calculateStatistics(values);
    });

    const score = this.calculatePerformanceScore(agent, category, metricsResult);

    return {
      timeRange: {
        start: metrics[0]?.timestamp || 0,
        end: metrics[metrics.length - 1]?.timestamp || 0
      },
      agent,
      category,
      metrics: metricsResult,
      score
    };
  }
}

/**
 * Metric aggregator
 */
class MetricAggregator {
  private metrics: Map<string, number[]> = new Map();

  addMetric(metric: PerformanceMetric): void {
    const key = metric.name;
    if (!this.metrics.has(key)) {
      this.metrics.set(key, []);
    }
    this.metrics.get(key)!.push(metric.value);
  }

  getAggregated(): { [key: string]: any } {
    const result: { [key: string]: any } = {};

    this.metrics.forEach((values, name) => {
      result[name] = {
        min: Math.min(...values),
        max: Math.max(...values),
        avg: values.reduce((a, b) => a + b, 0) / values.length,
        count: values.length
      };
    });

    return result;
  }
}

/**
 * Anomaly detector
 */
class AnomalyDetector {
  private agent: string;
  private threshold: number;
  private history: Map<string, number[]> = new Map();
  private anomalies: any[] = [];

  constructor(agent: string, threshold: number) {
    this.agent = agent;
    this.threshold = threshold;
  }

  checkMetric(metric: PerformanceMetric): void {
    const key = metric.name;

    if (!this.history.has(key)) {
      this.history.set(key, []);
    }

    const history = this.history.get(key)!;
    history.push(metric.value);

    // Keep only recent history
    if (history.length > 100) {
      history.shift();
    }

    // Check for anomalies
    if (history.length >= 10) {
      const anomaly = this.detectAnomaly(key, metric.value);
      if (anomaly) {
        this.anomalies.push({
          ...anomaly,
          agent: this.agent,
          timestamp: metric.timestamp
        });
      }
    }
  }

  detectAnomaly(metricName: string, currentValue: number): {
    category: string;
    metric: string;
    value: number;
    expected: number;
    severity: 'low' | 'medium' | 'high';
  } | null {
    const history = this.history.get(metricName);
    if (!history || history.length < 10) return null;

    const recent = history.slice(-10);
    const mean = recent.reduce((a, b) => a + b, 0) / recent.length;
    const stdDev = Math.sqrt(
      recent.reduce((sum, value) => sum + Math.pow(value - mean, 2), 0) / recent.length
    );

    const zScore = Math.abs((currentValue - mean) / stdDev);

    if (zScore > this.threshold * 2) {
      return {
        category: 'anomaly',
        metric: metricName,
        value: currentValue,
        expected: mean,
        severity: 'high'
      };
    } else if (zScore > this.threshold) {
      return {
        category: 'anomaly',
        metric: metricName,
        value: currentValue,
        expected: mean,
        severity: 'medium'
      };
    }

    return null;
  }

  getAnomalies(): any[] {
    return [...this.anomalies].sort((a, b) => b.timestamp - a.timestamp);
  }
}

/**
 * Cloudflare Worker handler
 */
export default {
  async fetch(request: Request, env: any, ctx: ExecutionContext): Promise<Response> {
    const url = new URL(request.url);
    const metricsService = new PerformanceMetricsService();

    try {
      switch (url.pathname) {
        case '/record':
          return handleRecord(request, metricsService);

        case '/aggregate':
          return handleAggregate(request, metricsService);

        case '/score':
          return handleScore(request, metricsService);

        case '/trends':
          return handleTrends(request, metricsService);

        case '/anomalies':
          return handleAnomalies(request, metricsService);

        case '/targets':
          return handleTargets(request, metricsService);

        case '/recommendations':
          return handleRecommendations(request, metricsService);

        case '/export':
          return handleExport(request, metricsService);

        default:
          return new Response('Not Found', {
            status: 404,
            headers: {
              ...SecurityUtils.createSecurityHeaders(),
            }
          });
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
};

async function handleRecord(request: Request, metricsService: PerformanceMetricsService): Promise<Response> {
  const data = await request.json();

  metricsService.recordMetric(data.metric);

  return new Response(JSON.stringify({ success: true }), {
    headers: { 'Content-Type': 'application/json' },
  });
}

function handleAggregate(request: Request, metricsService: PerformanceMetricsService): Response {
  const data = await request.json();

  const aggregated = metricsService.getAggregatedMetrics(
    data.agent,
    data.category,
    data.timeRange
  );

  return new Response(JSON.stringify(aggregated, null, 2), {
    headers: { 'Content-Type': 'application/json' },
  });
}

function handleScore(request: Request, metricsService: PerformanceMetricsService): Response {
  const url = new URL(request.url);
  const agent = url.searchParams.get('agent')!;
  const category = url.searchParams.get('category')!;

  const scores = metricsService.getAllScores();
  const agentScore = scores.find(s => s.agent === agent && s.category === category);

  return new Response(JSON.stringify(agentScore || null), {
    headers: { 'Content-Type': 'application/json' },
  });
}

function handleTrends(request: Request, metricsService: PerformanceMetricsService): Response {
  const data = await request.json();

  const trends = metricsService.getPerformanceTrends(
    data.agent,
    data.category,
    data.timeRange
  );

  return new Response(JSON.stringify(trends, null, 2), {
    headers: { 'Content-Type': 'application/json' },
  });
}

function handleAnomalies(request: Request, metricsService: PerformanceMetricsService): Response {
  const url = new URL(request.url);
  const agent = url.searchParams.get('agent');
  const category = url.searchParams.get('category');

  const anomalies = metricsService.getAnomalies(agent || undefined, category || undefined);

  return new Response(JSON.stringify(anomalies, null, 2), {
    headers: { 'Content-Type': 'application/json' },
  });
}

function handleTargets(request: Request, metricsService: PerformanceMetricsService): Response {
  const url = new URL(request.url);
  const agent = url.searchParams.get('agent');

  const targets = agent
    ? metricsService.getAgentTargets(agent)
    : metricsService.getAllTargets();

  return new Response(JSON.stringify(targets, null, 2), {
    headers: { 'Content-Type': 'application/json' },
  });
}

function handleRecommendations(request: Request, metricsService: PerformanceMetricsService): Response {
  const data = await request.json();

  const recommendations = metricsService.getRecommendations(
    data.agent,
    data.category
  );

  return new Response(JSON.stringify(recommendations, null, 2), {
    headers: { 'Content-Type': 'application/json' },
  });
}

function handleExport(request: Request, metricsService: PerformanceMetricsService): Response {
  const data = await request.json();

  const exported = metricsService.exportMetrics(
    data.format as 'json' | 'csv' | 'prometheus',
    data.filters
  );

  const contentType = {
    json: 'application/json',
    csv: 'text/csv',
    prometheus: 'text/plain'
  }[data.format];

  return new Response(exported, {
    headers: { 'Content-Type': contentType },
  });
}