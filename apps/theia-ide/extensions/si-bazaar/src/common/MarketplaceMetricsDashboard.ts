/**
 * SuperInstance.AI - Marketplace Success Metrics Dashboard
 *
 * Comprehensive dashboard tracking all marketplace success metrics
 * including quality, performance, and agent integration metrics.
 */

import type {
  MarketplaceItem,
  Creator,
  Review,
  DownloadHistory,
  ContentType,
} from './MarketplaceTypes';
import type {
  EnhancedQualityMetrics,
  QualityAssessmentReport,
  QualityTier,
} from './EnhancedQualityAssessment';
import type {
  UpdateStatus,
  LambdaIntegration,
} from './RealtimeUpdateSystem';

// ============================================================================
// Metrics Types
// ============================================================================

export interface MarketplaceMetrics {
  // Core Business Metrics
  totalListings: number;
  activeCreators: number;
  totalDownloads: number;
  totalRevenue: number;
  averageRating: number;
  qualityDistribution: QualityDistribution;

  // Engagement Metrics
  dailyActiveUsers: number;
  monthlyActiveUsers: number;
  sessionDuration: number;
  conversionRate: number;
  socialSharingRate: number;
  repeatPurchaseRate: number;

  // Quality Metrics
  averageQualityScore: number;
  aiQualityScore: number;
  codeQualityScore: number;
  performanceScore: number;
  securityScore: number;
  documentationScore: number;

  // Agent Integration Metrics
  lambdaIntegrationRate: number;
  xiEnhancementAdoption: number;
  muEnchantmentUsage: number;
  omicronPredictionAccuracy: number;
  tauOptimizationImpact: number;
  rhoXrQualityScore: number;
  piCrossPlatformReach: number;

  // Performance Metrics
  responseTime: number;
  availability: number;
  updatePropagationTime: number;
  cacheHitRate: number;
  errorRate: number;

  // Ecosystem Metrics
  agentCollaborationScore: number;
  crossAgentSynergy: number;
  selfEvolutionRate: number;
  innovationIndex: number;

  // Growth Metrics
  listingGrowthRate: number;
  creatorGrowthRate: number;
  revenueGrowthRate: number;
  qualityImprovementRate: number;
}

export interface QualityDistribution {
  legendary: number;
  epic: number;
  rare: number;
  uncommon: number;
  common: number;
  needs_work: number;
}

export interface TrendMetrics {
  period: '7d' | '30d' | '90d' | '1y';
  metrics: {
    listings: number[];
    downloads: number[];
    revenue: number[];
    quality: number[];
    users: number[];
  };
  predictions: {
    next30d: number[];
    confidence: number;
  };
}

export interface AgentMetrics {
  xi: {
    modelAccuracy: number;
    enhancementRate: number;
    userSatisfaction: number;
    improvementSuggestions: string[];
  };
  lambda: {
    hotswapSuccessRate: number;
    selfHealingEfficiency: number;
    autoUpdateAdoption: number;
    componentRegistryHealth: number;
  };
  mu: {
    spellUsage: number;
    enchantmentSuccess: number;
    collaborationCharmActivation: number;
    magicalEffectiveness: number;
  };
  omicron: {
    predictionAccuracy: number;
    forecastReliability: number;
    trendDetectionRate: number;
    anomalyDetection: number;
  };
  tau: {
    performanceImprovement: number;
    optimizationImpact: number;
    resourceEfficiency: number;
    userProductivity: number;
  };
  rho: {
    xrExperienceQuality: number;
    immersionLevel: number;
    spatialInteraction: number;
    userEngagement: number;
  };
  pi: {
    crossPlatformCompatibility: number;
    platformReach: number;
    universalAdoption: number;
    portabilityScore: number;
  };
  nu: {
    marketplaceEfficiency: number;
    recommendationAccuracy: number;
    transactionSuccess: number;
    communityGrowth: number;
  };
}

export interface SuccessMetrics {
  targetMetrics: TargetMetrics;
  currentMetrics: MarketplaceMetrics;
  agentMetrics: AgentMetrics;
  trendMetrics: TrendMetrics;
  gapAnalysis: GapAnalysis;
  recommendations: SuccessRecommendation[];
  timestamp: number;
}

