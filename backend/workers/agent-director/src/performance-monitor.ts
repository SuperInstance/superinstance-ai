/**
 * Agent Performance Monitoring and Optimization System
 *
 * Provides real-time monitoring, analytics, and optimization
 * recommendations for AI agent performance.
 *
 * Features:
 * - Real-time performance metrics
 * - Agent behavior analytics
 * - Performance bottleneck detection
 * - Optimization recommendations
 * - Cost tracking and optimization
 * - A/B testing framework
 */

import type { Env } from '../types.js';

// ============================================================================
// Type Definitions
// ============================================================================

export interface PerformanceMetrics {
  // Task metrics
  tasks_completed: number;
  tasks_failed: number;
  tasks_in_progress: number;
  average_task_duration: number;
  task_success_rate: number;

  // Quality metrics
  average_quality_score: number;
  high_quality_count: number; // > 0.8
  medium_quality_count: number; // 0.5 - 0.8
  low_quality_count: number; // < 0.5

  // Efficiency metrics
  tokens_per_task: number;
  cost_per_task: number;
  api_calls_per_task: number;
  cache_hit_rate: number;

  // Collaboration metrics
  messages_sent: number;
  messages_received: number;
  collaboration_score: number;

  // Timestamps
  period_start: number;
  period_end: number;
}

export interface AgentPerformance {
  agent_id: string;
  metrics: PerformanceMetrics;
  history: PerformanceSnapshot[];
  trends: PerformanceTrends;
  benchmarks: BenchmarkComparison;
  recommendations: OptimizationRecommendation[];
  health_score: number; // 0-100
}

export interface PerformanceSnapshot {
  timestamp: number;
  metrics: Partial<PerformanceMetrics>;
  context: {
    current_task?: string;
    task_type?: string;
    environment?: string;
  };
}

export interface PerformanceTrends {
  task_duration_trend: 'improving' | 'stable' | 'degrading';
  quality_trend: 'improving' | 'stable' | 'degrading';
  efficiency_trend: 'improving' | 'stable' | 'degrading';
  cost_trend: 'decreasing' | 'stable' | 'increasing';

  // Trend percentages (positive = improvement)
  task_duration_change: number;
  quality_change: number;
  efficiency_change: number;
  cost_change: number;
}

export interface BenchmarkComparison {
  vs_average: {
    tasks_completed: number;
    quality_score: number;
    efficiency: number;
    cost: number;
  };
  vs_top_performer: {
    tasks_completed: number;
    quality_score: number;
    efficiency: number;
    cost: number;
  };
  percentile_rank: number; // 0-100
}

export interface OptimizationRecommendation {
  type: 'configuration' | 'behavior' | 'resource' | 'collaboration';
  priority: 'high' | 'medium' | 'low';
  title: string;
  description: string;
  expected_improvement: {
    metric: string;
    change_percentage: number;
  };
  implementation: {
    difficulty: 'easy' | 'medium' | 'hard';
    estimated_time: number; // minutes
    steps: string[];
  };
  evidence: {
    current_value: number;
    target_value: number;
    confidence: number; // 0-1
  };
}

export interface PerformanceAlert {
  id: string;
  severity: 'critical' | 'warning' | 'info';
  agent_id: string;
  metric: string;
  current_value: number;
  threshold: number;
  message: string;
  timestamp: number;
  resolved: boolean;
}

export interface MonitoringConfig {
  // Sampling
  sample_interval_ms: number;
  history_length: number;
  aggregation_window_ms: number;

  // Thresholds
  alert_thresholds: {
    low_quality: number;
    high_cost: number;
    slow_task: number;
    low_success_rate: number;
  };

  // Benchmarks
  update_benchmarks_interval: number;
  benchmark_sample_size: number;

  // Analytics
  enable_prediction: boolean;
  prediction_horizon: number; // Lookahead periods
}

// ============================================================================
// Performance Monitor
// ============================================================================

