/**
 * Character Context Library - Type Definitions
 *
 * Stage 1: Context Library for LoRA Training Pipeline
 * Character sheet source of truth with version tracking and maturity metrics.
 */

// ============================================================================
// Character Sheet Types
// ============================================================================

export interface CharacterSheet {
  // Identification
  characterId: string;
  name: string;
  description?: string;

  // Version control
  version: number;
  parentVersion?: number;

  // Base model configuration
  baseModel: string;
  baseModelProvider: ModelProvider;

  // Character definition
  systemPrompt?: string;
  personalityTraits?: PersonalityTraits;
  knowledgeBase?: KnowledgeBase;
  behaviorPatterns?: BehaviorPatterns;

  // Interaction tracking
  interactionCount: number;
  sessionCount: number;
  totalTokensGenerated: number;

  // Maturity settings
  maturityThreshold: number;
  maturityLevel: MaturityLevel;
  lastTrainingAt?: number;

  // Current LoRA adapter
  currentLoraAdapter?: string;

  // Product association
  product: Product;
  characterType: CharacterType;

  // Metadata
  createdAt: number;
  updatedAt: number;
  createdBy?: string;
  isActive: boolean;
  isPublic: boolean;
}

export type ModelProvider = 'cloudflare' | 'openai' | 'anthropic' | 'google' | 'zhipu' | 'deepseek' | 'ollama';

export type Product = 'studylog' | 'dmlog' | 'makerlog' | 'fishinglog' | 'activelog' | 'reallog' | 'playerlog';

export type CharacterType = 'tutor' | 'npc' | 'agent' | 'companion' | 'opponent' | 'ally';

export type MaturityLevel = 0 | 1 | 2 | 3 | 4 | 5;

export interface PersonalityTraits {
  traits: Trait[];
}

export interface Trait {
  name: string;
  strength: number; // 0-1
  category?: string;
}

export interface KnowledgeBase {
  topics: KnowledgeTopic[];
}

export interface KnowledgeTopic {
  name: string;
  confidence: number; // 0-1
  sources?: string[];
}

export interface BehaviorPatterns {
  patterns: BehaviorPattern[];
}

export interface BehaviorPattern {
  context: string;
  response: string;
  confidence: number;
}

// ============================================================================
// Version History Types
// ============================================================================

export interface CharacterVersionHistory {
  historyId: string;
  characterId: string;
  version: number;
  characterSnapshot: CharacterSheet;
  changeReason?: string;
  changedBy?: string;
  createdAt: number;
}

// ============================================================================
// Interaction Types
// ============================================================================

export interface CharacterInteraction {
  interactionId: string;
  characterId: string;
  sessionId?: string;
  userId?: string;

  // Content
  userMessage: string;
  characterResponse: string;

  // Metadata
  timestamp: number;
  contextType?: ContextType;
  module?: string;
  tokensUsed?: number;

  // Quality indicators
  userRating?: number; // 1-5
  wasHelpful?: boolean;
  feedback?: string;

  // Training data link
  trainingRecordId?: string;
}

export type ContextType = 'tutorial' | 'practice' | 'assessment' | 'exploration' | 'simulation' | 'social';

// ============================================================================
// Embedding Types (Stage 2)
// ============================================================================

export interface InteractionEmbedding {
  embeddingId: string;
  interactionId: string;
  characterId: string;

  // Embedding metadata
  embeddingModel: string;
  embeddingDimension: number;

  // Quality flags
  qualityScore?: number; // 0-1
  isTrainingSample: boolean;
  isDuplicate: boolean;
  duplicateOf?: string;

  // Clustering
  clusterId?: string;
  clusterSimilarity?: number;

  createdAt: number;
}

// ============================================================================
// LoRA Adapter Types (Stage 3)
// ============================================================================

export interface LoRAAdapter {
  adapterId: string;
  characterId: string;
  characterVersion: number;

  // Model configuration
  baseModel: string;
  rank: number;
  alpha: number;
  dropout: number;
  targetModules: string[];

  // Storage
  r2Key: string;
  fileSizeBytes?: number;

  // Training job reference
  trainingJobId: string;

  // Validation metrics
  validationMetrics?: ValidationMetrics;
  trainingMetrics?: TrainingMetrics;

  // Deployment status
  isActive: boolean;
  isCanary: boolean;
  canaryPercentage: number;

  // Timestamps
  createdAt: number;
  promotedAt?: number;
  deprecatedAt?: number;
}

export interface ValidationMetrics {
  loss: number;
  perplexity: number;
  accuracy?: number;
  sampleScores: number[];
  latencyIncreasePercent: number;
  errorRate: number;
}

export interface TrainingMetrics {
  epochs: number;
  steps: number;
  trainingTime: number; // milliseconds
  finalTrainLoss: number;
  gpu utilized?: string;
}

// ============================================================================
// Training Job Types (Stage 3)
// ============================================================================

export interface LoRATrainingJob {
  jobId: string;
  characterId: string;
  characterVersion: number;

  // Training configuration
  baseModel: string;
  trainingConfig: LoRATrainingConfig;

  // Data stats
  trainingDataCount: number;
  trainTestSplit: number;

  // Job status
  status: TrainingJobStatus;
  priority: number;

  // Execution tracking
  submittedAt: number;
  startedAt?: number;
  completedAt?: number;

  // Location and resources
  trainingLocation?: TrainingLocation;
  workerId?: string;

