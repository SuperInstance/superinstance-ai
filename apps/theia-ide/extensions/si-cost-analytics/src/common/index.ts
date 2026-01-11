/**
 * StudyLoG.AI - Cost Analytics Common Types
 *
 * Comprehensive cost tracking and analytics across all AI providers
 * with optimization recommendations and real-time monitoring.
 */

// ============================================================================
// Provider Types
// ============================================================================

export type AIProvider =
  | 'openai'           // GPT-4, o1 series
  | 'anthropic'        // Claude 3.5/4
  | 'zhipu'            // GLM-4.7
  | 'deepseek'         // V3/Reasoner
  | 'cloudflare'       // Workers AI (Llama, Mistral)
  | 'ollama'           // Local models
  | 'groq'             // Fast inference
  | 'xai'              // Grok
  | 'huggingface'      // Inference API
  | 'vastai'           // Spot instances
  | 'manus';           // Coding-specific

export type ProviderCategory = 'premium' | 'standard' | 'economy' | 'free' | 'local';

export type ModelTier = 'flagship' | 'standard' | 'lite' | 'reasoning';

// ============================================================================
// Decision Types (Escalation Engine)
// ============================================================================

export type DecisionType =
  | 'bot'              // Fully automated (BOT)
  | 'brain'            // AI assistance (BRAIN)
  | 'human'            // Human intervention (HUMAN)
  | 'cache_hit'        // Cached response
  | 'batch'            // Batched request
  | 'fallback'         // Provider fallback
  | 'spot_gpu';        // Spot instance usage

export type EscalationLevel = 'bot' | 'brain' | 'human';

// ============================================================================
// Cost Tracking
// ============================================================================

export interface CostRecord {
  id: string;
  timestamp: number;
  provider: AIProvider;
  model: string;
  decisionType: DecisionType;
  escalationLevel?: EscalationLevel;
  tokens: {
    prompt: number;
    completion: number;
    total: number;
  };
  cost: {
    prompt: number;
    completion: number;
    total: number;
  };
  latency: number;
  cached: boolean;
  userId?: string;
  sessionId?: string;
  metadata?: Record<string, unknown>;
}

// ============================================================================
// Provider Cost Information
// ============================================================================

export interface ProviderCost {
  provider: AIProvider;
  category: ProviderCategory;
  requests: number;
  tokens: number;
  cost: number;
  avgLatency: number;
  successRate: number;
  cacheHitRate: number;
  models: ModelCost[];
}

export interface ModelCost {
  model: string;
  tier: ModelTier;
  requests: number;
  tokens: number;
  cost: number;
  avgLatency: number;
}

// ============================================================================
// Decision Type Cost Breakdown
// ============================================================================

export interface DecisionTypeCost {
  decisionType: DecisionType;
  requests: number;
  cost: number;
  percentage: number;
  avgLatency: number;
  savingsVsPremium: number;
}

// ============================================================================
// Cost Dashboard
// ============================================================================

export interface CostDashboard {
  // Overview metrics
  currentMonthCost: number;
  projectedMonthCost: number;
  savingsVsBaseline: number;
  savingsPercentage: number;

  // Per-student/user costs
  costPerUser: number;
  costPerRequest: number;

  // Breakdowns
  costsByProvider: Record<AIProvider, ProviderCost>;
  costsByDecisionType: Record<DecisionType, DecisionTypeCost>;

  // Recommendations
  recommendations: CostRecommendation[];

  // Time series data
  timeSeriesData: TimeSeriesDataPoint[];

  // Alerts
  activeAlerts: CostAlert[];

  // Timestamp
  lastUpdated: number;
}

// ============================================================================
// Time Series Data
// ============================================================================

export interface TimeSeriesDataPoint {
  timestamp: number;
  date: string;
  cost: number;
  requests: number;
  tokens: number;
  avgLatency: number;
  providerBreakdown: Record<AIProvider, number>;
}

export type TimeSeriesGranularity = 'hour' | 'day' | 'week' | 'month';

// ============================================================================
// Cost Recommendations
// ============================================================================

export type RecommendationType =
  | 'switch_provider'
  | 'enable_batching'
  | 'use_spot'
  | 'increase_cache'
  | 'adjust_model_tier'
  | 'enable_local'
  | 'optimize_prompt';

export type RecommendationPriority = 'high' | 'medium' | 'low';

export interface CostRecommendation {
  id: string;
  type: RecommendationType;
  title: string;
  description: string;
  potentialSavings: number;
  priority: RecommendationPriority;
  effort: 'easy' | 'medium' | 'complex';
  actions: RecommendationAction[];
  estimatedImplementationTime: string;
  dismissed?: boolean;
  implementedAt?: number;
}

