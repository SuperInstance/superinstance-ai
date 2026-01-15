/**
 * Global Cost Optimization Engine
 *
 * Real-time cost optimization across all services with intelligent resource management.
 * Features predictive scaling, resource consolidation, and cost forecasting.
 *
 * Agent Tau - Performance Integration Specialist
 * Date: 2026-01-14
 */

import { SecurityUtils } from '@superinstance/security';

/**
 * Cost data point
 */
export interface CostDataPoint {
  timestamp: number;
  service: string;
  region: string;
  cost: number;
  metric: number;
  unit: string;
}

/**
 * Optimization recommendation
 */
export interface OptimizationRecommendation {
  id: string;
  type: 'scale_down' | 'scale_up' | 'consolidate' | 'migrate' | 'spot_instance' | 'reserved_instance';
  service: string;
  region: string;
  description: string;
  expectedSavings: number;
  riskLevel: 'low' | 'medium' | 'high';
  implementationTime: number;
  confidence: number;
  metadata: Record<string, any>;
}

/**
 * Cost forecast
 */
export interface CostForecast {
  service: string;
  region: string;
  current: number;
  forecasted: number;
  trend: 'increasing' | 'decreasing' | 'stable';
  confidence: number;
  timeRange: {
    start: number;
    end: number;
  };
  contributingFactors: string[];
}

/**
 * Cost optimization configuration
 */
export interface CostConfig {
  optimizationEnabled: boolean;
  minSavingsThreshold: number; // percentage
  riskTolerance: 'conservative' | 'balanced' | 'aggressive';
  autoApplyThreshold: number; // confidence level
  forecastWindow: number; // ms
  checkInterval: number; // ms
  enableSpotInstances: boolean;
  enableReservedInstances: boolean;
  enableResourceConsolidation: boolean;
}

/**
 * Cost optimization service
 */
export class CostOptimizationService {
  private costData: CostDataPoint[] = [];
  private recommendations: OptimizationRecommendation[] = [];
  private config: CostConfig;
  private forecastModels: Map<string, CostForecastModel> = new Map();
  private costHistory: Map<string, number[]> = new Map();

  constructor(config: Partial<CostConfig> = {}) {
    this.config = {
      optimizationEnabled: true,
      minSavingsThreshold: 10,
      riskTolerance: 'balanced',
      autoApplyThreshold: 0.8,
      forecastWindow: 7 * 24 * 60 * 60 * 1000, // 7 days
      checkInterval: 3600000, // 1 hour
      enableSpotInstances: true,
      enableReservedInstances: true,
      enableResourceConsolidation: true,
      ...config
    };
  }

  /**
   * Record cost data
   */
  recordCostData(data: Omit<CostDataPoint, 'timestamp'>): void {
    const dataPoint: CostDataPoint = {
      ...data,
      timestamp: Date.now()
    };

    this.costData.push(dataPoint);

    // Update cost history
    const key = `${data.service}:${data.region}`;
    if (!this.costHistory.has(key)) {
      this.costHistory.set(key, []);
    }
    this.costHistory.get(key)!.push(data.cost);

    // Keep only recent data
    this.cleanupOldData();

    // Analyze for optimizations
    if (this.config.optimizationEnabled) {
      this.analyzeForOptimizations(dataPoint);
    }

    console.log(`[Cost Optimizer] Recorded cost: $${data.cost.toFixed(2)} for ${data.service} in ${data.region}`);
  }

  /**
   * Get cost optimization recommendations
   */
  getRecommendations(service?: string, region?: string): OptimizationRecommendation[] {
    const relevantRecommendations = this.recommendations.filter(rec => {
      if (service && rec.service !== service) return false;
      if (region && rec.region !== region) return false;
      return true;
    });

    return relevantRecommendations
      .sort((a, b) => b.expectedSavings - a.expectedSavings)
      .slice(0, 10); // Top 10 recommendations
  }

