/**
 * StudyLoG.AI - Bazaar Community Marketplace Types
 *
 * Comprehensive type definitions for the community marketplace
 * supporting Godot assets, scripts, shaders, and educational content.
 */

// ============================================================================
// Content Types
// ============================================================================

export type ContentType =
  | 'godot_scene'        // .tscn files
  | 'gdscript'           // .gd scripts
  | 'shader'             // .gdshader files
  | 'asset_3d'           // glTF, GLB 3D models
  | 'audio'              // MP3, OGG audio files
  | 'texture'            // PNG, JPG textures
  | 'tutorial'           // Learning tutorials
  | 'agent_config'       // AI agent configurations
  | 'learning_module'    // Complete learning modules
  | 'project_template'   // Project templates
  | 'plugin';            // Godot plugins

// ============================================================================
// Categories and Tags
// ============================================================================

export type ContentCategory =
  | 'visual_effects'
  | 'gameplay'
  | 'ui'
  | 'audio'
  | '3d_models'
  | 'tools'
  | 'education'
  | 'ai_agents'
  | 'shaders'
  | 'templates'
  | 'plugins'
  | 'utilities';

export type TagType = 'feature' | 'genre' | 'difficulty' | 'godot_version' | 'language';

export interface Tag {
  id: string;
  name: string;
  type: TagType;
  count?: number;
}

// ============================================================================
// Creator Information
// ============================================================================

export interface Creator {
  id: string;
  username: string;
  displayName: string;
  avatar?: string;
  bio?: string;
  website?: string;
  github?: string;
  twitter?: string;
  verified: boolean;
  followers: number;
  rating: number;
  totalItems: number;
  totalDownloads: number;
  joinedAt: number;
}

export interface CreatorStats {
  totalItems: number;
  totalDownloads: number;
  totalRevenue: number;
  averageRating: number;
  followerCount: number;
  thisMonthDownloads: number;
  thisMonthRevenue: number;
}

// ============================================================================
// Marketplace Item
// ============================================================================

export interface MarketplaceItem {
  // Identification
  id: string;
  slug: string;
  title: string;
  description: string;
  longDescription?: string;

  // Classification
  type: ContentType;
  category: ContentCategory;
  tags: string[];

  // Creator
  creator: Creator;

  // Media
  thumbnail: string;
  screenshots: string[];
  videos?: VideoPreview[];
  demoUrl?: string;

  // Metrics
  rating: number;
  reviewCount: number;
  downloads: number;
  viewCount: number;
  likeCount: number;

  // Pricing
  price: number;
  currency: 'USD' | 'EUR' | 'credits';
  free: boolean;

  // Versioning
  version: string;
  godotVersion: string[];
  minGodotVersion?: string;
  lastUpdated: number;
  publishedAt: number;

  // Files
  fileSize: number;
  fileCount: number;
  dependencies?: string[];

  // License
  license: LicenseType;
  commercialUse: boolean;
  redistributionAllowed: boolean;

  // Moderation
  status: 'draft' | 'pending' | 'approved' | 'rejected';
  featured: boolean;
  curated: boolean;

  // Compatibility
  compatibility: CompatibilityInfo;
}

export interface VideoPreview {
  url: string;
  thumbnail: string;
  duration: number;
  title?: string;
}

export interface CompatibilityInfo {
  godotVersions: string[];
  platforms: ('windows' | 'macos' | 'linux' | 'android' | 'ios' | 'web')[];
  requiredPlugins?: string[];
  fileFormats: string[];
}

// ============================================================================
// License Types
// ============================================================================

export type LicenseType =
  | 'MIT'
  | 'GPL-3.0'
  | 'Apache-2.0'
  | 'BSD-3-Clause'
  | 'CC0'
  | 'CC-BY-4.0'
  | 'CC-BY-SA-4.0'
  | 'Proprietary'
  | 'Custom';

