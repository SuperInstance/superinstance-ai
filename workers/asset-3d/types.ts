/**
 * Asset 3D Worker - Type Definitions
 *
 * Comprehensive types for 3D asset generation, processing, and storage.
 * Supports StudyLoG.AI and DMLoG.AI 3D asset workflows.
 */

// ============================================================================
// Core Request/Response Types
// ============================================================================

export interface Asset3DRequest {
  /** The type of generation request */
  mode: GenerationMode;
  /** Text description of the 3D model to generate */
  prompt: string;
  /** Optional negative prompt (what to avoid) */
  negativePrompt?: string;
  /** Quality tier affecting processing time and cost */
  tier: QualityTier;
  /** Target format for the output */
  format: ModelFormat;
  /** Optional style preset to apply */
  style?: StylePreset;
  /** Should the model be voxelized for Luanti? */
  voxelize?: boolean;
  /** Voxel resolution (higher = more detail) */
  voxelResolution?: number;
  /** Enable auto-rigging for animation */
  autoRig?: boolean;
  /** Generate texture atlas for Godot import */
  textureAtlas?: boolean;
  /** Batch processing ID for grouped requests */
  batchId?: string;
  /** User/product identifier for cost tracking */
  userId?: string;
  /** Product context (studylog or dmlog) */
  product?: 'studylog' | 'dmlog';
}

export type GenerationMode = 'text-to-3d' | 'image-to-3d' | 'texture-to-3d';

export interface Asset3DResponse {
  /** Unique asset identifier */
  assetId: string;
  /** Generation status */
  status: GenerationStatus;
  /** Download URLs for different formats */
  downloads: DownloadUrls;
  /** Model metadata and statistics */
  metadata: ModelMetadata;
  /** Processing information */
  processing: ProcessingInfo;
  /** Cost information */
  cost: CostInfo;
  /** Voxel data if requested */
  voxelData?: VoxelData;
  /** Godot import configuration */
  godotConfig?: GodotImportConfig;
}

export type GenerationStatus =
  | 'pending'
  | 'processing'
  | 'completed'
  | 'failed'
  | 'cached'
  | 'timeout';

// ============================================================================
// Quality and Format Types
// ============================================================================

export type QualityTier = 'low' | 'medium' | 'high';

export type ModelFormat = 'glb' | 'gltf' | 'obj' | 'fbx' | 'stl' | 'ply';

export type StylePreset =
  | 'realistic'
  | 'stylized'
  | 'low-poly'
  | 'voxel'
  | 'cartoon'
  | 'anime'
  | 'pixel-art'
  | 'sci-fi'
  | 'fantasy'
  | 'medieval'
  | 'modern'
  | 'rustic';

// ============================================================================
// Download and Storage Types
// ============================================================================

export interface DownloadUrls {
  /** Primary model file URL */
  model: string;
  /** Thumbnail preview URL */
  thumbnail?: string;
  /** Texture files URL */
  textures?: string[];
  /** Material files URL */
  materials?: string;
  /** Voxel data URL (if generated) */
  voxel?: string;
  /** Godot scene file URL */
  godotScene?: string;
  /** Godot resource file URL */
  godotResource?: string;
}

export interface StorageInfo {
  /** R2 bucket key */
  key: string;
  /** CDN URL */
  url: string;
  /** File size in bytes */
  size: number;
  /** Content type */
  contentType: string;
  /** Last modified timestamp */
  lastModified: number;
}

// ============================================================================
// Model Metadata Types
// ============================================================================

export interface ModelMetadata {
  /** Asset name (derived from prompt) */
  name: string;
  /** Model format */
  format: ModelFormat;
  /** Vertex count */
  vertices: number;
  /** Triangle/polygon count */
  triangles: number;
  /** Number of materials */
  materialCount: number;
  /** Number of textures */
  textureCount: number;
  /** Model dimensions in units */
  dimensions: ModelDimensions;
  /** File size in bytes */
  fileSize: number;
  /** Animation data presence */
  hasAnimations: boolean;
  /** Animation names if present */
  animations?: string[];
  /** Bone count if rigged */
  boneCount?: number;
  /** Bounding box information */
  boundingBox: BoundingBox;
  /** Generation parameters used */
  parameters: GenerationParameters;
  /** Tags for categorization */
  tags?: string[];
}