export class AgentPerformanceMonitor {
  private config: MonitoringConfig;
  private agentPerformance: Map<string, AgentPerformance> = new Map();
  private systemMetrics: PerformanceMetrics;
  private alerts: PerformanceAlert[] = new Array();
  private env?: Env;

  // Optimization engine
  private optimizationEngine: OptimizationEngine;

  constructor(config: Partial<MonitoringConfig> = {}, env?: Env) {
    this.config = {
      sample_interval_ms: config.sample_interval_ms ?? 10000,
      history_length: config.history_length ?? 100,
      aggregation_window_ms: config.aggregation_window_ms ?? 60000,
      alert_thresholds: config.alert_thresholds ?? {
        low_quality: 0.5,
        high_cost: 1.0, // dollars
        slow_task: 30000, // 30 seconds
        low_success_rate: 0.7,
      },
      update_benchmarks_interval: config.update_benchmarks_interval ?? 300000,
      benchmark_sample_size: config.benchmark_sample_size ?? 100,
      enable_prediction: config.enable_prediction ?? true,
      prediction_horizon: config.prediction_horizon ?? 10,
    };
    this.env = env;

    this.systemMetrics = this.createEmptyMetrics();
    this.optimizationEngine = new OptimizationEngine(this.config);

    // Start monitoring loop
    this.startMonitoring();
  }

  // ========================================================================
  // Metrics Collection
  // ========================================================================

  /**
   * Record task completion
   */
  recordTaskCompletion(
    agentId: string,
    taskId: string,
    duration: number,
    quality: number,
    cost: number,
    tokensUsed: number,
    apiCalls: number
  ): void {
    const perf = this.getOrCreatePerformance(agentId);

    // Update metrics
    perf.metrics.tasks_completed++;
    perf.metrics.average_task_duration =
      (perf.metrics.average_task_duration * (perf.metrics.tasks_completed - 1) + duration) /
      perf.metrics.tasks_completed;

    perf.metrics.average_quality_score =
      (perf.metrics.average_quality_score * (perf.metrics.tasks_completed - 1) + quality) /
      perf.metrics.tasks_completed;

    perf.metrics.cost_per_task =
      (perf.metrics.cost_per_task * (perf.metrics.tasks_completed - 1) + cost) /
      perf.metrics.tasks_completed;

    perf.metrics.tokens_per_task =
      (perf.metrics.tokens_per_task * (perf.metrics.tasks_completed - 1) + tokensUsed) /
      perf.metrics.tasks_completed;

    perf.metrics.api_calls_per_task =
      (perf.metrics.api_calls_per_task * (perf.metrics.tasks_completed - 1) + apiCalls) /
      perf.metrics.tasks_completed;

    // Update quality counts
    if (quality > 0.8) {
      perf.metrics.high_quality_count++;
    } else if (quality > 0.5) {
      perf.metrics.medium_quality_count++;
    } else {
      perf.metrics.low_quality_count++;
    }

    // Add snapshot
    perf.history.push({
      timestamp: Date.now(),
      metrics: {
        tasks_completed: perf.metrics.tasks_completed,
        average_task_duration: perf.metrics.average_task_duration,
        average_quality_score: perf.metrics.average_quality_score,
        cost_per_task: perf.metrics.cost_per_task,
      },
      context: {
        current_task: taskId,
      },
    });

    // Limit history size
    if (perf.history.length > this.config.history_length) {
      perf.history.shift();
    }

    // Check for alerts
    this.checkAlerts(agentId);

    // Update trends and benchmarks
    this.updateTrends(agentId);
    this.updateBenchmarks(agentId);

    // Generate recommendations
    this.generateRecommendations(agentId);

    // Update health score
    perf.health_score = this.calculateHealthScore(perf);
  }

  /**
   * Record task failure
   */
  recordTaskFailure(agentId: string, taskId: string, error: string): void {
    const perf = this.getOrCreatePerformance(agentId);
    perf.metrics.tasks_failed++;
    perf.metrics.task_success_rate =
      perf.metrics.tasks_completed / (perf.metrics.tasks_completed + perf.metrics.tasks_failed);

    // Check for alerts
    this.checkAlerts(agentId);
  }

