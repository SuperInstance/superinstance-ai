/**
 * Bazaar Marketplace - Type Definitions
 *
 * A community marketplace for sharing, rating, and monetizing
 * user-generated content across the SuperInstance.AI ecosystem.
 */

// ============================================================================
// Asset Types
// ============================================================================

export enum AssetType {
  SIMULATION = 'simulation',
  AGENT = 'agent',
  CHARACTER = 'character',
  SCENE = 'scene',
  SHADER = 'shader',
  MODEL_3D = 'model_3d',
  TEXTURE = 'texture',
  AUDIO = 'audio',
  QUEST_CHAIN = 'quest_chain',
  ENCOUNTER = 'encounter',
  TUTORIAL = 'tutorial',
  CURRICULUM = 'curriculum',
  WORKSPACE = 'workspace',
  EXTENSION = 'extension',
  OTHER = 'other'
}

export enum AssetCategory {
  EDUCATION = 'education',
  GAMING = 'gaming',
  SIMULATION = 'simulation',
  CREATIVE = 'creative',
  UTILITY = 'utility',
  REFERENCE = 'reference'
}

// ============================================================================
// License Types
// ============================================================================

export enum LicenseType {
  // Creative Commons
  CC0 = 'cc0',                    // Public Domain
  CC_BY = 'cc_by',                // Attribution
  CC_BY_SA = 'cc_by_sa',          // Attribution-ShareAlike
  CC_BY_NC = 'cc_by_nc',          // Attribution-NonCommercial
  CC_BY_NC_SA = 'cc_by_nc_sa',    // Attribution-NonCommercial-ShareAlike
  CC_BY_ND = 'cc_by_nd',          // Attribution-NoDerivatives
  CC_BY_NC_ND = 'cc_by_nc_nd',    // Attribution-NonCommercial-NoDerivatives

  // Proprietary
  PROPRIETARY = 'proprietary',    // All rights reserved
  COMMERCIAL = 'commercial',       // Commercial use allowed

  // Special
  EDUCATIONAL = 'educational',     // Educational use only
  REVIEW_ONLY = 'review_only'     // For review purposes only
}

export interface LicenseTerms {
  type: LicenseType;
  allowCommercialUse: boolean;
  allowModification: boolean;
  requireAttribution: boolean;
  shareAlike: boolean;
  allowRemixing: boolean;
  customTerms?: string;
}

// ============================================================================
// Pricing & Revenue
// ============================================================================

export interface Pricing {
  type: 'free' | 'paid' | 'pay_what_you_want' | 'subscription';
  grainAmount?: number;           // Price in grain tokens
  suggestedMin?: number;          // For pay what you want
  subscriptionMonthly?: number;   // Monthly subscription cost
  currency: 'grain';              // Always grain for now
}

export interface RevenueShare {
  creatorPercent: number;         // Default 70
  platformPercent: number;        // Default 30
  referrerPercent?: number;       // For referred sales
  charityPercent?: number;        // Optional donation
  charityAddress?: string;
}

export const DEFAULT_REVENUE_SHARE: RevenueShare = {
  creatorPercent: 70,
  platformPercent: 30
};

// ============================================================================
// Asset Listing
// ============================================================================

export interface AssetMetadata {
  name: string;
  description: string;
  longDescription?: string;
  version: string;
  tags: string[];
  category: AssetCategory;
  thumbnail?: string;
  screenshots?: string[];
  demoVideo?: string;
  language?: string;
  ageRating?: 'everyone' | 'teen' | 'mature';
}

export interface TechnicalRequirements {
  godotVersion?: string;
  requiredExtensions?: string[];
  dependencies?: string[];
  minimumRam?: string;
  minimumVram?: string;
  requiredGPU?: string;
  networkRequired?: boolean;
}

export interface AssetListing {
  id: string;
  assetId: string;
  type: AssetType;
  metadata: AssetMetadata;
  pricing: Pricing;
  license: LicenseTerms;
  revenueShare?: RevenueShare;
  technicalRequirements?: TechnicalRequirements;

  // Creator info
  creatorId: string;
  creatorName: string;
  creatorAvatar?: string;

  // Original source (if forked)
  parentAssetId?: string;
  forkChain?: string[];           // Chain of asset IDs

  // Status & moderation
  status: 'draft' | 'pending_review' | 'approved' | 'rejected' | 'delisted';
  moderationNotes?: string;
  lastModeratedAt?: Date;

