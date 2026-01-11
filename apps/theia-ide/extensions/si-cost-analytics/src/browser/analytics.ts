/**
 * StudyLoG.AI - Cost Analytics Engine
 *
 * Core analytics calculation logic for cost tracking,
 * optimization recommendations, and trend analysis.
 */

import {
  CostRecord,
  CostDashboard,
  ProviderCost,
  DecisionTypeCost,
  TimeSeriesDataPoint,
  CostRecommendation,
  RecommendationType,
  RecommendationPriority,
  CostAlert,
  AlertSeverity,
  CostBaseline,
  ProviderComparison,
  ProviderComparisonEntry,
  OptimizationStatus,
  OptimizationCategory,
  AIProvider,
  DecisionType,
  TimeSeriesGranularity,
  DateRange,
  CostAnalyticsQuery,
  DEFAULT_PRICING,
  DEFAULT_BASELINE,
  PROVIDER_NAMES,
  DECISION_TYPE_NAMES,
} from '../common';

// ============================================================================
// Analytics Engine
// ============================================================================

export class CostAnalyticsEngine {
  private records: CostRecord[] = [];
  private baseline: CostBaseline = DEFAULT_BASELINE;

  constructor(records: CostRecord[] = []) {
    this.records = records;
  }

  /**
   * Set the cost records for analysis
   */
  public setRecords(records: CostRecord[]): void {
    this.records = records;
  }

  /**
   * Set the baseline for comparison
   */
  public setBaseline(baseline: CostBaseline): void {
    this.baseline = baseline;
  }

  /**
   * Generate the complete cost dashboard
   */
  public async generateDashboard(query: CostAnalyticsQuery): Promise<CostDashboard> {
    const filteredRecords = this.filterRecords(query);
    const now = Date.now();

    // Calculate overview metrics
    const currentMonthCost = this.calculateTotalCost(filteredRecords);
    const projectedMonthCost = this.projectMonthlyCost(filteredRecords);
    const { savingsVsBaseline, savingsPercentage } = this.calculateSavings(
      currentMonthCost,
      this.baseline
    );

    // Get breakdowns
    const costsByProvider = this.getProviderBreakdown(filteredRecords);
    const costsByDecisionType = this.getDecisionTypeBreakdown(filteredRecords);

    // Generate recommendations
    const recommendations = this.generateRecommendations(
      filteredRecords,
      costsByProvider,
      costsByDecisionType
    );

    // Generate time series
    const timeSeriesData = this.generateTimeSeries(
      filteredRecords,
      query.granularity || 'day'
    );

    // Generate alerts
    const activeAlerts = this.generateAlerts(
      currentMonthCost,
      filteredRecords
    );

    return {
      currentMonthCost,
      projectedMonthCost,
      savingsVsBaseline,
      savingsPercentage,
      costPerUser: this.calculateCostPerUser(filteredRecords),
      costPerRequest: this.calculateCostPerRequest(filteredRecords),
      costsByProvider,
      costsByDecisionType,
      recommendations,
      timeSeriesData,
      activeAlerts,
      lastUpdated: now,
    };
  }

  /**
   * Filter records based on query criteria
   */
  private filterRecords(query: CostAnalyticsQuery): CostRecord[] {
    let filtered = [...this.records];

    // Filter by date range
    filtered = filtered.filter(
      (r) => r.timestamp >= query.dateRange.start && r.timestamp <= query.dateRange.end
    );

    // Filter by providers
    if (query.providers && query.providers.length > 0) {
      filtered = filtered.filter((r) => query.providers!.includes(r.provider));
    }

    // Filter by decision types
    if (query.decisionTypes && query.decisionTypes.length > 0) {
      filtered = filtered.filter((r) => query.decisionTypes!.includes(r.decisionType));
    }

    return filtered;
  }

  /**
   * Calculate total cost from records
   */
  private calculateTotalCost(records: CostRecord[]): number {
    return records.reduce((sum, r) => sum + r.cost.total, 0);
  }

