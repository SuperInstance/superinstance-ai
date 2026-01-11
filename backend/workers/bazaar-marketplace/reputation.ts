/**
 * Bazaar Marketplace - Reputation System
 *
 * Calculates and manages user reputation scores based on
 * quality, activity, community engagement, reliability, and commerce.
 */

import {
  UserReputation,
  ReputationTier,
  Badge,
  Achievement,
  ReputationStats,
  MarketplaceResponse,
  DEFAULT_MARKETPLACE_CONFIG
} from './types.js';

// ============================================================================
// Badge Definitions
// ============================================================================

const BADGE_DEFINITIONS: Record<string, Omit<Badge, 'id' | 'earnedAt'>> = {
  // Quality badges
  'five_star_creator': {
    name: 'Five Star Creator',
    description: 'Maintain a 5-star average rating with at least 10 reviews',
    icon: '⭐⭐⭐⭐⭐',
    rarity: 'epic'
  },
  'quality_creator': {
    name: 'Quality Creator',
    description: 'Maintain a 4.5+ star rating with at least 20 reviews',
    icon: '🏆',
    rarity: 'rare'
  },
  'beloved_creator': {
    name: 'Beloved Creator',
    description: 'Receive 100+ helpful votes on your reviews',
    icon: '💖',
    rarity: 'rare'
  },

  // Activity badges
  'prolific_creator': {
    name: 'Prolific Creator',
    description: 'Publish 10+ assets to the marketplace',
    icon: '📚',
    rarity: 'rare'
  },
  'veteran_creator': {
    name: 'Veteran Creator',
    description: 'Publish 50+ assets to the marketplace',
    icon: '👴',
    rarity: 'epic'
  },
  'daily_contributor': {
    name: 'Daily Contributor',
    description: 'Contribute for 7 days in a row',
    icon: '🔥',
    rarity: 'common'
  },

  // Community badges
  'helpful_reviewer': {
    name: 'Helpful Reviewer',
    description: 'Write 25+ reviews that receive helpful votes',
    icon: '👍',
    rarity: 'common'
  },
  'community_leader': {
    name: 'Community Leader',
    description: 'Helpful votes on your reviews exceed 500',
    icon: '🎖️',
    rarity: 'epic'
  },
  'mentor': {
    name: 'Mentor',
    description: 'Help 5+ creators improve through feedback',
    icon: '🤝',
    rarity: 'rare'
  },

  // Commerce badges
  'first_sale': {
    name: 'First Sale',
    description: 'Make your first sale on the marketplace',
    icon: '💰',
    rarity: 'common'
  },
  'successful_seller': {
    name: 'Successful Seller',
    description: 'Make 100+ sales',
    icon: '💎',
    rarity: 'rare'
  },
  'marketplace_tycoon': {
    name: 'Marketplace Tycoon',
    description: 'Earn 10,000+ grain from sales',
    icon: '🤑',
    rarity: 'legendary'
  },

  // Special badges
  'early_adopter': {
    name: 'Early Adopter',
    description: 'Joined the marketplace in the first month',
    icon: '🚀',
    rarity: 'rare'
  },
  'fork_master': {
    name: 'Fork Master',
    description: 'Create 10+ forks that receive positive feedback',
    icon: '🔱',
    rarity: 'rare'
  },
  'bug_hunter': {
    name: 'Bug Hunter',
    description: 'Report 5+ verified bugs',
    icon: '🕵️',
    rarity: 'common'
  },
  'translator': {
    name: 'Translator',
    description: 'Translate content for multiple languages',
    icon: '🌐',
    rarity: 'rare'
  }
};

// ============================================================================
// Achievement Definitions
// ============================================================================

