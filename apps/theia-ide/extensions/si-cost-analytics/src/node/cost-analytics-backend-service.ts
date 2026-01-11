/**
 * StudyLoG.AI - Cost Analytics Backend Service
 *
 * Backend service that handles cost analytics data collection,
 * storage, and communication with the Cloudflare Worker API.
 */

import { injectable, inject } from '@theia/core/shared/inversify';
import { EventEmitter } from '@theia/core/lib/common/event';
import { MessageService } from '@theia/core';
import {
  CostDashboard,
  CostRecord,
  CostRecommendation,
  CostAlert,
  CostAnalyticsQuery,
  CostAnalyticsSettings,
  CostBaseline,
  AIProvider,
  DecisionType,
} from '../common';

// ============================================================================
// Configuration
// ============================================================================

interface CostAnalyticsBackendConfig {
  apiBaseUrl: string;
  wsUrl: string;
  timeout: number;
  retryAttempts: number;
}

const DEFAULT_CONFIG: CostAnalyticsBackendConfig = {
  apiBaseUrl: '/api/v1/cost-analytics',
  wsUrl: 'ws://localhost:8080/cost-analytics/ws',
  timeout: 30000,
  retryAttempts: 3,
};

// ============================================================================
// Backend Service
// ============================================================================

@injectable()
export class CostAnalyticsBackendService {
  @inject(MessageService)
  protected readonly messageService!: MessageService;

  private config: CostAnalyticsBackendConfig = DEFAULT_CONFIG;
  private wsConnection: WebSocket | null = null;
  private reconnectTimeout: ReturnType<typeof setTimeout> | null = null;

  // In-memory storage for development (would use D1 in production)
  private costRecords: CostRecord[] = [];
  private settings: CostAnalyticsSettings | null = null;
  private baseline: CostBaseline | null = null;
  private dismissedRecommendations: Set<string> = new Set();
  private acknowledgedAlerts: Set<string> = new Set();

  // Event emitters
  private readonly onCostRecordDidChange = new EventEmitter<CostRecord>();
  private readonly onDashboardDidUpdate = new EventEmitter<CostDashboard>();
  private readonly onAlertDidTrigger = new EventEmitter<CostAlert>();
  private readonly onRecommendationDidGenerate = new EventEmitter<CostRecommendation>();

  /**
   * Event fired when a cost record changes
   */
  readonly onCostRecordChange = this.onCostRecordDidChange.event;

  /**
   * Event fired when dashboard data is updated
   */
  readonly onDashboardUpdate = this.onDashboardDidUpdate.event;

  /**
   * Event fired when an alert is triggered
   */
  readonly onAlertTrigger = this.onAlertDidTrigger.event;

  /**
   * Event fired when a recommendation is generated
   */
  readonly onRecommendationGenerate = this.onRecommendationDidGenerate.event;

  constructor() {
    this.initializeWebSocket();
    this.loadInitialData();
  }

  // ============================================================================
  // Dashboard Data
  // ============================================================================

