/**
 * StudyLoG.AI - Cost Analytics Dashboard Panel
 *
 * Main dashboard component integrating all cost analytics widgets.
 */

import * as React from 'react';
import { injectable, postConstruct, inject } from '@theia/core/shared/inversify';
import { ReactWidget } from '@theia/core/lib/browser/widgets/react-widget';
import { MessageService } from '@theia/core';
import {
  CostDashboard,
  TimeRange,
  TimeSeriesGranularity,
  CostAnalyticsSettings,
  CostBaseline,
  AIProvider,
  DecisionType,
  DEFAULT_SETTINGS,
  DEFAULT_BASELINE,
  ExportFormat,
  DateRange,
} from '../common';
import { formatCost, getDateRangeFromPreset } from './analytics';
import { exportToCSV, exportToJSON, exportToPDF } from './export';
import { CostOverviewCard } from './CostOverviewCard';
import { ProviderChart } from './ProviderChart';
import { DecisionBreakdown } from './DecisionBreakdown';
import { TimeSeriesGraph } from './TimeSeriesGraph';
import { Recommendations } from './Recommendations';
import { CostSettings } from './CostSettings';

// ============================================================================
// Props for Dashboard Content
// ============================================================================

interface DashboardContentProps {
  dashboard: CostDashboard;
  timeRange: TimeRange;
  onTimeRangeChange: (range: TimeRange) => void;
  onRefresh: () => void;
  isLoading: boolean;
}

// ============================================================================
// Dashboard Content Component
// ============================================================================

