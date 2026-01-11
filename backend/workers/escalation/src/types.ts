/**
 * Escalation Worker Types
 *
 * Type definitions for the escalation worker API and internal operations.
 */

// Re-export types from @studylog/escalation package
export type {
  DecisionContext,
  DecisionResult,
  DecisionStats,
  EscalationDecision,
  EscalationThresholds,
  LearningPhase,
  SituationPattern,
  StudentStats,
} from '@studylog/escalation';

export type {
  DecisionSource as DecisionSourceEnum,
  EscalationReason as EscalationReasonEnum,
} from '@studylog/escalation';

// ============================================================================
// Environment Types
// ============================================================================

export interface Env {
  // D1 Database
  DB?: D1Database;

  // KV Namespace for threshold caching
  THRESHOLDS_CACHE?: KVNamespace;

  // Environment variables
  ENVIRONMENT?: string;
  LOG_LEVEL?: string;
  LEARNING_ENABLED?: string;
  THRESHOLDS_CACHE_TTL?: string;
}

// ============================================================================
// API Request/Response Types
// ============================================================================

/**
 * Request to route a decision to BOT/BRAIN/HUMAN
 */
export interface RouteDecisionRequest {
  /** Student/user ID */
  studentId: string;
  /** Type of situation (e.g., 'coding', 'quiz', 'tutorial') */
  situationType: string;
  /** Description of the situation */
  situationDescription: string;
  /** Importance level (0=trivial, 1=critical) */
  stakes?: number;
  /** Time available for decision (ms) */
  urgencyMs?: number;
  /** Student's progress/skill ratio (0-1) */
  progressRatio?: number;
  /** Available resources (hints, tokens, etc.) */
  availableResources?: Record<string, number>;
  /** Number of similar situations seen */
  similarDecisionsCount?: number;
  /** Number of recent failures */
  recentFailures?: number;
  /** Current learning phase */
  currentPhase?: LearningPhase;
  /** Additional metadata */
  customData?: Record<string, unknown>;
}

/**
 * Response from route decision endpoint
 */
export interface RouteDecisionResponse {
  /** Which source should handle this */
  source: DecisionSource;
  /** Why this routing was chosen */
  reason?: EscalationReason;
  /** Minimum confidence required */
  confidenceRequired: number;
  /** Time budget for decision */
  timeBudgetMs?: number;
  /** Whether fallback is allowed */
  allowFallback: boolean;
  /** Routing metadata */
  metadata: Record<string, unknown>;
  /** Unique decision ID */
  decisionId: string;
}

/**
 * Request to escalate a decision to next level
 */
export interface EscalateRequest {
  /** Decision ID to escalate */
  decisionId: string;
  /** Student ID */
  studentId: string;
  /** Reason for escalation */
  reason: EscalationReason;
  /** Current confidence level */
  currentConfidence: number;
}

/**
 * Response from escalate endpoint
 */
export interface EscalateResponse {
  /** New source after escalation */
  escalatedTo: DecisionSource;
  /** Previous source */
  escalatedFrom: DecisionSource;
  /** Reason for escalation */
  reason: EscalationReason;
  /** New confidence requirement */
  confidenceRequired: number;
  /** Success flag */
  success: boolean;
}

/**
 * Request to record decision outcome
 */
export interface RecordOutcomeRequest {
  /** Decision ID */
  decisionId: string;
  /** Student ID */
  studentId: string;
  /** Whether outcome was successful */
  success: boolean;
  /** Additional outcome details */
  details?: Record<string, unknown>;
}

/**
 * Response from outcome recording
 */
export interface RecordOutcomeResponse {
  /** Success flag */
  success: boolean;
  /** Message */
  message: string;
  /** Updated thresholds (if learning enabled) */
  updatedThresholds?: Partial<EscalationThresholds>;
}

/**
 * Student routing statistics
 */
export interface StudentRoutingStats {
  studentId: string;
  totalDecisions: number;
  botDecisions: number;
  brainDecisions: number;
  humanDecisions: number;
  escalations: number;
  escalationRate: number;
  successes: number;
  failures: number;
  successRate: number;
  avgConfidence: number;
  avgTimeMs: number;
  totalCost: number;
  baselineCost: number;
  costSavings: number;
  costReductionRatio: number;
}