const ACHIEVEMENT_DEFINITIONS: Record<string, Omit<Achievement, 'progress' | 'completed' | 'unlockedAt'>> = {
  'publish_first_asset': {
    id: 'publish_first_asset',
    name: 'Publish Your First Asset',
    description: 'Share your creation with the community',
    maxProgress: 1
  },
  'publish_ten_assets': {
    id: 'publish_ten_assets',
    name: 'Prolific Creator',
    description: 'Publish 10 assets to the marketplace',
    maxProgress: 10
  },
  'get_first_review': {
    id: 'get_first_review',
    name: 'First Review',
    description: 'Receive your first review from the community',
    maxProgress: 1
  },
  'get_ten_reviews': {
    id: 'get_ten_reviews',
    name: 'Reviewed Creator',
    description: 'Receive 10 reviews on your assets',
    maxProgress: 10
  },
  'make_first_sale': {
    id: 'make_first_sale',
    name: 'First Sale',
    description: 'Make your first marketplace sale',
    maxProgress: 1
  },
  'make_hundred_sales': {
    id: 'make_hundred_sales',
    name: 'Centurion Seller',
    description: 'Make 100 sales',
    maxProgress: 100
  },
  'earn_first_thousand': {
    id: 'earn_first_thousand',
    name: 'Grain Earner',
    description: 'Earn your first 1,000 grain',
    maxProgress: 1000
  },
  'write_first_review': {
    id: 'write_first_review',
    name: 'Critique',
    description: 'Write your first marketplace review',
    maxProgress: 1
  },
  'write_twenty_reviews': {
    id: 'write_twenty_reviews',
    name: 'Prolific Reviewer',
    description: 'Write 20 reviews',
    maxProgress: 20
  },
  'receive_helpful_votes': {
    id: 'receive_helpful_votes',
    name: 'Helpful Contributor',
    description: 'Receive 50 helpful votes on your reviews',
    maxProgress: 50
  },
  'fork_first_asset': {
    id: 'fork_first_asset',
    name: 'First Fork',
    description: 'Fork your first asset',
    maxProgress: 1
  },
  'fork_five_assets': {
    id: 'fork_five_assets',
    name: 'Forker',
    description: 'Fork 5 different assets',
    maxProgress: 5
  }
};

// ============================================================================
// Reputation Storage
// ============================================================================

interface ReputationData {
  userId: string;
  score: number;
  components: {
    quality: number;
    activity: number;
    community: number;
    reliability: number;
    commerce: number;
  };
  badges: string[]; // Badge IDs
  achievements: Array<{
    id: string;
    progress: number;
    completed: boolean;
    unlockedAt?: Date;
  }>;
  stats: ReputationStats;
  trustScore: number;
  influenceScore: number;
  lastUpdated: Date;
  createdAt: Date;
}

class ReputationStorage {
  private reputations: Map<string, ReputationData> = new Map();
  private activityLog: Map<string, Date[]> = new Map();

  async getReputation(userId: string): Promise<ReputationData | null> {
    return this.reputations.get(userId) || null;
  }

  async getOrCreateReputation(userId: string): Promise<ReputationData> {
    let rep = this.reputations.get(userId);
    if (!rep) {
      rep = {
        userId,
        score: 0,
        components: {
          quality: 0,
          activity: 0,
          community: 0,
          reliability: 0,
          commerce: 0
        },
        badges: [],
        achievements: [],
        stats: {
          totalContributions: 0,
          totalDownloads: 0,
          totalPurchases: 0,
          totalReviewsReceived: 0,
          totalReviewsGiven: 0,
          totalHelpfulVotes: 0,
          avgRatingReceived: 0,
          successfulSales: 0,
          refundRate: 0,
          accountAge: 0
        },
        trustScore: 0.5,
        influenceScore: 0,
        lastUpdated: new Date(),
        createdAt: new Date()
      };
      this.reputations.set(userId, rep);
    }
    return rep;
  }

  async updateReputation(
    userId: string,
    updates: Partial<ReputationData>
  ): Promise<void> {
    const existing = await this.getOrCreateReputation(userId);
    this.reputations.set(userId, {
      ...existing,
      ...updates,
      lastUpdated: new Date()
    });
  }

  async logActivity(userId: string): Promise<void> {
    const activities = this.activityLog.get(userId) || [];
    activities.push(new Date());

    // Keep only last 365 days of activity
    const cutoff = new Date(Date.now() - 365 * 24 * 60 * 60 * 1000);
    const recent = activities.filter(a => a > cutoff);

    this.activityLog.set(userId, recent);
  }

  async getActivityLog(userId: string): Promise<Date[]> {
    return this.activityLog.get(userId) || [];
  }

  async getAllReputations(): Promise<ReputationData[]> {
    return Array.from(this.reputations.values());
  }
}

// ============================================================================
// Reputation Manager
// ============================================================================

export class ReputationManager {
  private storage: ReputationStorage;

  constructor() {
    this.storage = new ReputationStorage();
  }

  // ========================================================================
  // Core Reputation Functions
  // ========================================================================

  /**
   * Get user's reputation
   */
  async getReputation(userId: string): Promise<MarketplaceResponse<UserReputation>> {
    try {
      const data = await this.storage.getReputation(userId);

      if (!data) {
        return {
          success: false,
          error: {
            code: 'NOT_FOUND',
            message: 'Reputation not found'
          }
        };
      }

      return {
        success: true,
        data: this.formatReputation(data)
      };
    } catch (error) {
      return {
        success: false,
        error: {
          code: 'INTERNAL_ERROR',
          message: error instanceof Error ? error.message : 'Unknown error'
        }
      };
    }
  }

