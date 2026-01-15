/**
 * Self-Evolving Backend System - Type Definitions
 *
 * Core types for the autonomous learning and adaptation system
 * that enables the backend to improve itself in real-time.
 */

// ============================================================================
// Core Learning Types
// ============================================================================

export interface LearningConfig {
  // Learning parameters
  learningRate: number;
  adaptationThreshold: number;
  patternRecognitionWindow: number; // ms
  maxPatternsStored: number;

  // Safety constraints
  maxChangePercentage: number;
  rollbackThreshold: number;
  requireHumanApproval: boolean;
  autoApplySafeChanges: boolean;

  // Performance targets
  targetResponseTime: number; // ms
  targetErrorRate: number; // percentage
  targetThroughput: number; // requests per second

  // Feature flags
  enableRealTimeLearning: boolean;
  enablePredictiveOptimization: boolean;
  enableAutoScaling: boolean;
  enableABTesting: boolean;
}

export interface Pattern {
  id: string;
  type: PatternType;
  confidence: number;
  frequency: number;
  lastSeen: number;
  firstSeen: number;

  // Pattern data
  signature: string;
  context: Record<string, any>;
  examples: PatternExample[];

  // Performance metrics
  avgResponseTime: number;
  avgErrorRate: number;
  avgThroughput: number;

  // Optimization suggestions
  optimizations: OptimizationSuggestion[];
}

export type PatternType =
  | 'user_behavior'
  | 'api_usage'
  | 'resource_usage'
  | 'error_pattern'
  | 'success_pattern'
  | 'bottleneck'
  | 'opportunity';

export interface PatternExample {
  timestamp: number;
  data: Record<string, any>;
  outcome: 'success' | 'failure' | 'partial';
  metrics: {
    responseTime: number;
    memoryUsage: number;
    cpuUsage: number;
  };
}

export interface OptimizationSuggestion {
  id: string;
  type: OptimizationType;
  priority: 'low' | 'medium' | 'high' | 'critical';
  confidence: number;

  description: string;
  rationale: string;

  expectedImpact: {
    performanceImprovement: number; // percentage
    costReduction: number; // percentage
    riskLevel: 'low' | 'medium' | 'high';
  };

  implementation: {
    complexity: 'simple' | 'moderate' | 'complex';
    estimatedTime: number; // minutes
    rollbackPlan: string;
  };

  status: 'pending' | 'approved' | 'applying' | 'applied' | 'rolled_back';
}

export type OptimizationType =
  | 'cache_strategy'
  | 'query_optimization'
  | 'index_optimization'
  | 'load_balancing'
  | 'resource_allocation'
  | 'code_refactoring'
  | 'api_redesign'
  | 'data_partitioning'
  | 'connection_pooling'
  | 'batch_processing';

// ============================================================================
// A/B Testing Types
// ============================================================================

export interface ABTest {
  id: string;
  name: string;
  description: string;
  status: 'draft' | 'running' | 'completed' | 'cancelled';

  createdAt: number;
  startedAt?: number;
  completedAt?: number;

  variants: ABTestVariant[];
  trafficSplit: Record<string, number>; // variantId -> percentage

  metrics: ABTestMetrics;
  results?: ABTestResults;

  config: ABTestConfig;
}

export interface ABTestVariant {
  id: string;
  name: string;
  description: string;
  changes: VariantChange[];

  isControl: boolean;
  trafficPercentage: number;

  performance: {
    avgResponseTime: number;
    p95ResponseTime: number;
    p99ResponseTime: number;
    errorRate: number;
    throughput: number;
    userSatisfaction?: number;
  };
}

export interface VariantChange {
  type: 'code' | 'config' | 'infrastructure' | 'algorithm';
  target: string;
  description: string;
  parameters: Record<string, any>;
}

export interface ABTestConfig {
  duration: number; // ms
  minSampleSize: number;
  statisticalSignificance: number; // 0-1
  confidenceLevel: number; // 0-1

  successCriteria: {
    metric: string;
    improvement: number; // percentage
    direction: 'increase' | 'decrease';
  }[];

  safetyLimits: {
    maxErrorRate: number;
    maxResponseTime: number;
    minSuccessRate: number;
  };
}

export interface ABTestMetrics {
  totalRequests: number;
  successfulRequests: number;
  failedRequests: number;

  avgResponseTime: number;
  p95ResponseTime: number;
  p99ResponseTime: number;
  errorRate: number;

  userEngagement: number;
  conversionRate?: number;
}

export interface ABTestResults {
  winner: string;
  confidence: number;

  improvements: Record<string, number>;
  statisticalSignificance: boolean;

  recommendations: string[];
}

// ============================================================================
// Circuit Breaker Types
// ============================================================================

export interface CircuitBreakerConfig {
  // Thresholds
  failureThreshold: number; // consecutive failures
  successThreshold: number; // consecutive successes to close
  timeout: number; // ms before attempting reset

  // Time windows
  rollingWindow: number; // ms for statistics
  callVolumeThreshold: number; // min calls before breaking

  // Safety
  allowedExceptions: string[];
  monitorOnly: boolean;

  // Rollback
  autoRollback: boolean;
  rollbackDuration: number; // ms
}

export interface CircuitBreakerState {
  service: string;
  state: 'closed' | 'open' | 'half_open';
  lastStateChange: number;

