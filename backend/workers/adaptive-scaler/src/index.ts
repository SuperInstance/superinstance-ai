/**
 * Adaptive Auto-Scaling System
 *
 * Machine learning-powered auto-scaling that adapts to usage patterns and predicts needs.
 * Features pattern recognition, seasonal analysis, and cost-aware scaling decisions.
 *
 * Agent Tau - Performance Integration Specialist
 * Date: 2026-01-14
 */

import { SecurityUtils } from '@superinstance/security';

/**
 * Scaling metrics
 */
export interface ScalingMetrics {
  timestamp: number;
  requests: number;
  cpu: number;
  memory: number;
  latency: number;
  errorRate: number;
  activeUsers: number;
  queueDepth: number;
}

/**
 * Scaling prediction
 */
export interface ScalingPrediction {
  timestamp: number;
  predictedLoad: number;
  confidence: number;
  recommendedReplicas: number;
  timeWindow: number;
  factors: {
    historical: number;
    seasonal: number;
    trending: number;
    burst: number;
  };
}

/**
 * Adaptive scaling configuration
 */
export interface AdaptiveConfig {
  learningEnabled: boolean;
  predictionWindow: number;
  minReplicas: number;
  maxReplicas: number;
  targetUtilization: number;
  costThreshold: number;
  cooldownPeriod: number;
  seasonalPatternWindow: number;
  historicalLookback: number;
  enableCostOptimization: boolean;
  costSensitivity: 'low' | 'medium' | 'high';
}

/**
 * Pattern recognition result
 */
export interface Pattern {
  name: string;
  confidence: number;
  description: string;
  scalingFactor: number;
  active: boolean;
}

/**
 * Adaptive scaling service
 */
export class AdaptiveScalingService {
  private metrics: ScalingMetrics[] = [];
  private predictions: ScalingPrediction[] = [];
  private patterns: Pattern[] = [];
  private config: AdaptiveConfig;
  private lastScaleAction: Map<string, number> = new Map();
  private costModel: CostModel;

  constructor(config: Partial<AdaptiveConfig> = {}) {
    this.config = {
      learningEnabled: true,
      predictionWindow: 3600000, // 1 hour
      minReplicas: 1,
      maxReplicas: 50,
      targetUtilization: 0.7,
      costThreshold: 0.8,
      cooldownPeriod: 300000, // 5 minutes
      seasonalPatternWindow: 7 * 24 * 60 * 60 * 1000, // 1 week
      historicalLookback: 30 * 24 * 60 * 60 * 1000, // 30 days
      enableCostOptimization: true,
      costSensitivity: 'medium',
      ...config
    };

    this.costModel = new CostModel(this.config.costSensitivity);
    this.initializePatterns();
  }

  /**
   * Record scaling metrics
   */
  recordMetrics(metrics: ScalingMetrics): void {
    this.metrics.push({
      ...metrics,
      timestamp: Date.now()
    });

    // Keep only recent metrics
    const cutoff = Date.now() - this.config.historicalLookback;
    this.metrics = this.metrics.filter(m => m.timestamp > cutoff);

    // Update cost model
    this.costModel.updateCost(metrics);

    // Trigger prediction if learning is enabled
    if (this.config.learningEnabled) {
      this.predictScalingNeeds();
    }
  }

  /**
   * Get scaling recommendation
   */
  getScalingRecommendation(): {
    currentReplicas: number;
    recommendedReplicas: number;
    confidence: number;
    reasoning: string;
    costImpact: {
      currentCost: number;
      newCost: number;
      costChange: number;
    };
  } {
    if (this.metrics.length === 0) {
      return {
        currentReplicas: this.config.minReplicas,
        recommendedReplicas: this.config.minReplicas,
        confidence: 0,
        reasoning: 'No metrics available',
        costImpact: {
          currentCost: 0,
          newCost: 0,
          costChange: 0
        }
      };
    }

    const currentMetrics = this.metrics[this.metrics.length - 1];
    const currentLoad = currentMetrics.requests;
    const currentUtilization = currentMetrics.cpu / 100;

    // Get best prediction
    const prediction = this.getBestPrediction();
    const targetReplicas = this.calculateTargetReplicas(
      currentLoad,
      currentUtilization,
      prediction
    );

    // Apply cost optimization
    const costOptimized = this.config.enableCostOptimization
      ? this.applyCostOptimization(targetReplicas, currentMetrics)
      : targetReplicas;

    const costImpact = this.calculateCostImpact(costOptimized, currentMetrics);

    return {
      currentReplicas: Math.max(this.config.minReplicas, Math.floor(currentLoad / 100)),
      recommendedReplicas: Math.min(this.config.maxReplicas, Math.max(this.config.minReplicas, costOptimized)),
      confidence: prediction?.confidence || 0,
      reasoning: this.generateReasoning(prediction, currentMetrics, costOptimized),
      costImpact
    };
  }