export interface ModelDimensions {
  width: number;
  height: number;
  depth: number;
}

export interface BoundingBox {
  min: [number, number, number];
  max: [number, number, number];
  center: [number, number, number];
}

export interface GenerationParameters {
  mode: GenerationMode;
  prompt: string;
  negativePrompt?: string;
  style?: StylePreset;
  tier: QualityTier;
  provider: ProviderName;
  model: string;
  seed?: number;
  guidanceScale?: number;
  inferenceSteps?: number;
}

export type ProviderName = 'meshy' | 'tripo' | 'csm' | 'replicate' | 'local';

// ============================================================================
// Processing Information Types
// ============================================================================

export interface ProcessingInfo {
  /** When generation was requested */
  requestedAt: number;
  /** When generation started */
  startedAt?: number;
  /** When generation completed */
  completedAt?: number;
  /** Total processing time in milliseconds */
  duration: number;
  /** Current processing stage */
  stage: ProcessingStage;
  /** Processing stages completed */
  stagesCompleted: ProcessingStage[];
  /** Percentage complete (0-100) */
  progress: number;
  /** Error message if failed */
  error?: string;
  /** Warnings generated during processing */
  warnings?: string[];
}

export type ProcessingStage =
  | 'queued'
  | 'validating'
  | 'generating'
  | 'downloading'
  | 'optimizing'
  | 'voxelizing'
  | 'rigging'
  | 'texturing'
  | 'uploading'
  | 'completed'
  | 'failed';

// ============================================================================
// Cost Information Types
// ============================================================================

export interface CostInfo {
  /** Estimated cost before generation */
  estimated: number;
  /** Actual cost after generation */
  actual: number;
  /** Cost currency (USD) */
  currency: 'USD';
  /** Cost breakdown by operation */
  breakdown: CostBreakdown;
  /** Whether result was cached */
  cached: boolean;
}

export interface CostBreakdown {
  /** Generation cost */
  generation: number;
  /** Storage cost */
  storage: number;
  /** Processing cost (optimization, voxelization, etc.) */
  processing: number;
  /** Transfer cost */
  transfer: number;
}

export interface CostEstimate {
  /** Estimated cost for the request */
  cost: number;
  /** Estimated time in seconds */
  time: number;
  /** Recommended quality tier for budget */
  recommendedTier?: QualityTier;
  /** Cost alternatives */
  alternatives?: CostAlternative[];
}

export interface CostAlternative {
  tier: QualityTier;
  cost: number;
  time: number;
  qualityDifference: string;
}

// ============================================================================
// Voxel Data Types
// ============================================================================

export interface VoxelData {
  /** Voxel grid dimensions */
  dimensions: [number, number, number];
  /** Total voxel count */
  voxelCount: number;
  /** Voxel positions and colors */
  voxels: Voxel[];
  /** Palette of colors used */
  palette: string[];
  /** Luanti block type mapping */
  blockMapping: Record<string, LuantiBlockType>;
  /** Export format */
  format: 'vox' | 'qb' | 'json';
  /** Download URL */
  url?: string;
}

export interface Voxel {
  /** Grid position X */
  x: number;
  /** Grid position Y */
  y: number;
  /** Grid position Z */
  z: number;
  /** Hex color code */
  color: string;
  /** Corresponding Luanti block type */
  blockType?: LuantiBlockType;
}

export type LuantiBlockType =
  | 'air'
  | 'stone'
  | 'dirt'
  | 'grass'
  | 'wood'
  | 'leaves'
  | 'water'
  | 'sand'
  | 'glass'
  | 'brick'
  | 'cobble'
  | 'planks'
  | 'wool'
  | 'metal'
  | 'gold'
  | 'diamond'
  | 'custom';

// ============================================================================
// Godot Integration Types
// ============================================================================