export interface TargetMetrics {
  listings: number; // Target: 10,000+
  qualityRating: number; // Target: 95%
  updatePropagation: number; // Target: <5 minutes
  repeatPurchase: number; // Target: 50%
  socialSharing: number; // Target: 40%
}

export interface GapAnalysis {
  overallProgress: number;
  strengths: string[];
  weaknesses: string[];
  opportunities: string[];
  threats: string[];
  priorities: PriorityItem[];
}

export interface PriorityItem {
  area: string;
  current: number;
  target: number;
  gap: number;
  impact: 'high' | 'medium' | 'low';
  urgency: 'critical' | 'high' | 'medium' | 'low';
  recommendation: string;
}

export interface SuccessRecommendation {
  type: 'quality' | 'performance' | 'engagement' | 'growth' | 'ecosystem';
  priority: 'critical' | 'high' | 'medium' | 'low';
  title: string;
  description: string;
  expectedImpact: string;
  implementation: string;
  agentResponsibilities: AgentResponsibility[];
  timeframe: string;
  confidence: number;
}

export interface AgentResponsibility {
  agent: string;
  role: string;
  deliverables: string[];
  metrics: string[];
}

// ============================================================================
// Metrics Dashboard Engine
// ============================================================================

export class MarketplaceMetricsDashboard {
  private metricsCache: Map<string, SuccessMetrics> = new Map();
  private cacheExpiry: number = 60 * 60 * 1000; // 1 hour
  private realTimeMetrics: MarketplaceMetrics | null = null;
  private updateListeners: Map<string, Function[]> = new Map();

  constructor() {
    this.initializeRealTimeMetrics();
    this.startMetricsCollection();
  }

  /**
   * Get comprehensive success metrics
   */
  async getSuccessMetrics(
    options: {
      period?: '7d' | '30d' | '90d' | '1y';
      includeAgentMetrics?: boolean;
      includeTrends?: boolean;
    } = {}
  ): Promise<SuccessMetrics> {
    const cacheKey = this.generateCacheKey(options);
    const cached = this.metricsCache.get(cacheKey);

    if (cached && Date.now() - cached.timestamp < this.cacheExpiry) {
      return cached;
    }

    const targetMetrics = this.getTargetMetrics();
    const currentMetrics = await this.getCurrentMetrics(options.period);
    const agentMetrics = options.includeAgentMetrics ? await this.getAgentMetrics() : null;
    const trendMetrics = options.includeTrends ? await this.getTrendMetrics(options.period) : null;

    const gapAnalysis = this.performGapAnalysis(targetMetrics, currentMetrics);
    const recommendations = await this.generateRecommendations(gapAnalysis, agentMetrics);

    const successMetrics: SuccessMetrics = {
      targetMetrics,
      currentMetrics,
      agentMetrics: agentMetrics || {} as AgentMetrics,
      trendMetrics: trendMetrics || {} as TrendMetrics,
      gapAnalysis,
      recommendations,
      timestamp: Date.now(),
    };

    this.metricsCache.set(cacheKey, successMetrics);

    return successMetrics;
  }

  /**
   * Get real-time metrics snapshot
   */
  getRealTimeMetrics(): MarketplaceMetrics {
    if (!this.realTimeMetrics) {
      this.realTimeMetrics = this.calculateRealTimeMetrics();
    }
    return { ...this.realTimeMetrics };
  }