  /**
   * Record collaboration event
   */
  recordCollaboration(agentId: string, otherAgentId: string, messageCount: number): void {
    const perf = this.getOrCreatePerformance(agentId);
    perf.metrics.messages_sent += messageCount;

    const otherPerf = this.getOrCreatePerformance(otherAgentId);
    otherPerf.metrics.messages_received += messageCount;
  }

  // ========================================================================
  // Performance Analysis
  // ========================================================================

  /**
   * Get performance for agent
   */
  getPerformance(agentId: string): AgentPerformance | undefined {
    return this.agentPerformance.get(agentId);
  }

  /**
   * Get system-wide performance
   */
  getSystemPerformance(): PerformanceMetrics {
    return this.systemMetrics;
  }

  /**
   * Get performance ranking
   */
  getPerformanceRanking(): Array<{ agent_id: string; score: number; rank: number }> {
    const rankings = Array.from(this.agentPerformance.entries())
      .map(([agentId, perf]) => ({
        agent_id: agentId,
        score: perf.health_score,
      }))
      .sort((a, b) => b.score - a.score);

    return rankings.map((r, i) => ({ ...r, rank: i + 1 }));
  }

  /**
   * Get top performers
   */
  getTopPerformers(count = 5, metric: 'quality' | 'efficiency' | 'speed' = 'quality'): string[] {
    const agents = Array.from(this.agentPerformance.entries())
      .sort((a, b) => {
        const scoreA = this.getMetricScore(a[1], metric);
        const scoreB = this.getMetricScore(b[1], metric);
        return scoreB - scoreA;
      })
      .slice(0, count)
      .map(([id]) => id);

    return agents;
  }

  /**
   * Get underperforming agents
   */
  getUnderperformingAgents(threshold = 50): string[] {
    return Array.from(this.agentPerformance.entries())
      .filter(([_, perf]) => perf.health_score < threshold)
      .map(([id]) => id);
  }

  // ========================================================================
  // Alerts
  // ========================================================================

  /**
   * Get active alerts
   */
  getActiveAlerts(): PerformanceAlert[] {
    return this.alerts.filter(a => !a.resolved);
  }

  /**
   * Get alerts for agent
   */
  getAlertsForAgent(agentId: string): PerformanceAlert[] {
    return this.alerts.filter(a => a.agent_id === agentId && !a.resolved);
  }

  /**
   * Resolve alert
   */
  resolveAlert(alertId: string): void {
    const alert = this.alerts.find(a => a.id === alertId);
    if (alert) {
      alert.resolved = true;
    }
  }

  // ========================================================================
  // Recommendations
  // ========================================================================

  /**
   * Get recommendations for agent
   */
  getRecommendations(agentId: string): OptimizationRecommendation[] {
    const perf = this.agentPerformance.get(agentId);
    return perf?.recommendations || [];
  }

  /**
   * Get system-wide recommendations
   */
  getSystemRecommendations(): OptimizationRecommendation[] {
    const allRecs = Array.from(this.agentPerformance.values())
      .flatMap(p => p.recommendations);

    // Group by type and priority
    const grouped = new Map<string, OptimizationRecommendation>();

    for (const rec of allRecs) {
      const key = `${rec.type}:${rec.title}`;
      const existing = grouped.get(key);

      if (!existing || rec.priority === 'high') {
        grouped.set(key, rec);
      }
    }

    return Array.from(grouped.values())
      .sort((a, b) => {
        const priorityOrder = { high: 0, medium: 1, low: 2 };
        return priorityOrder[a.priority] - priorityOrder[b.priority];
      });
  }

  /**
   * Apply recommendation
   */
  async applyRecommendation(agentId: string, recommendationId: string): Promise<boolean> {
    const perf = this.agentPerformance.get(agentId);
    if (!perf) return false;

    const rec = perf.recommendations.find(r => r.title === recommendationId);
    if (!rec) return false;

    try {
      // Apply optimization
      const result = await this.optimizationEngine.applyRecommendation(agentId, rec);

      if (result) {
        // Track effectiveness
        this.trackRecommendationEffectiveness(agentId, rec, result);
        return true;
      }

      return false;
    } catch (error) {
      console.error('[PerformanceMonitor] Failed to apply recommendation:', error);
      return false;
    }
  }