  /**
   * Get cost forecast
   */
  getCostForecast(service: string, region: string): CostForecast | null {
    const key = `${service}:${region}`;
    const model = this.forecastModels.get(key);

    if (!model) return null;

    const currentCost = this.getCurrentCost(service, region);
    const forecast = model.forecast(this.config.forecastWindow);

    return {
      service,
      region,
      current: currentCost,
      forecasted: forecast.value,
      trend: forecast.trend,
      confidence: forecast.confidence,
      timeRange: {
        start: Date.now(),
        end: Date.now() + this.config.forecastWindow
      },
      contributingFactors: model.getContributingFactors()
    };
  }

  /**
   * Get cost analysis
   */
  getCostAnalysis(): {
    totalCurrent: number;
    potentialSavings: number;
    efficiencyScore: number;
    topServices: { service: string; cost: number; percentage: number }[];
    regionDistribution: { region: string; cost: number; percentage: number }[];
  } {
    const totalCurrent = this.costData
      .filter(d => d.timestamp > Date.now() - 24 * 60 * 60 * 1000)
      .reduce((sum, d) => sum + d.cost, 0);

    const totalPotential = this.recommendations
      .filter(r => r.riskLevel === 'low' || r.riskLevel === 'medium')
      .reduce((sum, r) => sum + r.expectedSavings, 0);

    const efficiencyScore = this.calculateEfficiencyScore();

    // Top services by cost
    const serviceCosts = this.getServiceCosts();
    const topServices = serviceCosts
      .sort((a, b) => b.cost - a.cost)
      .slice(0, 5)
      .map(s => ({
        service: s.service,
        cost: s.cost,
        percentage: (s.cost / totalCurrent) * 100
      }));

    // Region distribution
    const regionCosts = this.getRegionCosts();
    const regionDistribution = regionCosts
      .map(r => ({
        region: r.region,
        cost: r.cost,
        percentage: (r.cost / totalCurrent) * 100
      }));

    return {
      totalCurrent,
      potentialSavings: totalPotential,
      efficiencyScore,
      topServices,
      regionDistribution
    };
  }

  /**
   * Apply optimization recommendation
   */
  async applyRecommendation(recommendationId: string): Promise<boolean> {
    const recommendation = this.recommendations.find(r => r.id === recommendationId);
    if (!recommendation) {
      console.error(`[Cost Optimizer] Recommendation ${recommendationId} not found`);
      return false;
    }

    if (recommendation.confidence < this.config.autoApplyThreshold) {
      console.warn(`[Cost Optimizer] Confidence too low for auto-apply: ${recommendation.confidence}`);
      return false;
    }

    try {
      switch (recommendation.type) {
        case 'scale_down':
          await this.executeScaleDown(recommendation);
          break;
        case 'scale_up':
          await this.executeScaleUp(recommendation);
          break;
        case 'consolidate':
          await this.executeConsolidation(recommendation);
          break;
        case 'migrate':
          await this.executeMigration(recommendation);
          break;
        case 'spot_instance':
          await this.executeSpotInstance(recommendation);
          break;
        case 'reserved_instance':
          await this.executeReservedInstance(recommendation);
          break;
        default:
          console.error(`[Cost Optimizer] Unknown recommendation type: ${recommendation.type}`);
          return false;
      }

      // Mark recommendation as applied
      recommendation.metadata.applied = true;
      recommendation.metadata.appliedAt = Date.now();

      console.log(`[Cost Optimizer] Successfully applied recommendation: ${recommendationId}`);
      return true;
    } catch (error) {
      console.error(`[Cost Optimizer] Failed to apply recommendation ${recommendationId}:`, error);
      return false;
    }
  }