  /**
   * Project monthly cost based on current usage
   */
  private projectMonthlyCost(records: CostRecord[]): number {
    if (records.length === 0) return 0;

    const now = Date.now();
    const startOfToday = new Date();
    startOfToday.setHours(0, 0, 0, 0);
    const startOfMonth = new Date();
    startOfMonth.setDate(1);
    startOfMonth.setHours(0, 0, 0, 0);

    // Get records from this month
    const thisMonthRecords = records.filter((r) => r.timestamp >= startOfMonth.getTime());
    const monthTotalCost = this.calculateTotalCost(thisMonthRecords);

    // Calculate days elapsed in the month
    const daysElapsed = Math.floor((now - startOfMonth.getTime()) / (1000 * 60 * 60 * 24)) + 1;
    const daysInMonth = new Date(startOfMonth.getFullYear(), startOfMonth.getMonth() + 1, 0).getDate();

    // Project based on daily average
    const dailyAverage = monthTotalCost / daysElapsed;
    return dailyAverage * daysInMonth;
  }

  /**
   * Calculate savings vs baseline
   */
  private calculateSavings(
    actualCost: number,
    baseline: CostBaseline
  ): { savingsVsBaseline: number; savingsPercentage: number } {
    const savingsVsBaseline = baseline.premiumOnlyCost - actualCost;
    const savingsPercentage = baseline.premiumOnlyCost > 0
      ? (savingsVsBaseline / baseline.premiumOnlyCost) * 100
      : 0;

    return { savingsVsBaseline, savingsPercentage };
  }

  /**
   * Calculate cost per user
   */
  private calculateCostPerUser(records: CostRecord[]): number {
    if (records.length === 0) return 0;

    const uniqueUsers = new Set(records.map((r) => r.userId || 'anonymous')).size;
    const totalCost = this.calculateTotalCost(records);

    return uniqueUsers > 0 ? totalCost / uniqueUsers : 0;
  }

  /**
   * Calculate cost per request
   */
  private calculateCostPerRequest(records: CostRecord[]): number {
    if (records.length === 0) return 0;

    return this.calculateTotalCost(records) / records.length;
  }

  /**
   * Get breakdown by provider
   */
  private getProviderBreakdown(records: CostRecord[]): Record<AIProvider, ProviderCost> {
    const providerMap = new Map<AIProvider, ProviderCost>();

    // Initialize all providers
    for (const provider of Object.keys(PROVIDER_NAMES) as AIProvider[]) {
      providerMap.set(provider, {
        provider,
        category: this.getProviderCategory(provider),
        requests: 0,
        tokens: 0,
        cost: 0,
        avgLatency: 0,
        successRate: 100,
        cacheHitRate: 0,
        models: [],
      });
    }

    // Aggregate by provider
    for (const record of records) {
      const existing = providerMap.get(record.provider)!;
      existing.requests++;
      existing.tokens += record.tokens.total;
      existing.cost += record.cost.total;
      existing.avgLatency = (existing.avgLatency * (existing.requests - 1) + record.latency) / existing.requests;

      // Track cache hits
      if (record.cached) {
        const total = existing.requests;
        const hits = Math.round(existing.cacheHitRate / 100 * (total - 1)) + 1;
        existing.cacheHitRate = (hits / total) * 100;
      }
    }

    return Object.fromEntries(providerMap);
  }

  /**
   * Get breakdown by decision type
   */
  private getDecisionTypeBreakdown(records: CostRecord[]): Record<DecisionType, DecisionTypeCost> {
    const totalRecords = records.length;
    const totalCost = this.calculateTotalCost(records);

    const breakdownMap = new Map<DecisionType, DecisionTypeCost>();

    // Initialize all decision types
    for (const type of Object.keys(DECISION_TYPE_NAMES) as DecisionType[]) {
      breakdownMap.set(type, {
        decisionType: type,
        requests: 0,
        cost: 0,
        percentage: 0,
        avgLatency: 0,
        savingsVsPremium: this.calculateDecisionTypeSavings(type),
      });
    }

    // Aggregate by decision type
    for (const record of records) {
      const existing = breakdownMap.get(record.decisionType)!;
      existing.requests++;
      existing.cost += record.cost.total;
      existing.avgLatency = (existing.avgLatency * (existing.requests - 1) + record.latency) / existing.requests;
    }

    // Calculate percentages
    for (const [type, data] of breakdownMap) {
      data.percentage = totalRecords > 0 ? (data.requests / totalRecords) * 100 : 0;
    }

    return Object.fromEntries(breakdownMap);
  }

