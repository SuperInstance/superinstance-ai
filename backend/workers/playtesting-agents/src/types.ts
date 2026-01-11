/**
 * Playtesting Agents Framework - Core Types
 *
 * Based on research from:
 * - AlpaSim (NVIDIA): Closed-loop agent training framework
 * - V-MAGE: Visual agent evaluation with Elo-based ranking
 * - Antidote: Facial expression and engagement monitoring
 * - TestSprite/T-Plan: AI-powered visual testing
 */

// ============================================================================
// Player Type Definitions
// ============================================================================

/**
 * Player archetype types for bot agents
 * Based on Bartle's taxonomy and modern player psychology
 */
export enum PlayerType {
  EXPLORER = 'explorer',
  COMPETITOR = 'competitor',
  CASUAL = 'casual',
  INTENSE = 'intense',
  SOCIALIZER = 'socializer',
  ACHIEVER = 'achiever',
  CREATOR = 'creator',
  BREAKER = 'breaker', // Intentionally tries to break things
}

/**
 * Skill level of the simulated player
 */
export enum SkillLevel {
  NOVICE = 'novice',
  INTERMEDIATE = 'intermediate',
  ADVANCED = 'advanced',
  EXPERT = 'expert',
}

/**
 * Play style preferences
 */
export interface PlayStyle {
  /** How thoroughly they explore */
  exploration_tendency: number; // 0-1
  /** How quickly they act */
  reaction_time_ms: number;
  /** Risk tolerance */
  risk_tolerance: number; // 0-1
  /** How much they optimize vs. roleplay */
  optimization_focus: number; // 0-1
  /** Preferred camera sensitivity */
  camera_sensitivity: number;
  /** Typical session duration in minutes */
  session_duration_min: number;
  /** Actions per minute */
  apm: number;
}

// ============================================================================
// Agent Configuration
// ============================================================================

/**
 * Configuration for a playtesting agent
 */
export interface PlaytestingAgentConfig {
  /** Unique identifier */
  id: string;
  /** Player archetype */
  player_type: PlayerType;
  /** Skill level */
  skill_level: SkillLevel;
  /** Play style preferences */
  play_style: PlayStyle;
  /** Personality traits (Big Five) */
  personality: PersonalityTraits;
  /** Memory configuration */
  memory: AgentMemoryConfig;
  /** Learning configuration */
  learning: AgentLearningConfig;
}

/**
 * Big Five personality traits for agent behavior
 */
export interface PersonalityTraits {
  openness: number; // 0-1
  conscientiousness: number; // 0-1
  extraversion: number; // 0-1
  agreeableness: number; // 0-1
  neuroticism: number; // 0-1
}

/**
 * Memory configuration for episodic and semantic memory
 */
export interface AgentMemoryConfig {
  /** Maximum working memory items */
  working_memory_capacity: number;
  /** Episode retention duration in seconds */
  episodic_retention_seconds: number;
  /** Consolidation interval in seconds */
  consolidation_interval_seconds: number;
  /** Whether to use vector similarity for memory retrieval */
  use_vector_memory: boolean;
}

/**
 * Learning and adaptation configuration
 */
export interface AgentLearningConfig {
  /** Learning rate for reinforcement */
  learning_rate: number;
  /** Discount factor for future rewards */
  discount_factor: number;
  /** Exploration rate (epsilon-greedy) */
  exploration_rate: number;
  /** Whether to use curiosity-driven exploration */
  use_curiosity: boolean;
  /** Curiosity weight in reward function */
  curiosity_weight: number;
}

// ============================================================================
// Game State and Actions
// ============================================================================

/**
 * Representable game state for agent reasoning
 */
export interface GameState {
  /** Scene/level identifier */
  scene_id: string;
  /** Agent's current position */
  position: Vector3;
  /** Agent's current rotation */
  rotation: Quaternion;
  /** Visible objects */
  visible_objects: GameObject[];
  /** Current objectives */
  objectives: Objective[];
  /** Agent's current state */
  agent_state: AgentState;
  /** Timestamp of state capture */
  timestamp: number;
}

/**
 * 3D vector
 */
export interface Vector3 {
  x: number;
  y: number;
  z: number;
}

/**
 * Quaternion rotation
 */
export interface Quaternion {
  x: number;
  y: number;
  z: number;
  w: number;
}

/**
 * Game object in the scene
 */
export interface GameObject {
  /** Unique identifier */
  id: string;
  /** Object type/class */
  type: string;
  /** Object name */
  name: string;
  /** Position in world space */
  position: Vector3;
  /** Whether it's interactable */
  interactable: boolean;
  /** Distance from agent */
  distance: number;
  /** Additional properties */
  properties?: Record<string, unknown>;
}

/**
 * Current objective for the agent
 */
export interface Objective {
  /** Objective identifier */
  id: string;
  /** Objective description */
  description: string;
  /** Current progress 0-1 */
  progress: number;
  /** Whether completed */
  completed: boolean;
  /** Priority */
  priority: number;
}

/**
 * Internal agent state
 */