export const LICENSE_OPTIONS: { id: LicenseType; name: string; allowsCommercial: boolean }[] = [
  { id: 'MIT', name: 'MIT License', allowsCommercial: true },
  { id: 'GPL-3.0', name: 'GNU GPL v3', allowsCommercial: true },
  { id: 'Apache-2.0', name: 'Apache 2.0', allowsCommercial: true },
  { id: 'BSD-3-Clause', name: 'BSD 3-Clause', allowsCommercial: true },
  { id: 'CC0', name: 'CC0 (Public Domain)', allowsCommercial: true },
  { id: 'CC-BY-4.0', name: 'CC BY 4.0', allowsCommercial: true },
  { id: 'CC-BY-SA-4.0', name: 'CC BY-SA 4.0', allowsCommercial: true },
  { id: 'Proprietary', name: 'Proprietary', allowsCommercial: false },
  { id: 'Custom', name: 'Custom License', allowsCommercial: false },
];

// ============================================================================
// Reviews and Ratings
// ============================================================================

export interface Review {
  id: string;
  itemId: string;
  userId: string;
  username: string;
  avatar?: string;

  rating: number;
  title: string;
  content: string;

  helpful: number;
  notHelpful: number;

  createdAt: number;
  updatedAt: number;

  verifiedPurchase: boolean;
  developerReply?: ReviewReply;

  // Review categorization
  categories?: ReviewCategory[];
}

export interface ReviewReply {
  content: string;
  createdAt: number;
}

export interface ReviewCategory {
  category: string;
  rating: number;
}

export interface ReviewStats {
  averageRating: number;
  totalReviews: number;
  ratingDistribution: RatingDistribution;
  reviewsByCategory: Record<string, number>;
}

export interface RatingDistribution {
  5: number;
  4: number;
  3: number;
  2: number;
  1: number;
}

// ============================================================================
// Search and Filtering
// ============================================================================

export interface SearchQuery {
  query?: string;
  type?: ContentType[];
  category?: ContentCategory[];
  tags?: string[];
  creator?: string;
  priceRange?: PriceRange;
  rating?: number;
  godotVersion?: string;
  license?: LicenseType;
  sortBy?: SortOption;
  page?: number;
  pageSize?: number;
}

export interface PriceRange {
  min?: number;
  max?: number;
  freeOnly?: boolean;
}

export type SortOption =
  | 'relevance'
  | 'newest'
  | 'oldest'
  | 'most_downloaded'
  | 'highest_rated'
  | 'most_reviewed'
  | 'price_low'
  | 'price_high'
  | 'recently_updated';

export interface SearchResult {
  items: MarketplaceItem[];
  total: number;
  page: number;
  pageSize: number;
  totalPages: number;
  facets: SearchFacets;
}

export interface SearchFacets {
  types: FacetCount<ContentType>;
  categories: FacetCount<ContentCategory>;
  tags: FacetCount<string>;
  godotVersions: FacetCount<string>;
  licenses: FacetCount<LicenseType>;
  priceRanges: PriceRangeFacet[];
}

export interface FacetCount<T> {
  value: T;
  count: number;
}[]

export interface PriceRangeFacet {
  range: string;
  count: number;
}

// ============================================================================
// Publishing
// ============================================================================

export interface PublishRequest {
  itemType: ContentType;
  title: string;
  description: string;
  longDescription?: string;

  category: ContentCategory;
  tags: string[];

  files: PublishFile[];

  screenshots: string[];
  thumbnail?: string;
  videos?: string[];

  pricing: PricingInfo;
  license: LicenseType;

  godotVersion: string[];
  dependencies?: string[];

  commercialUse: boolean;
  redistributionAllowed: boolean;

  draft: boolean;
}

export interface PublishFile {
  name: string;
  path: string;
  size: number;
  type: 'code' | 'asset' | 'documentation' | 'example';
  description?: string;
}