export interface RecommendationAction {
  label: string;
  action: string;
  params?: Record<string, unknown>;
}

// ============================================================================
// Cost Alerts
// ============================================================================

export type AlertSeverity = 'info' | 'warning' | 'critical';

export interface CostAlert {
  id: string;
  severity: AlertSeverity;
  title: string;
  message: string;
  threshold: number;
  currentValue: number;
  timestamp: number;
  acknowledged?: boolean;
  dismissed?: boolean;
}

// ============================================================================
// Baseline Configuration
// ============================================================================

export interface CostBaseline {
  id: string;
  name: string;
  description: string;
  // What would it cost if all requests went to premium (GPT-4/Claude Opus)?
  premiumOnlyCost: number;
  // What's the actual cost with optimization?
  optimizedCost: number;
  // Percentage savings
  savingsPercentage: number;
  // Monthly budget target
  monthlyBudget?: number;
  // Per-request cost targets
  targetCostPerRequest?: number;
  // Created at
  createdAt: number;
  // Last updated
  updatedAt: number;
}

// ============================================================================
// Provider Pricing
// ============================================================================

export interface ProviderPricing {
  provider: AIProvider;
  category: ProviderCategory;
  models: ModelPricing[];
  hasFreeTier: boolean;
  freeTierLimit?: number;
  cacheSupport: boolean;
  batchingSupport: boolean;
  spotSupport: boolean;
}

export interface ModelPricing {
  model: string;
  tier: ModelTier;
  promptPrice: number;  // per 1M tokens
  completionPrice: number;  // per 1M tokens
  cachedPrice?: number;  // per 1M tokens (usually 50% off)
  contextWindow: number;
  maxOutput?: number;
}

// ============================================================================
// Analytics Settings
// ============================================================================

export interface CostAnalyticsSettings {
  // Budget alerts
  monthlyBudget?: number;
  alertThresholds: {
    warningAt: number;  // percentage of budget
    criticalAt: number;  // percentage of budget
  };

  // Display preferences
  currency: 'USD' | 'EUR' | 'GBP';
  granularity: TimeSeriesGranularity;
  defaultTimeRange: TimeRange;

  // Tracking preferences
  trackPerUser: boolean;
  trackPerSession: boolean;
  anonymizeData: boolean;

  // Alert preferences
  alertOnBudgetExceed: boolean;
  alertOnSpike: boolean;
  spikeThresholdPercentage: number;

  // Recommendation preferences
  autoGenerateRecommendations: boolean;
  recommendationPriority: RecommendationPriority;
}

// ============================================================================
// Time Ranges
// ============================================================================

export type TimeRange =
  | 'today'
  | 'yesterday'
  | 'last_7_days'
  | 'last_30_days'
  | 'this_month'
  | 'last_month'
  | 'custom';

export interface DateRange {
  start: number;
  end: number;
}

// ============================================================================
// Export Formats
// ============================================================================

export type ExportFormat = 'csv' | 'json' | 'pdf';

export interface ExportOptions {
  format: ExportFormat;
  dateRange: DateRange;
  includeProviderBreakdown: boolean;
  includeDecisionBreakdown: boolean;
  includeTimeSeries: boolean;
  includeRecommendations: boolean;
  anonymize: boolean;
}

export interface CostReport {
  title: string;
  generatedAt: number;
  dateRange: DateRange;
  summary: CostSummary;
  providerBreakdown: ProviderCost[];
  decisionBreakdown: DecisionTypeCost[];
  timeSeriesData: TimeSeriesDataPoint[];
  recommendations: CostRecommendation[];
}

export interface CostSummary {
  totalCost: number;
  totalRequests: number;
  totalTokens: number;
  avgCostPerRequest: number;
  avgCostPerToken: number;
  savingsVsBaseline: number;
  savingsPercentage: number;
}

// ============================================================================
// API Request/Response Types
// ============================================================================

export interface CostAnalyticsQuery {
  dateRange: DateRange;
  granularity?: TimeSeriesGranularity;
  providers?: AIProvider[];
  decisionTypes?: DecisionType[];
  includeTimeSeries?: boolean;
  includeRecommendations?: boolean;
}

export interface CostAnalyticsResponse {
  dashboard: CostDashboard;
  metadata: {
    query: CostAnalyticsQuery;
    generatedAt: number;
    dataFreshness: number;
  };
}