export interface GodotImportConfig {
  /** Import path in Godot project */
  importPath: string;
  /** Resource type */
  resourceType: GodotResourceType;
  /** Import flags */
  importFlags: number;
  /** Import options */
  importOptions: GodotImportOptions;
}

export type GodotResourceType =
  | 'PackedScene'
  | 'Mesh'
  | 'MeshLibrary'
  | 'Texture2D'
  | 'Material'
  | 'ShaderMaterial';

export interface GodotImportOptions {
  /** Generate tangents */
  generateTangents?: boolean;
  /** Generate mesh LODs */
  generateLods?: boolean;
  /** LOD count */
  lodCount?: number;
  /** Force compression */
  compress?: boolean;
  /** Scale factor */
  scale?: number;
  /** Pivot offset */
  pivot?: [number, number, number];
  /** Merge skeleton */
  mergeSkeletons?: boolean;
  /** Import animations */
  importAnimations?: boolean;
  /** Animation compression */
  animationCompression?: 'none' | 'lossless' | 'lossy';
}

// ============================================================================
// Batch Processing Types
// ============================================================================

export interface BatchRequest {
  /** Batch identifier */
  batchId: string;
  /** List of asset requests */
  requests: Asset3DRequest[];
  /** Batch priority */
  priority: 'low' | 'normal' | 'high';
  /** Callback URL for completion */
  callbackUrl?: string;
  /** Maximum parallel processing */
  maxParallel?: number;
}

export interface BatchResponse {
  /** Batch identifier */
  batchId: string;
  /** Total requests */
  total: number;
  /** Completed count */
  completed: number;
  /** Failed count */
  failed: number;
  /** Pending count */
  pending: number;
  /** Individual responses */
  responses: Asset3DResponse[];
  /** Overall status */
  status: 'processing' | 'completed' | 'partial' | 'failed';
  /** Total cost */
  totalCost: number;
}

// ============================================================================
// Cache Types
// ============================================================================

export interface CacheEntry {
  /** Cache key */
  key: string;
  /** Asset data */
  asset: Asset3DResponse;
  /** Creation timestamp */
  createdAt: number;
  /** Expiration timestamp */
  expiresAt: number;
  /** Hit count */
  hits: number;
  /** Last accessed timestamp */
  lastAccessed: number;
  /** Storage size in bytes */
  size: number;
}

export interface CacheStats {
  /** Total entries */
  totalEntries: number;
  /** Total cache size */
  totalSize: number;
  /** Hit rate percentage */
  hitRate: number;
  /** Most accessed assets */
  topAssets: Array<{ key: string; hits: number }>;
}

// ============================================================================
// Provider-Specific Types
// ============================================================================

export interface MeshyConfig {
  /** API key */
  apiKey: string;
  /** API base URL */
  baseUrl: string;
  /** Model to use */
  model: MeshyModel;
  /** Enable preview generation */
  enablePreview: boolean;
}

export type MeshyModel = 'meshy-1' | 'meshy-2' | 'meshy-2-beta' | 'meshy-3';

export interface MeshyTextTo3DRequest {
  prompt: string;
  negative_prompt?: string;
  style?: string;
  meshy_mode?: 'preview' | 'relax' | 'fast';
  auto_rig?: boolean;
}

export interface MeshyImageTo3DRequest {
  image_url: string;
  prompt?: string;
  meshy_mode?: 'preview' | 'relax' | 'fast';
  auto_rig?: boolean;
}

export interface MeshyResponse {
  id: string;
  model_urls: {
    glb?: string;
    gltf?: string;
    obj?: string;
    fbx?: string;
    stl?: string;
  };
  thumbnail_url: string;
  status: 'PENDING' | 'PROCESSING' | 'SUCCEEDED' | 'FAILED' | 'TIMEOUT';
  progress: number;
  error?: string;
  created_at: string;
  finished_at?: string;
}

export interface TripoConfig {
  /** API key */
  apiKey: string;
  /** API base URL */
  baseUrl: string;
  /** Model to use */
  model: TripoModel;
}