export interface PricingInfo {
  free: boolean;
  price?: number;
  currency?: 'USD' | 'EUR' | 'credits';
  minimumOffer?: number;
  payWhatYouWant?: boolean;
}

export interface PublishProgress {
  stage: 'validation' | 'upload' | 'processing' | 'complete' | 'error';
  progress: number;
  message: string;
  errors?: string[];
}

// ============================================================================
// Installation and Download
// ============================================================================

export interface InstalledItem {
  id: string;
  itemId: string;
  version: string;
  installedAt: number;
  installPath: string;

  // Installation state
  status: 'installed' | 'updating' | 'error' | 'uninstalled';

  // Files
  files: InstalledFile[];

  // Dependencies
  dependencies?: InstalledDependency[];

  // Update info
  updateAvailable?: boolean;
  updateVersion?: string;

  // Usage tracking
  lastUsed?: number;
  useCount: number;
}

export interface InstalledFile {
  path: string;
  size: number;
  checksum: string;
  modified: boolean;
}

export interface InstalledDependency {
  itemId: string;
  version: string;
  required: boolean;
}

export interface DownloadHistory {
  downloads: DownloadEntry[];
  totalSize: number;
  totalCount: number;
}

export interface DownloadEntry {
  id: string;
  itemId: string;
  itemTitle: string;
  itemThumbnail: string;
  version: string;

  downloadedAt: number;
  fileSize: number;

  // Status
  status: 'completed' | 'pending' | 'failed' | 'cancelled';
  progress?: number;

  // Actions
  canUpdate: boolean;
  canReinstall: boolean;
}

// ============================================================================
// Version Management
// ============================================================================

export interface ItemVersion {
  version: string;
  changelog: string;
  publishedAt: number;
  fileSize: number;
  godotVersion: string[];
  breakingChanges: boolean;
  downloadCount: number;
}

export interface VersionComparison {
  current: string;
  available: string;
  canAutoUpdate: boolean;
  requiresManualIntervention: boolean;
  breakingChanges: string[];
  newFeatures: string[];
  bugFixes: string[];
}

// ============================================================================
// Notifications
// ============================================================================

export interface MarketplaceNotification {
  id: string;
  type: 'update_available' | 'new_review' | 'sale' | 'featured' | 'creator_update';
  title: string;
  message: string;
  itemId?: string;
  read: boolean;
  createdAt: number;
  actionUrl?: string;
}

// ============================================================================
// User Profile and Settings
// ============================================================================

export interface UserProfile {
  id: string;
  username: string;
  displayName: string;
  email?: string;
  avatar?: string;
  bio?: string;

  // Stats
  downloads: number;
  reviews: number;
  publishedItems: number;
  following: number;

  // Preferences
  preferences: UserPreferences;

  // Account
  verified: boolean;
  premium: boolean;
  credits: number;

  joinedAt: number;
}

export interface UserPreferences {
  // Notifications
  notifyOnUpdate: boolean;
  notifyOnNewFromFollowed: boolean;
  notifyOnReview: boolean;
  notifyOnSale: boolean;

  // Display
  gridView: boolean;
  itemsPerPage: number;
  showNsfw: boolean;

  // Privacy
  profilePublic: boolean;
  showDownloadCount: boolean;
  showRevenue: boolean;

  // Default settings
  defaultLicense: LicenseType;
  defaultCategory: ContentCategory;
}

// ============================================================================
// Featured and Curated Content
// ============================================================================

export interface FeaturedSection {
  id: string;
  title: string;
  description?: string;
  items: MarketplaceItem[];
  layout: 'grid' | 'carousel' | 'list';
  priority: number;
}

export interface CuratedCollection {
  id: string;
  title: string;
  description: string;
  thumbnail: string;
  creator: Creator;
  itemCount: number;
  items: MarketplaceItem[];
  featured: boolean;
  updatedAt: number;
}

