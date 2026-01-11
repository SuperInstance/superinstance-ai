/**
 * Asset 2D Worker - Type Definitions
 *
 * Comprehensive types for 2D pixel art generation, sprite sheet creation,
 * and texture generation for StudyLoG.AI and DMLoG.AI MicroVerse workflows.
 */

// ============================================================================
// Core Request/Response Types
// ============================================================================

export interface Asset2DRequest {
  /** The type of generation request */
  mode: GenerationMode;
  /** Text description of the 2D asset to generate */
  prompt: string;
  /** Optional negative prompt (what to avoid) */
  negativePrompt?: string;
  /** Quality tier affecting resolution and processing time */
  tier: QualityTier;
  /** Target format for the output */
  format: ImageFormat;
  /** Art style to apply */
  style?: ArtStyle;
  /** Pixel art resolution (width = height) */
  resolution?: PixelResolution;
  /** Enable pixel art post-processing */
  pixelArt?: boolean;
  /** Color palette for palette optimization */
  palette?: ColorPalette;
  /** Generate sprite sheet instead of single image */
  spriteSheet?: SpriteSheetConfig;
  /** Generate tileset for textures */
  tileset?: TilesetConfig;
  /** Number of variations to generate */
  variations?: number;
  /** Seed for reproducible generation */
  seed?: number;
  /** Batch processing ID for grouped requests */
  batchId?: string;
  /** User/product identifier for cost tracking */
  userId?: string;
  /** Product context (studylog or dmlog) */
  product?: 'studylog' | 'dmlog';
}

export type GenerationMode =
  | 'text-to-image'
  | 'text-to-pixel-art'
  | 'image-to-pixel-art'
  | 'texture-tileset'
  | 'sprite-sheet'
  | 'icon-set'
  | 'emoji-set';