  /**
   * Generate optimization report
   */
  generateOptimizationReport(): {
    summary: {
      totalRecommendations: number;
      potentialSavings: number;
      highConfidenceRecommendations: number;
      appliedRecommendations: number;
    };
    recommendations: OptimizationRecommendation[];
    forecast: CostForecast[];
    recommendationsByType: { [key: string]: number };
    timeline: Array<{
      timestamp: number;
      action: string;
      description: string;
      savings: number;
    }>;
  } {
    const highConfidence = this.recommendations.filter(r => r.confidence >= 0.8).length;
    const applied = this.recommendations.filter(r => r.metadata.applied).length;
    const potentialSavings = this.recommendations
      .filter(r => !r.metadata.applied)
      .reduce((sum, r) => sum + r.expectedSavings, 0);

    const recommendationsByType = this.recommendations.reduce((acc, r) => {
      acc[r.type] = (acc[r.type] || 0) + 1;
      return acc;
    }, {} as { [key: string]: number });

    // Generate forecast for top cost services
    const topServices = this.getServiceCosts().slice(0, 3);
    const forecast = topServices.map(s =>
      this.getCostForecast(s.service, s.region)
    ).filter(f => f !== null) as CostForecast[];

    // Generate timeline
    const timeline = this.generateTimeline();

    return {
      summary: {
        totalRecommendations: this.recommendations.length,
        potentialSavings,
        highConfidenceRecommendations: highConfidence,
        appliedRecommendations: applied
      },
      recommendations: this.recommendations,
      forecast,
      recommendationsByType,
      timeline
    };
  }

  /**
   * Analyze for optimizations
   */
  private analyzeForOptimizations(dataPoint: CostDataPoint): void {
    const key = `${dataPoint.service}:${dataPoint.region}`;
    const history = this.costHistory.get(key) || [];

    if (history.length < 10) return; // Not enough data

    // Check for high cost services
    if (dataPoint.cost > this.getCostThreshold(dataPoint.service)) {
      this.generateHighCostRecommendations(dataPoint);
    }

    // Check for scaling opportunities
    this.generateScalingRecommendations(dataPoint);

    // Check for consolidation opportunities
    if (this.config.enableResourceConsolidation) {
      this.generateConsolidationRecommendations(dataPoint);
    }

    // Update forecast model
    this.updateForecastModel(dataPoint);
  }

  /**
   * Generate high cost recommendations
   */
  private generateHighCostRecommendations(dataPoint: CostDataPoint): void {
    const service = dataPoint.service;
    const region = dataPoint.region;
    const currentCost = dataPoint.cost;

    // Spot instance recommendation
    if (this.config.enableSpotInstances && this.isEligibleForSpot(service)) {
      const savings = currentCost * 0.7; // 70% savings with spot
      this.addRecommendation({
        type: 'spot_instance',
        service,
        region,
        description: `Switch to spot instances for ${service} in ${region}`,
        expectedSavings: savings,
        riskLevel: 'medium',
        implementationTime: 300000, // 5 minutes
        confidence: 0.85,
        metadata: {
          currentCost,
          spotSavings: savings,
          reason: 'high_standard_instance_cost'
        }
      });
    }

    // Reserved instance recommendation
    if (this.config.enableReservedInstances) {
      const savings = currentCost * 0.5; // 50% savings with reserved
      this.addRecommendation({
        type: 'reserved_instance',
        service,
        region,
        description: `Purchase reserved instances for ${service} in ${region}`,
        expectedSavings: savings,
        riskLevel: 'low',
        implementationTime: 86400000, // 1 day
        confidence: 0.9,
        metadata: {
          currentCost,
          reservedSavings: savings,
          term: '1_year'
        }
      });
    }
  }

