/**
 * Preference Learning Types
 *
 * Closed-Loop Generative Pipeline for learning player preferences
 * through behavioral observation rather than explicit feedback.
 */

// ============================================================================
// CORE TYPES
// ============================================================================

/**
 * Player/user identifier - anonymized for privacy
 */
export type PlayerId = string;

/**
 * Asset identifier - references items in the creator marketplace
 */
export type AssetId = string;

/**
 * Session identifier for grouping related interactions
 */
export type SessionId = string;

/**
 * Unique preference event identifier
 */
export type PreferenceEventId = string;

/**
 * Vector embedding stored in pgvector
 * Using float32 arrays for compatibility with pgvector
 */
export type EmbeddingVector = number[];

/**
 * Preference weight - positive for liked, negative for disliked
 * Range: -10 to +10
 */
export type PreferenceWeight = number;

// ============================================================================
// ASSET INTERACTION EVENTS
// ============================================================================

/**
 * Types of interactions players can have with assets
 */
export enum InteractionType {
  // Viewing interactions
  VIEW = 'view',
  DWELL = 'dwell',
  HOVER = 'hover',

  // Active interactions
  SELECT = 'select',
  EQUIP = 'equip',
  USE = 'use',

  // Social interactions
  FAVORITE = 'favorite',
  SHARE = 'share',
  REMIX = 'remix',

  // Negative interactions
  DELETE = 'delete',
  HIDE = 'hide',
  REPORT = 'report',

  // Creation interactions
  CREATE = 'create',
  MODIFY = 'modify',
  DOWNLOAD = 'download',
}

/**
 * Asset categories for preference clustering
 */
export enum AssetCategory {
  // 2D Assets
  SPRITE = 'sprite',
  TILESET = 'tileset',
  BACKGROUND = 'background',
  UI_ELEMENT = 'ui_element',

  // 3D Assets
  MODEL_3D = 'model_3d',
  TEXTURE = 'texture',
  MATERIAL = 'material',
  ANIMATION = 'animation',

  // Audio Assets
  SOUND_EFFECT = 'sound_effect',
  MUSIC = 'music',
  AMBIENCE = 'ambience',
  VOICE = 'voice',

  // Game Assets
  CHARACTER = 'character',
  ITEM = 'item',
  WEAPON = 'weapon',
  VEHICLE = 'vehicle',
}

/**
 * Style tags for visual assets
 * Used to cluster aesthetic preferences
 */
export enum StyleTag {
  // Color/Mood
  DARK = 'dark',
  LIGHT = 'light',
  NEON = 'neon',
  PASTEL = 'pastel',
  MONOCHROME = 'monochrome',
  VIBRANT = 'vibrant',
  MUTED = 'muted',

  // Art Style
  PIXEL_ART = 'pixel_art',
  LOW_POLY = 'low_poly',
  REALISTIC = 'realistic',
  CARTOON = 'cartoon',
  ANIME = 'anime',
  WATERCOLOR = 'watercolor',
  OIL_PAINTING = 'oil_painting',
  VECTOR = 'vector',
  VOXEL = 'voxel',

  // Theme/Genre
  CYBERPUNK = 'cyberpunk',
  FANTASY = 'fantasy',
  SCIFI = 'scifi',
  HORROR = 'horror',
  INDUSTRIAL = 'industrial',
  NATURE = 'nature',
  URBAN = 'urban',
  MEDIEVAL = 'medieval',
  STEAMPUNK = 'steampunk',
  RETRO = 'retro',
  GOTHIC = 'gothic',
  MINIMALISM = 'minimalism',

  // Visual Properties
  GEOMETRIC = 'geometric',
  ORGANIC = 'organic',
  DETAILED = 'detailed',
  SIMPLE = 'simple',
  SYMMETRICAL = 'symmetrical',
  ASYMMETRICAL = 'asymmetrical',

  // Animation Style
  SMOOTH = 'smooth',
  BOUNCY = 'bouncy',
  STIFF = 'stiff',
  FLUID = 'fluid',
  JERKY = 'jerky',
}

/**
 * Preference weight configuration
 * Defines how much each interaction type affects the preference score
 */
export interface InteractionWeights {
  /** Base weight for viewing an asset */
  view: number;

  /** Weight per second of dwell time (capped) */
  dwellPerSecond: number;