  // Statistics
  stats: AssetStats;

  // Timestamps
  createdAt: Date;
  updatedAt: Date;
  publishedAt?: Date;

  // Indexing for search
  searchVector?: number[];        // Embedding for semantic search
}

export interface AssetStats {
  views: number;
  downloads: number;
  purchases: number;
  forks: number;
  ratingSum: number;              // Sum of all ratings
  ratingCount: number;            // Number of ratings
  averageRating: number;          // Computed average
  totalRevenue: number;           // Total grain earned

  // Engagement metrics
  wishlistCount: number;
  commentCount: number;
  shareCount: number;

  // Time-based stats
  dailyViews?: { [date: string]: number };
  dailyPurchases?: { [date: string]: number };
}

// ============================================================================
// Transactions & Payments
// ============================================================================

export enum TransactionType {
  PURCHASE = 'purchase',
  REFUND = 'refund',
  TRANSFER = 'transfer',
  REWARD = 'reward',
  AIRDROP = 'airdrop',
  WITHDRAWAL = 'withdrawal',
  DEPOSIT = 'deposit'
}

export enum TransactionStatus {
  PENDING = 'pending',
  COMPLETED = 'completed',
  FAILED = 'failed',
  REFUNDED = 'refunded',
  CANCELLED = 'cancelled'
}

export interface Transaction {
  id: string;
  type: TransactionType;
  status: TransactionStatus;

  amount: number;
  currency: 'grain';
  fee?: number;                   // Platform fee

  fromUserId?: string;
  toUserId: string;

  // For purchases
  assetId?: string;
  assetName?: string;
  listingId?: string;

  // Revenue sharing breakdown
  breakdown?: RevenueBreakdown;

  // Referral info
  referrerId?: string;
  referrerEarnings?: number;

  // Metadata
  description?: string;
  metadata?: Record<string, unknown>;

  // Timestamps
  createdAt: Date;
  completedAt?: Date;
  failedAt?: Date;
  refundedAt?: Date;

  // Payment method (future)
  paymentMethod?: string;
  txHash?: string;                // Blockchain transaction hash
}

export interface RevenueBreakdown {
  creatorAmount: number;
  platformAmount: number;
  referrerAmount?: number;
  charityAmount?: number;
}

export interface GrainBalance {
  userId: string;
  balance: number;
  totalEarned: number;
  totalSpent: number;
  totalWithdrawn: number;
  totalDeposited: number;
  pendingBalance: number;         // Held for clearing period

  lastUpdated: Date;
}

// ============================================================================
// Ratings & Reviews
// ============================================================================

export interface Rating {
  id: string;
  listingId: string;
  userId: string;
  userName: string;
  userAvatar?: string;

  score: number;                  // 1-5 stars
  title?: string;
  comment: string;

  // Helpful votes
  helpfulVotes: number;
  notHelpfulVotes: number;
  votedHelpfulBy: string[];       // User IDs who voted helpful
  votedNotHelpfulBy: string[];    // User IDs who voted not helpful

  // Response from creator
  creatorResponse?: string;
  creatorRespondedAt?: Date;

  // Verification
  verifiedPurchase: boolean;
  purchaseDate?: Date;

  // Timestamps
  createdAt: Date;
  updatedAt: Date;
}

export interface RatingStats {
  average: number;
  count: number;
  distribution: {
    5: number;
    4: number;
    3: number;
    2: number;
    1: number;
  };
}

// ============================================================================
// Reputation System
// ============================================================================

export interface UserReputation {
  userId: string;
  score: number;                  // 0-100
  tier: ReputationTier;

  // Component scores
  components: {
    quality: number;              // 0-100 - Based on ratings
    activity: number;             // 0-100 - Based on contributions
    community: number;            // 0-100 - Based on helpfulness
    reliability: number;          // 0-100 - Based on consistency
    commerce: number;             // 0-100 - Based on successful transactions
  };

  // Badges & achievements
  badges: Badge[];
  achievements: Achievement[];

  // Statistics
  stats: ReputationStats;

  // Trust metrics
  trustScore: number;             // 0-1 - Algorithmic trust
  influenceScore: number;         // 0-1 - Community influence

  lastUpdated: Date;
}