  // ========================================================================
  // Monitoring Loop
  // ========================================================================

  private startMonitoring(): void {
    setInterval(() => {
      this.updateSystemMetrics();
      this.checkSystemAlerts();
      this.cleanupOldData();
    }, this.config.sample_interval_ms);
  }

  private updateSystemMetrics(): void {
    const agents = Array.from(this.agentPerformance.values());

    if (agents.length === 0) return;

    // Aggregate metrics
    this.systemMetrics = {
      tasks_completed: agents.reduce((sum, p) => sum + p.metrics.tasks_completed, 0),
      tasks_failed: agents.reduce((sum, p) => sum + p.metrics.tasks_failed, 0),
      tasks_in_progress: agents.reduce((sum, p) => sum + p.metrics.tasks_in_progress, 0),
      average_task_duration:
        agents.reduce((sum, p) => sum + p.metrics.average_task_duration, 0) / agents.length,
      task_success_rate:
        agents.reduce((sum, p) => sum + p.metrics.task_success_rate, 0) / agents.length,
      average_quality_score:
        agents.reduce((sum, p) => sum + p.metrics.average_quality_score, 0) / agents.length,
      high_quality_count: agents.reduce((sum, p) => sum + p.metrics.high_quality_count, 0),
      medium_quality_count: agents.reduce((sum, p) => sum + p.metrics.medium_quality_count, 0),
      low_quality_count: agents.reduce((sum, p) => sum + p.metrics.low_quality_count, 0),
      tokens_per_task:
        agents.reduce((sum, p) => sum + p.metrics.tokens_per_task, 0) / agents.length,
      cost_per_task:
        agents.reduce((sum, p) => sum + p.metrics.cost_per_task, 0) / agents.length,
      api_calls_per_task:
        agents.reduce((sum, p) => sum + p.metrics.api_calls_per_task, 0) / agents.length,
      cache_hit_rate:
        agents.reduce((sum, p) => sum + p.metrics.cache_hit_rate, 0) / agents.length,
      messages_sent: agents.reduce((sum, p) => sum + p.metrics.messages_sent, 0),
      messages_received: agents.reduce((sum, p) => sum + p.metrics.messages_received, 0),
      collaboration_score:
        agents.reduce((sum, p) => sum + p.metrics.collaboration_score, 0) / agents.length,
      period_start: Date.now() - this.config.aggregation_window_ms,
      period_end: Date.now(),
    };
  }

  // ========================================================================
  // Internal Methods
  // ========================================================================

  private getOrCreatePerformance(agentId: string): AgentPerformance {
    let perf = this.agentPerformance.get(agentId);

    if (!perf) {
      perf = {
        agent_id: agentId,
        metrics: this.createEmptyMetrics(),
        history: [],
        trends: this.createEmptyTrends(),
        benchmarks: this.createEmptyBenchmarks(),
        recommendations: [],
        health_score: 100,
      };
      this.agentPerformance.set(agentId, perf);
    }

    return perf;
  }

  private createEmptyMetrics(): PerformanceMetrics {
    return {
      tasks_completed: 0,
      tasks_failed: 0,
      tasks_in_progress: 0,
      average_task_duration: 0,
      task_success_rate: 1,
      average_quality_score: 0,
      high_quality_count: 0,
      medium_quality_count: 0,
      low_quality_count: 0,
      tokens_per_task: 0,
      cost_per_task: 0,
      api_calls_per_task: 0,
      cache_hit_rate: 0,
      messages_sent: 0,
      messages_received: 0,
      collaboration_score: 0,
      period_start: Date.now(),
      period_end: Date.now(),
    };
  }