export interface Asset2DResponse {
  /** Unique asset identifier */
  assetId: string;
  /** Generation status */
  status: GenerationStatus;
  /** Download URLs for different formats */
  downloads: DownloadUrls;
  /** Image metadata and statistics */
  metadata: ImageMetadata;
  /** Processing information */
  processing: ProcessingInfo;
  /** Cost information */
  cost: CostInfo;
  /** Sprite sheet data if requested */
  spriteSheetData?: SpriteSheetData;
  /** Palette data if pixel art */
  paletteData?: PaletteData;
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

export type ImageFormat = 'png' | 'webp' | 'jpg' | 'gif' | 'avif';

export type PixelResolution = 16 | 32 | 64 | 128 | 256 | 512;

export type ArtStyle =
  | 'pixel-art'
  | '16-bit'
  | '32-bit'
  | 'isometric'
  | 'top-down'
  | 'side-scroller'
  | 'rpg-maker'
  | 'gameboy'
  | 'nes'
  | 'snes'
  | 'arcade'
  | 'vector'
  | 'hand-drawn'
  | 'anime'
  | 'cartoon'
  | 'realistic'
  | 'oil-painting'
  | 'watercolor'
  | 'pixel-perfect';

// ============================================================================
// Color Palette Types
// ============================================================================

export interface ColorPalette {
  /** Palette name or preset */
  name: PalettePreset | string;
  /** Array of hex color codes */
  colors: string[];
  /** Maximum number of colors */
  maxColors?: number;
  /** Enable dithering */
  dithering?: boolean;
  /** Dithering algorithm */
  ditheringAlgorithm?: DitheringAlgorithm;
}

export type PalettePreset =
  | 'gameboy'
  | 'gameboy-pocket'
  | 'nes'
  | 'cga'
  | 'ega'
  | 'vga'
  | 'pico-8'
  | 'fantasy-console'
  | 'pastel'
  | 'vibrant'
  | 'monochrome'
  | 'sepia'
  | 'cyberpunk'
  | 'nature'
  | 'fire'
  | 'ice'
  | 'custom';

export type DitheringAlgorithm =
  | 'floyd-steinberg'
  | 'ordered'
  | 'bayer-2'
  | 'bayer-4'
  | 'bayer-8'
  | 'atkinson'
  | 'none';

export interface PaletteData {
  /** Palette name */
  name: string;
  /** Colors used in the image */
  colors: PaletteColor[];
  /** Total unique colors */
  totalColors: number;
  /** Color frequency map */
  frequency: Record<string, number>;
  /** Dominant colors */
  dominantColors: string[];
  /** Generated hex values */
  hexValues: string[];
}

export interface PaletteColor {
  /** Hex color code */
  hex: string;
  /** RGB values */
  rgb: [number, number, number];
  /** Usage count in image */
  count: number;
  /** Usage percentage */
  percentage: number;
}

// ============================================================================
// Sprite Sheet Types
// ============================================================================

export interface SpriteSheetConfig {
  /** Number of columns */
  columns: number;
  /** Number of rows */
  rows: number;
  /** Frame width in pixels */
  frameWidth: number;
  /** Frame height in pixels */
  frameHeight: number;
  /** Animation type */
  animation?: AnimationType;
  /** Frame delay in milliseconds */
  frameDelay?: number;
  /** Animation sequence (frame indices) */
  sequence?: number[];
  /** Loop animation */
  loop?: boolean;
  /** Padding between frames */
  padding?: number;
  /** Generate separate individual frames */
  exportFrames?: boolean;
}

export type AnimationType =
  | 'idle'
  | 'walk'
  | 'run'
  | 'jump'
  | 'attack'
  | 'hurt'
  | 'death'
  | 'cast'
  | 'emote'
  | 'custom';

export interface SpriteSheetData {
  /** Sprite sheet dimensions */
  dimensions: {
    width: number;
    height: number;
  };
  /** Frame configuration */
  frames: SpriteFrame[];
  /** Animation data */
  animations: AnimationData[];
  /** Total frame count */
  frameCount: number;
  /** Godot sprite frames resource */
  godotFrames?: GodotSpriteFrames;
}

export interface SpriteFrame {
  /** Frame index */
  index: number;
  /** Position in sprite sheet */
  x: number;
  y: number;
  /** Frame dimensions */
  width: number;
  height: number;
  /** Duration in milliseconds */
  duration: number;
  /** Whether frame is empty */
  empty: boolean;
}

export interface AnimationData {
  /** Animation name */
  name: string;
  /** Frame indices for this animation */
  frames: number[];
  /** Frame durations */
  durations: number[];
  /** Loop setting */
  loop: boolean;
  /** Total duration */
  totalDuration: number;
}

// ============================================================================
// Tileset Types
// ============================================================================

export interface TilesetConfig {
  /** Tile size in pixels */
  tileSize: number;
  /** Number of columns */
  columns: number;
  /** Number of rows */
  rows: number;
  /** Tile type categories */
  categories?: TileCategory[];
  /** Auto-tile settings */
  autoTile?: boolean;
  /** Generate terrain transitions */
  terrainTransitions?: boolean;
  /** Include corner pieces */
  corners?: boolean;
}

export type TileCategory =
  | 'grass'
  | 'dirt'
  | 'stone'
  | 'water'
  | 'sand'
  | 'snow'
  | 'lava'
  | 'wood'
  | 'metal'
  | 'brick'
  | 'cobblestone'
  | 'leaves'
  | 'flowers'
  | 'mushrooms'
  | 'crystals'
  | 'tech'
  | 'alien'
  | 'custom';

// ============================================================================
// Download and Storage Types
// ============================================================================

export interface DownloadUrls {
  /** Primary image file URL */
  image: string;
  /** Thumbnail preview URL */
  thumbnail?: string;
  /** Individual frame URLs (for sprite sheets) */
  frames?: string[];
  /** Godot resource file URL */
  godotResource?: string;
  /** Aseprite file URL (if available) */
  aseprite?: string;
  /** Metadata JSON URL */
  metadata?: string;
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
// Image Metadata Types
// ============================================================================

export interface ImageMetadata {
  /** Asset name (derived from prompt) */
  name: string;
  /** Image format */
  format: ImageFormat;
  /** Image dimensions */
  dimensions: ImageDimensions;
  /** File size in bytes */
  fileSize: number;
  /** Total unique colors */
  colorCount: number;
  /** Has transparency */
  hasTransparency: boolean;
  /** Is animated */
  isAnimated: boolean;
  /** Animation frame count (if animated) */
  frameCount?: number;
  /** Generation parameters used */
  parameters: GenerationParameters;
  /** Tags for categorization */
  tags?: string[];
  /** Pixel art specific metadata */
  pixelArtData?: PixelArtMetadata;
}

export interface ImageDimensions {
  width: number;
  height: number;
  aspectRatio: number;
}

export interface PixelArtMetadata {
  /** Is pixel art */
  isPixelArt: boolean;
  /** Pixel size */
  pixelSize: number;
  /** Grid aligned */
  gridAligned: boolean;
  /** Palette optimized */
  paletteOptimized: boolean;
  /** Dithering applied */
  ditheringApplied: boolean;
  /** Original resolution before pixelation */
  originalResolution?: ImageDimensions;
}

export interface GenerationParameters {
  mode: GenerationMode;
  prompt: string;
  negativePrompt?: string;
  style?: ArtStyle;
  tier: QualityTier;
  provider: ProviderName;
  model: string;
  resolution?: PixelResolution;
  seed?: number;
  guidanceScale?: number;
  inferenceSteps?: number;
  strength?: number;
}

export type ProviderName = 'leonardo' | 'rosebud' | 'scenario' | 'replicate' | 'local';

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
  | 'pixelating'
  | 'palette-optimization'
  | 'sprite-sheet-generation'
  | 'tileset-generation'
  | 'dithering'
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
  /** Credits used */
  creditsUsed?: number;
}

export interface CostBreakdown {
  /** Generation cost */
  generation: number;
  /** Post-processing cost (pixelation, palette optimization) */
  postProcessing: number;
  /** Storage cost */
  storage: number;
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
  resolution: PixelResolution;
  cost: number;
  time: number;
  qualityDifference: string;
}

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
  | 'Texture2D'
  | 'AtlasTexture'
  | 'SpriteFrames'
  | 'TileSet'
  | 'ImageTexture'
  | 'AnimatedTexture';

export interface GodotImportOptions {
  /** Filter mode */
  filter?: GodotFilterMode;
  /** Repeat mode */
  repeat?: GodotRepeatMode;
  /** Enable pixel snap */
  pixelSnap?: boolean;
  /** Scale for pixel art */
  scale?: number;
  /** Convert to sRGB */
  srgb?: boolean;
  /** Compression mode */
  compression?: GodotCompressionMode;
}

export type GodotFilterMode = 'nearest' | 'linear' | 'nearest_mipmap' | 'linear_mipmap';

export type GodotRepeatMode = 'disabled' | 'enabled' | 'mirror';

export type GodotCompressionMode = 'lossless' | 'lossy' | 'vram_compressed' | 'uncompressed';

export interface GodotSpriteFrames {
  /** Resource file path */
  resourcePath: string;
  /** Animation names */
  animations: string[];
  /** Frame counts per animation */
  frameCounts: Record<string, number>;
  /** Frame rates */
  frameRates: Record<string, number>;
  /** Loop settings */
  loops: Record<string, boolean>;
}

// ============================================================================
// Batch Processing Types
// ============================================================================

export interface BatchRequest {
  /** Batch identifier */
  batchId: string;
  /** List of asset requests */
  requests: Asset2DRequest[];
  /** Batch priority */
  priority: 'low' | 'normal' | 'high';
  /** Callback URL for completion */
  callbackUrl?: string;
  /** Maximum parallel processing */
  maxParallel?: number;
  /** Enable style consistency across batch */
  consistentStyle?: boolean;
  /** Shared palette for entire batch */
  sharedPalette?: boolean;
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
  responses: Asset2DResponse[];
  /** Overall status */
  status: 'processing' | 'completed' | 'partial' | 'failed';
  /** Total cost */
  totalCost: number;
  /** Shared palette if enabled */
  sharedPalette?: PaletteData;
}

// ============================================================================
// Cache Types
// ============================================================================

export interface CacheEntry {
  /** Cache key */
  key: string;
  /** Asset data */
  asset: Asset2DResponse;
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
  /** Palette cache stats */
  paletteCacheSize: number;
}

// ============================================================================
// Provider-Specific Types - Leonardo AI
// ============================================================================

export interface LeonardoConfig {
  /** API key */
  apiKey: string;
  /** API base URL */
  baseUrl: string;
  /** Model to use */
  model: LeonardoModel;
  /** Enable production mode */
  productionMode: boolean;
}

export type LeonardoModel =
  | 'leonardo-phoenix'
  | 'leonardo-kino'
  | 'leonardo-creative'
  | 'sd-xl'
  | 'sd-lightning'
  | 'pixel-art-xl';

export interface LeonardoGenerationRequest {
  prompt: string;
  negative_prompt?: string;
  width: number;
  height: number;
  num_images: number;
  model: string;
  guidance_scale?: number;
  num_inference_steps?: number;
  sd_version?: 'v1_5' | 'v2';
  init_image?: string;
  init_image_strength?: number;
  control_net?: boolean;
  control_net_type?: string;
  prompt_magic?: boolean;
  tile?: boolean;
}

export interface LeonardoResponse {
  sdGenerationJob: {
    id: string;
    status: 'PENDING' | 'PROCESSING' | 'FAILED' | 'COMPLETED' | 'CANCELLED';
    statusProgress?: number;
    errorMessage?: string;
    modelUsed?: string;
    generated_images?: LeonardoImage[];
  };
}

export interface LeonardoImage {
  id: string;
  url: string;
  urlS3?: string;
  width: number;
  height: number;
  seed: number;
  modelId: string;
  apiCreditCost: number;
}

// ============================================================================
// Provider-Specific Types - Rosebud AI
// ============================================================================

export interface RosebudConfig {
  /** API key */
  apiKey: string;
  /** API base URL */
  baseUrl: string;
  /** Model to use */
  model: RosebudModel;
}

export type RosebudModel =
  | 'pixel-art'
  | 'game-asset'
  | 'sprite'
  | 'tileset'
  | 'character'
  | 'item';

export interface RosebudGenerationRequest {
  prompt: string;
  style: string;
  resolution: number;
  pixelArt: boolean;
  palette?: string[];
  transparent: boolean;
}

export interface RosebudResponse {
  success: boolean;
  data?: {
    imageUrl: string;
    thumbnailUrl?: string;
    assets?: RosebudAsset[];
    metadata: {
      width: number;
      height: number;
      format: string;
      colorCount: number;
    };
  };
  error?: string;
  creditsUsed?: number;
}

export interface RosebudAsset {
  name: string;
  url: string;
  type: string;
  size: number;
}

// ============================================================================
// Provider-Specific Types - Scenario.gg
// ============================================================================

export interface ScenarioConfig {
  /** API key */
  apiKey: string;
  /** API base URL */
  baseUrl: string;
  /** Model to use */
  model: ScenarioModel;
}

export type ScenarioModel =
  | 'pixel-art-v1'
  | 'pixel-art-v2'
  | 'game-asset'
  | 'isometric'
  | 'character-sheet';

export interface ScenarioGenerationRequest {
  prompt: string;
  negative_prompt?: string;
  style: string;
  resolution: number;
  colorPalette?: string;
  transparent: boolean;
  scale: number;
}

export interface ScenarioResponse {
  id: string;
  status: 'pending' | 'processing' | 'completed' | 'failed';
  images?: ScenarioImage[];
  error?: string;
  createdAt: string;
  completedAt?: string;
}

export interface ScenarioImage {
  id: string;
  url: string;
  thumbnailUrl?: string;
  width: number;
  height: number;
  seed: number;
}

// ============================================================================
// Environment Types
// ============================================================================

export interface Env {
  // API Keys (set via wrangler secret)
  LEONARDO_API_KEY?: string;
  ROSEBUD_API_KEY?: string;
  SCENARIO_API_KEY?: string;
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

