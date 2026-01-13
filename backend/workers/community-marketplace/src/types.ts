/**
 * Community Marketplace - Core Type Definitions
 */

// ============================================================================
// Content Types
// ============================================================================

export type ContentType =
  | 'godot_scene'
  | 'gdscript'
  | 'shader'
  | 'asset_3d'
  | 'audio'
  | 'texture'
  | 'tutorial'
  | 'agent_config'
  | 'learning_module'
  | 'project_template'
  | 'plugin'
  | 'workflow';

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
  | 'utilities'
  | 'workflows';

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

// ============================================================================
// User & Reputation
// ============================================================================

export interface User {
  id: string;
  username: string;
  email: string;
  displayName: string;
  avatarUrl?: string;
  bio?: string;
  website?: string;
  github?: string;
  twitter?: string;

  verified: boolean;
  premium: boolean;
  premiumExpiresAt?: number;

  creditsBalance: number;
  creditsEarned: number;
  creditsSpent: number;

  reputationScore: number;
  reputationLevel: number;

  followersCount: number;
  followingCount: number;
  itemsPublished: number;
  totalDownloads: number;
  totalReviews: number;

  createdAt: number;
  updatedAt: number;
  lastActiveAt: number;

  settings?: UserSettings;
  privacySettings?: PrivacySettings;
}

export interface UserSettings {
  notifications: {
    onUpdate: boolean;
    onNewFromFollowed: boolean;
    onReview: boolean;
    onSale: boolean;
    onFollower: boolean;
  };
  display: {
    gridView: boolean;
    itemsPerPage: number;
    theme: 'light' | 'dark' | 'auto';
  };
  defaults: {
    license: LicenseType;
    category: ContentCategory;
  };
}

export interface PrivacySettings {
  profilePublic: boolean;
  showDownloadCount: boolean;
  showRevenue: boolean;
  allowMessages: boolean;
  showLastActive: boolean;
}

// ============================================================================
// Marketplace Item
// ============================================================================

export interface MarketplaceItem {
  id: string;
  slug: string;
  title: string;
  description: string;
  longDescription?: string;

  type: ContentType;
  category: ContentCategory;
  tags: string[];

  creatorId: string;
  creator?: User;

  thumbnailUrl: string;
  screenshots: string[];
  videos: VideoPreview[];
  demoUrl?: string;

  rating: number;
  reviewCount: number;
  downloads: number;
  views: number;
  likes: number;
  bookmarks: number;

  price: number;
  currency: 'USD' | 'EUR' | 'credits';
  free: boolean;

  version: string;
  godotVersions: string[];
  minGodotVersion?: string;

  fileSize: number;
  fileCount: number;
  storageKey: string;
  dependencies?: string[];

  license: LicenseType;
  commercialUse: boolean;
  redistributionAllowed: boolean;

  status: 'draft' | 'pending' | 'approved' | 'rejected';
  featured: boolean;
  curated: boolean;

  createdAt: number;
  updatedAt: number;
  publishedAt?: number;
  lastDownloadedAt?: number;
}

export interface VideoPreview {
  url: string;
  thumbnail: string;
  duration: number;
  title?: string;
}

// ============================================================================
// Reviews & Ratings
// ============================================================================

export interface Review {
  id: string;
  itemId: string;
  userId: string;
  user?: User;

  rating: number;
  title: string;
  content: string;

  helpful: number;
  notHelpful: number;

  verifiedPurchase: boolean;

  developerReply?: string;
  developerRepliedAt?: number;

  createdAt: number;
  updatedAt: number;
}

export interface ReviewWithCategories extends Review {
  categories?: ReviewCategory[];
}

export interface ReviewCategory {
  category: string;
  rating: number;
}

// ============================================================================
// Collections
// ============================================================================

export interface Collection {
  id: string;
  creatorId: string;
  creator?: User;

  title: string;
  description?: string;
  thumbnailUrl?: string;

  private: boolean;
  featured: boolean;

  itemsCount: number;
  items: MarketplaceItem[];

  followersCount: number;

  createdAt: number;
  updatedAt: number;
}

// ============================================================================
-- Collaboration
// ============================================================================

export interface CollaborationSession {
  id: string;
  projectId: string;

  hostId: string;
  host?: User;

  title: string;
  description?: string;

  maxParticipants: number;
  currentParticipants: number;

  status: 'active' | 'paused' | 'ended';

  voiceEnabled: boolean;
  videoEnabled: boolean;

  participants: CollaborationParticipant[];

  createdAt: number;
  endedAt?: number;
}

export interface CollaborationParticipant {
  userId: string;
  user?: User;
  role: 'host' | 'editor' | 'viewer';

  joinedAt: number;
  lastActive: number;

  cursorPosition?: CursorPosition;
  selection?: Selection;
}

export interface CursorPosition {
  file: string;
  line: number;
  column: number;
}