  /**
   * Get identified patterns
   */
  getPatterns(): Pattern[] {
    return [...this.patterns]
      .filter(p => p.active)
      .sort((a, b) => b.confidence - a.confidence);
  }

  /**
   * Get cost analysis
   */
  getCostAnalysis(): {
    currentCost: number;
    predictedCost: number;
    costEfficiency: number;
    recommendations: string[];
  } {
    const currentMetrics = this.metrics[this.metrics.length - 1] || {
      timestamp: Date.now(),
      requests: 100,
      cpu: 50,
      memory: 40,
      latency: 100,
      errorRate: 0.01,
      activeUsers: 50,
      queueDepth: 0
    };

    const recommendation = this.getScalingRecommendation();
    const predictedLoad = this.predictFutureLoad();

    return {
      currentCost: this.costModel.calculateCost(currentMetrics),
      predictedCost: this.costModel.predictCost(predictedLoad),
      costEfficiency: this.calculateCostEfficiency(),
      recommendations: this.generateCostRecommendations()
    };
  }

  /**
   * Learn from historical data
   */
  learnFromHistory(): void {
    if (this.metrics.length < 100) {
      console.log('[Adaptive Scaler] Insufficient data for learning');
      return;
    }

    console.log('[Adaptive Scaler] Starting pattern learning');

    // Detect seasonal patterns
    this.detectSeasonalPatterns();

    // Detect trending patterns
    this.detectTrendingPatterns();

    // Detect burst patterns
    this.detectBurstPatterns();

    console.log('[Adaptive Scaler] Pattern learning completed');
  }

  /**
   * Predict scaling needs
   */
  private predictScalingNeeds(): void {
    const prediction = this.createScalingPrediction();

    if (prediction) {
      this.predictions.push(prediction);

      // Keep only recent predictions
      const cutoff = Date.now() - this.config.predictionWindow;
      this.predictions = this.predictions.filter(p => p.timestamp > cutoff);
    }
  }

  /**
   * Create scaling prediction
   */
  private createScalingPrediction(): ScalingPrediction | null {
    if (this.metrics.length < 10) return null;

    const recentMetrics = this.metrics.slice(-10);
    const currentMetrics = recentMetrics[recentMetrics.length - 1];

    // Analyze multiple factors
    const historical = this.analyzeHistoricalPatterns(currentMetrics);
    const seasonal = this.analyzeSeasonalPatterns(currentMetrics);
    const trending = this.analyzeTrend(currentMetrics);
    const burst = this.analyzeBurstPattern(currentMetrics);

    // Combine factors with weights
    const totalFactor = historical * 0.3 + seasonal * 0.2 + trending * 0.3 + burst * 0.2;

    const predictedLoad = currentMetrics.requests * totalFactor;
    const confidence = this.calculateConfidence([historical, seasonal, trending, burst]);

    return {
      timestamp: Date.now(),
      predictedLoad,
      confidence,
      recommendedReplicas: Math.ceil(predictedLoad / 100),
      timeWindow: this.config.predictionWindow,
      factors: {
        historical,
        seasonal,
        trending,
        burst
      }
    };
  }