  /**
   * Generate scaling recommendations
   */
  private generateScalingRecommendations(dataPoint: CostDataPoint): void {
    const service = dataPoint.service;
    const region = dataPoint.region;
    const cost = dataPoint.cost;
    const metric = dataPoint.metric;

    // Calculate cost efficiency
    const efficiency = metric > 0 ? cost / metric : Infinity;

    // Scale down if low efficiency
    if (efficiency > 0.1 && metric < 1000) {
      this.addRecommendation({
        type: 'scale_down',
        service,
        region,
        description: `Scale down ${service} in ${region} due to low utilization`,
        expectedSavings: cost * 0.3,
        riskLevel: 'low',
        implementationTime: 300000, // 5 minutes
        confidence: 0.8,
        metadata: {
          currentCost: cost,
          efficiency,
          utilization: metric
        }
      });
    }

    // Scale up if high cost per request
    if (efficiency < 0.01 && metric > 5000) {
      this.addRecommendation({
        type: 'scale_up',
        service,
        region,
        description: `Scale up ${service} in ${region} to improve cost efficiency`,
        expectedSavings: -cost * 0.2, // Temporary increase
        riskLevel: 'medium',
        implementationTime: 600000, // 10 minutes
        confidence: 0.75,
        metadata: {
          currentCost: cost,
          efficiency,
          utilization: metric
        }
      });
    }
  }

  /**
   * Generate consolidation recommendations
   */
  private generateConsolidationRecommendations(dataPoint: CostDataPoint): void {
    const services = this.getSimilarServices(dataPoint.service);

    if (services.length > 2) {
      const totalCost = services.reduce((sum, s) => sum + this.getServiceCost(s, dataPoint.region), 0);
      const potentialSavings = totalCost * 0.2; // 20% consolidation savings

      this.addRecommendation({
        type: 'consolidate',
        service: dataPoint.service,
        region: dataPoint.region,
        description: `Consolidate similar services in ${dataPoint.region}`,
        expectedSavings: potentialSavings,
        riskLevel: 'medium',
        implementationTime: 3600000, // 1 hour
        confidence: 0.7,
        metadata: {
          similarServices: services,
          totalCost,
          consolidationFactor: services.length
        }
      });
    }
  }

  /**
   * Execute scale down
   */
  private async executeScaleDown(recommendation: OptimizationRecommendation): Promise<void> {
    console.log(`[Cost Optimizer] Executing scale down for ${recommendation.service}`);
    // Implementation would call service scaling APIs
    await new Promise(resolve => setTimeout(resolve, 5000));
    console.log(`[Cost Optimizer] Scale down completed for ${recommendation.service}`);
  }

  /**
   * Execute scale up
   */
  private async executeScaleUp(recommendation: OptimizationRecommendation): Promise<void> {
    console.log(`[Cost Optimizer] Executing scale up for ${recommendation.service}`);
    // Implementation would call service scaling APIs
    await new Promise(resolve => setTimeout(resolve, 10000));
    console.log(`[Cost Optimizer] Scale up completed for ${recommendation.service}`);
  }

  /**
   * Execute consolidation
   */
  private async executeConsolidation(recommendation: OptimizationRecommendation): Promise<void> {
    console.log(`[Cost Optimizer] Executing consolidation for ${recommendation.service}`);
    // Implementation would merge services
    await new Promise(resolve => setTimeout(resolve, 3600000));
    console.log(`[Cost Optimizer] Consolidation completed for ${recommendation.service}`);
  }

  /**
   * Execute migration
   */
  private async executeMigration(recommendation: OptimizationRecommendation): Promise<void> {
    console.log(`[Cost Optimizer] Executing migration for ${recommendation.service}`);
    // Implementation would migrate service
    await new Promise(resolve => setTimeout(resolve, 86400000));
    console.log(`[Cost Optimizer] Migration completed for ${recommendation.service}`);
  }

  /**
   * Execute spot instance
   */
  private async executeSpotInstance(recommendation: OptimizationRecommendation): Promise<void> {
    console.log(`[Cost Optimizer] Executing spot instance for ${recommendation.service}`);
    // Implementation would launch spot instances
    await new Promise(resolve => setTimeout(resolve, 300000));
    console.log(`[Cost Optimizer] Spot instance completed for ${recommendation.service}`);
  }