  // Results
  outputAdapterId?: string;
  validationMetrics?: ValidationMetrics;
  errorMessage?: string;
}

export type TrainingJobStatus = 'pending' | 'running' | 'completed' | 'failed' | 'validating';

export type TrainingLocation = 'local' | 'cloudflare' | 'aws' | 'gcp' | 'azure';

export interface LoRATrainingConfig {
  // LoRA hyperparameters
  rank: number;
  alpha: number;
  dropout: number;
  targetModules: string[];

  // Training parameters
  epochs: number;
  batchSize: number;
  learningRate: number;
  warmupSteps: number;
  maxSteps?: number;

  // Data settings
  trainTestSplit: number;
  minQualityScore: number;

  // Validation
  validationInterval: number;
  earlyStoppingPatience: number;

  // Hardware
  device: 'cpu' | 'cuda' | 'mps';
  mixedPrecision: boolean;
  gradientCheckpointing: boolean;
}

// ============================================================================
// A/B Test Types (Stage 4)
// ============================================================================

export interface LoRAABTest {
  testId: string;
  characterId: string;

  // Adapters being tested
  adapterA: string;
  adapterB: string;

  // Test configuration
  splitPercentage: number; // Percentage of traffic to adapter B
  minSampleSize: number;
  testDurationMs?: number;

  // Test tracking
  status: ABTestStatus;
  startedAt: number;
  endedAt?: number;

  // Results
  winner?: 'adapterA' | 'adapterB' | 'tie';
  confidenceLevel?: number;
  metricsA?: AdapterTestMetrics;
  metricsB?: AdapterTestMetrics;
  totalRequests: number;
}

export type ABTestStatus = 'running' | 'completed' | 'cancelled';

export interface AdapterTestMetrics {
  avgLatencyMs: number;
  errorRate: number;
  avgSatisfaction: number;
  totalTokens: number;
  requestCount: number;
}

// ============================================================================
// Performance Metrics Types
// ============================================================================

export interface AdapterPerformanceMetric {
  metricId: string;
  adapterId: string;
  characterId: string;
  abTestId?: string;

  // Request info
  requestId: string;
  timestamp: number;

  // Metrics
  latencyMs: number;
  tokensGenerated?: number;
  errorOccurred: boolean;
  errorType?: string;

  // User feedback
  userRating?: number;
  wasHelpful?: boolean;
}

// ============================================================================
// Maturity Threshold Types
// ============================================================================

export interface MaturityThreshold {
  thresholdId: string;
  characterType: CharacterType;
  product: Product;

  // Interaction thresholds
  level1Threshold: number;
  level2Threshold: number;
  level3Threshold: number;
  level4Threshold: number;
  level5Threshold: number;
}

// ============================================================================
// Request/Response Types
// ============================================================================

export interface CreateCharacterRequest {
  name: string;
  description?: string;
  baseModel: string;
  baseModelProvider: ModelProvider;
  systemPrompt?: string;
  personalityTraits?: PersonalityTraits;
  knowledgeBase?: KnowledgeBase;
  behaviorPatterns?: BehaviorPatterns;
  product: Product;
  characterType: CharacterType;
  maturityThreshold?: number;
  isPublic?: boolean;
}

export interface UpdateCharacterRequest {
  name?: string;
  description?: string;
  systemPrompt?: string;
  personalityTraits?: PersonalityTraits;
  knowledgeBase?: KnowledgeBase;
  behaviorPatterns?: BehaviorPatterns;
  changeReason?: string;
}

export interface LogInteractionRequest {
  characterId: string;
  sessionId?: string;
  userId?: string;
  userMessage: string;
  characterResponse: string;
  contextType?: ContextType;
  module?: string;
  tokensUsed?: number;
  userRating?: number;
  wasHelpful?: boolean;
  feedback?: string;
  trainingRecordId?: string;
}

export interface GetCharacterResponse extends CharacterSheet {}

export interface ListCharactersResponse {
  characters: CharacterSheetSummary[];
  total: number;
  page: number;
  pageSize: number;
}

export interface CharacterSheetSummary {
  characterId: string;
  name: string;
  characterType: CharacterType;
  product: Product;
  version: number;
  interactionCount: number;
  maturityLevel: MaturityLevel;
  isActive: boolean;
  currentLoraAdapter?: string;
  updatedAt: number;
}

export interface MaturityCheckResponse {
  characterId: string;
  maturityLevel: MaturityLevel;
  interactionCount: number;
  thresholds: {
    level1: number;
    level2: number;
    level3: number;
    level4: number;
    level5: number;
  };
  readyForTraining: boolean;
  recommendedActions: string[];
}

// ============================================================================
// API Response Types
// ============================================================================

export interface APIResponse<T = unknown> {
  success: boolean;
  data?: T;
  error?: string;
  metadata?: Record<string, unknown>;
}

export interface APIError {
  code: string;
  message: string;
  details?: unknown;
}

// ============================================================================
// Environment Types
// ============================================================================

export interface Env {
  // D1 Database
  DB: D1Database;

  // R2 for LoRA storage
  R2?: R2Bucket;

  // KV for caching
  CACHE?: KVNamespace;

  // Vectorize for semantic search
  VECTORIZE?: VectorizeIndex;

  // API Keys
  OPENAI_API_KEY?: string;
  ANTHROPIC_API_KEY?: string;

  // Environment
  ENVIRONMENT?: 'development' | 'production';
}