  failures: number;
  successes: number;
  consecutiveFailures: number;
  consecutiveSuccesses: number;

  lastFailureTime?: number;
  lastSuccessTime?: number;

  metrics: {
    totalCalls: number;
    failedCalls: number;
    successRate: number;
    avgResponseTime: number;
  };
}

export interface RollbackConfig {
  strategy: 'instant' | 'gradual' | 'manual';
  duration: number; // ms for gradual rollback

  checkpoints: {
    createBefore: boolean;
    keepCount: number;
    retention: number; // ms
  };

  validation: {
    runHealthChecks: boolean;
    smokeTests: string[];
    rollbackOnFailure: boolean;
  };

  notification: {
    alertTeam: boolean;
    logEvents: boolean;
    createIncident: boolean;
  };
}

export interface RollbackResult {
  success: boolean;
  rollbackId: string;
  startedAt: number;
  completedAt: number;
  duration: number;

  fromVersion: string;
  toVersion: string;

  strategy: string;
  validationPassed: boolean;

  issues: string[];
  postRollbackHealth: 'healthy' | 'degraded' | 'unhealthy';
}

// ============================================================================
// User Behavior Analysis Types
// ============================================================================

export interface UserBehaviorProfile {
  userId: string;
  sessionId: string;

  behaviors: UserBehavior[];
  patterns: string[]; // pattern IDs

  characteristics: {
    experienceLevel: 'beginner' | 'intermediate' | 'expert';
    typicalSessionLength: number;
    preferredFeatures: string[];
    commonErrors: string[];
    learningCurve: number;
  };

  predictions: {
    nextAction: string;
    confidence: number;
    expectedNeeds: string[];
    potentialFrustrations: string[];
  };

  lastUpdated: number;
}

export interface UserBehavior {
  timestamp: number;
  action: string;
  context: Record<string, any>;

  outcome: 'success' | 'failure' | 'abandoned';
  duration: number;
  steps: string[];

  satisfaction?: number; // 1-5
  frustration?: number; // 0-1
}

export interface BehaviorCluster {
  id: string;
  name: string;
  size: number; // number of users
  characteristics: string[];

  commonPatterns: string[];
  commonNeeds: string[];
  commonPainPoints: string[];

  representativeUsers: string[];
  avgSatisfaction: number;
  avgSessionLength: number;
}

// ============================================================================
// Predictive Optimization Types
// ============================================================================

export interface Prediction {
  id: string;
  type: PredictionType;
  timestamp: number;
  horizon: number; // ms

  prediction: Record<string, any>;
  confidence: number;

  factors: PredictionFactor[];
  model: string;
  version: string;

  actual?: Record<string, any>; // filled in after time passes
  accuracy?: number; // calculated after actual is known
}

export type PredictionType =
  | 'traffic_load'
  | 'resource_usage'
  | 'error_rate'
  | 'user_behavior'
  | 'bottleneck'
  | 'scaling_need';

export interface PredictionFactor {
  name: string;
  impact: number; // -1 to 1
  confidence: number;

  trend: 'increasing' | 'decreasing' | 'stable' | 'volatile';
  seasonality?: string;

  correlation: number;
}

export interface OptimizationAction {
  id: string;
  type: OptimizationType;
  priority: number;

  description: string;
  rationale: string;

  basedOnPrediction: string;
  expectedBenefit: Record<string, number>;

  implementation: {
    timing: 'immediate' | 'scheduled' | 'conditional';
    scheduledTime?: number;
    condition?: string;
  };

  status: 'pending' | 'approved' | 'applying' | 'applied' | 'cancelled';
  appliedAt?: number;
  result?: OptimizationResult;
}

export interface OptimizationResult {
  success: boolean;
  actualImprovement: Record<string, number>;
  unexpectedEffects: string[];

  validatedAt: number;
  validationPassed: boolean;

  rollbackConsidered: boolean;
  rollbackPerformed: boolean;
}

// ============================================================================
// System Health Types
// ============================================================================

export interface SystemHealth {
  status: 'healthy' | 'degraded' | 'unhealthy' | 'critical';

  metrics: {
    responseTime: HealthMetric;
    errorRate: HealthMetric;
    throughput: HealthMetric;
    resourceUsage: HealthMetric;
  };

  components: ComponentHealth[];
  activeOptimizations: string[];
  activeRollbacks: string[];

  lastAssessment: number;
  trend: 'improving' | 'stable' | 'degrading';
}

export interface HealthMetric {
  current: number;
  target: number;
  threshold: number;
  trend: 'improving' | 'stable' | 'degrading';

  status: 'good' | 'warning' | 'critical';
}

export interface ComponentHealth {
  name: string;
  type: string;
  status: 'healthy' | 'degraded' | 'unhealthy';

  metrics: Record<string, number>;
  issues: string[];
  optimizations: string[];
}

// ============================================================================
// Event Types
// ============================================================================

export interface LearningEvent {
  type: 'pattern_detected' | 'optimization_suggested' | 'test_completed' | 'rollback_performed';
  timestamp: number;
  data: Record<string, any>;
}

export interface SystemEvent {
  type: 'metric' | 'error' | 'warning' | 'info';
  timestamp: number;
  source: string;
  message: string;
  metadata?: Record<string, any>;
}