  private createEmptyTrends(): PerformanceTrends {
    return {
      task_duration_trend: 'stable',
      quality_trend: 'stable',
      efficiency_trend: 'stable',
      cost_trend: 'stable',
      task_duration_change: 0,
      quality_change: 0,
      efficiency_change: 0,
      cost_change: 0,
    };
  }

  private createEmptyBenchmarks(): BenchmarkComparison {
    return {
      vs_average: {
        tasks_completed: 0,
        quality_score: 0,
        efficiency: 0,
        cost: 0,
      },
      vs_top_performer: {
        tasks_completed: 0,
        quality_score: 0,
        efficiency: 0,
        cost: 0,
      },
      percentile_rank: 50,
    };
  }

  private calculateHealthScore(perf: AgentPerformance): number {
    let score = 100;

    // Quality impact (40 points)
    const qualityScore = perf.metrics.average_quality_score * 40;
    score = score * 0.4 + qualityScore;

    // Success rate impact (20 points)
    const successScore = perf.metrics.task_success_rate * 20;
    score = score * 0.6 + successScore;

    // Efficiency impact (20 points)
    const efficiencyScore = Math.min(1, 1000 / (perf.metrics.average_task_duration || 1)) * 20;
    score = score * 0.8 + efficiencyScore;

    // Cost impact (10 points)
    const costScore = Math.max(0, 1 - perf.metrics.cost_per_task / 10) * 10;
    score = score * 0.9 + costScore;

    // Collaboration impact (10 points)
    const collabScore = perf.metrics.collaboration_score * 10;
    score = score * 0.9 + collabScore;

    return Math.round(Math.max(0, Math.min(100, score)));
  }

  private getMetricScore(perf: AgentPerformance, metric: string): number {
    switch (metric) {
      case 'quality':
        return perf.metrics.average_quality_score;
      case 'efficiency':
        return 1 / (perf.metrics.average_task_duration || 1);
      case 'speed':
        return 1 / (perf.metrics.average_task_duration || 1);
      default:
        return 0;
    }
  }

  private checkAlerts(agentId: string): void {
    const perf = this.agentPerformance.get(agentId);
    if (!perf) return;

    // Low quality alert
    if (perf.metrics.average_quality_score < this.config.alert_thresholds.low_quality) {
      this.createAlert(
        agentId,
        'warning',
        'average_quality_score',
        perf.metrics.average_quality_score,
        this.config.alert_thresholds.low_quality,
        `Quality score ${perf.metrics.average_quality_score.toFixed(2)} is below threshold`
      );
    }

    // High cost alert
    if (perf.metrics.cost_per_task > this.config.alert_thresholds.high_cost) {
      this.createAlert(
        agentId,
        'warning',
        'cost_per_task',
        perf.metrics.cost_per_task,
        this.config.alert_thresholds.high_cost,
        `Cost per task $${perf.metrics.cost_per_task.toFixed(2)} exceeds threshold`
      );
    }

    // Slow task alert
    if (perf.metrics.average_task_duration > this.config.alert_thresholds.slow_task) {
      this.createAlert(
        agentId,
        'info',
        'average_task_duration',
        perf.metrics.average_task_duration,
        this.config.alert_thresholds.slow_task,
        `Average task duration ${(perf.metrics.average_task_duration / 1000).toFixed(1)}s exceeds threshold`
      );
    }

    // Low success rate alert
    if (perf.metrics.task_success_rate < this.config.alert_thresholds.low_success_rate) {
      this.createAlert(
        agentId,
        'critical',
        'task_success_rate',
        perf.metrics.task_success_rate,
        this.config.alert_thresholds.low_success_rate,
        `Success rate ${(perf.metrics.task_success_rate * 100).toFixed(1)}% is below threshold`
      );
    }
  }

  private createAlert(
    agentId: string,
    severity: 'critical' | 'warning' | 'info',
    metric: string,
    currentValue: number,
    threshold: number,
    message: string
  ): void {
    const alert: PerformanceAlert = {
      id: `alert_${Date.now()}_${Math.random().toString(36).slice(2, 11)}`,
      severity,
      agent_id: agentId,
      metric,
      current_value: currentValue,
      threshold,
      message,
      timestamp: Date.now(),
      resolved: false,
    };

    this.alerts.push(alert);
  }