export enum ReputationTier {
  NEWCOMER = 'newcomer',          // 0-19
  CONTRIBUTOR = 'contributor',    // 20-39
  TRUSTED = 'trusted',            // 40-59
  EXPERT = 'expert',              // 60-79
  MASTER = 'master',              // 80-89
  LEGENDARY = 'legendary'         // 90-100
}

export interface Badge {
  id: string;
  name: string;
  description: string;
  icon: string;
  rarity: 'common' | 'rare' | 'epic' | 'legendary';
  earnedAt: Date;
}

export interface Achievement {
  id: string;
  name: string;
  description: string;
  progress: number;
  maxProgress: number;
  completed: boolean;
  unlockedAt?: Date;
}

export interface ReputationStats {
  totalContributions: number;
  totalDownloads: number;
  totalPurchases: number;
  totalReviewsReceived: number;
  totalReviewsGiven: number;
  totalHelpfulVotes: number;
  avgRatingReceived: number;
  successfulSales: number;
  refundRate: number;
  accountAge: number;             // Days
}

// ============================================================================
// Fork System
// ============================================================================

export interface Fork {
  id: string;
  parentAssetId: string;
  childAssetId: string;
  forkerId: string;
  forkerName: string;

  // Attribution
  attributionNotes?: string;
  changesSummary: string;

  // Relationship
  isPublic: boolean;
  isDerivative: boolean;          // True if significant changes

  // Merging
  mergeRequestStatus?: 'none' | 'pending' | 'accepted' | 'rejected';
  mergeRequestDate?: Date;
  mergeRequestNotes?: string;

  createdAt: Date;
}

export interface ForkGraph {
  assetId: string;
  forks: ForkNode[];
  depth: number;
}

export interface ForkNode {
  assetId: string;
  name: string;
  creator: string;
  forks: ForkNode[];
}

// ============================================================================
// Moderation
// ============================================================================

export interface ModerationReport {
  id: string;
  reporterId: string;
  reporterName: string;

  targetAssetId?: string;
  targetUserId?: string;
  targetCommentId?: string;

  reason: ModerationReason;
  description: string;
  severity: 'low' | 'medium' | 'high' | 'critical';

  status: 'pending' | 'under_review' | 'resolved' | 'dismissed';
  resolution?: string;
  resolvedBy?: string;
  resolvedAt?: Date;

  actionTaken?: ModerationAction;
  actionNotes?: string;

  createdAt: Date;
  reviewedAt?: Date;
}

export enum ModerationReason {
  INAPPROPRIATE_CONTENT = 'inappropriate_content',
  COPYRIGHT_VIOLATION = 'copyright_violation',
  MALICIOUS_CODE = 'malicious_code',
  SPAM = 'spam',
  HARASSMENT = 'harassment',
  MISLEADING = 'misleading',
  STOLEN_CONTENT = 'stolen_content',
  TECHNICAL_ISSUE = 'technical_issue',
  QUALITY = 'quality',
  OTHER = 'other'
}

export enum ModerationAction {
  NONE = 'none',
  WARNING = 'warning',
  CONTENT_REMOVED = 'content_removed',
  ACCOUNT_SUSPENDED = 'account_suspended',
  ACCOUNT_BANNED = 'account_banned',
  CONTENT_DELISTED = 'content_delisted',
  CONTENT_HIDDEN = 'content_hidden'
}

export interface ModerationQueue {
  pending: number;
  underReview: number;
  resolved: number;
  priority: ModerationPriority[];
}

export interface ModerationPriority {
  type: 'new_submissions' | 'reports' | 'appeals';
  count: number;
  avgWaitTime: number;            // Minutes
}

// ============================================================================
// Search & Discovery
// ============================================================================

export interface SearchFilters {
  type?: AssetType[];
  category?: AssetCategory[];
  priceRange?: [number, number];
  ratingMin?: number;
  license?: LicenseType[];
  tags?: string[];
  creatorId?: string;
  sortBy?: SearchSortOption;
  includeForks?: boolean;
  verifiedOnly?: boolean;
}

export enum SearchSortOption {
  RELEVANT = 'relevant',
  NEWEST = 'newest',
  POPULAR = 'popular',
  TOP_RATED = 'top_rated',
  PRICE_LOW = 'price_low',
  PRICE_HIGH = 'price_high',
  MOST_DOWNLOADED = 'most_downloaded',
  TRENDING = 'trending'
}