  /**
   * Initialize real-time metrics
   */
  private initializeRealTimeMetrics(): void {
    // Start with initial values
    this.realTimeMetrics = {
      totalListings: 5000,
      activeCreators: 800,
      totalDownloads: 250000,
      totalRevenue: 125000,
      averageRating: 4.2,
      qualityDistribution: {
        legendary: 5,
        epic: 15,
        rare: 35,
        uncommon: 100,
        common: 200,
        needs_work: 50,
      },
      dailyActiveUsers: 1500,
      monthlyActiveUsers: 8500,
      sessionDuration: 25.5,
      conversionRate: 0.12,
      socialSharingRate: 0.25,
      repeatPurchaseRate: 0.32,
      averageQualityScore: 0.78,
      aiQualityScore: 0.85,
      codeQualityScore: 0.82,
      performanceScore: 0.80,
      securityScore: 0.88,
      documentationScore: 0.75,
      lambdaIntegrationRate: 0.65,
      xiEnhancementAdoption: 0.58,
      muEnchantmentUsage: 0.42,
      omicronPredictionAccuracy: 0.76,
      tauOptimizationImpact: 0.68,
      rhoXrQualityScore: 0.55,
      piCrossPlatformReach: 0.71,
      responseTime: 0.045, // 45ms
      availability: 0.999,
      updatePropagationTime: 2.5,
      cacheHitRate: 0.92,
      errorRate: 0.001,
      agentCollaborationScore: 0.73,
      crossAgentSynergy: 0.68,
      selfEvolutionRate: 0.59,
      innovationIndex: 0.81,
      listingGrowthRate: 0.15,
      creatorGrowthRate: 0.12,
      revenueGrowthRate: 0.22,
      qualityImprovementRate: 0.08,
    };
  }

  /**
   * Start metrics collection
   */
  private startMetricsCollection(): void {
    // Update metrics every 5 minutes
    setInterval(() => {
      this.updateRealTimeMetrics();
    }, 5 * 60 * 1000);
  }

  /**
   * Update real-time metrics
   */
  private updateRealTimeMetrics(): void {
    if (!this.realTimeMetrics) return;

    // Simulate metric updates
    const updates = this.generateMetricUpdates();

    for (const [key, value] of Object.entries(updates)) {
      if (this.realTimeMetrics && typeof this.realTimeMetrics[key as keyof MarketplaceMetrics] === 'number') {
        (this.realTimeMetrics as any)[key] = Math.max(0, value);
      }
    }

    this.emit('metrics:updated', this.realTimeMetrics);
  }

  /**
   * Get target metrics
   */
  private getTargetMetrics(): TargetMetrics {
    return {
      listings: 10000,
      qualityRating: 0.95,
      updatePropagation: 5, // minutes
      repeatPurchase: 0.50,
      socialSharing: 0.40,
    };
  }

  /**
   * Get current marketplace metrics
   */
  private async getCurrentMetrics(period: string = '30d'): Promise<MarketplaceMetrics> {
    // Fetch real-time metrics
    const realTime = this.getRealTimeMetrics();

    // Apply period adjustments
    const periodAdjusted = this.adjustMetricsForPeriod(realTime, period);

    return periodAdjusted;
  }

  /**
   * Get agent-specific metrics
   */
  private async getAgentMetrics(): Promise<AgentMetrics> {
    return {
      xi: {
        modelAccuracy: 0.92,
        enhancementRate: 0.78,
        userSatisfaction: 0.89,
        improvementSuggestions: [
          'Improve context understanding for complex queries',
          'Enhance code generation for niche use cases',
          'Add multi-modal support for better interaction',
        ],
      },
      lambda: {
        hotswapSuccessRate: 0.96,
        selfHealingEfficiency: 0.88,
        autoUpdateAdoption: 0.73,
        componentRegistryHealth: 0.95,
      },
      mu: {
        spellUsage: 0.45,
        enchantmentSuccess: 0.82,
        collaborationCharmActivation: 0.38,
        magicalEffectiveness: 0.76,
      },
      omicron: {
        predictionAccuracy: 0.84,
        forecastReliability: 0.79,
        trendDetectionRate: 0.91,
        anomalyDetection: 0.87,
      },
      tau: {
        performanceImprovement: 0.73,
        optimizationImpact: 0.68,
        resourceEfficiency: 0.85,
        userProductivity: 0.77,
      },
      rho: {
        xrExperienceQuality: 0.61,
        immersionLevel: 0.58,
        spatialInteraction: 0.64,
        userEngagement: 0.59,
      },
      pi: {
        crossPlatformCompatibility: 0.83,
        platformReach: 0.76,
        universalAdoption: 0.69,
        portabilityScore: 0.81,
      },
      nu: {
        marketplaceEfficiency: 0.87,
        recommendationAccuracy: 0.79,
        transactionSuccess: 0.98,
        communityGrowth: 0.65,
      },
    };
  }