  /**
   * Calculate savings for a specific decision type vs premium
   */
  private calculateDecisionTypeSavings(decisionType: DecisionType): number {
    // Premium cost per request (GPT-4/Claude Opus average)
    const premiumCostPerRequest = 0.01;

    switch (decisionType) {
      case 'bot':
        return premiumCostPerRequest * 0.9; // 90% savings
      case 'brain':
        return premiumCostPerRequest * 0.5; // 50% savings
      case 'human':
        return premiumCostPerRequest; // No savings (human time is valuable)
      case 'cache_hit':
        return premiumCostPerRequest; // 100% savings
      case 'batch':
        return premiumCostPerRequest * 0.7; // 70% savings from batching
      case 'fallback':
        return premiumCostPerRequest * 0.3; // 30% savings from fallback to cheaper
      case 'spot_gpu':
        return premiumCostPerRequest * 0.8; // 80% savings from spot instances
      default:
        return 0;
    }
  }

  /**
   * Generate time series data
   */
  private generateTimeSeries(
    records: CostRecord[],
    granularity: TimeSeriesGranularity
  ): TimeSeriesDataPoint[] {
    const timeMap = new Map<number, TimeSeriesDataPoint>();

    for (const record of records) {
      const timestamp = this.floorTimestamp(record.timestamp, granularity);
      const date = new Date(timestamp);
      const dateStr = this.formatDateByGranularity(date, granularity);

      let point = timeMap.get(timestamp);
      if (!point) {
        point = {
          timestamp,
          date: dateStr,
          cost: 0,
          requests: 0,
          tokens: 0,
          avgLatency: 0,
          providerBreakdown: {} as Record<AIProvider, number>,
        };
        timeMap.set(timestamp, point);
      }

      point.cost += record.cost.total;
      point.requests++;
      point.tokens += record.tokens.total;
      point.avgLatency = (point.avgLatency * (point.requests - 1) + record.latency) / point.requests;

      // Provider breakdown
      if (!point.providerBreakdown[record.provider]) {
        point.providerBreakdown[record.provider] = 0;
      }
      point.providerBreakdown[record.provider] += record.cost.total;
    }

    return Array.from(timeMap.values()).sort((a, b) => a.timestamp - b.timestamp);
  }

  /**
   * Floor timestamp to granularity boundary
   */
  private floorTimestamp(timestamp: number, granularity: TimeSeriesGranularity): number {
    const date = new Date(timestamp);

    switch (granularity) {
      case 'hour':
        date.setMinutes(0, 0, 0);
        break;
      case 'day':
        date.setHours(0, 0, 0, 0);
        break;
      case 'week':
        const dayOfWeek = date.getDay();
        date.setDate(date.getDate() - dayOfWeek);
        date.setHours(0, 0, 0, 0);
        break;
      case 'month':
        date.setDate(1);
        date.setHours(0, 0, 0, 0);
        break;
    }

    return date.getTime();
  }

  /**
   * Format date by granularity
   */
  private formatDateByGranularity(date: Date, granularity: TimeSeriesGranularity): string {
    switch (granularity) {
      case 'hour':
        return date.toLocaleString('en-US', {
          month: 'short',
          day: 'numeric',
          hour: 'numeric',
        });
      case 'day':
        return date.toLocaleDateString('en-US', {
          month: 'short',
          day: 'numeric',
        });
      case 'week':
        return `Week of ${date.toLocaleDateString('en-US', {
          month: 'short',
          day: 'numeric',
        })}`;
      case 'month':
        return date.toLocaleDateString('en-US', {
          month: 'long',
          year: 'numeric',
        });
    }
  }