export interface SearchResult {
  listings: AssetListing[];
  total: number;
  page: number;
  pageSize: number;
  facets: SearchFacets;
}

export interface SearchFacets {
  types: { type: AssetType; count: number }[];
  categories: { category: AssetCategory; count: number }[];
  priceRanges: { range: string; count: number }[];
  tags: { tag: string; count: number }[];
  avgRating: number;
}

// ============================================================================
// Wishlist & Collections
// ============================================================================

export interface Wishlist {
  userId: string;
  assetIds: string[];
  createdAt: Date;
  updatedAt: Date;
}

export interface Collection {
  id: string;
  userId: string;
  name: string;
  description?: string;
  isPublic: boolean;
  assetIds: string[];
  followers: number;

  createdAt: Date;
  updatedAt: Date;
}

// ============================================================================
// Notifications
// ============================================================================

export enum NotificationType {
  PURCHASE = 'purchase',
  RATING = 'rating',
  COMMENT = 'comment',
  FORK = 'fork',
  MERGE_REQUEST = 'merge_request',
  BADGE_EARNED = 'badge_earned',
  MILESTONE = 'milestone',
  MODERATION = 'moderation',
  UPDATE = 'update'
}

export interface MarketplaceNotification {
  id: string;
  userId: string;
  type: NotificationType;
  title: string;
  message: string;
  actionUrl?: string;

  read: boolean;
  dismissed: boolean;

  createdAt: Date;
  readAt?: Date;
}

// ============================================================================
// Analytics
// ============================================================================

export interface AssetAnalytics {
  assetId: string;
  listingId: string;

  // View metrics
  totalViews: number;
  uniqueViews: number;
  avgViewDuration: number;

  // Conversion funnel
  viewToPurchaseRate: number;
  viewToDownloadRate: number;
  viewToForkRate: number;

  // Traffic sources
  trafficSources: {
    direct: number;
    search: number;
    referral: number;
    social: number;
  };

  // Geographic distribution
  topCountries: { country: string; count: number }[];

  // Time series
  dailyMetrics: {
    date: string;
    views: number;
    purchases: number;
    revenue: number;
  }[];

  periodStart: Date;
  periodEnd: Date;
}

// ============================================================================
// API Response Types
// ============================================================================

export interface MarketplaceResponse<T = unknown> {
  success: boolean;
  data?: T;
  error?: {
    code: string;
    message: string;
    details?: unknown;
  };
  metadata?: {
    timestamp: Date;
    requestId: string;
    version: string;
  };
}

export interface PaginatedResponse<T> {
  items: T[];
  total: number;
  page: number;
  pageSize: number;
  hasMore: boolean;
}

// ============================================================================
// Configuration
// ============================================================================

export interface MarketplaceConfig {
  // Platform fees
  platformFeePercent: number;
  minListingPrice: number;
  maxListingPrice: number;

  // Content policies
  requireModeration: boolean;
  autoApproveTrusted: boolean;
  trustedReputationThreshold: number;

  // Timeouts
  refundWindowDays: number;
  clearingPeriodDays: number;
  moderationSLAHours: number;

  // Limits
  maxListingsPerUser: number;
  maxDailySubmissions: number;
  maxTagsPerAsset: number;

  // Rewards
  grainRewardReview: number;
  grainRewardHelpfulVote: number;
  grainRewardFirstSale: number;

  // URLs
  assetStorageUrl: string;
  cdnBaseUrl: string;

  // Features
  enableSubscriptions: boolean;
  enableForking: boolean;
  enableTipping: boolean;
}

export const DEFAULT_MARKETPLACE_CONFIG: MarketplaceConfig = {
  platformFeePercent: 30,
  minListingPrice: 10,
  maxListingPrice: 100000,

  requireModeration: true,
  autoApproveTrusted: true,
  trustedReputationThreshold: 60,

  refundWindowDays: 7,
  clearingPeriodDays: 30,
  moderationSLAHours: 48,

  maxListingsPerUser: 1000,
  maxDailySubmissions: 10,
  maxTagsPerAsset: 10,

  grainRewardReview: 5,
  grainRewardHelpfulVote: 2,
  grainRewardFirstSale: 100,

  assetStorageUrl: 'https://storage.superinstance.ai/assets',
  cdnBaseUrl: 'https://cdn.superinstance.ai',

  enableSubscriptions: true,
  enableForking: true,
  enableTipping: true
};
