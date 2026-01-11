/**
 * Bazaar Marketplace Worker
 *
 * A community marketplace for user-generated content across
 * the SuperInstance.AI ecosystem. Handles asset publishing,
 * purchasing, ratings, reputation, moderation, licensing,
 * and forking.
 *
 * Features:
 * - Asset publishing workflow with moderation
 * - Monetization via grain token transactions
 * - 5-star rating and review system
 * - Content moderation queue
 * - License management (MIT, CC, commercial)
 * - Fork system with merge requests
 * - User reputation and badges
 * - Search and discovery
 * - Creator analytics
 */

import { ListingManager } from './asset-listing.js';
import { TransactionManager } from './transaction.js';
import { RatingManager } from './rating-system.js';
import { ReputationManager } from './reputation.js';
import { ModerationManager } from './moderation.js';
import { LicenseManager } from './licensing.js';
import { ForkManager } from './fork-system.js';
import {
  MarketplaceConfig,
  MarketplaceResponse,
  DEFAULT_MARKETPLACE_CONFIG
} from './types.js';

// ============================================================================
// Bazaar Marketplace Class
// ============================================================================

export class BazaarMarketplace {
  private listings: ListingManager;
  private transactions: TransactionManager;
  private ratings: RatingManager;
  private reputation: ReputationManager;
  private moderation: ModerationManager;
  private licensing: LicenseManager;
  private forking: ForkManager;

  private config: MarketplaceConfig;
  private initialized: boolean = false;

  constructor(config?: Partial<MarketplaceConfig>) {
    this.config = { ...DEFAULT_MARKETPLACE_CONFIG, ...config };

    // Initialize all managers
    this.listings = new ListingManager(this.config);
    this.transactions = new TransactionManager(this.config);
    this.ratings = new RatingManager();
    this.reputation = new ReputationManager();
    this.moderation = new ModerationManager();
    this.licensing = new LicenseManager();
    this.forking = new ForkManager(this.config);

    // Wire up event callbacks
    this.setupEventCallbacks();
  }

  // ========================================================================
  // Initialization
  // ========================================================================

  /**
   * Initialize the marketplace
   */
  async initialize(): Promise<void> {
    if (this.initialized) return;

    // Perform any required initialization
    this.initialized = true;
  }

  /**
   * Setup event callbacks between managers
   */
  private setupEventCallbacks(): void {
    // Listings -> Reputation
    this.listings.onListingEvents({
      onPublished: async (listing) => {
        await this.reputation.updateReposition({
          userId: listing.creatorId,
          eventType: 'asset_published'
        });
      },
      onUpdated: () => {},
      onDeleted: () => {}
    });

    // Ratings -> Transactions (rewards)
    this.ratings.onNewRating(async (rating) => {
      await this.transactions.awardReviewReward(rating.userId, rating.listingId);
    });

    this.ratings.onHelpfulVote(async (ratingId, voterUserId) => {
      const rating = await this.ratings.getRating(ratingId);
      if (rating.success) {
        await this.transactions.awardHelpfulVoteReward(rating.data!.userId);
      }
    });

    // Moderation -> Listings
    this.moderation.onModerationAction({
      onListingApproved: async (listingId) => {
        // Update listing status
        // This would integrate with the listing manager
      },
      onListingRejected: () => {},
      onUserSuspended: () => {}
    });
  }

  // ========================================================================
  // Accessor Methods
  // ========================================================================

  getListingManager(): ListingManager {
    return this.listings;
  }

  getTransactionManager(): TransactionManager {
    return this.transactions;
  }

  getRatingManager(): RatingManager {
    return this.ratings;
  }

  getReputationManager(): ReputationManager {
    return this.reputation;
  }

  getModerationManager(): ModerationManager {
    return this.moderation;
  }

  getLicenseManager(): LicenseManager {
    return this.licensing;
  }

  getForkManager(): ForkManager {
    return this.forking;
  }

  // ========================================================================
  // High-Level Operations
  // ========================================================================

