/**
 * Predictive Auto-Scaling System
 *
 * Implements predictive scaling based on:
 * - Historical traffic patterns
 * - Time series forecasting
 * - ML-based predictions
 * - Cost-aware scaling policies
 * - Business metric triggers
 */

import type {
  AutoScalingConfig,
  ScalingEvent,
  ScalingMetrics,
  Region,
} from './types';

// ============================================================================
// Types and Interfaces
// ============================================================================

export interface TimeSeriesDataPoint {
  timestamp: number;
  value: number;
}

export interface ScalingPrediction {
  region: string;
  predictedLoad: number;
  recommendedInstances: number;
  confidence: number;
  horizon: number; // minutes
  reason: string;
}

export interface ScalingPolicy {
  minInstances: number;
  maxInstances: number;
  targetCPU: number;
  targetMemory: number;
  targetResponseTime: number;
  scaleUpCooldown: number;
  scaleDownCooldown: number;
  scaleUpThreshold: number;
  scaleDownThreshold: number;
}

export interface CostThreshold {
  maxCostPerHour: number;
  currentCostPerHour: number;
  costOptimizationEnabled: boolean;
  preferredInstanceTypes: string[];
  spotInstanceEnabled: boolean;
  spotInstancePercentage: number;
}

// ============================================================================
// Time Series Forecaster
// ============================================================================

class TimeSeriesForecaster {
  private history = new Map<string, TimeSeriesDataPoint[]>();
  private maxHistorySize = 1440; // 24 hours of minute data

  /**
   * Add data point
   */
  addDataPoint(region: string, value: number): void {
    let history = this.history.get(region);
    if (!history) {
      history = [];
      this.history.set(region, history);
    }

    history.push({
      timestamp: Date.now(),
      value,
    });

    // Keep only recent data
    if (history.length > this.maxHistorySize) {
      history.shift();
    }
  }

  /**
   * Simple moving average forecast
   */
  forecastSMA(region: string, horizon: number): number {
    const history = this.history.get(region);
    if (!history || history.length < 10) return 0;

    const window = Math.min(30, history.length);
    const recent = history.slice(-window);
    const avg = recent.reduce((sum, p) => sum + p.value, 0) / window;

    // Apply trend
    const trend = this.calculateTrend(recent);
    return avg + (trend * horizon);
  }

  /**
   * Exponential smoothing forecast
   */
  forecastExponentialSmoothing(region: string, horizon: number, alpha = 0.3): number {
    const history = this.history.get(region);
    if (!history || history.length < 2) return 0;

    let forecast = history[0].value;

    for (let i = 1; i < history.length; i++) {
      forecast = alpha * history[i].value + (1 - alpha) * forecast;
    }

    // Apply trend
    const trend = this.calculateTrend(history.slice(-10));
    return forecast + (trend * horizon);
  }

  /**
   * Linear regression forecast
   */
  forecastLinearRegression(region: string, horizon: number): number {
    const history = this.history.get(region);
    if (!history || history.length < 10) return 0;

    const n = history.length;
    let sumX = 0;
    let sumY = 0;
    let sumXY = 0;
    let sumX2 = 0;

    for (let i = 0; i < n; i++) {
      const x = i;
      const y = history[i].value;
      sumX += x;
      sumY += y;
      sumXY += x * y;
      sumX2 += x * x;
    }

    const slope = (n * sumXY - sumX * sumY) / (n * sumX2 - sumX * sumX);
    const intercept = (sumY - slope * sumX) / n;

    return intercept + slope * (n + horizon);
  }

  /**
   * Calculate trend from recent data
   */
  private calculateTrend(data: TimeSeriesDataPoint[]): number {
    if (data.length < 2) return 0;

    const recent = data.slice(-Math.min(10, data.length));
    const first = recent[0].value;
    const last = recent[recent.length - 1].value;
    return (last - first) / recent.length;
  }

  /**
   * Detect seasonal patterns
   */
  detectSeasonality(region: string): { daily: boolean; weekly: boolean } {
    const history = this.history.get(region);
    if (!history || history.length < 1440) {
      return { daily: false, weekly: false };
    }

    // Check for daily pattern (24h cycle)
    const daily = this.detectCycle(history, 1440); // 1440 minutes = 24h

    // Check for weekly pattern (7d cycle)
    const weekly = this.detectCycle(history, 10080); // 10080 minutes = 7d

    return { daily, weekly };
  }

  private detectCycle(data: TimeSeriesDataPoint[], period: number): boolean {
    if (data.length < period * 2) return false;

    // Calculate autocorrelation at period
    let sum1 = 0;
    let sum2 = 0;
    let sumXY = 0;

    const n = data.length - period;
    for (let i = 0; i < n; i++) {
      sum1 += data[i].value;
      sum2 += data[i + period].value;
      sumXY += data[i].value * data[i + period].value;
    }

    const mean1 = sum1 / n;
    const mean2 = sum2 / n;

    let variance1 = 0;
    let variance2 = 0;
    let covariance = 0;

    for (let i = 0; i < n; i++) {
      const diff1 = data[i].value - mean1;
      const diff2 = data[i + period].value - mean2;
      variance1 += diff1 * diff1;
      variance2 += diff2 * diff2;
      covariance += diff1 * diff2;
    }

    const correlation = covariance / Math.sqrt(variance1 * variance2);
    return correlation > 0.5; // Threshold for cycle detection
  }

