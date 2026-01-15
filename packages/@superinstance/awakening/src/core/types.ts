/**
 * Creative Awakening System - Core Type Definitions
 *
 * This system transforms novices into confident creators through:
 * - Zero-to-creation in seconds
 * - Imagination-first interface
 * - Guided discovery
 * - Fearless experimentation
 * - Collaborative creation
 * - Mastery journey
 * - Inspirational content
 */

// ============================================================================
// USER JOURNEY STAGES
// ============================================================================

export enum AwakeningStage {
  /** User has just arrived - full of wonder and possibility */
  WONDER = 'wonder',

  /** User has completed first creation - confidence is building */
  DISCOVERY = 'discovery',

  /** User is experimenting and learning - in the flow */
  FLOW = 'flow',

  /** User is mastering advanced features - becoming expert */
  MASTERY = 'mastery',

  /** User is teaching others - full awakening achieved */
  AWAKENED = 'awakened'
}

export enum CreatorPersona {
  /** Complete beginner - never created anything digital before */
  NOVICE = 'novice',

  /** Some creative experience - maybe used basic tools */
  EXPLORER = 'explorer',

  /** Comfortable with creation - wants to learn more */
  BUILDER = 'builder',

  /** Experienced creator - knows advanced features */
  ARTISAN = 'artisan',

  /** Expert creator - pushes boundaries */
  MASTER = 'master',

  /** Teaches and inspires others */
  MENTOR = 'mentor'
}

// ============================================================================
// AWAKENING EVENTS
// ============================================================================

export enum AwakeningEventType {
  // First Wonder Events
  FIRST_ARRIVAL = 'first_arrival',
  FIRST_VOICE_COMMAND = 'first_voice_command',
  FIRST_CREATION = 'first_creation',
  FIRST_SHARE = 'first_share',

  // Discovery Events
  FIRST_TUTORIAL = 'first_tutorial',
  FIRST_EXPERIMENT = 'first_experiment',
  FIRST_MISTAKE = 'first_mistake',
  FIRST_RECOVERY = 'first_recovery',

  // Flow Events
  CONSECUTIVE_CREATIONS = 'consecutive_creations',
  TIME_SPENT_CREATING = 'time_spent_creating',
  FEATURE_DISCOVERY = 'feature_discovery',
  TECHNIQUE_MASTERY = 'technique_mastery',

  // Mastery Events
  ADVANCED_FEATURE_USE = 'advanced_feature_use',
  MULTI_AGENT_ORCHESTRATION = 'multi_agent_orchestration',
  CODE_MODIFICATION = 'code_modification',
  CUSTOM_TOOL_CREATION = 'custom_tool_creation',

  // Awakened Events
  FIRST_TEACHING Moment = 'first_teaching_moment',
  COMMUNITY_CONTRIBUTION = 'community_contribution',
  INSPIRING_OTHERS = 'inspiring_others',

  // Engagement Events
  DAILY_RETURN = 'daily_return',
  WEEKLY_STREAK = 'weekly_streak',
  MONTHLY_MILESTONE = 'monthly_milestone'
}

// ============================================================================
// AWAKENING METRICS
// ============================================================================

export interface AwakeningMetrics {
  userId: string;

  // Journey Stage
  currentStage: AwakeningStage;
  currentPersona: CreatorPersona;

  // Confidence Metrics (0-100)
  creativeConfidence: number;
  technicalConfidence: number;
  socialConfidence: number;

  // Engagement Metrics
  totalCreations: number;
  totalExperiments: number;
  totalMistakes: number;
  totalRecoveries: number;

  // Time Metrics
  totalTimeCreating: number; // minutes
  averageSessionDuration: number; // minutes
  longestStreak: number; // days
  currentStreak: number; // days

  // Social Metrics
  sharesInitiated: number;
  sharesReceived: number;
  collaborations: number;
  inspiredOthers: number;

  // Progress Metrics
  featuresDiscovered: number;
  featuresMastered: number;
  tutorialsCompleted: number;
  challengesCompleted: number;

  // Timestamps
  firstCreationAt?: string;
  lastActiveAt: string;
  awakenedAt?: string;
}

// ============================================================================
// AWAKENING EXPERIENCES
// ============================================================================

export interface AwakeningExperience {
  id: string;
  type: AwakeningEventType;

  // Experience Design
  title: string;
  description: string;
  triggerConditions: TriggerCondition[];

  // Celebration
  celebrationType: CelebrationType;
  celebrationIntensity: 1 | 2 | 3 | 4 | 5;

  // Learning Moment
  learningMessage?: string;
  nextStepHint?: string;

  // Progress Impact
  confidenceBoost: number; // 0-100
  stageProgression?: AwakeningStage;

  // Rewards
  badges?: string[];
  xpReward?: number;

  // Timestamp
  experiencedAt: string;
}

export type TriggerCondition =
  | { type: 'creation_count'; count: number }
  | { type: 'feature_use'; feature: string; times: number }
  | { type: 'time_spent'; minutes: number }
  | { type: 'streak'; days: number }
  | { type: 'social'; shares: number };

export type CelebrationType =
  | 'subtle' // Gentle notification
  | 'confetti' // Colorful celebration
  | 'fireworks' // Big achievement
  | 'animation' // Custom animation
  | 'voice' // Voice congratulation
  | 'spotlight' // Highlight the creation
  | 'community'; // Share with community

// ============================================================================
// PROGRESSIVE DISCOVERY
// ============================================================================

export interface DiscoveryPath {
  id: string;
  name: string;
  description: string;

  // Target Persona
  forPersona: CreatorPersona;

  // Discovery Stages
  stages: DiscoveryStage[];