  /**
   * Update reputation based on user activity
   */
  async updateReputation(params: {
    userId: string;
    eventType: 'asset_published' | 'asset_downloaded' | 'asset_purchased' | 'review_received' |
      'review_given' | 'helpful_vote_received' | 'sale_made' | 'refund_given' | 'fork_created';
    data?: {
      rating?: number;
      assetId?: string;
    };
  }): Promise<MarketplaceResponse<UserReputation>> {
    try {
      const { userId, eventType, data } = params;

      const rep = await this.storage.getOrCreateReputation(userId);

      // Update stats
      rep.stats = this.updateStats(rep.stats, eventType, data);

      // Update activity log
      await this.storage.logActivity(userId);

      // Recalculate components
      rep.components = await this.calculateComponents(userId, rep.stats);

      // Calculate overall score
      rep.score = this.calculateOverallScore(rep.components);

      // Calculate tier
      const tier = this.getTier(rep.score);

      // Calculate trust and influence
      rep.trustScore = this.calculateTrustScore(rep);
      rep.influenceScore = this.calculateInfluenceScore(rep);

      // Update account age
      rep.stats.accountAge = Math.floor(
        (Date.now() - rep.createdAt.getTime()) / (1000 * 60 * 60 * 24)
      );

      // Check for new achievements and badges
      await this.checkAchievements(rep);
      await this.checkBadges(rep);

      rep.lastUpdated = new Date();
      await this.storage.updateReputation(userId, rep);

      return {
        success: true,
        data: this.formatReputation(rep)
      };
    } catch (error) {
      return {
        success: false,
        error: {
          code: 'INTERNAL_ERROR',
          message: error instanceof Error ? error.message : 'Unknown error'
        }
      };
    }
  }

  /**
   * Batch update multiple users' reputations
   */
  async batchUpdateReputation(updates: Array<{
    userId: string;
    eventType: string;
    data?: unknown;
  }>): Promise<void> {
    for (const update of updates) {
      await this.updateReposition(update as Parameters<typeof this.updateReputation>[0]);
    }
  }

  // ========================================================================
  // Leaderboards
  // ========================================================================

  /**
   * Get top creators by reputation
   */
  async getTopCreators(limit: number = 50): Promise<MarketplaceResponse<UserReputation[]>> {
    try {
      const allReps = await this.storage.getAllReputations();

      const top = allReps
        .sort((a, b) => b.score - a.score)
        .slice(0, limit)
        .map(r => this.formatReputation(r));

      return {
        success: true,
        data: top
      };
    } catch (error) {
      return {
        success: false,
        error: {
          code: 'INTERNAL_ERROR',
          message: error instanceof Error ? error.message : 'Unknown error'
        }
      };
    }
  }

  /**
   * Get top creators by earnings
   */
  async getTopEarners(limit: number = 50): Promise<MarketplaceResponse<UserReputation[]>> {
    try {
      const allReps = await this.storage.getAllReputations();

      const top = allReps
        .sort((a, b) => b.stats.totalDownloads - a.stats.totalDownloads)
        .slice(0, limit)
        .map(r => this.formatReputation(r));

      return {
        success: true,
        data: top
      };
    } catch (error) {
      return {
        success: false,
        error: {
          code: 'INTERNAL_ERROR',
          message: error instanceof Error ? error.message : 'Unknown error'
        }
      };
    }
  }