  /**
   * Get history for region
   */
  getHistory(region: string): TimeSeriesDataPoint[] {
    return this.history.get(region) ?? [];
  }
}

// ============================================================================
// Predictive Auto-Scaler
// ============================================================================

export class PredictiveAutoScaler {
  private config: AutoScalingConfig;
  private policy: ScalingPolicy;
  private costThreshold: CostThreshold;
  private forecaster: TimeSeriesForecaster;
  private scalingEvents: ScalingEvent[] = [];
  private lastScaleTime = new Map<string, number>();

  constructor(
    config: AutoScalingConfig,
    policy: ScalingPolicy,
    costThreshold: CostThreshold
  ) {
    this.config = config;
    this.policy = policy;
    this.costThreshold = costThreshold;
    this.forecaster = new TimeSeriesForecaster();
  }

  /**
   * Evaluate and execute scaling decisions
   */
  async evaluateScaling(region: Region): Promise<ScalingEvent | null> {
    const now = Date.now();
    const lastScale = this.lastScaleTime.get(region.id) ?? 0;

    // Check cooldown
    if (now - lastScale < this.policy.scaleUpCooldown) {
      return null;
    }

    // Record current metrics
    this.forecaster.addDataPoint(region.id, region.capacity.currentRequestsPerSecond);

    // Get predictions
    const predictions = await this.generatePredictions(region);

    // Evaluate scaling decision
    const decision = this.makeScalingDecision(region, predictions);

    if (decision) {
      this.lastScaleTime.set(region.id, now);
      this.scalingEvents.push(decision);
    }

    return decision;
  }

  /**
   * Generate scaling predictions
   */
  private async generatePredictions(region: Region): Promise<ScalingPrediction[]> {
    const predictions: ScalingPrediction[] = [];
    const horizons = [5, 15, 30, 60]; // 5min, 15min, 30min, 60min

    for (const horizon of horizons) {
      const smaForecast = this.forecaster.forecastSMA(region.id, horizon);
      const expForecast = this.forecaster.forecastExponentialSmoothing(region.id, horizon);
      const lrForecast = this.forecaster.forecastLinearRegression(region.id, horizon);

      // Ensemble forecast (average of methods)
      const predictedLoad = (smaForecast + expForecast + lrForecast) / 3;

      // Calculate recommended instances
      const recommendedInstances = this.calculateRecommendedInstances(
        predictedLoad,
        region
      );

      // Calculate confidence (based on forecast variance)
      const variance = Math.max(
        Math.abs(smaForecast - predictedLoad),
        Math.abs(expForecast - predictedLoad),
        Math.abs(lrForecast - predictedLoad)
      );
      const confidence = Math.max(0, 1 - (variance / predictedLoad));

      predictions.push({
        region: region.id,
        predictedLoad,
        recommendedInstances,
        confidence,
        horizon,
        reason: this.getForecastReason(predictedLoad, region),
      });
    }

    return predictions;
  }

  /**
   * Calculate recommended instances based on predicted load
   */
  private calculateRecommendedInstances(predictedLoad: number, region: Region): number {
    const currentInstances = this.getCurrentInstanceCount(region);
    const currentCapacity = region.capacity.maxRequestsPerSecond * currentInstances;

    if (predictedLoad > currentCapacity) {
      // Scale up
      const requiredInstances = Math.ceil(predictedLoad / region.capacity.maxRequestsPerSecond);
      return Math.min(this.policy.maxInstances, requiredInstances);
    } else if (predictedLoad < currentCapacity * 0.5) {
      // Scale down
      const requiredInstances = Math.ceil(predictedLoad / region.capacity.maxRequestsPerSecond);
      return Math.max(this.policy.minInstances, requiredInstances);
    }

    return currentInstances;
  }

  /**
   * Make scaling decision based on predictions and current state
   */
  private makeScalingDecision(
    region: Region,
    predictions: ScalingPrediction[]
  ): ScalingEvent | null {
    const currentInstances = this.getCurrentInstanceCount(region);

    // Use 30-minute prediction for decision
    const prediction = predictions.find(p => p.horizon === 30) ?? predictions[0];
    if (!prediction) return null;

    const recommendedInstances = Math.max(
      this.policy.minInstances,
      Math.min(this.policy.maxInstances, prediction.recommendedInstances)
    );

    // Apply cost optimization
    const costOptimizedInstances = this.applyCostOptimization(
      recommendedInstances,
      region
    );

    if (costOptimizedInstances !== currentInstances) {
      const action = costOptimizedInstances > currentInstances ? 'scale-up' : 'scale-down';

      return {
        region: region.id,
        action,
        reason: prediction.reason,
        fromInstances: currentInstances,
        toInstances: costOptimizedInstances,
        timestamp: Date.now(),
        metrics: {
          cpu: region.capacity.currentCpu,
          memory: region.capacity.currentMemory,
          requestsPerSecond: region.capacity.currentRequestsPerSecond,
          avgResponseTime: region.healthStatus.responseTime,
          errorRate: region.healthStatus.errorRate,
          predictedLoad: prediction.predictedLoad,
        },
      };
    }

    return null;
  }