export interface AgentState {
  /** Current health 0-1 */
  health: number;
  /** Current energy/stamina 0-1 */
  energy: number;
  /** Current score */
  score: number;
  /** Inventory items */
  inventory: string[];
  /** Active effects */
  effects: string[];
  /** Current drives/motivations */
  drives: Record<string, number>;
}

// ============================================================================
// Actions and Behaviors
// ============================================================================

/**
 * Action that an agent can take
 */
export interface AgentAction {
  /** Action type */
  type: ActionType;
  /** Action parameters */
  params: Record<string, unknown>;
  /** Expected duration in seconds */
  duration?: number;
  /** Priority */
  priority: number;
}

/**
 * Available action types
 */
export enum ActionType {
  // Movement
  MOVE_TO = 'move_to',
  MOVE_TOWARDS = 'move_towards',
  MOVE_AWAY = 'move_away',
  LOOK_AT = 'look_at',
  JUMP = 'jump',

  // Interaction
  INTERACT = 'interact',
  USE_ITEM = 'use_item',
  PICK_UP = 'pick_up',
  DROP = 'drop',

  // Combat/Competition
  ATTACK = 'attack',
  DEFEND = 'defend',
  DODGE = 'dodge',
  BLOCK = 'block',

  // Social
  EMOTE = 'emote',
  COMMUNICATE = 'communicate',

  // System
  WAIT = 'wait',
  IDLE = 'idle',
  EXPLORE = 'explore',
}

// ============================================================================
// Session and Recording
// ============================================================================

/**
 * Playtesting session metadata
 */
export interface PlaytestingSession {
  /** Unique session identifier */
  id: string;
  /** Agent configuration used */
  agent_config: PlaytestingAgentConfig;
  /** Session start timestamp */
  start_time: number;
  /** Session end timestamp */
  end_time?: number;
  /** Session status */
  status: SessionStatus;
  /** Game/level being tested */
  game_id: string;
  /** Version being tested */
  version: string;
}

/**
 * Session status
 */
export enum SessionStatus {
  PENDING = 'pending',
  RUNNING = 'running',
  PAUSED = 'paused',
  COMPLETED = 'completed',
  FAILED = 'failed',
  CANCELLED = 'cancelled',
}

/**
 * Recorded event during playtesting
 */
export interface RecordedEvent {
  /** Event timestamp */
  timestamp: number;
  /** Event type */
  type: string;
  /** Event data */
  data: unknown;
  /** Screenshot frame reference */
  screenshot_ref?: string;
}

/**
 * Frame capture for visual analysis
 */
export interface FrameCapture {
  /** Frame timestamp */
  timestamp: number;
  /** Frame number */
  frame_number: number;
  /** Image data (base64 or buffer) */
  image_data?: string | Buffer;
  /** Image storage reference */
  image_ref?: string;
  /** Current game state */
  game_state: GameState;
  /** Agent action that produced this frame */
  action?: AgentAction;
}

// ============================================================================
// Bug Detection
// ============================================================================

/**
 * Detected bug or issue
 */
export interface DetectedBug {
  /** Unique bug identifier */
  id: string;
  /** Bug classification */
  classification: BugClassification;
  /** Severity level */
  severity: BugSeverity;
  /** Bug title/description */
  title: string;
  /** Detailed description */
  description: string;
  /** When it was detected */
  detected_at: number;
  /** Session where it was found */
  session_id: string;
  /** Evidence */
  evidence: BugEvidence;
  /** Whether confirmed */
  confirmed: boolean;
  /** Reproduction steps */
  reproduction_steps: string[];
}

/**
 * Bug classification categories
 */
export enum BugClassification {
  /** Game crash or freeze */
  CRASH = 'crash',
  /** Visual glitch (texture, lighting, animation) */
  VISUAL_GLITCH = 'visual_glitch',
  /** Gameplay logic error */
  LOGIC_ERROR = 'logic_error',
  /** UI/UX issue */
  UI_ISSUE = 'ui_issue',
  /** Performance problem */
  PERFORMANCE = 'performance',
  /** Collision/physics issue */
  COLLISION = 'collision',
  /** Audio issue */
  AUDIO = 'audio',
  /** Localization issue */
  LOCALIZATION = 'localization',
  /** Balance issue */
  BALANCE = 'balance',
  /** Other/uncategorized */
  OTHER = 'other',
}

/**
 * Bug severity levels
 */
export enum BugSeverity {
  CRITICAL = 'critical',
  HIGH = 'high',
  MEDIUM = 'medium',
  LOW = 'low',
  COSMETIC = 'cosmetic',
}

/**
 * Evidence for a bug report
 */
export interface BugEvidence {
  /** Screenshot references */
  screenshots: string[];
  /** Frame capture references */
  frame_refs: string[];
  /** Log excerpts */
  logs: string[];
  /** Game state snapshot */
  game_state_snapshot?: GameState;
  /** Visual diff reference */
  visual_diff_ref?: string;
}

// ============================================================================
// Visual Regression
// ============================================================================

/**
 * Visual regression comparison result
 */