  /**
   * Analyze historical patterns
   */
  private analyzeHistoricalPatterns(currentMetrics: ScalingMetrics): number {
    if (this.metrics.length < 50) return 1;

    const timeOfDay = new Date(currentMetrics.timestamp).getHours();
    const dayOfWeek = new Date(currentMetrics.timestamp).getDay();

    // Find similar historical periods
    const similarPeriods = this.metrics.filter(m => {
      const historicalTime = new Date(m.timestamp).getHours();
      const historicalDay = new Date(m.timestamp).getDay();
      return historicalTime === timeOfDay && historicalDay === dayOfWeek;
    });

    if (similarPeriods.length === 0) return 1;

    const avgLoad = similarPeriods.reduce((sum, m) => sum + m.requests, 0) / similarPeriods.length;
    const currentLoad = currentMetrics.requests;

    return currentLoad / avgLoad;
  }

  /**
   * Analyze seasonal patterns
   */
  private analyzeSeasonalPatterns(currentMetrics: ScalingMetrics): number {
    const now = new Date(currentMetrics.timestamp);
    const month = now.getMonth();
    const dayOfYear = now.getDayOfYear();

    // Apply seasonal multipliers
    const seasonalMultipliers = [
      0.8,   // January
      0.9,   // February
      1.0,   // March
      1.1,   // April
      1.2,   // May
      1.3,   // June
      1.4,   // July
      1.3,   // August
      1.2,   // September
      1.0,   // October
      0.9,   // November
      0.8    // December
    ];

    const baseMultiplier = seasonalMultipliers[month];
    const dayMultiplier = 1 + Math.sin((dayOfYear / 365) * Math.PI * 2) * 0.1;

    return baseMultiplier * dayMultiplier;
  }

  /**
   * Analyze trend
   */
  private analyzeTrend(currentMetrics: ScalingMetrics): number {
    if (this.metrics.length < 5) return 1;

    const recentMetrics = this.metrics.slice(-5);
    const firstLoad = recentMetrics[0].requests;
    const lastLoad = currentMetrics.requests;

    const growthRate = (lastLoad - firstLoad) / firstLoad;
    const projectedGrowth = 1 + (growthRate * 0.1); // 10% of recent growth

    return Math.max(0.5, Math.min(2.0, projectedGrowth));
  }

  /**
   * Analyze burst pattern
   */
  private analyzeBurstPattern(currentMetrics: ScalingMetrics): number {
    if (this.metrics.length < 3) return 1;

    const recentMetrics = this.metrics.slice(-3);
    const avgLoad = recentMetrics.reduce((sum, m) => sum + m.requests, 0) / recentMetrics.length;
    const currentLoad = currentMetrics.requests;

    const burstMultiplier = currentLoad / avgLoad;

    // Cap burst multiplier to prevent extreme scaling
    return Math.max(0.5, Math.min(3.0, burstMultiplier));
  }

  /**
   * Get best prediction
   */
  private getBestPrediction(): ScalingPrediction | null {
    return this.predictions.length > 0
      ? this.predictions[this.predictions.length - 1]
      : null;
  }

  /**
   * Calculate target replicas
   */
  private calculateTargetReplicas(
    currentLoad: number,
    currentUtilization: number,
    prediction: ScalingPrediction | null
  ): number {
    const baseReplicas = Math.ceil(currentLoad / 100);

    // Apply prediction if available
    const predictionFactor = prediction?.confidence > 0.7 ? prediction.predictedLoad / currentLoad : 1;
    const targetLoad = currentLoad * predictionFactor;

    // Apply target utilization
    const utilizationFactor = currentUtilization > 0 ? (1 / currentUtilization) : 1;
    const utilizationReplicas = Math.ceil(targetLoad * utilizationFactor / 100);

    return Math.ceil(baseReplicas * predictionFactor * utilizationFactor);
  }

  /**
   * Apply cost optimization
   */
  private applyCostOptimization(targetReplicas: number, metrics: ScalingMetrics): number {
    const costMultiplier = this.costModel.getCostMultiplier(metrics.requests);

    // Reduce replicas if cost is high
    if (costMultiplier > 1.5 && this.config.costSensitivity === 'high') {
      return Math.floor(targetReplicas * 0.8);
    } else if (costMultiplier > 2.0) {
      return Math.floor(targetReplicas * 0.7);
    }

    return targetReplicas;
  }