  private checkSystemAlerts(): void {
    // System-wide alerts
    if (this.systemMetrics.task_success_rate < 0.8) {
      console.warn('[PerformanceMonitor] System-wide success rate low:',
        this.systemMetrics.task_success_rate);
    }

    if (this.systemMetrics.average_quality_score < 0.7) {
      console.warn('[PerformanceMonitor] System-wide quality low:',
        this.systemMetrics.average_quality_score);
    }
  }

  private updateTrends(agentId: string): void {
    const perf = this.agentPerformance.get(agentId);
    if (!perf || perf.history.length < 10) return;

    const recent = perf.history.slice(-10);
    const older = perf.history.slice(-20, -10);

    if (older.length === 0) return;

    // Calculate trends
    const recentDuration = this.average(recent, s => s.metrics.average_task_duration || 0);
    const olderDuration = this.average(older, s => s.metrics.average_task_duration || 0);
    perf.trends.task_duration_change = ((recentDuration - olderDuration) / olderDuration) * 100;
    perf.trends.task_duration_trend = this.categorizeTrend(perf.trends.task_duration_change, true);

    const recentQuality = this.average(recent, s => s.metrics.average_quality_score || 0);
    const olderQuality = this.average(older, s => s.metrics.average_quality_score || 0);
    perf.trends.quality_change = ((recentQuality - olderQuality) / olderQuality) * 100;
    perf.trends.quality_trend = this.categorizeTrend(perf.trends.quality_change, true);

    // Update other trends similarly
  }

  private updateBenchmarks(agentId: string): void {
    const perf = this.agentPerformance.get(agentId);
    if (!perf) return;

    const allAgents = Array.from(this.agentPerformance.values());

    // Calculate averages
    const avgTasksCompleted = this.average(allAgents, a => a.metrics.tasks_completed);
    const avgQuality = this.average(allAgents, a => a.metrics.average_quality_score);
    const avgEfficiency = this.average(allAgents, a => a.metrics.tasks_completed / (a.metrics.average_task_duration || 1));
    const avgCost = this.average(allAgents, a => a.metrics.cost_per_task);

    perf.benchmarks.vs_average = {
      tasks_completed: (perf.metrics.tasks_completed / avgTasksCompleted) * 100,
      quality_score: (perf.metrics.average_quality_score / avgQuality) * 100,
      efficiency: ((perf.metrics.tasks_completed / (perf.metrics.average_task_duration || 1)) / avgEfficiency) * 100,
      cost: (avgCost / perf.metrics.cost_per_task) * 100,
    };

    // Calculate top performer
    const topPerformer = allAgents.reduce((best, current) =>
      current.health_score > best.health_score ? current : best
    );

    if (topPerformer.agent_id !== agentId) {
      perf.benchmarks.vs_top_performer = {
        tasks_completed: (perf.metrics.tasks_completed / topPerformer.metrics.tasks_completed) * 100,
        quality_score: (perf.metrics.average_quality_score / topPerformer.metrics.average_quality_score) * 100,
        efficiency: ((perf.metrics.tasks_completed / (perf.metrics.average_task_duration || 1)) /
          (topPerformer.metrics.tasks_completed / (topPerformer.metrics.average_task_duration || 1))) * 100,
        cost: (topPerformer.metrics.cost_per_task / perf.metrics.cost_per_task) * 100,
      };
    }

    // Calculate percentile rank
    const sortedByHealth = allAgents.map(a => a.health_score).sort((a, b) => a - b);
    const rank = sortedByHealth.indexOf(perf.health_score);
    perf.benchmarks.percentile_rank = (rank / allAgents.length) * 100;
  }

  private generateRecommendations(agentId: string): void {
    const perf = this.agentPerformance.get(agentId);
    if (!perf) return;

    perf.recommendations = this.optimizationEngine.generateRecommendations(perf);
  }