// ============================================================================
// Real-time Events
// ============================================================================

export type CostEventType =
  | 'request_completed'
  | 'threshold_exceeded'
  | 'recommendation_generated'
  | 'provider_switched'
  | 'budget_exceeded';

export interface CostEvent {
  type: CostEventType;
  timestamp: number;
  data: unknown;
}

// ============================================================================
// Provider Comparison
// ============================================================================

export interface ProviderComparison {
  providers: ProviderComparisonEntry[];
  cheapestProvider: AIProvider;
  fastestProvider: AIProvider;
  mostReliableProvider: AIProvider;
}

export interface ProviderComparisonEntry {
  provider: AIProvider;
  totalCost: number;
  avgCostPerRequest: number;
  avgLatency: number;
  successRate: number;
  cacheHitRate: number;
  recommendedFor: string[];
}

// ============================================================================
// Cost Optimization Status
// ============================================================================

export interface OptimizationStatus {
  overallScore: number;  // 0-100
  categories: {
    providerSelection: OptimizationCategory;
    caching: OptimizationCategory;
    batching: OptimizationCategory;
    localExecution: OptimizationCategory;
  };
  implementedRecommendations: number;
  potentialSavings: number;
}

export interface OptimizationCategory {
  score: number;  // 0-100
  status: 'excellent' | 'good' | 'fair' | 'poor';
  opportunities: string[];
}

// ============================================================================
// Constants
// ============================================================================

export const PROVIDER_NAMES: Record<AIProvider, string> = {
  openai: 'OpenAI',
  anthropic: 'Anthropic',
  zhipu: 'Zhipu AI',
  deepseek: 'DeepSeek',
  cloudflare: 'Cloudflare Workers AI',
  ollama: 'Ollama (Local)',
  groq: 'Groq',
  xai: 'xAI',
  huggingface: 'Hugging Face',
  vastai: 'Vast.ai',
  manus: 'Manus AI',
};

export const PROVIDER_COLORS: Record<AIProvider, string> = {
  openai: '#10a37f',
  anthropic: '#d97757',
  zhipu: '#3b82f6',
  deepseek: '#6366f1',
  cloudflare: '#f48120',
  ollama: '#6b7280',
  groq: '#f55036',
  xai: '#000000',
  huggingface: '#ffd21e',
  vastai: '#8b5cf6',
  manus: '#ec4899',
};

export const DECISION_TYPE_NAMES: Record<DecisionType, string> = {
  bot: 'BOT (Automated)',
  brain: 'BRAIN (AI Assist)',
  human: 'HUMAN (Manual)',
  cache_hit: 'Cache Hit',
  batch: 'Batched',
  fallback: 'Provider Fallback',
  spot_gpu: 'Spot GPU',
};

export const DECISION_TYPE_COLORS: Record<DecisionType, string> = {
  bot: '#22c55e',
  brain: '#3b82f6',
  human: '#f59e0b',
  cache_hit: '#10b981',
  batch: '#8b5cf6',
  fallback: '#ef4444',
  spot_gpu: '#ec4899',
};