export type TripoModel = 'tripo-v1' | 'tripo-v2' | 'tripo-v2-beta';

export interface CSMConfig {
  /** API key */
  apiKey: string;
  /** API base URL */
  baseUrl: string;
  /** Model to use */
  model: CSMModel;
}

export type CSMModel = 'csm-1' | 'csm-2' | 'stable-fast-3d';

// ============================================================================
// Environment Types
// ============================================================================

export interface Env {
  // API Keys (set via wrangler secret)
  MESHY_API_KEY?: string;
  TRIPO_API_KEY?: string;
  CSM_API_KEY?: string;
  REPLICATE_API_TOKEN?: string;

  // R2 Storage for asset files
  ASSETS_R2: R2Bucket;

  // KV Namespace for caching
  CACHE: KVNamespace;

  // D1 Database for tracking
  DB?: D1Database;

  // Optional analytics endpoint
  ANALYTICS_URL?: string;

  // Godot WebSocket for hot reload
  GODOT_WEBSOCKET_URL?: string;

  // Cost tracking
  COST_PER_CREDIT?: number;
}

// ============================================================================
// Error Types
// ============================================================================

export class Asset3DError extends Error {
  constructor(
    message: string,
    public code: ErrorCode,
    public details?: unknown
  ) {
    super(message);
    this.name = 'Asset3DError';
  }
}

export type ErrorCode =
  | 'INVALID_REQUEST'
  | 'UNSUPPORTED_FORMAT'
  | 'GENERATION_FAILED'
  | 'PROVIDER_ERROR'
  | 'STORAGE_ERROR'
  | 'CACHE_ERROR'
  | 'COST_LIMIT'
  | 'TIMEOUT'
  | 'QUOTA_EXCEEDED'
  | 'INVALID_PROMPT'
  | 'PROCESSING_ERROR'
  | 'VOXELIZATION_ERROR';

// ============================================================================
// Webhook Types
// ============================================================================

export interface WebhookPayload {
  /** Asset ID */
  assetId: string;
  /** Generation status */
  status: GenerationStatus;
  /** Download URLs (available when completed) */
  downloads?: DownloadUrls;
  /** Error message (if failed) */
  error?: string;
  /** Timestamp */
  timestamp: number;
  /** Batch ID if part of batch */
  batchId?: string;
}

export interface WebhookConfig {
  /** Webhook URL */
  url: string;
  /** Secret for signature verification */
  secret?: string;
  /** Events to subscribe to */
  events: GenerationStatus[];
}

// ============================================================================
// Analytics Types
// ============================================================================

export interface AnalyticsEvent {
  /** Event type */
  type: 'generation_started' | 'generation_completed' | 'generation_failed' | 'cache_hit' | 'cache_miss';
  /** Asset ID */
  assetId: string;
  /** User ID */
  userId?: string;
  /** Product */
  product?: 'studylog' | 'dmlog';
  /** Generation mode */
  mode?: GenerationMode;
  /** Quality tier */
  tier?: QualityTier;
  /** Provider used */
  provider?: ProviderName;
  /** Cost */
  cost?: number;
  /** Duration in milliseconds */
  duration?: number;
  /** Status */
  status?: GenerationStatus;
  /** Error code if failed */
  errorCode?: string;
  /** Timestamp */
  timestamp: number;
}

// ============================================================================
// Feature Flag Types
// ============================================================================

export interface FeatureFlags {
  /** Enable voxelization */
  enableVoxelization: boolean;
  /** Enable auto-rigging */
  enableAutoRig: boolean;
  /** Enable texture atlas generation */
  enableTextureAtlas: boolean;
  /** Enable batch processing */
  enableBatchProcessing: boolean;
  /** Enable webhook notifications */
  enableWebhooks: boolean;
  /** Enable Godot hot reload */
  enableGodotHotReload: boolean;
  /** Maximum concurrent generations per user */
  maxConcurrentGenerations: number;
  /** Cache TTL in seconds */
  cacheTTL: number;
  /** Enable fallback providers */
  enableFallback: boolean;
}