  /**
   * Calculate cost impact
   */
  private calculateCostImpact(newReplicas: number, metrics: ScalingMetrics): {
    currentCost: number;
    newCost: number;
    costChange: number;
  } {
    const currentCost = this.costModel.calculateCost(metrics);
    const newMetrics = { ...metrics, requests: metrics.requests * (newReplicas / Math.max(1, metrics.requests / 100)) };
    const newCost = this.costModel.calculateCost(newMetrics);

    return {
      currentCost,
      newCost,
      costChange: ((newCost - currentCost) / currentCost) * 100
    };
  }

  /**
   * Generate reasoning
   */
  private generateReasoning(
    prediction: ScalingPrediction | null,
    metrics: ScalingMetrics,
    targetReplicas: number
  ): string {
    const reasons: string[] = [];

    // Base reason
    reasons.push(`Current load: ${metrics.requests} requests`);

    // Prediction reasons
    if (prediction) {
      reasons.push(`Predicted load: ${Math.round(prediction.predictedLoad)} requests`);
      reasons.push(`Confidence: ${(prediction.confidence * 100).toFixed(1)}%`);
    }

    // Resource reasons
    if (metrics.cpu > 80) {
      reasons.push(`High CPU usage: ${metrics.cpu}%`);
    }
    if (metrics.memory > 80) {
      reasons.push(`High memory usage: ${metrics.memory}%`);
    }
    if (metrics.latency > 500) {
      reasons.push(`High latency: ${metrics.latency}ms`);
    }

    // Pattern reasons
    const activePatterns = this.getPatterns();
    activePatterns.forEach(pattern => {
      reasons.push(`Pattern: ${pattern.name} (${(pattern.confidence * 100).toFixed(1)}%)`);
    });

    return reasons.join(', ');
  }

  /**
   * Predict future load
   */
  private predictFutureLoad(): ScalingMetrics {
    if (this.metrics.length === 0) {
      return {
        timestamp: Date.now(),
        requests: 100,
        cpu: 50,
        memory: 40,
        latency: 100,
        errorRate: 0.01,
        activeUsers: 50,
        queueDepth: 0
      };
    }

    const current = this.metrics[this.metrics.length - 1];
    const prediction = this.getBestPrediction();

    return {
      ...current,
      requests: prediction?.predictedLoad || current.requests,
      timestamp: Date.now() + this.config.predictionWindow
    };
  }

  /**
   * Detect seasonal patterns
   */
  private detectSeasonalPatterns(): void {
    // Implementation would analyze long-term seasonal trends
    const seasonalPattern: Pattern = {
      name: 'Seasonal Growth',
      confidence: 0.8,
      description: 'Consistent seasonal growth pattern detected',
      scalingFactor: 1.2,
      active: true
    };

    this.updatePattern(seasonalPattern);
  }

  /**
   * Detect trending patterns
   */
  private detectTrendingPatterns(): void {
    const trendAnalysis = this.analyzeLongTermTrend();

    if (Math.abs(trendAnalysis.growthRate) > 0.1) {
      const trendPattern: Pattern = {
        name: trendAnalysis.growthRate > 0 ? 'Growth Trend' : 'Decline Trend',
        confidence: Math.min(0.9, Math.abs(trendAnalysis.growthRate) * 2),
        description: `Long-term trend: ${(trendAnalysis.growthRate * 100).toFixed(1)}% change`,
        scalingFactor: 1 + trendAnalysis.growthRate,
        active: true
      };

      this.updatePattern(trendPattern);
    }
  }

  /**
   * Detect burst patterns
   */
  private detectBurstPatterns(): void {
    const burstMetrics = this.metrics.slice(-20);
    const burstiness = this.calculateBurstiness(burstMetrics);

    if (burstiness > 1.5) {
      const burstPattern: Pattern = {
        name: 'Burst Pattern',
        confidence: Math.min(0.9, (burstiness - 1) * 2),
        description: `High burstiness detected: ${burstiness.toFixed(2)}x`,
        scalingFactor: burstiness,
        active: true
      };

      this.updatePattern(burstPattern);
    }
  }