  async getDashboard(query: CostAnalyticsQuery): Promise<CostDashboard> {
    // Filter records by date range
    const filteredRecords = this.costRecords.filter(
      (r) => r.timestamp >= query.dateRange.start && r.timestamp <= query.dateRange.end
    );

    // Calculate metrics
    const currentMonthCost = filteredRecords.reduce((sum, r) => sum + r.cost.total, 0);
    const totalRequests = filteredRecords.length;
    const totalTokens = filteredRecords.reduce((sum, r) => sum + r.tokens.total, 0);

    // Project monthly cost
    const now = Date.now();
    const startOfMonth = new Date();
    startOfMonth.setDate(1);
    startOfMonth.setHours(0, 0, 0, 0);
    const daysElapsed = Math.floor((now - startOfMonth.getTime()) / (1000 * 60 * 60 * 24)) + 1;
    const daysInMonth = new Date(startOfMonth.getFullYear(), startOfMonth.getMonth() + 1, 0).getDate();
    const dailyAverage = currentMonthCost / daysElapsed;
    const projectedMonthCost = dailyAverage * daysInMonth;

    // Calculate baseline savings
    const premiumOnlyCost = 32.0; // $32/month if all used premium APIs
    const savingsVsBaseline = premiumOnlyCost - currentMonthCost;
    const savingsPercentage = (savingsVsBaseline / premiumOnlyCost) * 100;

    // Build provider breakdown
    const costsByProvider: Record<AIProvider, any> = {
      openai: { provider: 'openai', category: 'premium', requests: 0, tokens: 0, cost: 0, avgLatency: 0, successRate: 100, cacheHitRate: 0, models: [] },
      anthropic: { provider: 'anthropic', category: 'premium', requests: 0, tokens: 0, cost: 0, avgLatency: 0, successRate: 100, cacheHitRate: 0, models: [] },
      zhipu: { provider: 'zhipu', category: 'standard', requests: 0, tokens: 0, cost: 0, avgLatency: 0, successRate: 100, cacheHitRate: 0, models: [] },
      deepseek: { provider: 'deepseek', category: 'economy', requests: 0, tokens: 0, cost: 0, avgLatency: 0, successRate: 100, cacheHitRate: 0, models: [] },
      cloudflare: { provider: 'cloudflare', category: 'free', requests: 0, tokens: 0, cost: 0, avgLatency: 0, successRate: 100, cacheHitRate: 0, models: [] },
      ollama: { provider: 'ollama', category: 'local', requests: 0, tokens: 0, cost: 0, avgLatency: 0, successRate: 100, cacheHitRate: 0, models: [] },
      groq: { provider: 'groq', category: 'standard', requests: 0, tokens: 0, cost: 0, avgLatency: 0, successRate: 100, cacheHitRate: 0, models: [] },
      xai: { provider: 'xai', category: 'standard', requests: 0, tokens: 0, cost: 0, avgLatency: 0, successRate: 100, cacheHitRate: 0, models: [] },
      huggingface: { provider: 'huggingface', category: 'economy', requests: 0, tokens: 0, cost: 0, avgLatency: 0, successRate: 100, cacheHitRate: 0, models: [] },
      vastai: { provider: 'vastai', category: 'economy', requests: 0, tokens: 0, cost: 0, avgLatency: 0, successRate: 100, cacheHitRate: 0, models: [] },
      manus: { provider: 'manus', category: 'standard', requests: 0, tokens: 0, cost: 0, avgLatency: 0, successRate: 100, cacheHitRate: 0, models: [] },
    };

    // Build decision type breakdown
    const costsByDecisionType: Record<DecisionType, any> = {
      bot: { decisionType: 'bot', requests: 0, cost: 0, percentage: 0, avgLatency: 0, savingsVsPremium: 0.008 },
      brain: { decisionType: 'brain', requests: 0, cost: 0, percentage: 0, avgLatency: 0, savingsVsPremium: 0.004 },
      human: { decisionType: 'human', requests: 0, cost: 0, percentage: 0, avgLatency: 0, savingsVsPremium: 0 },
      cache_hit: { decisionType: 'cache_hit', requests: 0, cost: 0, percentage: 0, avgLatency: 0, savingsVsPremium: 0.01 },
      batch: { decisionType: 'batch', requests: 0, cost: 0, percentage: 0, avgLatency: 0, savingsVsPremium: 0.003 },
      fallback: { decisionType: 'fallback', requests: 0, cost: 0, percentage: 0, avgLatency: 0, savingsVsPremium: 0.005 },
      spot_gpu: { decisionType: 'spot_gpu', requests: 0, cost: 0, percentage: 0, avgLatency: 0, savingsVsPremium: 0.007 },
    };

    // Aggregate records
    for (const record of filteredRecords) {
      const provider = costsByProvider[record.provider];
      if (provider) {
        provider.requests++;
        provider.tokens += record.tokens.total;
        provider.cost += record.cost.total;
        provider.avgLatency = (provider.avgLatency * (provider.requests - 1) + record.latency) / provider.requests;
        if (record.cached) {
          provider.cacheHitRate = (provider.cacheHitRate / 100 * (provider.requests - 1) + 1) / provider.requests * 100;
        }
      }

      const decision = costsByDecisionType[record.decisionType];
      if (decision) {
        decision.requests++;
        decision.cost += record.cost.total;
        decision.avgLatency = (decision.avgLatency * (decision.requests - 1) + record.latency) / decision.requests;
      }
    }

    // Calculate percentages
    for (const decision of Object.values(costsByDecisionType)) {
      decision.percentage = totalRequests > 0 ? (decision.requests / totalRequests) * 100 : 0;
    }

    // Generate recommendations
    const recommendations = this.generateRecommendations(costsByProvider, costsByDecisionType);

    // Generate time series data
    const timeSeriesData = this.generateTimeSeriesData(filteredRecords, query.granularity || 'day');

    // Check for alerts
    const activeAlerts = this.checkForAlerts(currentMonthCost, this.settings?.monthlyBudget);

    return {
      currentMonthCost,
      projectedMonthCost,
      savingsVsBaseline,
      savingsPercentage,
      costPerUser: totalRequests > 0 ? currentMonthCost / Math.max(1, new Set(filteredRecords.map(r => r.userId || 'anon')).size) : 0,
      costPerRequest: totalRequests > 0 ? currentMonthCost / totalRequests : 0,
      costsByProvider,
      costsByDecisionType,
      recommendations: recommendations.filter(r => !this.dismissedRecommendations.has(r.id)),
      timeSeriesData,
      activeAlerts: activeAlerts.filter(a => !this.acknowledgedAlerts.has(a.id)),
      lastUpdated: now,
    };
  }

