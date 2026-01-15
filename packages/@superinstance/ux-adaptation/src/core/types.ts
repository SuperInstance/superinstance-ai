/**
 * Core types for the UX Adaptation System
 */

// ============================================================================
// User Behavior Types
// ============================================================================

export interface UserBehavior {
  id: string;
  timestamp: number;
  type: BehaviorType;
  data: BehaviorData;
  context: BehaviorContext;
}

export type BehaviorType =
  | 'mouse_move'
  | 'mouse_click'
  | 'key_press'
  | 'command'
  | 'error'
  | 'correction'
  | 'navigation'
  | 'feature_use'
  | 'idle';

export interface BehaviorData {
  // Mouse data
  x?: number;
  y?: number;
  target?: string;
  movementSpeed?: number;

  // Keyboard data
  key?: string;
  combination?: string;

  // Command data
  command?: string;
  args?: Record<string, unknown>;

  // Error data
  errorType?: string;
  errorMessage?: string;
  errorContext?: string;

  // Feature usage
  feature?: string;
  duration?: number;
  success?: boolean;

  // Navigation
  from?: string;
  to?: string;
  method?: 'click' | 'command' | 'keyboard';

  // General
  value?: unknown;
}

export interface BehaviorContext {
  task?: TaskType;
  skillLevel?: SkillLevel;
  flowState?: FlowState;
  frustrationLevel?: FrustrationLevel;
  energyLevel?: EnergyLevel;
  collaborationState?: CollaborationState;
  projectStage?: ProjectStage;
  timeOfDay?: 'morning' | 'afternoon' | 'evening' | 'night';
  sessionLength?: number;
}

// ============================================================================
// Adaptation Types
// ============================================================================

export interface Adaptation {
  id: string;
  type: AdaptationType;
  priority: Priority;
  reason: AdaptationReason;
  changes: AdaptationChange[];
  timestamp: number;
  expires?: number;
  revertible: boolean;
}

export type AdaptationType =
  | 'layout'
  | 'complexity'
  | 'assistance'
  | 'feedback'
  | 'animation'
  | 'tools'
  | 'shortcuts'
  | 'theme';

export type Priority = 'low' | 'medium' | 'high' | 'urgent';

export interface AdaptationReason {
  category: ReasonCategory;
  description: string;
  confidence: number;
  triggers: string[];
}

export type ReasonCategory =
  | 'task_optimization'
  | 'skill_level'
  | 'flow_state_protection'
  | 'frustration_relief'
  | 'energy_matching'
  | 'context_relevance'
  | 'collaboration_enablement'
  | 'performance';

export interface AdaptationChange {
  target: string;
  property: string;
  value: unknown;
  transition?: TransitionConfig;
}

export interface TransitionConfig {
  duration: number;
  easing: string;
  delay?: number;
}

// ============================================================================
// Context Types
// ============================================================================

export type TaskType =
  | 'coding'
  | 'testing'
  | 'debugging'
  | 'playing'
  | 'learning'
  | 'refactoring'
  | 'designing'
  | 'documenting'
  | 'deploying'
  | 'meeting';

export type SkillLevel = 'beginner' | 'intermediate' | 'advanced' | 'expert';

export type FlowState =
  | 'deep_focus'
  | 'focused'
  | 'engaged'
  | 'distracted'
  | 'breaking_down';

export type FrustrationLevel = 'none' | 'low' | 'medium' | 'high' | 'critical';

export type EnergyLevel = 'high' | 'medium' | 'low' | 'exhausted';

export type CollaborationState =
  | 'solo'
  | 'pair_programming'
  | 'team_session'
  | 'presenting'
  | 'observing';

export type ProjectStage =
  | 'ideation'
  | 'prototyping'
  | 'development'
  | 'testing'
  | 'refinement'
  | 'deployment'
  | 'maintenance';

// ============================================================================
// Prediction Types
// ============================================================================

export interface Prediction {
  type: PredictionType;
  confidence: number;
  value: unknown;
  timeframe: number;
  reasons: string[];
}

export type PredictionType =
  | 'next_action'
  | 'next_tool'
  | 'next_command'
  | 'task_completion'
  | 'error_probability'
  | 'help_needed';

// ============================================================================
// Preference Types
// ============================================================================

export interface UserPreferences {
  id: string;
  adaptations: {
    [key: string]: PreferenceValue;
  };
  overrides: {
    [key: string]: boolean;
  };
  confirmations: {
    [key: string]: number;
  };
  corrections: {
    [key: string]: number;
  };
  lastUpdated: number;
}

export type PreferenceValue =
  | string
  | number
  | boolean
  | string[]
  | Record<string, unknown>;

// ============================================================================
// System Types
// ============================================================================

export interface AdaptationConfig {
  enableLearning: boolean;
  enablePredictions: boolean;
  adaptationSensitivity: number; // 0-1
  minConfidenceThreshold: number; // 0-1
  adaptationTransitionDuration: number; // ms
  maxConcurrentAdaptations: number;
  adaptationHistorySize: number;
  behaviorHistorySize: number;
  protectionPeriods: ProtectionPeriod[];
}

export interface ProtectionPeriod {
  type: 'flow_state' | 'critical_task' | 'user_defined';
  start: number;
  end?: number;
  minAdaptations: boolean;
  allowedAdaptations?: AdaptationType[];
}

export interface AdaptationStats {
  totalAdaptations: number;
  successfulAdaptations: number;
  rejectedAdaptations: number;
  overriddenAdaptations: number;
  averageConfidence: number;
  averageResponseTime: number;
  predictionAccuracy: number;
  userSatisfaction: number;
}

// ============================================================================
// Event Types
// ============================================================================

export interface AdaptationEvent {
  type: 'adaptation_applied' | 'adaptation_reverted' | 'adaptation_rejected';
  adaptation: Adaptation;
  timestamp: number;
}

export interface PredictionEvent {
  type: 'prediction_made' | 'prediction_confirmed' | 'prediction_failed';
  prediction: Prediction;
  timestamp: number;
}

export interface BehaviorEvent {
  type: 'behavior_captured' | 'pattern_detected' | 'anomaly_detected';
  behavior: UserBehavior;
  timestamp: number;
}