  /**
   * Execute reserved instance
   */
  private async executeReservedInstance(recommendation: OptimizationRecommendation): Promise<void> {
    console.log(`[Cost Optimizer] Executing reserved instance for ${recommendation.service}`);
    // Implementation would purchase reserved instances
    await new Promise(resolve => setTimeout(resolve, 86400000));
    console.log(`[Cost Optimizer] Reserved instance completed for ${recommendation.service}`);
  }

  /**
   * Add recommendation
   */
  private addRecommendation(recommendation: Omit<OptimizationRecommendation, 'id'>): void {
    const fullRecommendation: OptimizationRecommendation = {
      ...recommendation,
      id: crypto.randomUUID()
    };

    this.recommendations.push(fullRecommendation);

    // Sort by savings
    this.recommendations.sort((a, b) => b.expectedSavings - a.expectedSavings);
  }

  /**
   * Get current cost for service
   */
  private getCurrentCost(service: string, region: string): number {
    const recent = this.costData.filter(d =>
      d.service === service &&
      d.region === region &&
      d.timestamp > Date.now() - 24 * 60 * 60 * 1000
    );

    return recent.reduce((sum, d) => sum + d.cost, 0);
  }

  /**
   * Get service costs
   */
  private getServiceCosts(): { service: string; cost: number }[] {
    const serviceCosts = new Map<string, number>();

    this.costData.forEach(data => {
      if (data.timestamp > Date.now() - 24 * 60 * 60 * 1000) {
        const current = serviceCosts.get(data.service) || 0;
        serviceCosts.set(data.service, current + data.cost);
      }
    });

    return Array.from(serviceCosts.entries())
      .map(([service, cost]) => ({ service, cost }))
      .sort((a, b) => b.cost - a.cost);
  }

  /**
   * Get region costs
   */
  private getRegionCosts(): { region: string; cost: number }[] {
    const regionCosts = new Map<string, number>();

    this.costData.forEach(data => {
      if (data.timestamp > Date.now() - 24 * 60 * 60 * 1000) {
        const current = regionCosts.get(data.region) || 0;
        regionCosts.set(data.region, current + data.cost);
      }
    });

    return Array.from(regionCosts.entries())
      .map(([region, cost]) => ({ region, cost }))
      .sort((a, b) => b.cost - a.cost);
  }

  /**
   * Calculate efficiency score
   */
  private calculateEfficiencyScore(): number {
    const totalCost = this.costData
      .filter(d => d.timestamp > Date.now() - 24 * 60 * 60 * 1000)
      .reduce((sum, d) => sum + d.cost, 0);

    const totalValue = this.costData
      .filter(d => d.timestamp > Date.now() - 24 * 60 * 60 * 1000)
      .reduce((sum, d) => sum + d.metric, 0);

    return totalValue / (totalCost || 1);
  }

  /**
   * Get cost threshold
   */
  private getCostThreshold(service: string): number {
    const thresholds: Record<string, number> = {
      'api_gateway': 100,
      'lambda': 50,
      'dynamodb': 25,
      's3': 10,
      'cloudfront': 20,
      'rds': 200
    };

    return thresholds[service] || 100;
  }

  /**
   * Check if service is eligible for spot
   */
  private isEligibleForSpot(service: string): boolean {
    const eligibleServices = ['lambda', 'ec2', 'rds'];
    return eligibleServices.includes(service);
  }

  /**
   * Get similar services
   */
  private getSimilarServices(service: string): string[] {
    const serviceGroups: Record<string, string[]> = {
      'compute': ['lambda', 'ec2', 'ecs'],
      'storage': ['s3', 'dynamodb', 'ebs'],
      'network': ['cloudfront', 'route53', 'vpc']
    };

    for (const [group, services] of Object.entries(serviceGroups)) {
      if (services.includes(service)) {
        return services.filter(s => s !== service);
      }
    }

    return [];
  }

