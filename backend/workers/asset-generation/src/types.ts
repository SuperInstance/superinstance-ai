/**
 * Asset Generation Worker - Type Definitions
 *
 * Unified types for on-demand game asset generation across multiple providers.
 * Supports 2D art, 3D models, and audio generation with provider fallback.
 *
 * @module asset-generation
 */

// ============================================================================
// Asset Type Enums
// ============================================================================

/**
 * Supported asset categories for generation
 */
export enum AssetType {
  IMAGE_2D = 'image_2d',
  MODEL_3D = 'model_3d',
  AUDIO = 'audio',
  ANIMATION = 'animation',
}

/**
 * Supported 2D art styles
 */
export enum Image2DStyle {
  PIXEL_ART = 'pixel_art',
  SPRITE = 'sprite',
  ICON = 'icon',
  CONCEPT_ART = 'concept_art',
  UI_ELEMENT = 'ui_element',
  BACKGROUND = 'background',
}

/**
 * Supported 3D model categories
 */
export enum Model3DType {
  CHARACTER = 'character',
  PROP = 'prop',
  ENVIRONMENT = 'environment',
  VEHICLE = 'vehicle',
  WEAPON = 'weapon',
  CREATURE = 'creature',
}

/**
 * Supported audio types
 */
export enum AudioType {
  MUSIC = 'music',
  SFX = 'sfx',
  AMBIENT = 'ambient',
  VOICE = 'voice',
}

/**
 * Supported quality tiers
 */
export enum QualityTier {
  LOW = 'low',
  MEDIUM = 'medium',
  HIGH = 'high',
  ULTRA = 'ultra',
}

/**
 * Generation job status
 */
export enum JobStatus {
  QUEUED = 'queued',
  PROCESSING = 'processing',
  COMPLETED = 'completed',
  FAILED = 'failed',
  CANCELLED = 'cancelled',
}

// ============================================================================
// Provider Definitions
// ============================================================================

/**
 * 2D Image Generation Providers
 */
export enum Image2DProvider {
  ROSEBUD = 'rosebud',
  LEONARDO = 'leonardo_ai',
  LEONARDO_PIXEL = 'leonardo_pixel',
  SCENARIO = 'scenario',
  MIDJOURNEY = 'midjourney',
  STABILITY = 'stability_ai',
}

/**
 * 3D Model Generation Providers
 */
export enum Model3DProvider {
  HUNYUAN = 'hunyuan',
  SLOYD = 'sloyd_ai',
  MASTERPIECE_X = 'masterpiece_x',
  TRIPO = 'tripo_ai',
  RODIN = 'rodin_gen2',
  MESHY = 'meshy_ai',
  CSM = 'csm_ai',
}

/**
 * Audio Generation Providers
 */
export enum AudioProvider {
  ELEVENLABS = 'elevenlabs',
  COQUI = 'coqui',
  NVIDIA_ACE = 'nvidia_ace',
  RIVA = 'nvidia_riva',
  REPLICATE = 'replicate',
}

// ============================================================================
// Provider Cost and Performance Info
// ============================================================================

/**
 * Provider metadata including costs and capabilities
 */
export interface ProviderMetadata {
  id: string;
  name: string;
  category: AssetType;
  enabled: boolean;
  priority: number; // Lower = higher priority
  costInfo: ProviderCostInfo;
  performanceInfo: ProviderPerformanceInfo;
  capabilities: ProviderCapabilities;
}

/**
 * Cost information for a provider
 */
export interface ProviderCostInfo {
  currency: string;
  costPerGeneration: number;
  costPerHighQuality?: number;
  freeTierLimit?: number;
  freeTierUsed?: number;
}

/**
 * Performance metrics for a provider
 */
export interface ProviderPerformanceInfo {
  averageLatency: number; // milliseconds
  reliability: number; // 0-1
  lastHealthCheck?: number;
  consecutiveFailures: number;
}

/**
 * Provider capability flags
 */
export interface ProviderCapabilities {
  supportsStyleTransfer: boolean;
  supportsBatch: boolean;
  supportsCustomModels: boolean;
  supportsEdit: boolean;
  supportsUpscale: boolean;
  maxResolution: string;
  supportedFormats: string[];
}

// ============================================================================
// Request Types
// ============================================================================

/**
 * Base asset generation request
 */
export interface BaseAssetRequest {
  userId?: string;
  sessionId?: string;
  assetType: AssetType;
  provider?: string; // Specific provider to use, or auto-select
  quality?: QualityTier;
  priority?: 'low' | 'normal' | 'high';
  metadata?: Record<string, unknown>;
}

/**
 * 2D image generation request
 */
export interface Image2DRequest extends BaseAssetRequest {
  assetType: AssetType.IMAGE_2D;
  prompt: string;
  negativePrompt?: string;
  style: Image2DStyle;
  width: number;
  height: number;
  format?: 'png' | 'jpg' | 'webp';
  seed?: number;
  numImages?: number;
  referenceImage?: string; // Base64 or URL
  stylePreset?: string; // For style consistency
  characterSheet?: boolean; // Generate multiple poses
}