  /** Weight for hovering/previewing */
  hover: number;

  /** Weight for selecting/equipping an asset */
  equip: number;

  /** Weight for actively using an asset */
  use: number;

  /** Weight for favoriting (strong positive signal) */
  favorite: number;

  /** Weight for sharing with others */
  share: number;

  /** Weight for remixing/modifying */
  remix: number;

  /** Weight for creating similar assets */
  createSimilar: number;

  /** Weight for downloading */
  download: number;

  /** Weight for deleting (strong negative signal) */
  delete: number;

  /** Weight for hiding */
  hide: number;

  /** Weight for reporting (very strong negative) */
  report: number;
}

/**
 * Default interaction weights
 */
export const DEFAULT_INTERACTION_WEIGHTS: InteractionWeights = {
  view: 0.1,
  dwellPerSecond: 0.05,
  hover: 0.05,
  equip: 1.0,
  use: 1.5,
  favorite: 5.0,
  share: 3.0,
  remix: 4.0,
  createSimilar: 3.0,
  download: 2.0,
  delete: -5.0,
  hide: -2.0,
  report: -10.0,
};

// ============================================================================
// PREFERENCE EVENT TYPES
// ============================================================================

/**
 * A single preference tracking event
 * Represents one interaction between a player and an asset
 */
export interface PreferenceEvent {
  /** Unique event identifier */
  id: PreferenceEventId;

  /** Player identifier (anonymized) */
  playerId: PlayerId;

  /** Session identifier for context */
  sessionId: SessionId;

  /** Asset that was interacted with */
  assetId: AssetId;

  /** Type of interaction */
  interactionType: InteractionType;

  /** Calculated preference weight for this event */
  weight: PreferenceWeight;

  /** Asset metadata at time of interaction */
  assetMetadata: AssetMetadata;

  /** Dwell time in milliseconds (if applicable) */
  dwellTimeMs?: number;

  /** Timestamp of event */
  timestamp: number;

  /** Whether event is included in analysis */
  includedInAnalysis: boolean;

  /** Additional context */
  context?: Record<string, unknown>;
}

/**
 * Metadata about an asset for preference tracking
 */
export interface AssetMetadata {
  /** Asset identifier */
  id: AssetId;

  /** Asset category */
  category: AssetCategory;

  /** Style tags */
  styleTags: StyleTag[];

  /** Color palette (hex codes) */
  colors: string[];

  /** Creator info (anonymized) */
  creatorId?: string;

  /** Asset name/description */
  name: string;
  description?: string;

  /** Asset dimensions/size info */
  dimensions?: {
    width?: number;
    height?: number;
    depth?: number;
    frames?: number;
  };

  /** Related assets */
  relatedAssets?: AssetId[];

  /** Base embedding of the asset */
  baseEmbedding?: EmbeddingVector;
}

/**
 * Asset interaction request from client
 */
export interface TrackInteractionRequest {
  /** Player ID */
  playerId: PlayerId;

  /** Session ID */
  sessionId?: SessionId;

  /** Asset ID */
  assetId: AssetId;

  /** Interaction type */
  interactionType: InteractionType;

  /** Dwell time in milliseconds (for view/dwell events) */
  dwellTimeMs?: number;

  /** Asset metadata (provided on first interaction) */
  assetMetadata?: AssetMetadata;

  /** Additional context */
  context?: Record<string, unknown>;
}

/**
 * Response after tracking an interaction
 */
export interface TrackInteractionResponse {
  /** Generated event ID */
  eventId: PreferenceEventId;

  /** Calculated preference weight */
  weight: PreferenceWeight;

  /** Updated player profile summary */
  profileSummary: PlayerProfileSummary;

  /** Whether enough data exists for analysis */
  readyForAnalysis: boolean;
}

// ============================================================================
// PLAYER PREFERENCE PROFILE
// ============================================================================

/**
 * A player's preference profile
 * Aggregates all their interactions into a unified preference model
 */
export interface PlayerPreferenceProfile {
  /** Player identifier */
  playerId: PlayerId;

  /** Number of interactions tracked */
  totalInteractions: number;

  /** Number of unique assets interacted with */
  uniqueAssets: number;

  /** Calculated preference embedding */
  preferenceEmbedding?: EmbeddingVector;