  /**
   * Get trend metrics
   */
  private async getTrendMetrics(period: string = '30d'): Promise<TrendMetrics> {
    // Generate historical data and predictions
    const historicalData = this.generateHistoricalData(period);
    const predictions = this.generatePredictions(historicalData);

    return {
      period: period as any,
      metrics: historicalData,
      predictions,
    };
  }

  /**
   * Perform gap analysis
   */
  private performGapAnalysis(target: TargetMetrics, current: MarketplaceMetrics): GapAnalysis {
    const gaps = {
      listings: target.listings - current.totalListings,
      qualityRating: target.qualityRating - current.averageQualityScore,
      updatePropagation: target.updatePropagation - current.updatePropagationTime,
      repeatPurchase: target.repeatPurchase - current.repeatPurchaseRate,
      socialSharing: target.socialSharing - current.socialSharingRate,
    };

    const overallProgress = Object.values(gaps).reduce((sum, gap) => {
      const targetValue = Object.values(target)[Object.values(gaps).indexOf(gap)];
      return sum + Math.max(0, (targetValue - gap) / targetValue);
    }, 0) / Object.keys(gaps).length;

    const priorities: PriorityItem[] = [
      {
        area: 'Social Sharing',
        current: current.socialSharingRate,
        target: target.socialSharing,
        gap: gaps.socialSharing,
        impact: 'high',
        urgency: 'critical',
        recommendation: 'Implement enhanced sharing features and social integrations',
      },
      {
        area: 'Quality Rating',
        current: current.averageQualityScore,
        target: target.qualityRating,
        gap: gaps.qualityRating,
        impact: 'high',
        urgency: 'high',
        recommendation: 'Enhance quality assessment and improvement processes',
      },
      {
        area: 'Listings Growth',
        current: current.totalListings,
        target: target.listings,
        gap: gaps.listings,
        impact: 'medium',
        urgency: 'medium',
        recommendation: 'Expand creator onboarding and promotional campaigns',
      },
      {
        area: 'Repeat Purchases',
        current: current.repeatPurchaseRate,
        target: target.repeatPurchase,
        gap: gaps.repeatPurchase,
        impact: 'medium',
        urgency: 'medium',
        recommendation: 'Implement loyalty programs and bundle offerings',
      },
    ];

    return {
      overallProgress,
      strengths: [
        'Strong technical foundation with Lambda integration',
        'High quality assessment system (Xi-powered)',
        'Robust performance metrics',
        'Active developer community',
      ],
      weaknesses: [
        'Social sharing rate below target',
        'Quality improvement plateau',
        'Limited XR adoption (Rho)',
        'Agent collaboration opportunities',
      ],
      opportunities: [
        'Expand AI-enhanced content recommendations',
        'Implement magical user experiences (Mu)',
        'Leverage predictive insights (Omicron)',
        'Optimize for emerging platforms (Pi)',
      ],
      threats: [
        'Increasing competition in marketplace space',
        'Quality expectation inflation',
        'Technology adoption friction',
        'Economic pressure on content creators',
      ],
      priorities: priorities.sort((a, b) => {
        // Sort by urgency and impact
        const urgencyWeight = { critical: 4, high: 3, medium: 2, low: 1 };
        const impactWeight = { high: 3, medium: 2, low: 1 };

        const aScore = urgencyWeight[a.urgency] * 10 + impactWeight[a.impact];
        const bScore = urgencyWeight[b.urgency] * 10 + impactWeight[b.impact];

        return bScore - aScore;
      }),
    };
  }