/**
 * 3D model generation request
 */
export interface Model3DRequest extends BaseAssetRequest {
  assetType: AssetType.MODEL_3D;
  prompt: string;
  negativePrompt?: string;
  modelType: Model3DType;
  format?: 'gltf' | 'glb' | 'obj' | 'fbx' | 'usd';
  quality?: QualityTier;
  textured?: boolean;
  rigged?: boolean; // For characters
  animated?: boolean;
  lod?: number; // Level of detail (0-3)
  polygonBudget?: number;
  referenceImage?: string;
  stylePreset?: string;
}

/**
 * Audio generation request
 */
export interface AudioRequest extends BaseAssetRequest {
  assetType: AssetType.AUDIO;
  prompt: string;
  audioType: AudioType;
  duration: number; // seconds
  format?: 'mp3' | 'wav' | 'ogg';
  sampleRate?: number;
  voiceId?: string; // For TTS
  mood?: string;
  tempo?: number;
  key?: string;
  loop?: boolean;
}

/**
 * Batch generation request
 */
export interface BatchAssetRequest {
  requests: Array<Image2DRequest | Model3DRequest | AudioRequest>;
  userId?: string;
  sessionId?: string;
}

// ============================================================================
// Response Types
// ============================================================================

/**
 * Base asset generation response
 */
export interface BaseAssetResponse {
  success: boolean;
  jobId: string;
  status: JobStatus;
  provider: string;
  cost: number;
  metadata: AssetMetadata;
  error?: AssetGenerationError;
}

/**
 * 2D image generation response
 */
export interface Image2DResponse extends BaseAssetResponse {
  assetType: AssetType.IMAGE_2D;
  data: {
    images: ImageAsset[];
  };
}

/**
 * 3D model generation response
 */
export interface Model3DResponse extends BaseAssetResponse {
  assetType: AssetType.MODEL_3D;
  data: {
    model: Model3DAsset;
  };
}

/**
 * Audio generation response
 */
export interface AudioResponse extends BaseAssetResponse {
  assetType: AssetType.AUDIO;
  data: {
    audio: AudioAsset;
  };
}

/**
 * Asset metadata stored with generated content
 */
export interface AssetMetadata {
  id: string;
  type: AssetType;
  provider: string;
  prompt: string;
  parameters: Record<string, unknown>;
  createdAt: number;
  r2Key: string; // Storage location
  cdnUrl?: string; // Public CDN URL
  stylePreset?: string;
  tags: string[];
  thumbnail?: string;
}

/**
 * Generated 2D image asset
 */
export interface ImageAsset {
  id: string;
  url: string;
  r2Key: string;
  format: string;
  width: number;
  height: number;
  sizeBytes: number;
  seed: number;
  metadata: AssetMetadata;
}

/**
 * Generated 3D model asset
 */
export interface Model3DAsset {
  id: string;
  url: string;
  r2Key: string;
  format: string;
  fileVersion: string;
  sizeBytes: number;
  polygonCount: number;
  textureCount: number;
  rigged: boolean;
  animated: boolean;
  lod?: number;
  preview?: {
    images: string[];
    thumbnail: string;
  };
  metadata: AssetMetadata;
}

/**
 * Generated audio asset
 */
export interface AudioAsset {
  id: string;
  url: string;
  r2Key: string;
  format: string;
  duration: number;
  sizeBytes: number;
  sampleRate: number;
  channels: number;
  waveform?: number[]; // For visualization
  metadata: AssetMetadata;
}

/**
 * Error information for failed generation
 */
export interface AssetGenerationError {
  code: ErrorCode;
  message: string;
  provider?: string;
  details?: unknown;
  retryable: boolean;
  suggestedAction?: string;
}

/**
 * Error codes
 */
export enum ErrorCode {
  INVALID_REQUEST = 'invalid_request',
  MISSING_PARAMETER = 'missing_parameter',
  UNSUPPORTED_ASSET_TYPE = 'unsupported_asset_type',
  PROVIDER_ERROR = 'provider_error',
  PROVIDER_UNAVAILABLE = 'provider_unavailable',
  QUOTA_EXCEEDED = 'quota_exceeded',
  RATE_LIMITED = 'rate_limited',
  STORAGE_ERROR = 'storage_error',
  TIMEOUT = 'timeout',
  AUTHENTICATION_ERROR = 'authentication_error',
  INVALID_API_KEY = 'invalid_api_key',
  INSUFFICIENT_CREDITS = 'insufficient_credits',
  CONTENT_POLICY_VIOLATION = 'content_policy_violation',
  UNKNOWN = 'unknown',
}

// ============================================================================
// Job Queue Types
// ============================================================================

/**
 * Generation job in the queue
 */
export interface GenerationJob {
  id: string;
  userId?: string;
  sessionId?: string;
  request: Image2DRequest | Model3DRequest | AudioRequest;
  status: JobStatus;
  provider?: string;
  attemptedProviders: string[];
  createdAt: number;
  startedAt?: number;
  completedAt?: number;
  result?: BaseAssetResponse;
  error?: AssetGenerationError;
  priority: number;
  retries: number;
  maxRetries: number;
}