  // Progress Tracking
  isCompleted: boolean;
  completedAt?: string;
}

export interface DiscoveryStage {
  id: string;
  name: string;
  description: string;

  // What user learns
  learningObjectives: string[];

  // How user discovers it
  discoveryMethod: 'tutorial' | 'experiment' | 'guided' | 'exploration';

  // Prerequisites
  requiresStage?: string;
  requiresConfidence?: number;

  // Stage Content
  content: {
    tutorial?: TutorialContent;
    experiment?: ExperimentContent;
    challenge?: ChallengeContent;
  };

  // Completion Criteria
  completionCriteria: CompletionCriteria;

  // Rewards
  rewards: {
    confidence: number;
    badges?: string[];
    unlocksFeature?: string;
  };

  // Progress
  isStarted: boolean;
  isCompleted: boolean;
  startedAt?: string;
  completedAt?: string;
}

export interface TutorialContent {
  steps: TutorialStep[];
  estimatedTime: number; // minutes
  difficulty: 1 | 2 | 3 | 4 | 5;
  voiceGuided?: boolean;
}

export interface TutorialStep {
  title: string;
  instruction: string;
  visualHint?: string;
  voicePrompt?: string;
  expectedAction: string;
  validationMethod: 'automatic' | 'manual';
}

export interface ExperimentContent {
  prompt: string;
  guidance: string;
  safeFailureGuarantee: boolean;
  canUndo: boolean;
  exampleOutcomes: string[];
}

export interface ChallengeContent {
  title: string;
  description: string;
  constraints: string[];
  successCriteria: string[];
  hints: string[];
  difficulty: 1 | 2 | 3 | 4 | 5;
}

export interface CompletionCriteria {
  type: 'action' | 'creation' | 'time' | 'combination';
  requirements: Record<string, any>;
}

// ============================================================================
// FIRST WONDER EXPERIENCE
// ============================================================================

export interface FirstWonderConfig {
  // Welcome Experience
  welcomeMessage: string;
  welcomeAnimation: string;

  // First Creation Guidance
  firstCreationPrompt: string;
  firstCreationExamples: string[];

  // Celebration
  celebrateFirstCreation: boolean;
  celebrationDuration: number; // seconds

  // Next Steps
  suggestNextAction: boolean;
  nextActionOptions: string[];
}

// ============================================================================
// SHOWCASE & INSPIRATION
// ============================================================================

export interface ShowcaseItem {
  id: string;
  title: string;
  description: string;

  // Creator Info
  creatorId: string;
  creatorName: string;
  creatorPersona: CreatorPersona;

  // Content
  type: 'game' | 'level' | 'character' | 'mechanic' | 'story';
  thumbnail: string;
  preview?: string;

  // Metrics
  likes: number;
  forks: number;
  views: number;

  // Inspiration Data
  featured: boolean;
  inspirationalScore: number; // 0-100

  // Tags
  tags: string[];
  difficulty: 'beginner' | 'intermediate' | 'advanced';

  // Timestamps
  createdAt: string;
  updatedAt: string;
}

export interface InspirationFeed {
  id: string;
  name: string;
  description: string;

  // Feed Type
  type: 'curated' | 'community' | 'trending' | 'personalized';

  // Content
  items: ShowcaseItem[];

  // Personalization
  forPersona?: CreatorPersona;
  basedOnInterests?: string[];

  // Updates
  lastUpdated: string;
}

// ============================================================================
// AWAKENING STATE
// ============================================================================

export interface AwakeningState {
  // User Profile
  userId: string;
  metrics: AwakeningMetrics;
  currentPersona: CreatorPersona;
  currentStage: AwakeningStage;

  // Experiences
  experiencedEvents: AwakeningExperience[];

  // Discovery Progress
  activePaths: DiscoveryPath[];
  completedPaths: DiscoveryPath[];

  // Showcases
  showcaseItems: ShowcaseItem[];
  featuredShowcases: string[];

  // Personalization
  interests: string[];
  goals: string[];

  // Session State
  sessionStartTime: string;
  sessionCreations: number;

  // Timestamps
  createdAt: string;
  updatedAt: string;
}

// ============================================================================
// API REQUEST/RESPONSE TYPES
// ============================================================================

export interface TrackEventRequest {
  userId: string;
  eventType: AwakeningEventType;
  metadata?: Record<string, any>;
}

export interface TrackEventResponse {
  success: boolean;
  experience?: AwakeningExperience;
  newStage?: AwakeningStage;
  newPersona?: CreatorPersona;
}

export interface GetAwakeningStateRequest {
  userId: string;
}

export interface GetAwakeningStateResponse {
  state: AwakeningState;
  recommendations: AwakeningRecommendation[];
}

export interface AwakeningRecommendation {
  type: 'tutorial' | 'experiment' | 'challenge' | 'showcase' | 'collaboration';
  priority: 1 | 2 | 3 | 4 | 5;
  title: string;
  description: string;
  actionUrl?: string;
  estimatedTime?: number;
  confidenceBoost?: number;
}

export interface UpdatePersonaRequest {
  userId: string;
  newPersona: CreatorPersona;
}

export interface CompleteDiscoveryStageRequest {
  userId: string;
  pathId: string;
  stageId: string;
}

export interface SubmitToShowcaseRequest {
  userId: string;
  item: Omit<ShowcaseItem, 'id' | 'likes' | 'forks' | 'views' | 'createdAt' | 'updatedAt'>;
}

export interface GetInspirationFeedRequest {
  userId: string;
  feedType: 'curated' | 'community' | 'trending' | 'personalized';
  limit?: number;
}

export interface GetInspirationFeedResponse {
  feed: InspirationFeed;
}