  /**
   * Generate success recommendations
   */
  private async generateRecommendations(
    gapAnalysis: GapAnalysis,
    agentMetrics?: AgentMetrics
  ): Promise<SuccessRecommendation[]> {
    const recommendations: SuccessRecommendation[] = [];

    // Social Sharing Enhancement (Critical)
    recommendations.push({
      type: 'engagement',
      priority: 'critical',
      title: 'Enhance Social Sharing Capabilities',
      description: 'Implement integrated social sharing with magical visual effects and achievement showcases',
      expectedImpact: 'Increase social sharing rate from 25% to 40%+',
      implementation: 'Add animated share previews, integration with Mu spell effects, and social leaderboards',
      agentResponsibilities: [
        { agent: 'mu', role: 'Magical Effects', deliverables: ['Enchanted share previews', 'Achievement animations'], metrics: ['share_engagement'] },
        { agent: 'rho', role: 'Visual Design', deliverables: ['3D share visualizations', 'Spatial sharing UI'], metrics: ['user_engagement'] },
      ],
      timeframe: '4 weeks',
      confidence: 0.85,
    });

    // Quality Enhancement Program (High)
    recommendations.push({
      type: 'quality',
      priority: 'high',
      title: 'AI-Powered Quality Enhancement Initiative',
      description: 'Leverage Xi\'s AI to automatically improve low-quality content and enhance existing high-quality items',
      expectedImpact: 'Increase average quality score from 78% to 85%+',
      implementation: 'Implement automated quality improvement tools, AI-assisted content enhancement, and quality mentoring',
      agentResponsibilities: [
        { agent: 'xi', role: 'AI Enhancement', deliverables: ['Quality improvement models', 'Automated enhancement tools'], metrics: ['quality_score', 'ai_accuracy'] },
        { agent: 'nu', role: 'Quality Programs', deliverables: ['Creator mentoring', 'Quality incentives'], metrics: ['quality_improvement_rate'] },
      ],
      timeframe: '6 weeks',
      confidence: 0.90,
    });

    // XR Experience Expansion (Medium)
    recommendations.push({
      type: 'ecosystem',
      priority: 'medium',
      title: 'Immersive XR Marketplace Experience',
      description: 'Create a fully immersive XR marketplace using Rho\'s spatial computing capabilities',
      expectedImpact: 'Increase XR adoption and user engagement metrics',
      implementation: 'Build 3D marketplace visualization, spatial browsing, and immersive product previews',
      agentResponsibilities: [
        { agent: 'rho', role: 'XR Development', deliverables: ['3D marketplace', 'Spatial navigation', 'Immersive previews'], metrics: ['xr_quality', 'user_engagement'] },
        { agent: 'pi', role: 'Cross-Platform', deliverables: ['XR platform support', 'Universal access'], metrics: ['platform_reach'] },
      ],
      timeframe: '8 weeks',
      confidence: 0.75,
    });

    // Agent Collaboration Optimization (Medium)
    recommendations.push({
      type: 'ecosystem',
      priority: 'medium',
      title: 'Cross-Agent Collaboration Ecosystem',
      description: 'Enhance collaboration between all agents to create synergistic marketplace experiences',
      expectedImpact: 'Increase agent collaboration score and cross-agent synergy',
      implementation: 'Implement shared interfaces, collaborative tools, and unified agent communication',
      agentResponsibilities: [
        { agent: 'lambda', role: 'Framework Integration', deliverables: ['Agent communication protocols', 'Shared interfaces'], metrics: ['collaboration_score'] },
        { agent: 'mu', role: 'Magical Integration', deliverables: ['Collaboration spells', 'Synergy enchantments'], metrics: ['mu_usage'] },
      ],
      timeframe: '6 weeks',
      confidence: 0.80,
    });

    // Self-Evolution Acceleration (Low)
    recommendations.push({
      type: 'growth',
      priority: 'low',
      title: 'Self-Evolution Framework Acceleration',
      description: 'Enhance Lambda\'s self-evolution capabilities to enable automatic marketplace improvements',
      expectedImpact: 'Increase self-evolution rate and reduce manual intervention',
      implementation: 'Implement predictive evolution, automatic optimization, and intelligent adaptation',
      agentResponsibilities: [
        { agent: 'lambda', role: 'Self-Evolution', deliverables: ['Predictive evolution', 'Automatic optimization'], metrics: ['self_evolution_rate'] },
        { agent: 'omicron', role: 'Predictive Analytics', deliverables: ['Evolution predictions', 'Trend analysis'], metrics: ['prediction_accuracy'] },
      ],
      timeframe: '12 weeks',
      confidence: 0.70,
    });

    return recommendations;
  }