/**
 * Job status response
 */
export interface JobStatusResponse {
  jobId: string;
  status: JobStatus;
  progress: number; // 0-100
  currentProvider?: string;
  estimatedCompletion?: number;
  result?: BaseAssetResponse;
  error?: AssetGenerationError;
}

// ============================================================================
// Cache Types
// ============================================================================

/**
 * Cache entry for generated assets
 */
export interface CacheEntry {
  key: string;
  assetId: string;
  r2Key: string;
  createdAt: number;
  expiresAt: number;
  provider: string;
  promptHash: string;
  metadata: AssetMetadata;
}

/**
 * Cache statistics
 */
export interface CacheStats {
  totalEntries: number;
  hitRate: number;
  missRate: number;
  sizeBytes: number;
  oldestEntry?: number;
  newestEntry?: number;
}

// ============================================================================
// Style Consistency Types
// ============================================================================

/**
 * Style preset for consistent generation
 */
export interface StylePreset {
  id: string;
  name: string;
  description: string;
  category: AssetType;
  provider: string;
  parameters: Record<string, unknown>;
  thumbnail?: string;
  examples: string[];
  tags: string[];
}

/**
 * Style transfer request
 */
export interface StyleTransferRequest {
  sourceImage: string; // Base64 or URL
  stylePresetId: string;
  strength?: number; // 0-1
  preserveDetails?: boolean;
}

// ============================================================================
// Provider Selection Types
// ============================================================================

/**
 * Provider selection strategy
 */
export enum SelectionStrategy {
  PRIORITY = 'priority', // Use highest priority available
  COST = 'cost', // Use cheapest available
  SPEED = 'speed', // Use fastest available
  QUALITY = 'quality', // Use best quality available
  ROUND_ROBIN = 'round_robin', // Distribute load
  WEIGHTED = 'weighted', // Weighted by performance
}

/**
 * Provider selection configuration
 */
export interface SelectionConfig {
  strategy: SelectionStrategy;
  maxAttempts: number;
  timeout: number; // milliseconds
  allowFallback: boolean;
  fallbackChain?: string[]; // Ordered list of provider IDs
}

// ============================================================================
// Analytics Types
// ============================================================================

/**
 * Generation analytics event
 */
export interface GenerationEvent {
  eventId: string;
  timestamp: number;
  userId?: string;
  sessionId?: string;
  assetType: AssetType;
  provider: string;
  success: boolean;
  duration: number;
  cost: number;
  quality?: QualityTier;
  error?: ErrorCode;
  metadata?: Record<string, unknown>;
}

/**
 * Usage statistics
 */
export interface UsageStats {
  totalGenerations: number;
  successfulGenerations: number;
  failedGenerations: number;
  totalCost: number;
  byProvider: Record<string, {
    count: number;
    successRate: number;
    avgLatency: number;
    totalCost: number;
  }>;
  byAssetType: Record<string, {
    count: number;
    avgCost: number;
  }>;
  periodStart: number;
  periodEnd: number;
}

// ============================================================================
// Environment Types
// ============================================================================

/**
 * Cloudflare Worker environment bindings
 */
export interface Env {
  // KV Namespaces
  ASSET_CACHE?: KVNamespace;
  GENERATION_JOBS?: KVNamespace;
  RATE_LIMITS?: KVNamespace;
  STYLE_PRESETS?: KVNamespace;

  // D1 Database
  DB?: D1Database;

  // R2 Storage
  ASSETS?: R2Bucket;

  // Secrets - API Keys for providers
  ROSEBUD_API_KEY?: string;
  LEONARDO_API_KEY?: string;
  SCENARIO_API_KEY?: string;
  MIDJOURNEY_API_KEY?: string;
  STABILITY_API_KEY?: string;
  HUNYUAN_API_KEY?: string;
  SLOYD_API_KEY?: string;
  MASTERPIECE_X_API_KEY?: string;
  TRIPO_API_KEY?: string;
  RODIN_API_KEY?: string;
  MESHY_API_KEY?: string;
  CSM_API_KEY?: string;
  ELEVENLABS_API_KEY?: string;
  COQUI_API_KEY?: string;
  NVIDIA_API_KEY?: string;
  REPLICATE_API_KEY?: string;

  // Configuration
  ENVIRONMENT?: string;
  MAX_JOBS_PER_USER?: string;
  DEFAULT_TIMEOUT?: string;
  CACHE_TTL?: string;
  R2_BUCKET_NAME?: string;
  CDN_DOMAIN?: string;
}

// ============================================================================
// API Request/Response Wrappers
// ============================================================================

/**
 * Standard API response wrapper
 */
export interface ApiResponse<T = unknown> {
  success: boolean;
  data?: T;
  error?: {
    code: string;
    message: string;
    details?: unknown;
  };
  timestamp: number;
}

/**
 * Provider list response
 */
export interface ProvidersResponse {
  providers: ProviderMetadata[];
  categories: {
    image2d: string[];
    model3d: string[];
    audio: string[];
  };
  recommended: {
    image2d: string;
    model3d: string;
    audio: string;
  };
}