export const DEFAULT_PRICING: ProviderPricing[] = [
  {
    provider: 'openai',
    category: 'premium',
    hasFreeTier: false,
    cacheSupport: true,
    batchingSupport: false,
    spotSupport: false,
    models: [
      {
        model: 'gpt-4o',
        tier: 'flagship',
        promptPrice: 2.50,
        completionPrice: 10.00,
        cachedPrice: 1.25,
        contextWindow: 128000,
        maxOutput: 4096,
      },
      {
        model: 'gpt-4o-mini',
        tier: 'standard',
        promptPrice: 0.15,
        completionPrice: 0.60,
        cachedPrice: 0.075,
        contextWindow: 128000,
        maxOutput: 16384,
      },
    ],
  },
  {
    provider: 'anthropic',
    category: 'premium',
    hasFreeTier: false,
    cacheSupport: true,
    batchingSupport: false,
    spotSupport: false,
    models: [
      {
        model: 'claude-sonnet-4-20250514',
        tier: 'flagship',
        promptPrice: 3.00,
        completionPrice: 15.00,
        cachedPrice: 0.30,
        contextWindow: 200000,
        maxOutput: 8192,
      },
      {
        model: 'claude-haiku-4-20250514',
        tier: 'lite',
        promptPrice: 0.80,
        completionPrice: 4.00,
        cachedPrice: 0.08,
        contextWindow: 200000,
        maxOutput: 4096,
      },
    ],
  },
  {
    provider: 'zhipu',
    category: 'standard',
    hasFreeTier: true,
    freeTierLimit: 1000000,  // 1M free tokens
    cacheSupport: false,
    batchingSupport: false,
    spotSupport: false,
    models: [
      {
        model: 'glm-4.7',
        tier: 'standard',
        promptPrice: 0.50,
        completionPrice: 2.00,
        contextWindow: 128000,
      },
    ],
  },
  {
    provider: 'deepseek',
    category: 'economy',
    hasFreeTier: true,
    freeTierLimit: 1000000,
    cacheSupport: false,
    batchingSupport: false,
    spotSupport: false,
    models: [
      {
        model: 'deepseek-v3',
        tier: 'standard',
        promptPrice: 0.14,
        completionPrice: 0.28,
        contextWindow: 64000,
      },
      {
        model: 'deepseek-reasoner',
        tier: 'reasoning',
        promptPrice: 0.55,
        completionPrice: 2.19,
        contextWindow: 64000,
      },
    ],
  },
  {
    provider: 'cloudflare',
    category: 'free',
    hasFreeTier: true,
    freeTierLimit: 10000,  // 10K requests/day
    cacheSupport: false,
    batchingSupport: true,
    spotSupport: false,
    models: [
      {
        model: 'llama-3.1-8b',
        tier: 'lite',
        promptPrice: 0,
        completionPrice: 0,
        contextWindow: 128000,
      },
    ],
  },
  {
    provider: 'ollama',
    category: 'local',
    hasFreeTier: true,
    cacheSupport: false,
    batchingSupport: false,
    spotSupport: false,
    models: [
      {
        model: 'llama3.2',
        tier: 'standard',
        promptPrice: 0,
        completionPrice: 0,
        contextWindow: 128000,
      },
    ],
  },
  {
    provider: 'groq',
    category: 'standard',
    hasFreeTier: true,
    freeTierLimit: 100000000,
    cacheSupport: false,
    batchingSupport: false,
    spotSupport: false,
    models: [
      {
        model: 'llama-3.3-70b',
        tier: 'standard',
        promptPrice: 0.59,
        completionPrice: 0.79,
        contextWindow: 128000,
      },
    ],
  },
  {
    provider: 'xai',
    category: 'standard',
    hasFreeTier: true,
    freeTierLimit: 1000000,
    cacheSupport: false,
    batchingSupport: false,
    spotSupport: false,
    models: [
      {
        model: 'grok-beta',
        tier: 'standard',
        promptPrice: 5.00,
        completionPrice: 15.00,
        contextWindow: 128000,
      },
    ],
  },
  {
    provider: 'huggingface',
    category: 'economy',
    hasFreeTier: true,
    freeTierLimit: 1000000,
    cacheSupport: false,
    batchingSupport: false,
    spotSupport: true,
    models: [
      {
        model: 'mistral-7b',
        tier: 'lite',
        promptPrice: 0.07,
        completionPrice: 0.07,
        contextWindow: 32000,
      },
    ],
  },
  {
    provider: 'vastai',
    category: 'economy',
    hasFreeTier: false,
    cacheSupport: false,
    batchingSupport: true,
    spotSupport: true,
    models: [
      {
        model: 'spot-gpu',
        tier: 'standard',
        promptPrice: 0.05,
        completionPrice: 0.05,
        contextWindow: 128000,
      },
    ],
  },
  {
    provider: 'manus',
    category: 'standard',
    hasFreeTier: true,
    freeTierLimit: 500000,
    cacheSupport: true,
    batchingSupport: false,
    spotSupport: false,
    models: [
      {
        model: 'manus-alpha',
        tier: 'standard',
        promptPrice: 1.00,
        completionPrice: 5.00,
        contextWindow: 128000,
      },
    ],
  },
];

export const DEFAULT_SETTINGS: CostAnalyticsSettings = {
  alertThresholds: {
    warningAt: 70,  // 70% of budget
    criticalAt: 90,  // 90% of budget
  },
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

export const DEFAULT_BASELINE: CostBaseline = {
  id: 'default',
  name: 'Premium Baseline',
  description: 'Baseline if all requests used premium providers (OpenAI GPT-4, Anthropic Claude)',
  premiumOnlyCost: 32.00,  // $32/month per user
  optimizedCost: 2.00,  // Target $2/month with optimization
  savingsPercentage: 93.75,  // 94% savings target
  monthlyBudget: 5.00,
  targetCostPerRequest: 0.001,
  createdAt: Date.now(),
  updatedAt: Date.now(),
};