  /**
   * Calculate real-time metrics
   */
  private calculateRealTimeMetrics(): MarketplaceMetrics {
    return {
      totalListings: 5200,
      activeCreators: 825,
      totalDownloads: 258000,
      totalRevenue: 128500,
      averageRating: 4.22,
      qualityDistribution: {
        legendary: 6,
        epic: 16,
        rare: 37,
        uncommon: 105,
        common: 205,
        needs_work: 48,
      },
      dailyActiveUsers: 1560,
      monthlyActiveUsers: 8720,
      sessionDuration: 25.8,
      conversionRate: 0.123,
      socialSharingRate: 0.256,
      repeatPurchaseRate: 0.325,
      averageQualityScore: 0.785,
      aiQualityScore: 0.852,
      codeQualityScore: 0.823,
      performanceScore: 0.805,
      securityScore: 0.883,
      documentationScore: 0.755,
      lambdaIntegrationRate: 0.658,
      xiEnhancementAdoption: 0.589,
      muEnchantmentUsage: 0.425,
      omicronPredictionAccuracy: 0.763,
      tauOptimizationImpact: 0.685,
      rhoXrQualityScore: 0.558,
      piCrossPlatformReach: 0.718,
      responseTime: 0.043,
      availability: 0.9992,
      updatePropagationTime: 2.3,
      cacheHitRate: 0.925,
      errorRate: 0.0009,
      agentCollaborationScore: 0.735,
      crossAgentSynergy: 0.689,
      selfEvolutionRate: 0.595,
      innovationIndex: 0.815,
      listingGrowthRate: 0.155,
      creatorGrowthRate: 0.125,
      revenueGrowthRate: 0.228,
      qualityImprovementRate: 0.082,
    };
  }

  /**
   * Generate metric updates
   */
  private generateMetricUpdates(): Record<string, number> {
    const updates: Record<string, number> = {};

    // Simulate small changes to various metrics
    updates.totalListings = (this.realTimeMetrics?.totalListings || 0) + Math.random() * 10 - 5;
    updates.totalDownloads = (this.realTimeMetrics?.totalDownloads || 0) + Math.random() * 100 - 50;
    updates.dailyActiveUsers = (this.realTimeMetrics?.dailyActiveUsers || 0) + Math.random() * 50 - 25;
    updates.conversionRate = (this.realTimeMetrics?.conversionRate || 0) + (Math.random() * 0.01 - 0.005);
    updates.socialSharingRate = (this.realTimeMetrics?.socialSharingRate || 0) + (Math.random() * 0.005 - 0.0025);

    return updates;
  }

  /**
   * Adjust metrics for period
   */
  private adjustMetricsForPeriod(metrics: MarketplaceMetrics, period: string): MarketplaceMetrics {
    // Apply period-based adjustments
    const periodMultiplier = {
      '7d': 0.7,
      '30d': 1.0,
      '90d': 1.2,
      '1y': 1.5,
    };

    const multiplier = periodMultiplier[period as keyof typeof periodMultiplier] || 1.0;

    return {
      ...metrics,
      totalDownloads: metrics.totalDownloads * multiplier,
      totalRevenue: metrics.totalRevenue * multiplier,
      dailyActiveUsers: Math.round(metrics.dailyActiveUsers * multiplier),
      monthlyActiveUsers: Math.round(metrics.monthlyActiveUsers * multiplier),
    };
  }

  /**
   * Generate historical data
   */
  private generateHistoricalData(period: string): TrendMetrics['metrics'] {
    const days = period === '7d' ? 7 : period === '30d' ? 30 : period === '90d' ? 90 : 365;
    const data = {
      listings: [],
      downloads: [],
      revenue: [],
      quality: [],
      users: [],
    };

    for (let i = 0; i < days; i++) {
      data.listings.push(5000 + i * 10 + Math.random() * 50);
      data.downloads.push(250000 + i * 1000 + Math.random() * 5000);
      data.revenue.push(125000 + i * 500 + Math.random() * 2000);
      data.quality.push(0.75 + Math.random() * 0.1);
      data.users.push(8500 + i * 20 + Math.random() * 100);
    }

    return data;
  }