  /** Weighted style preferences */
  styleWeights: Record<StyleTag, PreferenceWeight>;

  /** Weighted category preferences */
  categoryWeights: Record<AssetCategory, PreferenceWeight>;

  /** Color preferences (hex to weight) */
  colorWeights: Record<string, PreferenceWeight>;

  /** Timestamp of last update */
  lastUpdated: number;

  /** Timestamp of last analysis */
  lastAnalyzed?: number;

  /** Whether profile is ready for use */
  isReady: boolean;

  /** Confidence score (0-1) */
  confidence: number;

  /** Preferred LoRA weights for generation */
  loraWeights?: LoRAWeightsConfig;
}

/**
 * Lightweight profile summary for responses
 */
export interface PlayerProfileSummary {
  /** Total interactions */
  totalInteractions: number;

  /** Top style preferences */
  topStyles: Array<{ style: StyleTag; weight: PreferenceWeight }>;

  /** Top categories */
  topCategories: Array<{ category: AssetCategory; weight: PreferenceWeight }>;

  /** Favorite colors */
  favoriteColors: Array<{ color: string; weight: PreferenceWeight }>;

  /** Confidence score */
  confidence: number;

  /** Dominant style summary (text) */
  styleSummary?: string;
}

// ============================================================================
// PREFERENCE ANALYSIS TYPES
// ============================================================================

/**
 * Analysis result from VLM "Critic"
 * Interprets the preference vectors into human-readable style
 */
export interface StyleAnalysisResult {
  /** Player ID */
  playerId: PlayerId;

  /** Analysis timestamp */
  timestamp: number;

  /** Dominant style description */
  styleSummary: string;

  /** Primary style tags with confidence */
  primaryStyles: Array<{ style: StyleTag; confidence: number }>;

  /** Secondary style influences */
  secondaryStyles: Array<{ style: StyleTag; confidence: number }>;

  /** Color palette summary */
  colorPalette: {
    dominant: string[];
    accent: string[];
    avoid: string[];
  };

  /** Mood/atmosphere description */
  moodDescription: string;

  /** Recommended generation parameters */
  generationParams: {
    /** Suggested LoRA weights */
    loraWeights: LoRAWeightsConfig;

    /** Negative prompts to avoid */
    negativePrompts: string[];

    /** Quality modifiers */
    qualityTags: string[];
  };

  /** Analysis confidence (0-1) */
  confidence: number;

  /** Sample assets that influenced this analysis */
  influencerAssets: Array<{
    assetId: AssetId;
    weight: PreferenceWeight;
  }>;
}

/**
 * LangGraph analysis state
 * Cyclic graph state for periodic preference analysis
 */
export interface LangGraphAnalysisState {
  /** Current stage in analysis cycle */
  stage: 'collect' | 'analyze' | 'generate' | 'validate' | 'apply';

  /** Player being analyzed */
  playerId: PlayerId;

  /** Collected interest vectors */
  interestVectors: InterestVector[];

  /** Current analysis result */
  analysis?: StyleAnalysisResult;

  /** Validation score */
  validationScore?: number;

  /** Number of iterations in current cycle */
  iterations: number;

  /** Error if any */
  error?: string;

  /** Timestamp */
  timestamp: number;
}

/**
 * Interest Vector - represents a player's interest in a specific asset
 * Stored in pgvector for similarity search
 */
export interface InterestVector {
  /** Vector ID */
  id: string;

  /** Player ID */
  playerId: PlayerId;

  /** Asset ID */
  assetId: AssetId;

  /** Combined preference weight for this asset */
  weight: PreferenceWeight;

  /** Embedding of the asset + player interaction context */
  embedding: EmbeddingVector;

  /** Asset metadata snapshot */
  assetMetadata: AssetMetadata;

  /** Number of interactions with this asset */
  interactionCount: number;

  /** Last interaction timestamp */
  lastInteraction: number;

  /** First interaction timestamp */
  firstInteraction: number;
}

// ============================================================================
// LoRA GENERATION TYPES
// ============================================================================

/**
 * Available LoRA adapters for style mixing
 */