  /**
   * Generate cost recommendations
   */
  private generateRecommendations(
    records: CostRecord[],
    providerBreakdown: Record<AIProvider, ProviderCost>,
    decisionBreakdown: Record<DecisionType, DecisionTypeCost>
  ): CostRecommendation[] {
    const recommendations: CostRecommendation[] = [];
    const totalCost = this.calculateTotalCost(records);

    // Check for provider switching opportunities
    for (const [provider, data] of Object.entries(providerBreakdown)) {
      if (data.cost > totalCost * 0.2 && data.category === 'premium') {
        const cheaperAlternative = this.findCheaperAlternative(provider as AIProvider);
        if (cheaperAlternative) {
          recommendations.push({
            id: `switch_${provider}_${Date.now()}`,
            type: 'switch_provider',
            title: `Switch from ${PROVIDER_NAMES[provider as AIProvider]} to ${PROVIDER_NAMES[cheaperAlternative]}`,
            description: `${PROVIDER_NAMES[provider as AIProvider]} accounts for ${(data.cost / totalCost * 100).toFixed(1)}% of costs. Consider using ${PROVIDER_NAMES[cheaperAlternative]} for non-critical requests to save approximately $${(data.cost * 0.6).toFixed(2)}/month.`,
            potentialSavings: data.cost * 0.6,
            priority: 'high',
            effort: 'easy',
            actions: [
              { label: 'Configure Routing Rules', action: 'configure_routing', params: { from: provider, to: cheaperAlternative } },
              { label: 'Set up Fallback', action: 'setup_fallback', params: { primary: cheaperAlternative, fallback: provider } },
            ],
            estimatedImplementationTime: '15 minutes',
          });
        }
      }
    }

    // Check caching opportunities
    const cacheHitRate = decisionBreakdown.cache_hit?.percentage || 0;
    if (cacheHitRate < 30) {
      recommendations.push({
        id: `cache_${Date.now()}`,
        type: 'increase_cache',
        title: 'Increase Cache Hit Rate',
        description: `Current cache hit rate is ${cacheHitRate.toFixed(1)}%. Increasing cache utilization to 50% could save approximately $${(totalCost * 0.15).toFixed(2)}/month.`,
        potentialSavings: totalCost * 0.15,
        priority: 'medium',
        effort: 'medium',
        actions: [
          { label: 'Enable Semantic Caching', action: 'enable_semantic_cache' },
          { label: 'Adjust Cache TTL', action: 'adjust_cache_ttl' },
          { label: 'Review Cacheable Queries', action: 'review_cacheable' },
        ],
        estimatedImplementationTime: '30 minutes',
      });
    }

    // Check batching opportunities
    const batchRate = decisionBreakdown.batch?.percentage || 0;
    if (batchRate < 10) {
      recommendations.push({
        id: `batch_${Date.now()}`,
        type: 'enable_batching',
        title: 'Enable Request Batching',
        description: `Only ${batchRate.toFixed(1)}% of requests are batched. Batching non-urgent requests could save 20-40% on costs.`,
        potentialSavings: totalCost * 0.2,
        priority: 'medium',
        effort: 'medium',
        actions: [
          { label: 'Configure Batch Processor', action: 'configure_batch' },
          { label: 'Set Batch Window', action: 'set_batch_window', params: { windowMs: 5000 } },
          { label: 'Review Batchable Operations', action: 'review_batchable' },
        ],
        estimatedImplementationTime: '1 hour',
      });
    }

    // Check spot GPU opportunities
    if (!decisionBreakdown.spot_gpu || decisionBreakdown.spot_gpu.requests === 0) {
      recommendations.push({
        id: `spot_${Date.now()}`,
        type: 'use_spot',
        title: 'Use Spot GPU Instances for Batch Jobs',
        description: 'No spot GPU usage detected. Spot instances can cost 70-90% less than on-demand for non-urgent workloads.',
        potentialSavings: totalCost * 0.1,
        priority: 'low',
        effort: 'complex',
        actions: [
          { label: 'Configure Spot Queue', action: 'configure_spot_queue' },
          { label: 'Set up Preemption Handling', action: 'setup_preemption' },
        ],
        estimatedImplementationTime: '2 hours',
      });
    }

    // Check for model tier adjustments
    const premiumProviders = Object.values(providerBreakdown).filter((p) => p.category === 'premium');
    if (premiumProviders.length > 1) {
      recommendations.push({
        id: `model_tier_${Date.now()}`,
        type: 'adjust_model_tier',
        title: 'Use Lower Tier Models for Simple Queries',
        description: 'Multiple premium providers are in use. Consider routing simple queries to lower tier models for 60-80% cost savings.',
        potentialSavings: totalCost * 0.25,
        priority: 'high',
        effort: 'easy',
        actions: [
          { label: 'Configure Model Tier Routing', action: 'configure_tier_routing' },
          { label: 'Set up Quality Thresholds', action: 'set_quality_thresholds' },
        ],
        estimatedImplementationTime: '30 minutes',
      });
    }

    // Check for local execution opportunities
    const localUsage = providerBreakdown.ollama?.requests || 0;
    if (localUsage === 0) {
      recommendations.push({
        id: `local_${Date.now()}`,
        type: 'enable_local',
        title: 'Enable Local Model Execution',
        description: 'No local model usage detected. Running capable models locally (Ollama) can eliminate costs for common queries.',
        potentialSavings: totalCost * 0.3,
        priority: 'medium',
        effort: 'medium',
        actions: [
          { label: 'Install Ollama', action: 'install_ollama' },
          { label: 'Configure Local Router', action: 'configure_local' },
          { label: 'Download Recommended Models', action: 'download_models' },
        ],
        estimatedImplementationTime: '1 hour',
      });
    }

    return recommendations
      .sort((a, b) => b.potentialSavings - a.potentialSavings)
      .slice(0, 10);
  }