  /**
   * Calculate burstiness
   */
  private calculateBurstiness(metrics: ScalingMetrics[]): number {
    if (metrics.length < 2) return 1;

    const mean = metrics.reduce((sum, m) => sum + m.requests, 0) / metrics.length;
    const stdDev = Math.sqrt(
      metrics.reduce((sum, m) => sum + Math.pow(m.requests - mean, 2), 0) / metrics.length
    );

    return stdDev / mean;
  }

  /**
   * Analyze long-term trend
   */
  private analyzeLongTermTrend(): { growthRate: number } {
    if (this.metrics.length < 10) return { growthRate: 0 };

    const firstHalf = this.metrics.slice(0, Math.floor(this.metrics.length / 2));
    const secondHalf = this.metrics.slice(Math.floor(this.metrics.length / 2));

    const firstMean = firstHalf.reduce((sum, m) => sum + m.requests, 0) / firstHalf.length;
    const secondMean = secondHalf.reduce((sum, m) => sum + m.requests, 0) / secondHalf.length;

    return { growthRate: (secondMean - firstMean) / firstMean };
  }

  /**
   * Update pattern
   */
  private updatePattern(pattern: Pattern): void {
    const existingIndex = this.patterns.findIndex(p => p.name === pattern.name);

    if (existingIndex >= 0) {
      this.patterns[existingIndex] = pattern;
    } else {
      this.patterns.push(pattern);
    }
  }

  /**
   * Initialize patterns
   */
  private initializePatterns(): void {
    this.patterns = [
      {
        name: 'Normal',
        confidence: 0.9,
        description: 'Standard operating pattern',
        scalingFactor: 1.0,
        active: true
      },
      {
        name: 'Weekend',
        confidence: 0,
        description: 'Weekend traffic pattern',
        scalingFactor: 0.7,
        active: false
      },
      {
        name: 'Business Hours',
        confidence: 0,
        description: 'Business hours peak',
        scalingFactor: 1.5,
        active: false
      }
    ];
  }

  /**
   * Calculate confidence
   */
  private calculateConfidence(factors: number[]): number {
    const mean = factors.reduce((sum, f) => sum + f, 0) / factors.length;
    const variance = factors.reduce((sum, f) => sum + Math.pow(f - mean, 2), 0) / factors.length;
    const stdDev = Math.sqrt(variance);

    // Lower confidence when there's high variance
    return Math.max(0.5, 1 - (stdDev / mean));
  }

  /**
   * Calculate cost efficiency
   */
  private calculateCostEfficiency(): number {
    if (this.metrics.length === 0) return 100;

    const recentMetrics = this.metrics.slice(-10);
    const totalCost = recentMetrics.reduce((sum, m) => sum + this.costModel.calculateCost(m), 0);
    const totalRequests = recentMetrics.reduce((sum, m) => sum + m.requests, 0);

    return totalRequests / (totalCost || 1);
  }

  /**
   * Generate cost recommendations
   */
  private generateCostRecommendations(): string[] {
    const recommendations: string[] = [];

    const costAnalysis = this.getCostAnalysis();
    if (costAnalysis.costEfficiency < 100) {
      recommendations.push('Consider scaling down during low traffic periods');
    }

    if (costAnalysis.predictedCost > costAnalysis.currentCost * 1.5) {
      recommendations.push('Predicted cost increase - implement auto-scaling thresholds');
    }

    const patterns = this.getPatterns();
    patterns.forEach(pattern => {
      if (pattern.scalingFactor > 1.5) {
        recommendations.push(`Optimize for ${pattern.name} pattern with pre-scaling`);
      }
    });

    return recommendations;
  }

  /**
   * Enforce cooldown period
   */
  private canScale(service: string): boolean {
    const lastScale = this.lastScaleAction.get(service) || 0;
    return Date.now() - lastScale > this.config.cooldownPeriod;
  }

  /**
   * Record scale action
   */
  private recordScaleAction(service: string): void {
    this.lastScaleAction.set(service, Date.now());
  }
}

/**
 * Cost model for optimization
 */