export enum LoRAAdapter {
  // Art Style LoRAs
  PIXEL_ART = 'pixel_art',
  LOW_POLY = 'low_poly',
  REALISTIC = 'realistic',
  CARTOON = 'cartoon',
  ANIME = 'anime',
  WATERCOLOR = 'watercolor',
  OIL_PAINTING = 'oil_painting',
  VECTOR_ART = 'vector_art',
  VOXEL = 'voxel',

  // Theme LoRAs
  CYBERPUNK = 'cyberpunk',
  FANTASY = 'fantasy',
  SCIFI = 'scifi',
  HORROR = 'horror',
  INDUSTRIAL = 'industrial',
  NATURE = 'nature',
  URBAN = 'urban',
  MEDIEVAL = 'medieval',
  STEAMPUNK = 'steampunk',
  RETRO = 'retro',
  GOTHIC = 'gothic',
  MINIMALISM = 'minimalism',

  // Color/Mood LoRAs
  DARK = 'dark',
  LIGHT = 'light',
  NEON = 'neon',
  PASTEL = 'pastel',
  MONOCHROME = 'monochrome',
  VIBRANT = 'vibrant',
  MUTED = 'muted',

  // Quality LoRAs
  HIGH_DETAIL = 'high_detail',
  CLEAN = 'clean',
  ROUGH = 'rough',

  // Personalized
  PERSONALIZED = 'personalized', // Player's custom trained LoRA
}

/**
 * LoRA weight configuration for generation
 * Each adapter has a weight from 0.0 to 1.0
 */
export interface LoRAWeightsConfig {
  /** Base model to use */
  baseModel: 'stable-diffusion-3.5' | 'flux-1-turbo' | 'stable-diffusion-xl';

  /** LoRA adapter weights */
  adapterWeights: Partial<Record<LoRAAdapter, number>>;

  /** Whether to use personalized LoRA */
  usePersonalizedLoRA: boolean;

  /** Personalized LoRA version (if available) */
  personalizedLoRAVersion?: number;
}

/**
 * Generation request using learned preferences
 */
export interface GenerateWithPreferencesRequest {
  /** Player ID */
  playerId: PlayerId;

  /** Text prompt for generation */
  prompt: string;

  /** Negative prompt */
  negativePrompt?: string;

  /** Override LoRA weights (optional) */
  overrideLoraWeights?: Partial<Record<LoRAAdapter, number>>;

  /** Number of variations */
  variations?: number;

  /** Target asset category */
  targetCategory?: AssetCategory;

  /** Dimensions */
  width?: number;
  height?: number;
}

/**
 * Generation response with preference-adjusted outputs
 */
export interface GenerateWithPreferencesResponse {
  /** Generated asset URLs or data */
  assets: Array<{
    url?: string;
    data?: string;
    metadata: AssetMetadata;
  }>;

  /** LoRA weights used for generation */
  usedWeights: LoRAWeightsConfig;

  /** Confidence in preference match */
  confidence: number;

  /** Generation timestamp */
  timestamp: number;
}

// ============================================================================
// TRAINING TYPES
// ============================================================================

/**
 * Dataset for training personalized LoRA
 */
export interface PersonalLoRATrainingDataset {
  /** Player ID */
  playerId: PlayerId;

  /** High-weight assets for training */
  trainingAssets: Array<{
    assetId: AssetId;
    assetData: string; // Base64 or URL
    weight: PreferenceWeight;
    caption: string;
  }>;

  /** Validation assets */
  validationAssets: Array<{
    assetId: AssetId;
    assetData: string;
    weight: PreferenceWeight;
    caption: string;
  }>;

  /** Total dataset size */
  size: number;

  /** Dataset version */
  version: number;

  /** Timestamp */
  created: number;
}

/**
 * Personalized LoRA training job
 */
export interface PersonalLoRATrainingJob {
  /** Job ID */
  jobId: string;

  /** Player ID */
  playerId: PlayerId;

  /** Training status */
  status: 'pending' | 'running' | 'completed' | 'failed';

  /** Training progress (0-100) */
  progress: number;

  /** Training dataset used */
  dataset: PersonalLoRATrainingDataset;

  /** Training configuration */
  config: LoRATrainingConfig;

  /** Resulting LoRA info (when complete) */
  result?: {
    /** LoRA version */
    version: number;

    /** LoRA file URL */
    loraUrl: string;

    /** Training metrics */
    metrics: TrainingMetrics;

    /** Timestamp trained */
    trainedAt: number;
  };