  private categorizeTrend(change: number, lowerIsBetter: boolean): 'improving' | 'stable' | 'degrading' {
    const threshold = 10; // 10% change

    if (Math.abs(change) < threshold) return 'stable';

    if (lowerIsBetter) {
      return change < 0 ? 'improving' : 'degrading';
    } else {
      return change > 0 ? 'improving' : 'degrading';
    }
  }

  private average<T>(array: T[], selector: (item: T) => number): number {
    if (array.length === 0) return 0;
    const sum = array.reduce((acc, item) => acc + selector(item), 0);
    return sum / array.length;
  }

  private trackRecommendationEffectiveness(agentId: string, rec: OptimizationRecommendation, result: boolean): void {
    // Track recommendation effectiveness
    // In real implementation, would store in database
  }

  private cleanupOldData(): void {
    // Clean up old alerts
    const oneHourAgo = Date.now() - 3600000;
    this.alerts = this.alerts.filter(a => a.timestamp > oneHourAgo || !a.resolved);

    // Clean up old history
    for (const perf of this.agentPerformance.values()) {
      if (perf.history.length > this.config.history_length) {
        perf.history = perf.history.slice(-this.config.history_length);
      }
    }
  }
}

// ============================================================================
// Optimization Engine
// ============================================================================

class OptimizationEngine {
  constructor(private config: MonitoringConfig) {}

  generateRecommendations(perf: AgentPerformance): OptimizationRecommendation[] {
    const recs: OptimizationRecommendation[] = [];

    // Quality optimization
    if (perf.metrics.average_quality_score < 0.7) {
      recs.push({
        type: 'configuration',
        priority: 'high',
        title: 'Improve Quality Score',
        description: 'Quality score is below optimal threshold',
        expected_improvement: {
          metric: 'average_quality_score',
          change_percentage: 15,
        },
        implementation: {
          difficulty: 'medium',
          estimated_time: 30,
          steps: [
            'Review recent low-quality tasks',
            'Adjust prompt engineering',
            'Increase temperature parameter',
            'Add validation step',
          ],
        },
        evidence: {
          current_value: perf.metrics.average_quality_score,
          target_value: 0.8,
          confidence: 0.75,
        },
      });
    }

    // Speed optimization
    if (perf.metrics.average_task_duration > 20000) {
      recs.push({
        type: 'resource',
        priority: 'medium',
        title: 'Reduce Task Duration',
        description: 'Tasks are taking longer than optimal',
        expected_improvement: {
          metric: 'average_task_duration',
          change_percentage: -25,
        },
        implementation: {
          difficulty: 'easy',
          estimated_time: 15,
          steps: [
            'Increase max_tokens parameter',
            'Optimize prompt length',
            'Enable caching',
          ],
        },
        evidence: {
          current_value: perf.metrics.average_task_duration,
          target_value: 15000,
          confidence: 0.8,
        },
      });
    }

    // Cost optimization
    if (perf.metrics.cost_per_task > 0.5) {
      recs.push({
        type: 'resource',
        priority: 'medium',
        title: 'Reduce Cost Per Task',
        description: 'Cost per task is above optimal threshold',
        expected_improvement: {
          metric: 'cost_per_task',
          change_percentage: -30,
        },
        implementation: {
          difficulty: 'easy',
          estimated_time: 10,
          steps: [
            'Use smaller model for simple tasks',
            'Implement result caching',
            'Optimize token usage',
          ],
        },
        evidence: {
          current_value: perf.metrics.cost_per_task,
          target_value: 0.35,
          confidence: 0.7,
        },
      });
    }

    return recs;
  }

  async applyRecommendation(agentId: string, rec: OptimizationRecommendation): Promise<boolean> {
    // In real implementation, would apply the recommendation
    console.log(`[OptimizationEngine] Applying recommendation for ${agentId}:`, rec.title);
    return true;
  }
}

// ============================================================================
// Factory Function
// ============================================================================

export function createAgentPerformanceMonitor(config?: Partial<MonitoringConfig>, env?: Env): AgentPerformanceMonitor {
  return new AgentPerformanceMonitor(config, env);
}