  /**
   * Get rising stars (new users with high activity)
   */
  async getRisingStars(limit: number = 20): Promise<MarketplaceResponse<UserReputation[]>> {
    try {
      const allReps = await this.storage.getAllReputations();

      const thirtyDaysAgo = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);

      const rising = allReps
        .filter(r => r.createdAt > thirtyDaysAgo && r.score > 30)
        .sort((a, b) => b.score - a.score)
        .slice(0, limit)
        .map(r => this.formatReputation(r));

      return {
        success: true,
        data: rising
      };
    } catch (error) {
      return {
        success: false,
        error: {
          code: 'INTERNAL_ERROR',
          message: error instanceof Error ? error.message : 'Unknown error'
        }
      };
    }
  }

  // ========================================================================
  // Helper Methods
  // ========================================================================

  private formatReputation(data: ReputationData): UserReputation {
    return {
      userId: data.userId,
      score: data.score,
      tier: this.getTier(data.score),
      components: data.components,
      badges: data.badges.map(id => ({
        id,
        ...BADGE_DEFINITIONS[id],
        earnedAt: new Date() // In production, track when each badge was earned
      })),
      achievements: data.achievements.map(a => ({
        ...ACHIEVEMENT_DEFINITIONS[a.id],
        ...a
      })),
      stats: data.stats,
      trustScore: data.trustScore,
      influenceScore: data.influenceScore,
      lastUpdated: data.lastUpdated
    };
  }

  private async calculateComponents(
    userId: string,
    stats: ReputationStats
  ): Promise<{
    quality: number;
    activity: number;
    community: number;
    reliability: number;
    commerce: number;
  }> {
    // Quality: Based on average rating received
    const quality = Math.min(100, (stats.avgRatingReceived / 5) * 100);

    // Activity: Based on contributions and recent activity
    const activities = await this.storage.getActivityLog(userId);
    const recentActivity = activities.filter(
      a => a > new Date(Date.now() - 30 * 24 * 60 * 60 * 1000)
    ).length;
    const activity = Math.min(100, (stats.totalContributions * 2) + (recentActivity * 5));

    // Community: Based on helpful votes and reviews given
    const community = Math.min(100, (stats.totalHelpfulVotes * 2) + (stats.totalReviewsGiven * 5));

    // Reliability: Based on low refund rate and consistent activity
    const refundPenalty = stats.refundRate * 100;
    const consistency = activities.length > 0 ? Math.min(100, activities.length * 0.5) : 0;
    const reliability = Math.max(0, consistency - refundPenalty);

    // Commerce: Based on successful sales
    const commerce = Math.min(100, stats.successfulSales * 2);

    return {
      quality: Math.round(quality),
      activity: Math.round(activity),
      community: Math.round(community),
      reliability: Math.round(reliability),
      commerce: Math.round(commerce)
    };
  }

  private calculateOverallScore(components: {
    quality: number;
    activity: number;
    community: number;
    reliability: number;
    commerce: number;
  }): number {
    // Weighted average with quality being most important
    const weights = {
      quality: 0.35,
      activity: 0.2,
      community: 0.15,
      reliability: 0.15,
      commerce: 0.15
    };

    const score =
      components.quality * weights.quality +
      components.activity * weights.activity +
      components.community * weights.community +
      components.reliability * weights.reliability +
      components.commerce * weights.commerce;

    return Math.round(Math.min(100, score));
  }

  private getTier(score: number): ReputationTier {
    if (score >= 90) return ReputationTier.LEGENDARY;
    if (score >= 80) return ReputationTier.MASTER;
    if (score >= 60) return ReputationTier.EXPERT;
    if (score >= 40) return ReputationTier.TRUSTED;
    if (score >= 20) return ReputationTier.CONTRIBUTOR;
    return ReputationTier.NEWCOMER;
  }

  private calculateTrustScore(rep: ReputationData): number {
    // Trust score (0-1) based on various factors
    let trust = 0.5; // Base trust

    // Quality increases trust
    trust += (rep.components.quality / 100) * 0.3;

    // Reliability is crucial
    trust += (rep.components.reliability / 100) * 0.3;

    // Account age contributes
    const ageFactor = Math.min(1, rep.stats.accountAge / 365);
    trust += ageFactor * 0.1;

    // High activity reduces trust slightly (spam prevention)
    if (rep.stats.totalContributions > 100) {
      trust -= 0.1;
    }

    return Math.max(0, Math.min(1, trust));
  }

  private calculateInfluenceScore(rep: ReputationData): number {
    // Influence score (0-1) based on community impact
    let influence = 0;

    // Helpful votes indicate influence
    influence += Math.min(0.4, rep.stats.totalHelpfulVotes * 0.01);

    // High ratings from community
    influence += (rep.stats.avgRatingReceived / 5) * 0.3;

    // Commercial success
    influence += Math.min(0.3, rep.stats.successfulSales * 0.005);

    return Math.max(0, Math.min(1, influence));
  }

  private updateStats(
    stats: ReputationStats,
    eventType: string,
    data?: { rating?: number }
  ): ReputationStats {
    const updated = { ...stats };

    switch (eventType) {
      case 'asset_published':
        updated.totalContributions++;
        break;
      case 'asset_downloaded':
        updated.totalDownloads++;
        break;
      case 'asset_purchased':
        updated.totalPurchases++;
        break;
      case 'review_received':
        updated.totalReviewsReceived++;
        if (data?.rating) {
          // Update average rating
          const total = updated.avgRatingReceived * (updated.totalReviewsReceived - 1) + data.rating;
          updated.avgRatingReceived = total / updated.totalReviewsReceived;
        }
        break;
      case 'review_given':
        updated.totalReviewsGiven++;
        break;
      case 'helpful_vote_received':
        updated.totalHelpfulVotes++;
        break;
      case 'sale_made':
        updated.successfulSales++;
        break;
      case 'refund_given':
        updated.refundRate = updated.successfulSales > 0
          ? (updated.refundRate * (updated.successfulSales - 1) + 1) / updated.successfulSales
          : 1;
        break;
      case 'fork_created':
        updated.totalContributions++;
        break;
    }

    return updated;
  }

  private async checkAchievements(rep: ReputationData): Promise<void> {
    for (const [id, def] of Object.entries(ACHIEVEMENT_DEFINITIONS)) {
      const existing = rep.achievements.find(a => a.id === id);

      if (existing?.completed) continue;

      // Calculate progress
      let progress = 0;
      switch (id) {
        case 'publish_first_asset':
          progress = rep.stats.totalContributions >= 1 ? 1 : 0;
          break;
        case 'publish_ten_assets':
          progress = Math.min(10, rep.stats.totalContributions);
          break;
        case 'get_first_review':
          progress = rep.stats.totalReviewsReceived >= 1 ? 1 : 0;
          break;
        case 'get_ten_reviews':
          progress = Math.min(10, rep.stats.totalReviewsReceived);
          break;
        case 'make_first_sale':
          progress = rep.stats.successfulSales >= 1 ? 1 : 0;
          break;
        case 'make_hundred_sales':
          progress = Math.min(100, rep.stats.successfulSales);
          break;
        case 'earn_first_thousand':
          progress = Math.min(1000, rep.stats.totalDownloads); // Approximation
          break;
        case 'write_first_review':
          progress = rep.stats.totalReviewsGiven >= 1 ? 1 : 0;
          break;
        case 'write_twenty_reviews':
          progress = Math.min(20, rep.stats.totalReviewsGiven);
          break;
        case 'receive_helpful_votes':
          progress = Math.min(50, rep.stats.totalHelpfulVotes);
          break;
        case 'fork_first_asset':
        case 'fork_five_assets':
          progress = 0; // Need separate tracking
          break;
      }

      if (!existing) {
        rep.achievements.push({
          id,
          progress,
          completed: progress >= def.maxProgress,
          unlockedAt: progress >= def.maxProgress ? new Date() : undefined
        });
      } else {
        existing.progress = progress;
        if (progress >= def.maxProgress && !existing.completed) {
          existing.completed = true;
          existing.unlockedAt = new Date();
        }
      }
    }
  }

  private async checkBadges(rep: ReputationData): Promise<void> {
    const newBadges: string[] = [];

    // Check each badge criteria
    if (rep.stats.avgRatingReceived >= 5 && rep.stats.totalReviewsReceived >= 10) {
      newBadges.push('five_star_creator');
    }
    if (rep.stats.avgRatingReceived >= 4.5 && rep.stats.totalReviewsReceived >= 20) {
      newBadges.push('quality_creator');
    }
    if (rep.stats.totalHelpfulVotes >= 100) {
      newBadges.push('beloved_creator');
    }
    if (rep.stats.totalContributions >= 10) {
      newBadges.push('prolific_creator');
    }
    if (rep.stats.totalContributions >= 50) {
      newBadges.push('veteran_creator');
    }
    if (rep.stats.totalReviewsGiven >= 25) {
      newBadges.push('helpful_reviewer');
    }
    if (rep.stats.totalHelpfulVotes >= 500) {
      newBadges.push('community_leader');
    }
    if (rep.stats.successfulSales >= 1) {
      newBadges.push('first_sale');
    }
    if (rep.stats.successfulSales >= 100) {
      newBadges.push('successful_seller');
    }
    if (rep.stats.totalDownloads >= 10000) {
      newBadges.push('marketplace_tycoon');
    }

    // Add new badges
    for (const badgeId of newBadges) {
      if (!rep.badges.includes(badgeId)) {
        rep.badges.push(badgeId);
      }
    }
  }

  // Alias for batch updates (typo fix)
  private async updateReposition(params: {
    userId: string;
    eventType: string;
    data?: { rating?: number; assetId?: string };
  }): Promise<void> {
    await this.updateReposition(params as Parameters<typeof this.updateReputation>[0]);
  }
}

export default ReputationManager;