  /** Error if failed */
  error?: string;

  /** Created timestamp */
  createdAt: number;

  /** Completed timestamp */
  completedAt?: number;
}

/**
 * LoRA training configuration
 */
export interface LoRATrainingConfig {
  /** Number of training steps */
  steps: number;

  /** Learning rate */
  learningRate: number;

  /** Rank (dimension) of LoRA adapters */
  rank: number;

  /** Alpha (scaling) parameter */
  alpha: number;

  /** Batch size */
  batchSize: number;

  /** Target loss threshold */
  targetLoss?: number;

  /** Max training time (seconds) */
  maxTimeSeconds: number;

  /** Base model */
  baseModel: 'stable-diffusion-3.5' | 'flux-1-turbo' | 'stable-diffusion-xl';
}

/**
 * Training metrics
 */
export interface TrainingMetrics {
  /** Final loss */
  finalLoss: number;

  /** Validation loss */
  validationLoss: number;

  /** Training time in seconds */
  trainingTime: number;

  /** GPU used */
  gpu?: string;

  /** Peak memory usage */
  peakMemory?: number;
}

// ============================================================================
// API RESPONSE TYPES
// ============================================================================

/**
 * Standard API response wrapper
 */
export interface ApiResponse<T = unknown> {
  success: boolean;
  data?: T;
  error?: string;
  timestamp: number;
}

/**
 * Player preference response
 */
export interface GetPlayerPreferencesResponse {
  profile: PlayerPreferenceProfile;
  summary: PlayerProfileSummary;
  styleAnalysis?: StyleAnalysisResult;
  loraWeights: LoRAWeightsConfig;
  readyForGeneration: boolean;
}

/**
 * Health check response
 */
export interface HealthCheckResponse {
  status: 'healthy' | 'degraded' | 'unhealthy';
  timestamp: number;
  services: {
    database: boolean;
    vector: boolean;
    vlm: boolean;
    training: boolean;
  };
  metrics: {
    totalPlayers: number;
    totalInteractions: number;
    activeAnalyses: number;
    queuedTrainingJobs: number;
  };
}

// ============================================================================
// PRIVACY TYPES
// ============================================================================

/**
 * Privacy settings for a player
 */
export interface PrivacySettings {
  /** Allow preference tracking */
  allowTracking: boolean;

  /** Allow personalized model training */
  allowPersonalizedTraining: boolean;

  /** Allow sharing style profile (anonymized) */
  allowAnonymousSharing: boolean;

  /** Data retention period (days) */
  retentionDays: number;

  /** Minimum data points before analysis */
  minDataPoints: number;

  /** Anonymize embeddings */
  anonymizeEmbeddings: boolean;
}

/**
 * Data deletion request
 */
export interface DataDeletionRequest {
  /** Player ID */
  playerId: PlayerId;

  /** Request timestamp */
  timestamp: number;

  /** Verification token */
  verificationToken: string;

  /** What to delete */
  deleteOptions: {
    interactions: boolean;
    profile: boolean;
    personalizedModels: boolean;
    trainingData: boolean;
  };
}

// ============================================================================
// ENVIRONMENT TYPES
// ============================================================================

/**
 * Cloudflare Worker environment bindings
 */
export interface Env {
  /** KV namespace for caching */
  KV: KVNamespace;

  /** D1 database for persistent storage */
  DB: D1Database;

  /** Vectorize for embeddings */
  VECTORS: VectorizeIndex;

  /** Environment variables */
  ENVIRONMENT: string;
  LOG_LEVEL: string;

  /** VLM configuration */
  VLM_PROVIDER: string;
  VLM_MODEL: string;
  VLM_API_KEY?: string;

  /** Vector settings */
  MAX_INTEREST_VECTORS: string;
  STYLE_SUMMARY_INTERVAL_HOURS: string;
  LORA_TRAIN_MIN_SAMPLES: string;

  /** Privacy settings */
  ANONYMIZE_EMBEDDINGS: string;
  MIN_DATA_POINTS_FOR_ANALYSIS: string;

  /** NVIDIA NIM endpoint for local generation */
  NIM_ENDPOINT?: string;

  /** Training service endpoint */
  TRAINING_SERVICE_URL?: string;
}