  /**
   * Find a cheaper alternative to a provider
   */
  private findCheaperAlternative(provider: AIProvider): AIProvider | null {
    const alternatives: Record<AIProvider, AIProvider[]> = {
      openai: ['deepseek', 'cloudflare', 'ollama'],
      anthropic: ['deepseek', 'zhipu', 'cloudflare'],
      zhipu: ['cloudflare', 'ollama'],
      deepseek: ['cloudflare', 'ollama'],
      cloudflare: ['ollama'],
      ollama: [],
      groq: ['cloudflare', 'ollama'],
      xai: ['deepseek', 'cloudflare'],
      huggingface: ['cloudflare', 'ollama'],
      vastai: ['ollama'],
      manus: ['deepseek', 'cloudflare'],
    };

    return alternatives[provider]?.[0] || null;
  }

  /**
   * Get provider category
   */
  private getProviderCategory(provider: AIProvider): string {
    const pricing = DEFAULT_PRICING.find((p) => p.provider === provider);
    return pricing?.category || 'standard';
  }

  /**
   * Generate cost alerts
   */
  private generateAlerts(currentCost: number, records: CostRecord[]): CostAlert[] {
    const alerts: CostAlert[] = [];

    // Budget alert
    if (this.baseline.monthlyBudget && currentCost > this.baseline.monthlyBudget * 0.7) {
      const severity: AlertSeverity = currentCost > this.baseline.monthlyBudget * 0.9 ? 'critical' : 'warning';
      alerts.push({
        id: `budget_${Date.now()}`,
        severity,
        title: 'Budget Alert',
        message: `Current cost ($${currentCost.toFixed(2)}) is ${severity === 'critical' ? 'above' : 'approaching'} monthly budget ($${this.baseline.monthlyBudget.toFixed(2)}).`,
        threshold: this.baseline.monthlyBudget,
        currentValue: currentCost,
        timestamp: Date.now(),
      });
    }

    // Spike detection
    if (records.length > 0) {
      const recentRecords = records.filter((r) => r.timestamp > Date.now() - 3600000); // Last hour
      if (recentRecords.length > 0) {
        const recentAvgCost = this.calculateCostPerRequest(recentRecords);
        const overallAvgCost = this.calculateCostPerRequest(records);

        if (recentAvgCost > overallAvgCost * 1.5) {
          alerts.push({
            id: `spike_${Date.now()}`,
            severity: 'warning',
            title: 'Cost Spike Detected',
            message: `Recent requests are averaging ${(recentAvgCost * 1000).toFixed(2)}x higher than normal. Check for expensive model usage.`,
            threshold: overallAvgCost * 1.5,
            currentValue: recentAvgCost,
            timestamp: Date.now(),
          });
        }
      }
    }

    return alerts;
  }

  /**
   * Compare providers
   */
  public compareProviders(records: CostRecord[]): ProviderComparison {
    const breakdown = this.getProviderBreakdown(records);
    const entries: ProviderComparisonEntry[] = [];

    for (const [provider, data] of Object.entries(breakdown)) {
      if (data.requests > 0) {
        entries.push({
          provider: provider as AIProvider,
          totalCost: data.cost,
          avgCostPerRequest: data.cost / data.requests,
          avgLatency: data.avgLatency,
          successRate: data.successRate,
          cacheHitRate: data.cacheHitRate,
          recommendedFor: this.getRecommendedUseCases(provider as AIProvider),
        });
      }
    }

    // Sort by cost
    entries.sort((a, b) => a.avgCostPerRequest - b.avgCostPerRequest);

    return {
      providers: entries,
      cheapestProvider: entries[0]?.provider || 'openai',
      fastestProvider: entries.sort((a, b) => a.avgLatency - b.avgLatency)[0]?.provider || 'openai',
      mostReliableProvider: entries.sort((a, b) => b.successRate - a.successRate)[0]?.provider || 'openai',
    };
  }