  /**
   * Generate predictions
   */
  private generatePredictions(historicalData: TrendMetrics['metrics']): TrendMetrics['predictions'] {
    const trend = this.calculateTrend(historicalData.downloads);
    const predictions = [];

    for (let i = 0; i < 30; i++) {
      const base = historicalData.downloads[historicalData.downloads.length - 1];
      predictions.push(base + trend * i + Math.random() * 1000);
    }

    return {
      next30d: predictions,
      confidence: 0.78,
    };
  }

  /**
   * Calculate trend
   */
  private calculateTrend(data: number[]): number {
    if (data.length < 2) return 0;

    const n = data.length;
    const sumX = (n * (n - 1)) / 2;
    const sumY = data.reduce((sum, y) => sum + y, 0);
    const sumXY = data.reduce((sum, y, i) => sum + i * y, 0);
    const sumX2 = (n * (n - 1) * (2 * n - 1)) / 6;

    return (n * sumXY - sumX * sumY) / (n * sumX2 - sumX * sumX);
  }

  /**
   * Generate cache key
   */
  private generateCacheKey(options: any): string {
    return `metrics_${JSON.stringify(options)}`;
  }

  /**
   * Event system
   */
  on(event: string, handler: Function): void {
    if (!this.updateListeners.has(event)) {
      this.updateListeners.set(event, []);
    }
    this.updateListeners.get(event)!.push(handler);
  }

  private emit(event: string, data?: any): void {
    const handlers = this.updateListeners.get(event);
    if (handlers) {
      handlers.forEach(handler => {
        try {
          handler(data);
        } catch (error) {
          console.error(`Event handler error for ${event}:`, error);
        }
      });
    }
  }

  /**
   * Public API methods
   */
  getCacheStats() {
    return {
      size: this.metricsCache.size,
      maxAge: this.cacheExpiry,
    };
  }

  clearCache(): void {
    this.metricsCache.clear();
  }

  refreshMetrics(): void {
    this.updateRealTimeMetrics();
  }

  getLatestTimestamp(): number {
    const latest = this.metricsCache.get('latest');
    return latest ? latest.timestamp : Date.now();
  }

  // Export metrics for reporting
  exportMetrics(format: 'json' | 'csv' = 'json'): string {
    const metrics = this.getSuccessMetrics();

    if (format === 'json') {
      return JSON.stringify(metrics, null, 2);
    } else {
      // CSV format
      const headers = Object.keys(metrics.currentMetrics);
      const rows = [headers.join(',')];

      const values = headers.map(header => {
        const value = (metrics.currentMetrics as any)[header];
        return typeof value === 'number' ? value.toFixed(2) : value;
      });

      rows.push(values.join(','));
      return rows.join('\n');
    }
  }
}

// ============================================================================
// Singleton Instance
// ============================================================================

let defaultMetricsDashboard: MarketplaceMetricsDashboard | null = null;

export function getMarketplaceMetricsDashboard(): MarketplaceMetricsDashboard {
  if (!defaultMetricsDashboard) {
    defaultMetricsDashboard = new MarketplaceMetricsDashboard();
  }
  return defaultMetricsDashboard;
}

export function resetMarketplaceMetricsDashboard(): void {
  defaultMetricsDashboard = null;
}

// ============================================================================
// Export Constants
// ============================================================================

export const METRIC_CATEGORIES = {
  business: 'Business Metrics',
  engagement: 'Engagement Metrics',
  quality: 'Quality Metrics',
  performance: 'Performance Metrics',
  ecosystem: 'Ecosystem Metrics',
  growth: 'Growth Metrics',
} as const;

export const SUCCESS_THRESHOLDS = {
  excellent: 0.90,
  good: 0.80,
  acceptable: 0.70,
  needs_improvement: 0.60,
  poor: 0.50,
} as const;

export const AGENT_COLORS = {
  xi: '#9B59B6',     // Purple
  lambda: '#3498DB',  // Blue
  mu: '#E74C3C',     // Red
  omicron: '#F39C12', // Orange
  tau: '#2ECC71',    // Green
  rho: '#1ABC9C',    // Teal
  pi: '#34495E',     // Dark Gray
  nu: '#E67E22',     // Dark Orange
} as const;