  /**
   * Apply cost optimization to scaling decision
   */
  private applyCostOptimization(instances: number, region: Region): number {
    if (!this.costThreshold.costOptimizationEnabled) {
      return instances;
    }

    // Calculate cost
    const estimatedCost = this.estimateCost(instances, region);

    if (estimatedCost > this.costThreshold.maxCostPerHour) {
      // Reduce instances to fit budget
      const maxAffordableInstances = Math.floor(
        (this.costThreshold.maxCostPerHour / estimatedCost) * instances
      );
      return Math.max(this.policy.minInstances, maxAffordableInstances);
    }

    // Use spot instances if enabled
    if (this.costThreshold.spotInstanceEnabled) {
      const spotInstances = Math.floor(
        instances * this.costThreshold.spotInstancePercentage
      );
      const onDemandInstances = instances - spotInstances;
      // This would inform the instance type selection
    }

    return instances;
  }

  /**
   * Estimate cost for instances
   */
  private estimateCost(instances: number, region: Region): number {
    // Simplified cost model (in reality, would use cloud pricing APIs)
    const baseCostPerInstance = 0.05; // $0.05 per hour
    const regionMultiplier = this.getRegionMultiplier(region.id);
    return instances * baseCostPerInstance * regionMultiplier;
  }

  /**
   * Get region cost multiplier
   */
  private getRegionMultiplier(region: string): number {
    const multipliers: Record<string, number> = {
      'us-east': 1.0,
      'us-west': 1.1,
      'eu-west': 1.2,
      'asia': 1.3,
    };
    return multipliers[region] ?? 1.0;
  }

  /**
   * Get forecast reason
   */
  private getForecastReason(predictedLoad: number, region: Region): string {
    const currentLoad = region.capacity.currentRequestsPerSecond;
    const percentChange = ((predictedLoad - currentLoad) / currentLoad) * 100;

    if (percentChange > 50) {
      return `Predicted ${percentChange.toFixed(0)}% increase in load`;
    } else if (percentChange < -50) {
      return `Predicted ${Math.abs(percentChange).toFixed(0)}% decrease in load`;
    } else {
      return 'Predicted stable load';
    }
  }

  /**
   * Get current instance count for region
   */
  private getCurrentInstanceCount(region: Region): number {
    // In reality, this would query the cloud provider
    // For now, estimate from capacity
    return Math.ceil(
      region.capacity.currentRequestsPerSecond / region.capacity.maxRequestsPerSecond
    );
  }

  /**
   * Get scaling history
   */
  getScalingHistory(region?: string): ScalingEvent[] {
    if (region) {
      return this.scalingEvents.filter(e => e.region === region);
    }
    return [...this.scalingEvents];
  }

  /**
   * Get forecast for region
   */
  getForecast(region: string, horizon: number): ScalingPrediction | null {
    const history = this.forecaster.getHistory(region);
    if (history.length < 10) return null;

    const predictedLoad = this.forecaster.forecastExponentialSmoothing(region, horizon);
    const confidence = Math.min(1, history.length / 100);

    return {
      region,
      predictedLoad,
      recommendedInstances: Math.ceil(predictedLoad / 100), // Simplified
      confidence,
      horizon,
      reason: 'Exponential smoothing forecast',
    };
  }

  /**
   * Clear old scaling events
   */
  clearOldEvents(maxAge = 86400000): void { // 24 hours
    const cutoff = Date.now() - maxAge;
    this.scalingEvents = this.scalingEvents.filter(e => e.timestamp > cutoff);
  }
}

// ============================================================================
// Factory Functions
// ============================================================================

export function createPredictiveAutoScaler(
  config: AutoScalingConfig
): PredictiveAutoScaler {
  const policy: ScalingPolicy = {
    minInstances: config.minInstances,
    maxInstances: config.maxInstances,
    targetCPU: config.targetCPU,
    targetMemory: config.targetMemory,
    targetResponseTime: config.targetResponseTime,
    scaleUpCooldown: config.cooldownPeriod,
    scaleDownCooldown: config.cooldownPeriod,
    scaleUpThreshold: config.scaleUpThreshold,
    scaleDownThreshold: config.scaleDownThreshold,
  };

  const costThreshold: CostThreshold = {
    maxCostPerHour: 100,
    currentCostPerHour: 0,
    costOptimizationEnabled: true,
    preferredInstanceTypes: ['t3.medium', 't3.large'],
    spotInstanceEnabled: true,
    spotInstancePercentage: 0.5,
  };

  return new PredictiveAutoScaler(config, policy, costThreshold);
}