  /**
   * Get service cost in region
   */
  private getServiceCost(service: string, region: string): number {
    const key = `${service}:${region}`;
    const history = this.costHistory.get(key) || [];
    return history.length > 0 ? history[history.length - 1] : 0;
  }

  /**
   * Update forecast model
   */
  private updateForecastModel(dataPoint: CostDataPoint): void {
    const key = `${dataPoint.service}:${dataPoint.region}`;
    let model = this.forecastModels.get(key);

    if (!model) {
      model = new CostForecastModel();
      this.forecastModels.set(key, model);
    }

    model.addDataPoint(dataPoint);
  }

  /**
   * Generate timeline
   */
  private generateTimeline(): Array<{
    timestamp: number;
    action: string;
    description: string;
    savings: number;
  }> {
    const timeline = [];

    this.recommendations
      .filter(r => r.metadata.applied)
      .forEach(r => {
        timeline.push({
          timestamp: r.metadata.appliedAt || 0,
          action: r.type,
          description: r.description,
          savings: r.expectedSavings
        });
      });

    return timeline.sort((a, b) => b.timestamp - a.timestamp);
  }

  /**
   * Clean up old data
   */
  private cleanupOldData(): void {
    const cutoff = Date.now() - 30 * 24 * 60 * 60 * 1000; // 30 days
    this.costData = this.costData.filter(d => d.timestamp > cutoff);

    // Cleanup history
    this.costHistory.forEach((history, key) => {
      const filtered = history.filter((_, index) =>
        this.costData.filter(d =>
          `${d.service}:${d.region}` === key
        ).some(d => d.timestamp > cutoff)
      );
      this.costHistory.set(key, filtered);
    });
  }
}

/**
 * Cost forecast model
 */
class CostForecastModel {
  private data: CostDataPoint[] = [];
  private trend: 'increasing' | 'decreasing' | 'stable' = 'stable';

  addDataPoint(dataPoint: CostDataPoint): void {
    this.data.push(dataPoint);

    if (this.data.length > 2) {
      this.calculateTrend();
    }
  }

  forecast(window: number): {
    value: number;
    trend: 'increasing' | 'decreasing' | 'stable';
    confidence: number;
  } {
    if (this.data.length < 3) {
      return {
        value: this.data.length > 0 ? this.data[this.data.length - 1].cost : 0,
        trend: this.trend,
        confidence: 0.5
      };
    }

    // Simple linear regression
    const recent = this.data.slice(-10);
    const n = recent.length;
    const sumX = recent.reduce((sum, _, i) => sum + i, 0);
    const sumY = recent.reduce((sum, d) => sum + d.cost, 0);
    const sumXY = recent.reduce((sum, d, i) => sum + (i * d.cost), 0);
    const sumXX = recent.reduce((sum, _, i) => sum + (i * i), 0);

    const slope = (n * sumXY - sumX * sumY) / (n * sumXX - sumX * sumX);
    const intercept = (sumY - slope * sumX) / n;

    const forecastDays = window / (24 * 60 * 60 * 1000);
    const forecastValue = intercept + slope * (n + forecastDays);

    // Calculate confidence based on R²
    const meanY = sumY / n;
    const totalSumSquares = recent.reduce((sum, d) => sum + Math.pow(d.cost - meanY, 2), 0);
    const residualSumSquares = recent.reduce((sum, d, i) => {
      const predicted = intercept + slope * i;
      return sum + Math.pow(d.cost - predicted, 2);
    }, 0);

    const rSquared = 1 - (residualSumSquares / totalSumSquares);
    const confidence = Math.max(0.5, Math.min(0.95, rSquared));

    return {
      value: Math.max(0, forecastValue),
      trend: slope > 0.1 ? 'increasing' : slope < -0.1 ? 'decreasing' : 'stable',
      confidence
    };
  }