  // ============================================================================
  // Cost Records
  // ============================================================================

  async getCostRecords(query: CostAnalyticsQuery): Promise<CostRecord[]> {
    return this.costRecords.filter(
      (r) => r.timestamp >= query.dateRange.start && r.timestamp <= query.dateRange.end
    );
  }

  async addCostRecord(record: Omit<CostRecord, 'id'>): Promise<void> {
    const newRecord: CostRecord = {
      ...record,
      id: `cost_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
    };

    this.costRecords.push(newRecord);
    this.onCostRecordDidChange.fire(newRecord);

    // Check for new alerts
    const currentCost = this.costRecords.reduce((sum, r) => sum + r.cost.total, 0);
    const alerts = this.checkForAlerts(currentCost, this.settings?.monthlyBudget);
    for (const alert of alerts) {
      if (!this.acknowledgedAlerts.has(alert.id)) {
        this.onAlertDidTrigger.fire(alert);
      }
    }
  }

  // ============================================================================
  // Recommendations
  // ============================================================================

  async getRecommendations(): Promise<CostRecommendation[]> {
    const dashboard = await this.getDashboard({
      dateRange: { start: Date.now() - 30 * 24 * 60 * 60 * 1000, end: Date.now() },
    });
    return dashboard.recommendations;
  }

  async dismissRecommendation(id: string): Promise<void> {
    this.dismissedRecommendations.add(id);
  }

  async implementRecommendation(id: string): Promise<void> {
    // In a real implementation, this would trigger the implementation workflow
    console.log(`[Cost Analytics] Implementing recommendation: ${id}`);
    this.dismissedRecommendations.add(id);
  }

  // ============================================================================
  // Alerts
  // ============================================================================

  async getAlerts(): Promise<CostAlert[]> {
    const currentCost = this.costRecords.reduce((sum, r) => sum + r.cost.total, 0);
    return this.checkForAlerts(currentCost, this.settings?.monthlyBudget);
  }

  async acknowledgeAlert(id: string): Promise<void> {
    this.acknowledgedAlerts.add(id);
  }

  async dismissAlert(id: string): Promise<void> {
    this.acknowledgedAlerts.add(id);
  }

  // ============================================================================
  // Settings
  // ============================================================================

  async getSettings(): Promise<CostAnalyticsSettings> {
    if (!this.settings) {
      return {
        alertThresholds: { warningAt: 70, criticalAt: 90 },
        currency: 'USD',
        granularity: 'day',
        defaultTimeRange: 'last_30_days',
        trackPerUser: true,
        trackPerSession: true,
        anonymizeData: false,
        alertOnBudgetExceed: true,
        alertOnSpike: true,
        spikeThresholdPercentage: 50,
        autoGenerateRecommendations: true,
        recommendationPriority: 'medium',
      };
    }
    return this.settings;
  }

  async updateSettings(settings: Partial<CostAnalyticsSettings>): Promise<void> {
    this.settings = { ...(await this.getSettings()), ...settings };
  }

  // ============================================================================
  // Helper Methods
  // ============================================================================

  private generateRecommendations(
    providers: Record<AIProvider, any>,
    decisions: Record<DecisionType, any>
  ): CostRecommendation[] {
    const recommendations: CostRecommendation[] = [];
    const totalCost = Object.values(providers).reduce((sum, p) => sum + p.cost, 0);

    // Check for expensive premium providers
    for (const [provider, data] of Object.entries(providers)) {
      if (data.cost > totalCost * 0.2 && data.category === 'premium' && data.requests > 0) {
        recommendations.push({
          id: `switch_${provider}_${Date.now()}`,
          type: 'switch_provider',
          title: `Switch from ${this.getProviderName(provider as AIProvider)} to a cheaper alternative`,
          description: `${this.getProviderName(provider as AIProvider)} accounts for ${((data.cost / totalCost) * 100).toFixed(1)}% of costs. Consider using DeepSeek or Cloudflare Workers for non-critical requests.`,
          potentialSavings: data.cost * 0.6,
          priority: 'high',
          effort: 'easy',
          actions: [
            { label: 'Configure Routing Rules', action: 'configure_routing' },
            { label: 'Set up Fallback', action: 'setup_fallback' },
          ],
          estimatedImplementationTime: '15 minutes',
        });
      }
    }

    // Check cache rate
    const cacheRate = decisions.cache_hit.requests / (Object.values(decisions).reduce((sum, d) => sum + d.requests, 1) || 1);
    if (cacheRate < 0.3) {
      recommendations.push({
        id: `cache_${Date.now()}`,
        type: 'increase_cache',
        title: 'Increase Cache Hit Rate',
        description: `Current cache hit rate is ${(cacheRate * 100).toFixed(1)}%. Increasing to 50% could save approximately ${(totalCost * 0.15).toFixed(2)}/month.`,
        potentialSavings: totalCost * 0.15,
        priority: 'medium',
        effort: 'medium',
        actions: [
          { label: 'Enable Semantic Caching', action: 'enable_semantic_cache' },
          { label: 'Adjust Cache TTL', action: 'adjust_cache_ttl' },
        ],
        estimatedImplementationTime: '30 minutes',
      });
    }

    // Check for batching
    const batchRate = decisions.batch.requests / (Object.values(decisions).reduce((sum, d) => sum + d.requests, 1) || 1);
    if (batchRate < 0.1) {
      recommendations.push({
        id: `batch_${Date.now()}`,
        type: 'enable_batching',
        title: 'Enable Request Batching',
        description: `Only ${(batchRate * 100).toFixed(1)}% of requests are batched. Batching non-urgent requests could save 20-40% on costs.`,
        potentialSavings: totalCost * 0.2,
        priority: 'medium',
        effort: 'medium',
        actions: [
          { label: 'Configure Batch Processor', action: 'configure_batch' },
          { label: 'Set Batch Window', action: 'set_batch_window' },
        ],
        estimatedImplementationTime: '1 hour',
      });
    }

    // Check for local execution
    if (providers.ollama.requests === 0) {
      recommendations.push({
        id: `local_${Date.now()}`,
        type: 'enable_local',
        title: 'Enable Local Model Execution',
        description: 'No local model usage detected. Running capable models locally can eliminate costs for common queries.',
        potentialSavings: totalCost * 0.3,
        priority: 'medium',
        effort: 'medium',
        actions: [
          { label: 'Install Ollama', action: 'install_ollama' },
          { label: 'Configure Local Router', action: 'configure_local' },
        ],
        estimatedImplementationTime: '1 hour',
      });
    }

    return recommendations.sort((a, b) => b.potentialSavings - a.potentialSavings).slice(0, 10);
  }

  private generateTimeSeriesData(records: CostRecord[], granularity: string): any[] {
    const timeMap = new Map<number, any>();

    for (const record of records) {
      const timestamp = this.floorTimestamp(record.timestamp, granularity);
      const date = new Date(timestamp);
      const dateStr = date.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });

      let point = timeMap.get(timestamp);
      if (!point) {
        point = {
          timestamp,
          date: dateStr,
          cost: 0,
          requests: 0,
          tokens: 0,
          avgLatency: 0,
          providerBreakdown: {} as Record<string, number>,
        };
        timeMap.set(timestamp, point);
      }

      point.cost += record.cost.total;
      point.requests++;
      point.tokens += record.tokens.total;
      point.avgLatency = (point.avgLatency * (point.requests - 1) + record.latency) / point.requests;

      if (!point.providerBreakdown[record.provider]) {
        point.providerBreakdown[record.provider] = 0;
      }
      point.providerBreakdown[record.provider] += record.cost.total;
    }

    return Array.from(timeMap.values()).sort((a, b) => a.timestamp - b.timestamp);
  }

  private floorTimestamp(timestamp: number, granularity: string): number {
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

  private checkForAlerts(currentCost: number, budget?: number): CostAlert[] {
    const alerts: CostAlert[] = [];

    if (budget && currentCost > budget * 0.7) {
      const severity: 'warning' | 'critical' = currentCost > budget * 0.9 ? 'critical' : 'warning';
      alerts.push({
        id: `budget_${Date.now()}`,
        severity,
        title: 'Budget Alert',
        message: `Current cost ($${currentCost.toFixed(2)}) is ${severity === 'critical' ? 'exceeding' : 'approaching'} monthly budget ($${budget.toFixed(2)}).`,
        threshold: budget,
        currentValue: currentCost,
        timestamp: Date.now(),
      });
    }

    return alerts;
  }

  private getProviderName(provider: AIProvider): string {
    const names: Record<AIProvider, string> = {
      openai: 'OpenAI',
      anthropic: 'Anthropic',
      zhipu: 'Zhipu AI',
      deepseek: 'DeepSeek',
      cloudflare: 'Cloudflare',
      ollama: 'Ollama',
      groq: 'Groq',
      xai: 'xAI',
      huggingface: 'Hugging Face',
      vastai: 'Vast.ai',
      manus: 'Manus AI',
    };
    return names[provider] || provider;
  }

  private loadInitialData(): void {
    // Generate some mock data for development
    const providers: AIProvider[] = ['openai', 'anthropic', 'deepseek', 'cloudflare', 'ollama'];
    const decisionTypes: DecisionType[] = ['bot', 'brain', 'human', 'cache_hit', 'batch'];

    for (let i = 0; i < 50; i++) {
      const provider = providers[Math.floor(Math.random() * providers.length)];
      const decisionType = decisionTypes[Math.floor(Math.random() * decisionTypes.length)];
      const timestamp = Date.now() - Math.floor(Math.random() * 30 * 24 * 60 * 60 * 1000);

      this.costRecords.push({
        id: `mock_${i}`,
        timestamp,
        provider,
        model: provider === 'openai' ? 'gpt-4o' : provider === 'anthropic' ? 'claude-sonnet' : 'default',
        decisionType,
        tokens: {
          prompt: Math.floor(Math.random() * 1000 + 100),
          completion: Math.floor(Math.random() * 500 + 50),
          total: 0,
        },
        cost: {
          prompt: Math.random() * 0.001,
          completion: Math.random() * 0.002,
          total: 0,
        },
        latency: Math.random() * 2000 + 100,
        cached: decisionType === 'cache_hit',
        userId: `user_${Math.floor(Math.random() * 10)}`,
      });
    }

    // Calculate totals
    for (const record of this.costRecords) {
      record.tokens.total = record.tokens.prompt + record.tokens.completion;
      record.cost.total = record.cost.prompt + record.cost.completion;
    }
  }

  // ============================================================================
  // WebSocket Connection
  // ============================================================================

  private initializeWebSocket(): void {
    if (this.wsConnection?.readyState === WebSocket.OPEN) {
      return;
    }

    try {
      this.wsConnection = new WebSocket(this.config.wsUrl);

      this.wsConnection.onopen = () => {
        console.log('[Cost Analytics Backend] WebSocket connected');
        if (this.reconnectTimeout) {
          clearTimeout(this.reconnectTimeout);
          this.reconnectTimeout = null;
        }
      };

      this.wsConnection.onerror = (error) => {
        console.error('[Cost Analytics Backend] WebSocket error:', error);
      };

      this.wsConnection.onclose = () => {
        console.log('[Cost Analytics Backend] WebSocket closed, reconnecting...');
        this.scheduleReconnect();
      };
    } catch (error) {
      console.error('[Cost Analytics Backend] Failed to create WebSocket:', error);
      this.scheduleReconnect();
    }
  }

  private scheduleReconnect(): void {
    if (this.reconnectTimeout) {
      return;
    }

    this.reconnectTimeout = setTimeout(() => {
      this.reconnectTimeout = null;
      this.initializeWebSocket();
    }, 5000);
  }

  // ============================================================================
  // Cleanup
  // ============================================================================

  dispose(): void {
    if (this.wsConnection) {
      this.wsConnection.close();
      this.wsConnection = null;
    }
    if (this.reconnectTimeout) {
      clearTimeout(this.reconnectTimeout);
    }
  }
}