export interface Selection {
  file: string;
  start: { line: number; column: number };
  end: { line: number; column: number };
}

// ============================================================================
// Educational Features
// ============================================================================

export interface Classroom {
  id: string;
  teacherId: string;
  teacher?: User;

  name: string;
  description?: string;
  code: string;

  maxStudents: number;
  currentStudents: number;

  settings?: ClassroomSettings;

  createdAt: number;
  updatedAt: number;
  activeUntil?: number;
}

export interface ClassroomSettings {
  allowCollaboration: boolean;
  allowSharing: boolean;
  moderated: boolean;
  autoGrade: boolean;
}

export interface ClassroomStudent {
  classroomId: string;
  userId: string;
  user?: User;

  joinedAt: number;
  progress: number; // 0-100
  points: number;
  badges: string[];
}

export interface Assignment {
  id: string;
  classroomId: string;
  classroom?: Classroom;

  title: string;
  description?: string;
  instructions?: string;

  itemId?: string;
  item?: MarketplaceItem;

  maxScore: number;
  dueDate?: number;

  createdAt: number;
}

export interface Submission {
  id: string;
  assignmentId: string;
  assignment?: Assignment;

  studentId: string;
  student?: User;

  itemId: string;
  item?: MarketplaceItem;

  projectUrl?: string;

  score?: number;
  feedback?: string;
  gradedBy?: string;
  gradedByUser?: User;
  gradedAt?: number;

  submittedAt: number;
  updatedAt: number;
}

// ============================================================================
// Achievements & Gamification
// ============================================================================

export interface Achievement {
  id: string;
  name: string;
  description?: string;
  iconUrl?: string;

  type: string;
  requirementValue: number;
  points: number;

  tier?: 'bronze' | 'silver' | 'gold' | 'platinum';

  createdAt: number;
}

export interface UserAchievement {
  achievementId: string;
  achievement?: Achievement;

  userId: string;
  user?: User;

  progress: number;
  completed: boolean;
  completedAt?: number;
}

// ============================================================================
// Notifications
// ============================================================================

export interface Notification {
  id: string;
  userId: string;

  type:
    | 'update_available'
    | 'new_review'
    | 'follower'
    | 'sale'
    | 'featured'
    | 'achievement'
    | 'classroom_invitation'
    | 'assignment_due'
    | 'collaboration_invite';

  title: string;
  message: string;

  data?: Record<string, any>;
  actionUrl?: string;
  actionLabel?: string;

  read: boolean;
  createdAt: number;
}

// ============================================================================
// Search & Discovery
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
  types: FacetCount<ContentType>[];
  categories: FacetCount<ContentCategory>[];
  tags: FacetCount<string>[];
  godotVersions: FacetCount<string>[];
  licenses: FacetCount<LicenseType>[];
  priceRanges: PriceRangeFacet[];
}

export interface FacetCount<T> {
  value: T;
  count: number;
}

export interface PriceRangeFacet {
  range: string;
  count: number;
}

// ============================================================================
-- Recommendations
// ============================================================================

export interface Recommendation {
  itemId: string;
  item?: MarketplaceItem;

  score: number;
  reason: string;
  algorithm: 'collaborative' | 'content_based' | 'trending' | 'similar' | 'hybrid';

  sourceItemId?: string;
  sourceItem?: MarketplaceItem;
}

// ============================================================================
// Moderation
// ============================================================================

export interface ModerationQueueItem {
  id: string;
  itemId?: string;
  item?: MarketplaceItem;
  reviewId?: string;
  review?: Review;
  userId?: string;
  user?: User;

  type: string;
  status: 'pending' | 'approved' | 'rejected' | 'in_review';

  reporterId?: string;
  reporter?: User;

  reason: string;
  details?: string;

  moderatedBy?: string;
  moderatedByUser?: User;
  moderatedAt?: number;
  moderationNote?: string;

  createdAt: number;
  updatedAt: number;
}

export interface Report {
  id: string;
  reporterId: string;
  reporter?: User;

  targetType: 'item' | 'review' | 'user' | 'collection';
  targetId: string;

  reason: string;
  description?: string;

  status: 'pending' | 'reviewed' | 'resolved' | 'dismissed';

  reviewedBy?: string;
  reviewedByUser?: User;
  reviewedAt?: number;
  resolution?: string;
  actionTaken?: string;

  createdAt: number;
}

// ============================================================================
// API Response Types
// ============================================================================

export interface ApiResponse<T> {
  success: boolean;
  data?: T;
  error?: string;
  errors?: string[];
  metadata?: ResponseMetadata;
}

export interface ResponseMetadata {
  timestamp: number;
  requestId: string;
  version?: string;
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
// Environment
// ============================================================================

export interface Env {
  DB: D1Database;
  STORAGE: R2Bucket;
  VECTOR_INDEX: VectorizeIndex;
  ENVIRONMENT: 'production' | 'development';
}