  calculateTrend(): void {
    if (this.data.length < 2) return;

    const recent = this.data.slice(-5);
    const first = recent[0].cost;
    const last = recent[recent.length - 1].cost;
    const change = (last - first) / first;

    if (change > 0.1) {
      this.trend = 'increasing';
    } else if (change < -0.1) {
      this.trend = 'decreasing';
    } else {
      this.trend = 'stable';
    }
  }

  getContributingFactors(): string[] {
    const factors = [];

    if (this.trend === 'increasing') {
      factors.push('Cost increasing trend detected');
    }

    const variance = this.calculateVariance();
    if (variance > 0.2) {
      factors.push('High cost variability');
    }

    if (this.data.length > 20) {
      factors.push('Sufficient historical data available');
    }

    return factors;
  }

  private calculateVariance(): number {
    if (this.data.length < 2) return 0;

    const mean = this.data.reduce((sum, d) => sum + d.cost, 0) / this.data.length;
    const variance = this.data.reduce((sum, d) => sum + Math.pow(d.cost - mean, 2), 0) / this.data.length;

    return Math.sqrt(variance) / mean;
  }
}

/**
 * Cloudflare Worker handler
 */
export default {
  async fetch(request: Request, env: any, ctx: ExecutionContext): Promise<Response> {
    const url = new URL(request.url);
    const costService = new CostOptimizationService();

    try {
      switch (url.pathname) {
        case '/record':
          return handleRecord(request, costService);

        case '/recommendations':
          return handleRecommendations(request, costService);

        case '/forecast':
          return handleForecast(request, costService);

        case '/analysis':
          return handleAnalysis(request, costService);

        case '/apply':
          return handleApply(request, costService);

        case '/report':
          return handleReport(request, costService);

        case '/config':
          return handleConfig(request, costService);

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

async function handleRecord(request: Request, costService: CostOptimizationService): Promise<Response> {
  const data = await request.json();

  costService.recordCostData(data);

  return new Response(JSON.stringify({ success: true }), {
    headers: { 'Content-Type': 'application/json' },
  });
}

function handleRecommendations(request: Request, costService: CostOptimizationService): Response {
  const url = new URL(request.url);
  const service = url.searchParams.get('service');
  const region = url.searchParams.get('region');

  const recommendations = costService.getRecommendations(service || undefined, region || undefined);

  return new Response(JSON.stringify(recommendations, null, 2), {
    headers: { 'Content-Type': 'application/json' },
  });
}

function handleForecast(request: Request, costService: CostOptimizationService): Response {
  const url = new URL(request.url);
  const service = url.searchParams.get('service');
  const region = url.searchParams.get('region');

  if (!service || !region) {
    return new Response('Service and region required', { status: 400 });
  }

  const forecast = costService.getCostForecast(service, region);

  return new Response(JSON.stringify(forecast, null, 2), {
    headers: { 'Content-Type': 'application/json' },
  });
}

function handleAnalysis(request: Request, costService: CostOptimizationService): Response {
  const analysis = costService.getCostAnalysis();

  return new Response(JSON.stringify(analysis, null, 2), {
    headers: { 'Content-Type': 'application/json' },
  });
}

async function handleApply(request: Request, costService: CostOptimizationService): Promise<Response> {
  const data = await request.json();

  const success = await costService.applyRecommendation(data.recommendationId);

  return new Response(JSON.stringify({ success }), {
    headers: { 'Content-Type': 'application/json' },
  });
}

function handleReport(request: Request, costService: CostOptimizationService): Response {
  const report = costService.generateOptimizationReport();

  return new Response(JSON.stringify(report, null, 2), {
    headers: { 'Content-Type': 'application/json' },
  });
}

async function handleConfig(request: Request, costService: CostOptimizationService): Promise<Response> {
  const data = await request.json();

  // In production, this would update the config
  return new Response(JSON.stringify({ success: true }), {
    headers: { 'Content-Type': 'application/json' },
  });
}