  /**
   * Get recommended use cases for a provider
   */
  private getRecommendedUseCases(provider: AIProvider): string[] {
    const useCases: Record<AIProvider, string[]> = {
      openai: ['Code generation', 'Complex reasoning', 'Multi-step tasks'],
      anthropic: ['Long context', ' nuanced understanding', 'Analysis tasks'],
      zhipu: ['General queries', 'Chinese language', 'Cost-effective'],
      deepseek: ['Coding tasks', 'Math problems', 'Reasoning'],
      cloudflare: ['Simple queries', 'Edge processing', 'High volume'],
      ollama: ['Local processing', 'Privacy-sensitive', 'Zero cost'],
      groq: ['Fast responses', 'Real-time', 'Streaming'],
      xai: ['Current events', 'X integration', 'General queries'],
      huggingface: ['Specialized models', 'Custom tasks', 'Experimentation'],
      vastai: ['Batch processing', 'Training', 'Heavy compute'],
      manus: ['Code-specific', 'Debugging', 'Refactoring'],
    };

    return useCases[provider] || [];
  }

  /**
   * Calculate optimization status
   */
  public calculateOptimizationStatus(records: CostRecord[]): OptimizationStatus {
    const breakdown = this.getProviderBreakdown(records);
    const decisionBreakdown = this.getDecisionTypeBreakdown(records);
    const recommendations = this.generateRecommendations(records, breakdown, decisionBreakdown);

    const providerSelection = this.assessProviderSelection(breakdown);
    const caching = this.assessCaching(decisionBreakdown);
    const batching = this.assessBatching(decisionBreakdown);
    const localExecution = this.assessLocalExecution(breakdown);

    const overallScore = Math.round(
      (providerSelection.score + caching.score + batching.score + localExecution.score) / 4
    );

    const potentialSavings = recommendations.reduce((sum, r) => sum + r.potentialSavings, 0);

    return {
      overallScore,
      categories: {
        providerSelection,
        caching,
        batching,
        localExecution,
      },
      implementedRecommendations: 0,
      potentialSavings,
    };
  }

  /**
   * Assess provider selection optimization
   */
  private assessProviderSelection(breakdown: Record<AIProvider, ProviderCost>): OptimizationCategory {
    const totalCost = Object.values(breakdown).reduce((sum, p) => sum + p.cost, 0);
    const premiumCost = Object.values(breakdown)
      .filter((p) => p.category === 'premium')
      .reduce((sum, p) => sum + p.cost, 0);
    const premiumPercentage = (premiumCost / totalCost) * 100;

    let score = 100;
    let status: 'excellent' | 'good' | 'fair' | 'poor' = 'excellent';
    const opportunities: string[] = [];

    if (premiumPercentage > 50) {
      score -= 30;
      status = 'fair';
      opportunities.push('Reduce premium provider usage below 50%');
    } else if (premiumPercentage > 30) {
      score -= 15;
      status = 'good';
      opportunities.push('Consider more standard/economy providers');
    }

    return { score: Math.max(0, score), status, opportunities };
  }

  /**
   * Assess caching optimization
   */
  private assessCaching(breakdown: Record<DecisionType, DecisionTypeCost>): OptimizationCategory {
    const cacheHitRate = breakdown.cache_hit?.percentage || 0;

    let score = 0;
    let status: 'excellent' | 'good' | 'fair' | 'poor' = 'poor';
    const opportunities: string[] = [];

    if (cacheHitRate >= 50) {
      score = 100;
      status = 'excellent';
    } else if (cacheHitRate >= 30) {
      score = 75;
      status = 'good';
    } else if (cacheHitRate >= 10) {
      score = 50;
      status = 'fair';
      opportunities.push('Increase cache hit rate to 30%+');
    } else {
      opportunities.push('Implement semantic caching');
      opportunities.push('Enable response caching for repeated queries');
    }

    return { score, status, opportunities };
  }