// ============================================================================
// API Response Types
// ============================================================================

export interface MarketplaceApiResponse<T> {
  success: boolean;
  data?: T;
  error?: string;
  errors?: string[];
  metadata?: {
    timestamp: number;
    requestId: string;
  };
}

export interface PaginatedResponse<T> {
  items: T[];
  total: number;
  page: number;
  pageSize: number;
  totalPages: number;
  hasNext: boolean;
  hasPrevious: boolean;
}

// ============================================================================
// Constants
// ============================================================================

export const CONTENT_TYPE_NAMES: Record<ContentType, string> = {
  godot_scene: 'Godot Scene',
  gdscript: 'GDScript',
  shader: 'Shader',
  asset_3d: '3D Asset',
  audio: 'Audio',
  texture: 'Texture',
  tutorial: 'Tutorial',
  agent_config: 'Agent Config',
  learning_module: 'Learning Module',
  project_template: 'Project Template',
  plugin: 'Plugin',
};

export const CONTENT_TYPE_ICONS: Record<ContentType, string> = {
  godot_scene: 'fa-cube',
  gdscript: 'fa-code',
  shader: 'fa-palette',
  asset_3d: 'fa-shapes',
  audio: 'fa-music',
  texture: 'fa-image',
  tutorial: 'fa-graduation-cap',
  agent_config: 'fa-robot',
  learning_module: 'fa-book-open',
  project_template: 'fa-folder-open',
  plugin: 'fa-plug',
};

export const CATEGORY_NAMES: Record<ContentCategory, string> = {
  visual_effects: 'Visual Effects',
  gameplay: 'Gameplay',
  ui: 'User Interface',
  audio: 'Audio',
  '3d_models': '3D Models',
  tools: 'Tools',
  education: 'Education',
  ai_agents: 'AI Agents',
  shaders: 'Shaders',
  templates: 'Templates',
  plugins: 'Plugins',
  utilities: 'Utilities',
};

export const SORT_OPTIONS: { value: SortOption; label: string }[] = [
  { value: 'relevance', label: 'Relevance' },
  { value: 'newest', label: 'Newest' },
  { value: 'oldest', label: 'Oldest' },
  { value: 'most_downloaded', label: 'Most Downloaded' },
  { value: 'highest_rated', label: 'Highest Rated' },
  { value: 'most_reviewed', label: 'Most Reviewed' },
  { value: 'price_low', label: 'Price: Low to High' },
  { value: 'price_high', label: 'Price: High to Low' },
  { value: 'recently_updated', label: 'Recently Updated' },
];

export const GODOT_VERSIONS = [
  '4.3',
  '4.2',
  '4.1',
  '4.0',
  '3.5',
  '3.4',
  '3.3',
  '3.2',
];

export const POPULAR_TAGS = [
  'fps', 'rpg', 'platformer', 'puzzle', 'multiplayer',
  'procedural', 'ai', 'physics', 'animation', 'ui',
  'shaders', 'vfx', 'audio', 'mobile', 'vr',
  'tutorial', 'beginner', 'advanced', 'template',
  'plugin', 'tool', 'utility', 'demo',
];

export const FILE_SIZE_UNITS = ['B', 'KB', 'MB', 'GB'] as const;

export const MAX_UPLOAD_SIZE = 100 * 1024 * 1024; // 100MB
export const MAX_SCREENSHOTS = 10;
export const MAX_VIDEO_DURATION = 300; // 5 minutes
export const SUPPORTED_IMAGE_FORMATS = ['png', 'jpg', 'jpeg', 'webp', 'gif'];
export const SUPPORTED_VIDEO_FORMATS = ['mp4', 'webm'];
export const SUPPORTED_AUDIO_FORMATS = ['mp3', 'ogg', 'wav'];
export const SUPPORTED_3D_FORMATS = ['gltf', 'glb', 'fbx', 'obj', 'collada'];