/**
 * Global routing statistics
 */
export interface GlobalRoutingStats {
  totalDecisions: number;
  botDecisions: number;
  brainDecisions: number;
  humanDecisions: number;
  escalations: number;
  escalationRate: number;
  avgConfidence: number;
  totalCost: number;
  baselineCost: number;
  costSavings: number;
  costReductionRatio: number;
  totalStudents: number;
  topStudentsBySavings: Array<{
    studentId: string;
    costSavings: number;
  }>;
}

/**
 * Request to update student thresholds
 */
export interface UpdateThresholdsRequest {
  /** Student ID */
  studentId: string;
  /** Threshold values to update */
  thresholds: Partial<EscalationThresholds>;
}

/**
 * Response from threshold update
 */
export interface UpdateThresholdsResponse {
  success: boolean;
  message: string;
  thresholds?: EscalationThresholds;
}

/**
 * Routing history entry
 */
export interface RoutingHistoryEntry {
  id: string;
  studentId: string;
  source: DecisionSource;
  reason?: EscalationReason;
  situationType: string;
  situationDescription: string;
  confidenceRequired: number;
  stakes: number;
  timeBudgetMs?: number;
  timeTakenMs?: number;
  escalatedFrom?: DecisionSource;
  success?: boolean;
  costEstimate: number;
  metadata?: Record<string, unknown>;
  createdAt: number;
}

/**
 * Response for routing history query
 */
export interface RoutingHistoryResponse {
  studentId: string;
  history: RoutingHistoryEntry[];
  total: number;
  page?: number;
  pageSize?: number;
}

/**
 * Reset statistics request
 */
export interface ResetStatsRequest {
  /** Student ID to reset (omit for global reset) */
  studentId?: string;
  /** Confirmation token */
  confirmToken?: string;
}

/**
 * Response from stats reset
 */
export interface ResetStatsResponse {
  success: boolean;
  message: string;
  resetCount?: number;
}

// ============================================================================
// Enum Types (re-exported for convenience)
// ============================================================================

export type DecisionSource = 'bot' | 'brain' | 'human' | 'override';

export type EscalationReason =
  | 'low_confidence'
  | 'high_stakes'
  | 'novel_situation'
  | 'time_critical'
  | 'conflicting_bots'
  | 'safety_concern'
  | 'character_growth'
  | 'player_request'
  | 'cost_limit'
  | 'student_stuck'
  | 'new_concept';

export type LearningPhase = 'cognitive-mill' | 'intelligence-ranch' | 'sitka-sound';

// ============================================================================
// D1 Database Row Types
// ============================================================================

export interface RoutingHistoryRow {
  id: string;
  student_id: string;
  source: string;
  reason: string | null;
  situation_type: string;
  situation_description: string;
  confidence_required: number;
  stakes: number;
  time_budget_ms: number | null;
  time_taken_ms: number | null;
  escalated_from: string | null;
  success: boolean | null;
  cost_estimate: number;
  metadata: string | null;
  created_at: number;
}

export interface StudentThresholdsRow {
  student_id: string;
  bot_min_confidence: number | null;
  brain_min_confidence: number | null;
  high_stakes_threshold: number | null;
  critical_stakes_threshold: number | null;
  urgent_time_ms: number | null;
  critical_time_ms: number | null;
  novelty_threshold: number | null;
  confidence_boost_per_success: number | null;
  confidence_penalty_per_failure: number | null;
  learning_phase: string | null;
  metadata: string | null;
  created_at: number;
  updated_at: number;
}

export interface DailyCostSummaryRow {
  student_id: string;
  date: string;
  total_decisions: number;
  bot_decisions: number;
  brain_decisions: number;
  human_decisions: number;
  escalations: number;
  successes: number;
  failures: number;
  total_cost: number;
  baseline_cost: number;
  cost_savings: number;
  avg_confidence: number | null;
  avg_time_ms: number | null;
  updated_at: number;
}

export interface DecisionOutcomesRow {
  id: string;
  routing_id: string;
  student_id: string;
  success: boolean;
  details: string | null;
  created_at: number;
}