  /**
   * Assess batching optimization
   */
  private assessBatching(breakdown: Record<DecisionType, DecisionTypeCost>): OptimizationCategory {
    const batchRate = breakdown.batch?.percentage || 0;

    let score = 0;
    let status: 'excellent' | 'good' | 'fair' | 'poor' = 'poor';
    const opportunities: string[] = [];

    if (batchRate >= 30) {
      score = 100;
      status = 'excellent';
    } else if (batchRate >= 15) {
      score = 70;
      status = 'good';
    } else if (batchRate >= 5) {
      score = 40;
      status = 'fair';
      opportunities.push('Increase batching rate to 15%+');
    } else {
      opportunities.push('Implement request batching for non-urgent queries');
    }

    return { score, status, opportunities };
  }

  /**
   * Assess local execution optimization
   */
  private assessLocalExecution(breakdown: Record<AIProvider, ProviderCost>): OptimizationCategory {
    const localRequests = breakdown.ollama?.requests || 0;
    const totalRequests = Object.values(breakdown).reduce((sum, p) => sum + p.requests, 0);
    const localPercentage = totalRequests > 0 ? (localRequests / totalRequests) * 100 : 0;

    let score = 0;
    let status: 'excellent' | 'good' | 'fair' | 'poor' = 'poor';
    const opportunities: string[] = [];

    if (localPercentage >= 40) {
      score = 100;
      status = 'excellent';
    } else if (localPercentage >= 20) {
      score = 75;
      status = 'good';
    } else if (localPercentage > 0) {
      score = 40;
      status = 'fair';
      opportunities.push('Increase local execution to 20%+');
    } else {
      opportunities.push('Set up Ollama for local model execution');
    }

    return { score, status, opportunities };
  }
}

// ============================================================================
// Utility Functions
// ============================================================================

/**
 * Format cost as currency
 */
export function formatCost(cost: number, currency: string = 'USD'): string {
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency,
    minimumFractionDigits: 2,
    maximumFractionDigits: 4,
  }).format(cost);
}

/**
 * Format number with thousands separator
 */
export function formatNumber(num: number): string {
  return new Intl.NumberFormat('en-US').format(num);
}

/**
 * Calculate date range from preset
 */
export function getDateRangeFromPreset(preset: string): DateRange {
  const now = Date.now();
  const today = new Date();
  today.setHours(0, 0, 0, 0);

  switch (preset) {
    case 'today':
      return { start: today.getTime(), end: now };
    case 'yesterday':
      const yesterday = new Date(today);
      yesterday.setDate(yesterday.getDate() - 1);
      return { start: yesterday.getTime(), end: today.getTime() - 1 };
    case 'last_7_days':
      const weekAgo = new Date(today);
      weekAgo.setDate(weekAgo.getDate() - 7);
      return { start: weekAgo.getTime(), end: now };
    case 'last_30_days':
      const monthAgo = new Date(today);
      monthAgo.setDate(monthAgo.getDate() - 30);
      return { start: monthAgo.getTime(), end: now };
    case 'this_month':
      const startOfMonth = new Date(today.getFullYear(), today.getMonth(), 1);
      return { start: startOfMonth.getTime(), end: now };
    case 'last_month':
      const startOfLastMonth = new Date(today.getFullYear(), today.getMonth() - 1, 1);
      const endOfLastMonth = new Date(today.getFullYear(), today.getMonth(), 0, 23, 59, 59, 999);
      return { start: startOfLastMonth.getTime(), end: endOfLastMonth.getTime() };
    default:
      return { start: monthAgo.getTime(), end: now };
  }
}

/**
 * Calculate percentage
 */
export function calculatePercentage(value: number, total: number): number {
  return total > 0 ? (value / total) * 100 : 0;
}

/**
 * Determine color based on value
 */
export function getValueColor(value: number, thresholds: { warning: number; danger: number }): string {
  if (value >= thresholds.danger) return 'var(--theia-errorForeground)';
  if (value >= thresholds.warning) return 'var(--theia-warningForeground)';
  return 'var(--theia-successForeground)';
}

/**
 * Truncate address or hash
 */
export function truncate(str: string, length: number = 8): string {
  if (str.length <= length) return str;
  return str.substring(0, length) + '...';
}