  // Feature flags
  ENABLE_PIXEL_ART_TRANSFORM?: boolean;
  ENABLE_SPRITE_SHEET_GENERATION?: boolean;
  ENABLE_BATCH_PROCESSING?: boolean;
}

// ============================================================================
// Error Types
// ============================================================================

export class Asset2DError extends Error {
  constructor(
    message: string,
    public code: ErrorCode,
    public details?: unknown
  ) {
    super(message);
    this.name = 'Asset2DError';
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
  | 'PIXEL_ART_ERROR'
  | 'PALETTE_ERROR'
  | 'SPRITE_SHEET_ERROR'
  | 'TILESET_ERROR';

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
  /** Progress percentage */
  progress?: number;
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
  /** Enable pixel art transformation */
  enablePixelArtTransform: boolean;
  /** Enable sprite sheet generation */
  enableSpriteSheetGeneration: boolean;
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
  /** Enable palette optimization */
  enablePaletteOptimization: boolean;
  /** Enable dithering */
  enableDithering: boolean;
}

// ============================================================================
// Icon Set Types
// ============================================================================

export interface IconSetConfig {
  /** Icon size in pixels */
  iconSize: number;
  /** Icon names/categories */
  icons: string[];
  /** Icon style */
  style?: IconStyle;
  /** Color scheme */
  colorScheme?: 'monochrome' | 'colored' | 'outlined' | 'filled';
}

export type IconStyle =
  | 'pixel-art'
  | 'vector'
  | 'flat'
  | 'gradient'
  | 'outline'
  | 'filled'
  | 'neumorphic'
  | 'glassmorphic';

export interface IconSetData {
  /** Icon set name */
  name: string;
  /** Total icons generated */
  count: number;
  /** Icon dimensions */
  dimensions: ImageDimensions;
  /** Individual icon URLs */
  icons: IconData[];
  /** Sprite sheet URL (if combined) */
  spriteSheetUrl?: string;
}

export interface IconData {
  /** Icon name */
  name: string;
  /** Icon URL */
  url: string;
  /** Thumbnail URL */
  thumbnailUrl?: string;
  /** Index in sprite sheet */
  index?: number;
}

// ============================================================================
// Emoji Set Types
// ============================================================================

export interface EmojiSetConfig {
  /** Emoji size in pixels */
  emojiSize: number;
  /** Emoji descriptions */
  emojis: string[];
  /** Emoji style */
  style?: EmojiStyle;
}

export type EmojiStyle =
  | 'pixel-art'
  | 'flat'
  | '3d'
  | 'outline'
  | 'minimal'
  | 'detailed';

export interface EmojiSetData {
  /** Emoji set name */
  name: string;
  /** Total emojis generated */
  count: number;
  /** Emoji dimensions */
  dimensions: ImageDimensions;
  /** Individual emoji URLs */
  emojis: IconData[];
}