const DashboardContent: React.FC<DashboardContentProps> = ({
  dashboard,
  timeRange,
  onTimeRangeChange,
  onRefresh,
  isLoading,
}) => {
  const [activeView, setActiveView] = React.useState<
    'overview' | 'providers' | 'decisions' | 'timeseries' | 'recommendations' | 'settings'
  >('overview');
  const [showExportMenu, setShowExportMenu] = React.useState(false);
  const [granularity, setGranularity] = React.useState<TimeSeriesGranularity>('day');
  const [showProviderBreakdown, setShowProviderBreakdown] = React.useState(false);
  const [selectedProvider, setSelectedProvider] = React.useState<AIProvider | null>(null);
  const [dismissedRecs, setDismissedRecs] = React.useState<Set<string>>(new Set());

  const handleExport = async (format: ExportFormat) => {
    const dateRange = getDateRangeFromPreset(timeRange);
    switch (format) {
      case 'csv':
        await exportToCSV(dashboard, dateRange);
        break;
      case 'json':
        await exportToJSON(dashboard, dateRange);
        break;
      case 'pdf':
        await exportToPDF(dashboard, dateRange);
        break;
    }
    setShowExportMenu(false);
  };

  const handleRecommendationDismiss = (id: string) => {
    setDismissedRecs((prev) => new Set([...prev, id]));
  };

  const handleRecommendationImplement = (recommendation: any) => {
    // Would trigger implementation workflow
    console.log('Implementing recommendation:', recommendation);
  };

  const views = [
    { id: 'overview', label: 'Overview', icon: 'fa-th-large' },
    { id: 'providers', label: 'Providers', icon: 'fa-server' },
    { id: 'decisions', label: 'Decisions', icon: 'fa-sitemap' },
    { id: 'timeseries', label: 'Trends', icon: 'fa-chart-line' },
    { id: 'recommendations', label: 'Optimize', icon: 'fa-lightbulb' },
    { id: 'settings', label: 'Settings', icon: 'fa-cog' },
  ];

  // Calculate quick stats
  const totalProviders = Object.values(dashboard.costsByProvider).filter(
    (p) => p.requests > 0
  ).length;
  const totalRecommendations = dashboard.recommendations.length;
  const highPriorityRecs = dashboard.recommendations.filter(
    (r) => r.priority === 'high' && !dismissedRecs.has(r.id)
  ).length;

  return (
    <div className="cost-analytics-dashboard">
      {/* Header */}
      <div className="dashboard-header">
        <div className="header-left">
          <div className="header-title">
            <i className="fa fa-chart-pie" />
            <h2>Cost Analytics</h2>
          </div>
          <div className="header-stats">
            <span className="header-stat">
              <i className="fa fa-server" />
              {totalProviders} providers
            </span>
            <span className="header-stat">
              <i className="fa fa-lightbulb" />
              {highPriorityRecs > 0 ? (
                <span className="stat-alert">{highPriorityRecs} high priority</span>
              ) : (
                <span>No urgent items</span>
              )}
            </span>
          </div>
        </div>
        <div className="header-actions">
          <button
            className="header-btn"
            onClick={onRefresh}
            disabled={isLoading}
            title="Refresh data"
          >
            <i className={`fa fa-sync ${isLoading ? 'fa-spin' : ''}`} />
          </button>
          <div className="export-dropdown">
            <button
              className="header-btn"
              onClick={() => setShowExportMenu(!showExportMenu)}
              title="Export report"
            >
              <i className="fa fa-download" />
              <span>Export</span>
              <i className="fa fa-chevron-down" style={{ fontSize: 10 }} />
            </button>
            {showExportMenu && (
              <div className="export-menu">
                <button onClick={() => handleExport('csv')}>
                  <i className="fa fa-file-csv" />
                  Export as CSV
                </button>
                <button onClick={() => handleExport('json')}>
                  <i className="fa fa-file-code" />
                  Export as JSON
                </button>
                <button onClick={() => handleExport('pdf')}>
                  <i className="fa fa-file-pdf" />
                  Export Report (PDF)
                </button>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Navigation Tabs */}
      <div className="dashboard-nav">
        {views.map((view) => (
          <button
            key={view.id}
            className={`nav-tab ${activeView === view.id ? 'active' : ''}`}
            onClick={() => setActiveView(view.id as any)}
          >
            <i className={`fa ${view.icon}`} />
            <span>{view.label}</span>
            {view.id === 'recommendations' && highPriorityRecs > 0 && (
              <span className="nav-badge">{highPriorityRecs}</span>
            )}
          </button>
        ))}
      </div>

      {/* Content Area */}
      <div className="dashboard-body">
        {activeView === 'overview' && (
          <div className="view-overview">
            <CostOverviewCard
              dashboard={dashboard}
              timeRange={timeRange}
              onTimeRangeChange={onTimeRangeChange}
            />
          </div>
        )}

        {activeView === 'providers' && (
          <div className="view-providers">
            <ProviderChart
              providers={dashboard.costsByProvider}
              onProviderClick={setSelectedProvider}
            />
          </div>
        )}

        {activeView === 'decisions' && (
          <div className="view-decisions">
            <DecisionBreakdown decisions={dashboard.costsByDecisionType} />
          </div>
        )}

        {activeView === 'timeseries' && (
          <div className="view-timeseries">
            <TimeSeriesGraph
              data={dashboard.timeSeriesData}
              granularity={granularity}
              onGranularityChange={setGranularity}
              showProviderBreakdown={showProviderBreakdown}
            />
            <div className="timeseries-controls">
              <label className="control-toggle">
                <input
                  type="checkbox"
                  checked={showProviderBreakdown}
                  onChange={(e) => setShowProviderBreakdown(e.target.checked)}
                />
                <span>Show provider breakdown</span>
              </label>
            </div>
          </div>
        )}

        {activeView === 'recommendations' && (
          <div className="view-recommendations">
            <Recommendations
              recommendations={dashboard.recommendations.filter(
                (r) => !dismissedRecs.has(r.id)
              )}
              onDismiss={handleRecommendationDismiss}
              onImplement={handleRecommendationImplement}
            />
          </div>
        )}

        {activeView === 'settings' && (
          <div className="view-settings">
            <CostSettings
              settings={DEFAULT_SETTINGS}
              baseline={DEFAULT_BASELINE}
              onSettingsChange={() => {}}
              onBaselineChange={() => {}}
            />
          </div>
        )}
      </div>

      {/* Footer */}
      <div className="dashboard-footer">
        <span className="footer-updated">
          Last updated: {new Date(dashboard.lastUpdated).toLocaleString()}
        </span>
        <span className="footer-savings">
          <i className="fa fa-piggy-bank" />
          {formatCost(dashboard.savingsVsBaseline)} saved vs baseline ({dashboard.savingsPercentage.toFixed(1)}%)
        </span>
      </div>
    </div>
  );
};

// ============================================================================
// Mock Data Generator (for development/demo)
// ============================================================================

function generateMockDashboard(): CostDashboard {
  const providers: AIProvider[] = ['openai', 'anthropic', 'deepseek', 'cloudflare', 'ollama'];
  const decisionTypes: DecisionType[] = ['bot', 'brain', 'human', 'cache_hit', 'batch', 'fallback'];

  const costsByProvider: Record<AIProvider, any> = {
    openai: { provider: 'openai', category: 'premium', requests: 150, tokens: 150000, cost: 2.50, avgLatency: 1200, successRate: 99.5, cacheHitRate: 15, models: [] },
    anthropic: { provider: 'anthropic', category: 'premium', requests: 100, tokens: 100000, cost: 3.00, avgLatency: 1400, successRate: 99.8, cacheHitRate: 20, models: [] },
    deepseek: { provider: 'deepseek', category: 'economy', requests: 500, tokens: 500000, cost: 0.50, avgLatency: 800, successRate: 98.0, cacheHitRate: 0, models: [] },
    cloudflare: { provider: 'cloudflare', category: 'free', requests: 1000, tokens: 1000000, cost: 0, avgLatency: 300, successRate: 97.0, cacheHitRate: 0, models: [] },
    ollama: { provider: 'ollama', category: 'local', requests: 300, tokens: 300000, cost: 0, avgLatency: 200, successRate: 95.0, cacheHitRate: 0, models: [] },
    zhipu: { provider: 'zhipu', category: 'standard', requests: 0, tokens: 0, cost: 0, avgLatency: 0, successRate: 100, cacheHitRate: 0, models: [] },
    groq: { provider: 'groq', category: 'standard', requests: 0, tokens: 0, cost: 0, avgLatency: 0, successRate: 100, cacheHitRate: 0, models: [] },
    xai: { provider: 'xai', category: 'standard', requests: 0, tokens: 0, cost: 0, avgLatency: 0, successRate: 100, cacheHitRate: 0, models: [] },
    huggingface: { provider: 'huggingface', category: 'economy', requests: 0, tokens: 0, cost: 0, avgLatency: 0, successRate: 100, cacheHitRate: 0, models: [] },
    vastai: { provider: 'vastai', category: 'economy', requests: 0, tokens: 0, cost: 0, avgLatency: 0, successRate: 100, cacheHitRate: 0, models: [] },
    manus: { provider: 'manus', category: 'standard', requests: 0, tokens: 0, cost: 0, avgLatency: 0, successRate: 100, cacheHitRate: 0, models: [] },
  };

  const costsByDecisionType: Record<DecisionType, any> = {
    bot: { decisionType: 'bot', requests: 800, cost: 0.50, percentage: 40, avgLatency: 100, savingsVsPremium: 0.008 },
    brain: { decisionType: 'brain', requests: 600, cost: 2.00, percentage: 30, avgLatency: 800, savingsVsPremium: 0.004 },
    human: { decisionType: 'human', requests: 100, cost: 0, percentage: 5, avgLatency: 0, savingsVsPremium: 0 },
    cache_hit: { decisionType: 'cache_hit', requests: 300, cost: 0, percentage: 15, avgLatency: 10, savingsVsPremium: 0.01 },
    batch: { decisionType: 'batch', requests: 150, cost: 0.50, percentage: 7.5, avgLatency: 2000, savingsVsPremium: 0.003 },
    fallback: { decisionType: 'fallback', requests: 50, cost: 2.50, percentage: 2.5, avgLatency: 1500, savingsVsPremium: 0.005 },
    spot_gpu: { decisionType: 'spot_gpu', requests: 0, cost: 0, percentage: 0, avgLatency: 0, savingsVsPremium: 0 },
  };

  const timeSeriesData = Array.from({ length: 30 }, (_, i) => {
    const date = new Date();
    date.setDate(date.getDate() - (29 - i));
    return {
      timestamp: date.getTime(),
      date: date.toLocaleDateString('en-US', { month: 'short', day: 'numeric' }),
      cost: Math.random() * 0.5 + 0.1,
      requests: Math.floor(Math.random() * 100 + 50),
      tokens: Math.floor(Math.random() * 50000 + 10000),
      avgLatency: Math.random() * 500 + 200,
      providerBreakdown: {
        openai: Math.random() * 0.2,
        anthropic: Math.random() * 0.2,
        deepseek: Math.random() * 0.1,
      } as any,
    };
  });

  const recommendations = [
    {
      id: 'switch_provider_1',
      type: 'switch_provider' as const,
      title: 'Switch from OpenAI to DeepSeek for simple queries',
      description: 'OpenAI accounts for 45% of costs. Consider using DeepSeek for non-critical requests.',
      potentialSavings: 1.50,
      priority: 'high' as const,
      effort: 'easy' as const,
      actions: [
        { label: 'Configure Routing Rules', action: 'configure_routing' },
        { label: 'Set up Fallback', action: 'setup_fallback' },
      ],
      estimatedImplementationTime: '15 minutes',
    },
    {
      id: 'increase_cache_1',
      type: 'increase_cache' as const,
      title: 'Increase Cache Hit Rate',
      description: 'Current cache hit rate is 15%. Increasing to 50% could save $0.75/month.',
      potentialSavings: 0.75,
      priority: 'medium' as const,
      effort: 'medium' as const,
      actions: [
        { label: 'Enable Semantic Caching', action: 'enable_semantic_cache' },
        { label: 'Adjust Cache TTL', action: 'adjust_cache_ttl' },
      ],
      estimatedImplementationTime: '30 minutes',
    },
    {
      id: 'enable_local_1',
      type: 'enable_local' as const,
      title: 'Enable Local Model Execution',
      description: 'No local model usage detected. Running capable models locally can eliminate costs for common queries.',
      potentialSavings: 1.00,
      priority: 'medium' as const,
      effort: 'medium' as const,
      actions: [
        { label: 'Install Ollama', action: 'install_ollama' },
        { label: 'Configure Local Router', action: 'configure_local' },
      ],
      estimatedImplementationTime: '1 hour',
    },
  ];

  return {
    currentMonthCost: 5.50,
    projectedMonthCost: 6.00,
    savingsVsBaseline: 26.50,
    savingsPercentage: 82.8,
    costPerUser: 2.75,
    costPerRequest: 0.00275,
    costsByProvider,
    costsByDecisionType,
    recommendations,
    timeSeriesData,
    activeAlerts: [],
    lastUpdated: Date.now(),
  };
}

// ============================================================================
// Main Dashboard Widget
// ============================================================================

@injectable()
export class CostDashboardPanel extends ReactWidget {
  static readonly ID = 'si-cost-analytics:dashboard';
  static readonly LABEL = 'Cost Analytics';

  @inject(MessageService)
  protected readonly messageService!: MessageService;

  // State
  private dashboard: CostDashboard | null = null;
  private timeRange: TimeRange = 'last_30_days';
  private isLoading = false;

  @postConstruct()
  protected async init(): Promise<void> {
    this.id = CostDashboardPanel.ID;
    this.title.label = CostDashboardPanel.LABEL;
    this.title.caption = 'Real-time cost tracking and optimization';
    this.title.closable = true;
    this.title.iconClass = 'fa fa-chart-pie';
    this.addClass('si-cost-analytics-dashboard');
    this.update();

    // Load initial data
    await this.loadDashboard();
  }

  protected render(): React.ReactNode {
    if (!this.dashboard) {
      return (
        <div className="cost-analytics-loading">
          <i className="fa fa-spinner fa-spin" />
          <p>Loading cost analytics...</p>
        </div>
      );
    }

    return (
      <DashboardContent
        dashboard={this.dashboard}
        timeRange={this.timeRange}
        onTimeRangeChange={this.handleTimeRangeChange}
        onRefresh={this.handleRefresh}
        isLoading={this.isLoading}
      />
    );
  }

  private async loadDashboard(): Promise<void> {
    this.isLoading = true;
    this.update();

    try {
      // In a real implementation, this would fetch from the backend API
      // For now, generate mock data
      await new Promise((resolve) => setTimeout(resolve, 500));
      this.dashboard = generateMockDashboard();
    } catch (error) {
      this.messageService.error(`Failed to load cost dashboard: ${error}`);
    } finally {
      this.isLoading = false;
      this.update();
    }
  }

  private handleTimeRangeChange = (range: TimeRange): void => {
    this.timeRange = range;
    this.loadDashboard();
  };

  private handleRefresh = (): void => {
    this.loadDashboard();
  };

  dispose(): void {
    super.dispose();
  }
}