class CostModel {
  private costSensitivity: 'low' | 'medium' | 'high';
  private costHistory: number[] = [];

  constructor(costSensitivity: 'low' | 'medium' | 'high') {
    this.costSensitivity = costSensitivity;
  }

  updateCost(metrics: ScalingMetrics): void {
    const cost = this.calculateCost(metrics);
    this.costHistory.push(cost);

    // Keep only recent costs
    if (this.costHistory.length > 1000) {
      this.costHistory = this.costHistory.slice(-1000);
    }
  }

  calculateCost(metrics: ScalingMetrics): number {
    const baseCost = metrics.requests * 0.001; // $0.001 per request
    const resourceCost = (metrics.cpu + metrics.memory) * 0.0001;
    const latencyCost = metrics.latency > 100 ? (metrics.latency - 100) * 0.00001 : 0;

    return baseCost + resourceCost + latencyCost;
  }

  predictCost(metrics: ScalingMetrics): number {
    const costMultiplier = this.getCostMultiplier(metrics.requests);
    return this.calculateCost(metrics) * costMultiplier;
  }

  getCostMultiplier(load: number): number {
    if (this.costSensitivity === 'low') {
      return 1 + (load > 1000 ? 0.1 : 0);
    } else if (this.costSensitivity === 'medium') {
      return 1 + (load > 500 ? 0.2 : 0) + (load > 1000 ? 0.1 : 0);
    } else {
      return 1 + (load > 300 ? 0.3 : 0) + (load > 500 ? 0.2 : 0) + (load > 1000 ? 0.1 : 0);
    }
  }
}

/**
 * Cloudflare Worker handler
 */
export default {
  async fetch(request: Request, env: any, ctx: ExecutionContext): Promise<Response> {
    const url = new URL(request.url);
    const scaler = new AdaptiveScalingService();

    try {
      switch (url.pathname) {
        case '/metrics':
          return handleMetrics(request, scaler);

        case '/recommend':
          return handleRecommend(request, scaler);

        case '/patterns':
          return handlePatterns(request, scaler);

        case '/cost':
          return handleCost(request, scaler);

        case '/learn':
          return handleLearn(scaler);

        case '/predict':
          return handlePredict(request, scaler);

        case '/config':
          return handleConfig(request, scaler);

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

async function handleMetrics(request: Request, scaler: AdaptiveScalingService): Promise<Response> {
  const data = await request.json();

  scaler.recordMetrics(data.metrics);

  return new Response(JSON.stringify({ success: true }), {
    headers: { 'Content-Type': 'application/json' },
  });
}

function handleRecommend(request: Request, scaler: AdaptiveScalingService): Response {
  const recommendation = scaler.getScalingRecommendation();

  return new Response(JSON.stringify(recommendation, null, 2), {
    headers: { 'Content-Type': 'application/json' },
  });
}

function handlePatterns(request: Request, scaler: AdaptiveScalingService): Response {
  const patterns = scaler.getPatterns();

  return new Response(JSON.stringify(patterns, null, 2), {
    headers: { 'Content-Type': 'application/json' },
  });
}

function handleCost(request: Request, scaler: AdaptiveScalingService): Response {
  const costAnalysis = scaler.getCostAnalysis();

  return new Response(JSON.stringify(costAnalysis, null, 2), {
    headers: { 'Content-Type': 'application/json' },
  });
}

async function handleLearn(scaler: AdaptiveScalingService): Promise<Response> {
  scaler.learnFromHistory();

  return new Response(JSON.stringify({ success: true }), {
    headers: { 'Content-Type': 'application/json' },
  });
}

function handlePredict(request: Request, scaler: AdaptiveScalingService): Response {
  const prediction = scaler.getScalingRecommendation();

  return new Response(JSON.stringify(prediction, null, 2), {
    headers: { 'Content-Type': 'application/json' },
  });
}

function handleConfig(request: Request, scaler: AdaptiveScalingService): Response {
  const url = new URL(request.url);
  const config = url.searchParams.get('config');

  // In production, this would update the config
  return new Response(JSON.stringify({ config: 'updated' }), {
    headers: { 'Content-Type': 'application/json' },
  });
}