export interface VisualRegressionResult {
  /** Whether regression detected */
  has_regression: boolean;
  /** Difference score 0-1 */
  difference_score: number;
  /** Different regions */
  diff_regions: Region[];
  /** Baseline reference */
  baseline_ref: string;
  /** Current reference */
  current_ref: string;
  /** Diff image reference */
  diff_ref?: string;
}

/**
 * Region in an image
 */
export interface Region {
  /** X coordinate */
  x: number;
  /** Y coordinate */
  y: number;
  /** Width */
  width: number;
  /** Height */
  height: number;
}

// ============================================================================
// Analysis Results
// ============================================================================

/**
 * Complete playtesting analysis results
 */
export interface PlaytestingAnalysis {
  /** Session identifier */
  session_id: string;
  /** Analysis timestamp */
  analyzed_at: number;
  /** Detected bugs */
  bugs: DetectedBug[];
  /** Visual regressions */
  visual_regressions: VisualRegressionResult[];
  /** Gameplay statistics */
  gameplay_stats: GameplayStatistics;
  /** Engagement metrics */
  engagement_metrics: EngagementMetrics;
  /** Recommendations */
  recommendations: Recommendation[];
}

/**
 * Gameplay statistics
 */
export interface GameplayStatistics {
  /** Total playtime in seconds */
  total_playtime_seconds: number;
  /** Total actions taken */
  total_actions: number;
  /** Actions per minute */
  apm: number;
  /** Objectives completed */
  objectives_completed: number;
  /** Objectives attempted */
  objectives_attempted: number;
  /** Completion rate */
  completion_rate: number;
  /** Deaths/failures */
  deaths: number;
  /** Unique areas visited */
  areas_visited: number;
  /** Percentage of map explored */
  map_exploration_percent: number;
}

/**
 * Player engagement metrics
 * Inspired by Antidote platform's engagement tracking
 */
export interface EngagementMetrics {
  /** Overall engagement score 0-1 */
  engagement_score: number;
  /** Attention level 0-1 */
  attention_level: number;
  /** Frustration level 0-1 */
  frustration_level: number;
  /** Flow state indicator 0-1 */
  flow_state: number;
  /** Moments of peak engagement */
  peak_engagement_moments: number[];
  /** Moments of likely frustration */
  frustration_moments: number[];
}

/**
 * Improvement recommendation
 */
export interface Recommendation {
  /** Recommendation type */
  type: RecommendationType;
  /** Priority */
  priority: 'high' | 'medium' | 'low';
  /** Title */
  title: string;
  /** Description */
  description: string;
  /** Related bug IDs */
  related_bug_ids?: string[];
}

/**
 * Recommendation types
 */
export enum RecommendationType {
  BUG_FIX = 'bug_fix',
  BALANCE_ADJUSTMENT = 'balance_adjustment',
  UX_IMPROVEMENT = 'ux_improvement',
  TUTORIAL_ADDITION = 'tutorial_addition',
  PERFORMANCE_OPTIMIZATION = 'performance_optimization',
  CONTENT_ADDITION = 'content_addition',
}

// ============================================================================
// Privacy and Consent
// ============================================================================

/**
 * Privacy configuration
 */
export interface PrivacyConfig {
  /** Whether playtesting is opt-in */
  opt_in_required: true;
  /** Whether camera usage is allowed */
  allow_camera: false;
  /** Whether to record facial data */
  record_facial_data: false;
  /** What data can be collected */
  data_collection: DataCollectionConfig;
  /** Data retention policy */
  retention_policy: RetentionPolicy;
}

/**
 * Data collection configuration
 */
export interface DataCollectionConfig {
  /** Collect gameplay footage */
  collect_gameplay: boolean;
  /** Collect input sequences */
  collect_inputs: boolean;
  /** Collect game state snapshots */
  collect_game_state: boolean;
  /** Collect performance metrics */
  collect_performance: boolean;
  /** Anonymize collected data */
  anonymize: boolean;
}

/**
 * Data retention policy
 */
export interface RetentionPolicy {
  /** Automatic deletion after days */
  auto_delete_after_days: number;
  /** Allow manual deletion */
  allow_manual_deletion: boolean;
  /** Export capability */
  allow_export: boolean;
}

// ============================================================================
// Elo Rating (V-MAGE inspired)
// ============================================================================

/**
 * Elo rating for agent evaluation
 * Based on V-MAGE's dynamic ranking system
 */
export interface EloRating {
  /** Current rating */
  current: number;
  /** Rating history */
  history: EloHistoryEntry[];
  /** Number of games evaluated */
  games_evaluated: number;
  /** Confidence interval */
  confidence: { lower: number; upper: number };
}

/**
 * Elo history entry
 */
export interface EloHistoryEntry {
  /** Timestamp */
  timestamp: number;
  /** Rating after this evaluation */
  rating: number;
  /** Opponent/agent ID */
  opponent_id: string;
  /** Result */
  result: 'win' | 'loss' | 'draw';
  /** Rating change */
  change: number;
}