  /**
   * Complete workflow: Publish an asset
   */
  async publishAsset(params: {
    assetId: string;
    type: Parameters<typeof ListingManager.prototype.createListing>[0]['type'];
    metadata: Parameters<typeof ListingManager.prototype.createListing>[0]['metadata'];
    pricing: Parameters<typeof ListingManager.prototype.createListing>[0]['pricing'];
    license: Parameters<typeof ListingManager.prototype.createListing>[0]['license'];
    creatorId: string;
    creatorName: string;
    creatorAvatar?: string;
    parentAssetId?: string;
  }): Promise<MarketplaceResponse<{
    listing: Parameters<typeof ListingManager.prototype.createListing>[0]['metadata'];
    approved: boolean;
  }>> {
    try {
      // Create the listing
      const listingResult = await this.listings.createListing(params);

      if (!listingResult.success) {
        return listingResult;
      }

      const listing = listingResult.data!;

      // Submit for moderation if needed
      if (listing.status === 'pending_review') {
        const moderationResult = await this.moderation.submitForModeration({
          listingId: listing.id,
          submitterId: params.creatorId,
          type: 'new_listing',
          autoModerate: true
        });

        return {
          success: true,
          data: {
            listing: listing.metadata,
            approved: moderationResult.data?.approved || false
          }
        };
      }

      return {
        success: true,
        data: {
          listing: listing.metadata,
          approved: true
        }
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
   * Complete workflow: Purchase an asset
   */
  async purchaseAsset(params: {
    userId: string;
    userName: string;
    listingId: string;
  }): Promise<MarketplaceResponse<{
    success: boolean;
    transaction?: Parameters<typeof TransactionManager.prototype.purchaseAsset>[0]['assetName'];
    message: string;
  }>> {
    try {
      // Get the listing
      const listingResult = await this.listings.getListing(params.listingId);
      if (!listingResult.success) {
        return {
          success: false,
          error: {
            code: 'LISTING_NOT_FOUND',
            message: 'Listing not found'
          }
        };
      }

      const listing = listingResult.data!;

      // Check price
      const price = listing.pricing.grainAmount || 0;

      // Process purchase
      const purchaseResult = await this.transactions.purchaseAsset({
        userId: params.userId,
        userName: params.userName,
        listingId: params.listingId,
        assetId: listing.assetId,
        assetName: listing.metadata.name,
        creatorId: listing.creatorId,
        price
      });

      if (!purchaseResult.success) {
        return purchaseResult;
      }

      // Record the purchase
      await this.listings.recordPurchase(params.listingId, price);

      // Update reputation
      await this.reputation.updateReposition({
        userId: listing.creatorId,
        eventType: 'sale_made'
      });

      return {
        success: true,
        data: {
          success: true,
          transaction: purchaseResult.data?.transaction,
          message: 'Asset purchased successfully'
        }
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
   * Complete workflow: Rate an asset
   */
  async rateAsset(params: {
    listingId: string;
    userId: string;
    userName: string;
    userAvatar?: string;
    score: number;
    title?: string;
    comment: string;
    verifiedPurchase?: boolean;
  }): Promise<MarketplaceResponse<{
    rating: Parameters<typeof RatingManager.prototype.createRating>[0]['comment'];
  }>> {
    try {
      // Create the rating
      const ratingResult = await this.ratings.createRating({
        listingId: params.listingId,
        userId: params.userId,
        userName: params.userName,
        userAvatar: params.userAvatar,
        score: params.score,
        title: params.title,
        comment: params.comment,
        verifiedPurchase: params.verifiedPurchase
      });

      if (!ratingResult.success) {
        return ratingResult;
      }

      const rating = ratingResult.data!;

      // Update listing stats
      await this.listings.updateListingStats(params.listingId, {
        ratingSum: 0, // Will be recalculated
        ratingCount: 0,
        averageRating: 0
      });

      // Update creator reputation
      const listing = await this.listings.getListing(params.listingId);
      if (listing.success && listing.data) {
        await this.reputation.updateReposition({
          userId: listing.data.creatorId,
          eventType: 'review_received',
          data: { rating: params.score }
        });

        await this.reputation.updateReposition({
          userId: params.userId,
          eventType: 'review_given'
        });
      }

      return {
        success: true,
        data: { rating }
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
   * Get marketplace dashboard stats
   */
  async getDashboardStats(): Promise<MarketplaceResponse<{
    totalListings: number;
    totalUsers: number;
    totalTransactions: number;
    totalGrainVolume: number;
    pendingModerations: number;
    activeReports: number;
    recentActivity: Array<{
      type: string;
      description: string;
      timestamp: Date;
    }>;
  }>> {
    try {
      // In production, these would be real database queries
      return {
        success: true,
        data: {
          totalListings: 0,
          totalUsers: 0,
          totalTransactions: 0,
          totalGrainVolume: 0,
          pendingModerations: 0,
          activeReports: 0,
          recentActivity: []
        }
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
  // Configuration
  // ========================================================================

  /**
   * Update marketplace configuration
   */
  updateConfig(config: Partial<MarketplaceConfig>): void {
    this.config = { ...this.config, ...config };
  }

  /**
   * Get current configuration
   */
  getConfig(): MarketplaceConfig {
    return { ...this.config };
  }
}

// ============================================================================
// Export All Managers
// ============================================================================

export {
  ListingManager,
  TransactionManager,
  RatingManager,
  ReputationManager,
  ModerationManager,
  LicenseManager,
  ForkManager
};

export * from './types.js';

// ============================================================================
// Default Export
// ============================================================================

export default BazaarMarketplace;
