/**
 * Bazaar Marketplace - Rating & Review System
 *
 * Handles 5-star ratings, reviews, helpful voting, and creator responses.
 */

import {
  Rating,
  RatingStats,
  MarketplaceResponse,
  PaginatedResponse,
  AssetStats
} from './types.js';

// ============================================================================
// Rating Storage
// ============================================================================

class RatingStorage {
  private ratings: Map<string, Rating> = new Map();
  private listingRatings: Map<string, Set<string>> = new Map();
  private userRatings: Map<string, Set<string>> = new Map();
  private helpfulTracking: Map<string, Set<string>> = new Map();

  async createRating(rating: Rating): Promise<void> {
    this.ratings.set(rating.id, rating);

    const listingRatings = this.listingRatings.get(rating.listingId) || new Set();
    listingRatings.add(rating.id);
    this.listingRatings.set(rating.listingId, listingRatings);

    const userRatings = this.userRatings.get(rating.userId) || new Set();
    userRatings.add(rating.id);
    this.userRatings.set(rating.userId, userRatings);

    this.helpfulTracking.set(rating.id, new Set());
  }

  async getRating(id: string): Promise<Rating | null> {
    return this.ratings.get(id) || null;
  }

  async updateRating(id: string, updates: Partial<Rating>): Promise<boolean> {
    const existing = this.ratings.get(id);
    if (!existing) return false;

    this.ratings.set(id, { ...existing, ...updates });
    return true;
  }

  async deleteRating(id: string): Promise<boolean> {
    const rating = this.ratings.get(id);
    if (!rating) return false;

    this.listingRatings.get(rating.listingId)?.delete(id);
    this.userRatings.get(rating.userId)?.delete(id);
    this.helpfulTracking.delete(id);

    return this.ratings.delete(id);
  }

  async getListingRatings(listingId: string): Promise<Rating[]> {
    const ratingIds = this.listingRatings.get(listingId) || new Set();
    return Array.from(ratingIds)
      .map(id => this.ratings.get(id))
      .filter((r): r is Rating => r !== undefined);
  }

  async getUserRatings(userId: string): Promise<Rating[]> {
    const ratingIds = this.userRatings.get(userId) || new Set();
    return Array.from(ratingIds)
      .map(id => this.ratings.get(id))
      .filter((r): r is Rating => r !== undefined);
  }

  async hasUserRatedListing(userId: string, listingId: string): Promise<boolean> {
    const ratingIds = this.listingRatings.get(listingId) || new Set();
    for (const id of ratingIds) {
      const rating = this.ratings.get(id);
      if (rating && rating.userId === userId) {
        return true;
      }
    }
    return false;
  }

  async getUserRatingForListing(userId: string, listingId: string): Promise<Rating | null> {
    const ratingIds = this.listingRatings.get(listingId) || new Set();
    for (const id of ratingIds) {
      const rating = this.ratings.get(id);
      if (rating && rating.userId === userId) {
        return rating;
      }
    }
    return null;
  }

  async voteHelpful(ratingId: string, userId: string, helpful: boolean): Promise<boolean> {
    const tracking = this.helpfulTracking.get(ratingId);
    if (!tracking) return false;

    // Remove previous vote if exists
    const rating = this.ratings.get(ratingId);
    if (!rating) return false;

    if (rating.votedHelpfulBy.includes(userId)) {
      rating.votedHelpfulBy = rating.votedHelpfulBy.filter(id => id !== userId);
      rating.helpfulVotes--;
    } else if (rating.votedNotHelpfulBy.includes(userId)) {
      rating.votedNotHelpfulBy = rating.votedNotHelpfulBy.filter(id => id !== userId);
      rating.notHelpfulVotes--;
    }

    // Add new vote
    if (helpful) {
      rating.votedHelpfulBy.push(userId);
      rating.helpfulVotes++;
    } else {
      rating.votedNotHelpfulBy.push(userId);
      rating.notHelpfulVotes++;
    }

    this.ratings.set(ratingId, rating);
    return true;
  }
}

// ============================================================================
// Rating Manager
// ============================================================================

export class RatingManager {
  private storage: RatingStorage;
  private listingStatsCache: Map<string, RatingStats> = new Map();

  // Callbacks for external systems
  private onNewRatingCallback?: (rating: Rating) => void;
  private onHelpfulVoteCallback?: (ratingId: string, voterUserId: string) => void;

  constructor() {
    this.storage = new RatingStorage();
  }

  /**
   * Set callback for new ratings (for reward system)
   */
  onNewRating(callback: (rating: Rating) => void): void {
    this.onNewRatingCallback = callback;
  }

  /**
   * Set callback for helpful votes (for reward system)
   */
  onHelpfulVote(callback: (ratingId: string, voterUserId: string) => void): void {
    this.onHelpfulVoteCallback = callback;
  }

  // ========================================================================
  // Rating Management
  // ========================================================================

  /**
   * Create a new rating/review
   */
  async createRating(params: {
    listingId: string;
    userId: string;
    userName: string;
    userAvatar?: string;
    score: number;
    title?: string;
    comment: string;
    verifiedPurchase?: boolean;
    purchaseDate?: Date;
  }): Promise<MarketplaceResponse<Rating>> {
    try {
      const {
        listingId,
        userId,
        userName,
        userAvatar,
        score,
        title,
        comment,
        verifiedPurchase = false,
        purchaseDate
      } = params;

      // Validate score
      if (score < 1 || score > 5) {
        return {
          success: false,
          error: {
            code: 'INVALID_SCORE',
            message: 'Score must be between 1 and 5'
          }
        };
      }

      // Validate comment
      if (!comment || comment.trim().length === 0) {
        return {
          success: false,
          error: {
            code: 'EMPTY_COMMENT',
            message: 'Review comment is required'
          }
        };
      }

      if (comment.length > 2000) {
        return {
          success: false,
          error: {
            code: 'COMMENT_TOO_LONG',
            message: 'Comment must be 2000 characters or less'
          }
        };
      }

      // Check if user already rated this listing
      const existing = await this.storage.hasUserRatedListing(userId, listingId);
      if (existing) {
        return {
          success: false,
          error: {
            code: 'ALREADY_RATED',
            message: 'You have already rated this listing'
          }
        };
      }

      // Create rating
      const now = new Date();
      const rating: Rating = {
        id: this.generateId('rat'),
        listingId,
        userId,
        userName,
        userAvatar,
        score,
        title,
        comment,
        helpfulVotes: 0,
        notHelpfulVotes: 0,
        votedHelpfulBy: [],
        votedNotHelpfulBy: [],
        verifiedPurchase,
        purchaseDate,
        createdAt: now,
        updatedAt: now
      };

      await this.storage.createRating(rating);

      // Invalidate cache
      this.listingStatsCache.delete(listingId);

      // Trigger reward callback
      if (this.onNewRatingCallback) {
        this.onNewRatingCallback(rating);
      }

      return {
        success: true,
        data: rating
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
   * Update an existing rating
   */
  async updateRating(
    ratingId: string,
    userId: string,
    updates: {
      score?: number;
      title?: string;
      comment?: string;
    }
  ): Promise<MarketplaceResponse<Rating>> {
    try {
      const rating = await this.storage.getRating(ratingId);

      if (!rating) {
        return {
          success: false,
          error: {
            code: 'NOT_FOUND',
            message: 'Rating not found'
          }
        };
      }

      // Only the rater can update
      if (rating.userId !== userId) {
        return {
          success: false,
          error: {
            code: 'FORBIDDEN',
            message: 'You can only update your own ratings'
          }
        };
      }

      // Validate updates
      if (updates.score !== undefined && (updates.score < 1 || updates.score > 5)) {
        return {
          success: false,
          error: {
            code: 'INVALID_SCORE',
            message: 'Score must be between 1 and 5'
          }
        };
      }

      if (updates.comment && updates.comment.length > 2000) {
        return {
          success: false,
          error: {
            code: 'COMMENT_TOO_LONG',
            message: 'Comment must be 2000 characters or less'
          }
        };
      }

      // Store old score for cache invalidation
      const oldScore = rating.score;

      const updated: Rating = {
        ...rating,
        ...updates,
        updatedAt: new Date()
      };

      await this.storage.updateRating(ratingId, updated);

      // Invalidate cache if score changed
      if (updates.score && updates.score !== oldScore) {
        this.listingStatsCache.delete(rating.listingId);
      }

      return {
        success: true,
        data: updated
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
   * Delete a rating
   */
  async deleteRating(ratingId: string, userId: string): Promise<MarketplaceResponse<void>> {
    try {
      const rating = await this.storage.getRating(ratingId);

      if (!rating) {
        return {
          success: false,
          error: {
            code: 'NOT_FOUND',
            message: 'Rating not found'
          }
        };
      }

      // Only the rater can delete
      if (rating.userId !== userId) {
        return {
          success: false,
          error: {
            code: 'FORBIDDEN',
            message: 'You can only delete your own ratings'
          }
        };
      }

      await this.storage.deleteRating(ratingId);

      // Invalidate cache
      this.listingStatsCache.delete(rating.listingId);

      return {
        success: true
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
  // Helpful Voting
  // ========================================================================

  /**
   * Vote on whether a review is helpful
   */
  async voteHelpful(
    ratingId: string,
    userId: string,
    helpful: boolean
  ): Promise<MarketplaceResponse<Rating>> {
    try {
      const rating = await this.storage.getRating(ratingId);

      if (!rating) {
        return {
          success: false,
          error: {
            code: 'NOT_FOUND',
            message: 'Rating not found'
          }
        };
      }

      // Can't vote on your own review
      if (rating.userId === userId) {
        return {
          success: false,
          error: {
            code: 'CANNOT_VOTE_OWN',
            message: 'You cannot vote on your own review'
          }
        };
      }

      const success = await this.storage.voteHelpful(ratingId, userId, helpful);
      if (!success) {
        return {
          success: false,
          error: {
            code: 'VOTE_FAILED',
            message: 'Failed to record vote'
          }
        };
      }

      // Trigger reward callback for helpful votes
      if (helpful && this.onHelpfulVoteCallback) {
        this.onHelpfulVoteCallback(ratingId, userId);
      }

      const updated = await this.storage.getRating(ratingId);

      return {
        success: true,
        data: updated!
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
  // Creator Responses
  // ========================================================================

  /**
   * Creator responds to a review
   */
  async respondToReview(
    ratingId: string,
    creatorId: string,
    response: string
  ): Promise<MarketplaceResponse<Rating>> {
    try {
      const rating = await this.storage.getRating(ratingId);

      if (!rating) {
        return {
          success: false,
          error: {
            code: 'NOT_FOUND',
            message: 'Rating not found'
          }
        };
      }

      // In production, verify that creatorId owns the listing
      // For now, we'll accept any response

      if (response.length > 1000) {
        return {
          success: false,
          error: {
            code: 'RESPONSE_TOO_LONG',
            message: 'Response must be 1000 characters or less'
          }
        };
      }

      const updated: Rating = {
        ...rating,
        creatorResponse: response,
        creatorRespondedAt: new Date()
      };

      await this.storage.updateRating(ratingId, updated);

      return {
        success: true,
        data: updated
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
  // Queries
  // ========================================================================

  /**
   * Get all ratings for a listing
   */
  async getListingRatings(
    listingId: string,
    page: number = 0,
    pageSize: number = 20,
    sortBy: 'recent' | 'helpful' | 'rating_high' | 'rating_low' = 'recent'
  ): Promise<MarketplaceResponse<PaginatedResponse<Rating>>> {
    try {
      let ratings = await this.storage.getListingRatings(listingId);

      // Sort
      switch (sortBy) {
        case 'recent':
          ratings.sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());
          break;
        case 'helpful':
          ratings.sort((a, b) => b.helpfulVotes - a.helpfulVotes);
          break;
        case 'rating_high':
          ratings.sort((a, b) => b.score - a.score);
          break;
        case 'rating_low':
          ratings.sort((a, b) => a.score - b.score);
          break;
      }

      const start = page * pageSize;
      const paginated = ratings.slice(start, start + pageSize);

      return {
        success: true,
        data: {
          items: paginated,
          total: ratings.length,
          page,
          pageSize,
          hasMore: start + pageSize < ratings.length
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
   * Get rating statistics for a listing
   */
  async getRatingStats(listingId: string): Promise<MarketplaceResponse<RatingStats>> {
    try {
      // Check cache
      const cached = this.listingStatsCache.get(listingId);
      if (cached) {
        return {
          success: true,
          data: cached
        };
      }

      const ratings = await this.storage.getListingRatings(listingId);

      if (ratings.length === 0) {
        const emptyStats: RatingStats = {
          average: 0,
          count: 0,
          distribution: { 5: 0, 4: 0, 3: 0, 2: 0, 1: 0 }
        };
        return {
          success: true,
          data: emptyStats
        };
      }

      // Calculate stats
      const sum = ratings.reduce((acc, r) => acc + r.score, 0);
      const average = sum / ratings.length;

      const distribution = { 5: 0, 4: 0, 3: 0, 2: 0, 1: 0 };
      for (const rating of ratings) {
        distribution[rating.score as keyof typeof distribution]++;
      }

      const stats: RatingStats = {
        average: Math.round(average * 10) / 10,
        count: ratings.length,
        distribution
      };

      // Cache the result
      this.listingStatsCache.set(listingId, stats);

      return {
        success: true,
        data: stats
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
   * Get a user's rating for a specific listing
   */
  async getUserRatingForListing(
    userId: string,
    listingId: string
  ): Promise<MarketplaceResponse<Rating | null>> {
    try {
      const rating = await this.storage.getUserRatingForListing(userId, listingId);

      return {
        success: true,
        data: rating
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
   * Get all ratings by a user
   */
  async getUserRatings(
    userId: string,
    page: number = 0,
    pageSize: number = 20
  ): Promise<MarketplaceResponse<PaginatedResponse<Rating>>> {
    try {
      const ratings = await this.storage.getUserRatings(userId);
      ratings.sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());

      const start = page * pageSize;
      const paginated = ratings.slice(start, start + pageSize);

      return {
        success: true,
        data: {
          items: paginated,
          total: ratings.length,
          page,
          pageSize,
          hasMore: start + pageSize < ratings.length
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
   * Get a specific rating by ID
   */
  async getRating(ratingId: string): Promise<MarketplaceResponse<Rating>> {
    try {
      const rating = await this.storage.getRating(ratingId);

      if (!rating) {
        return {
          success: false,
          error: {
            code: 'NOT_FOUND',
            message: 'Rating not found'
          }
        };
      }

      return {
        success: true,
        data: rating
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
  // Asset Stats Integration
  // ========================================================================

  /**
   * Update asset stats based on ratings
   */
  async updateAssetStats(listingId: string, stats: AssetStats): Promise<AssetStats> {
    const ratingStats = await this.getRatingStats(listingId);

    return {
      ...stats,
      ratingSum: Math.round(ratingStats.data!.average * ratingStats.data!.count * 10) / 10,
      ratingCount: ratingStats.data!.count,
      averageRating: ratingStats.data!.average
    };
  }

  // ========================================================================
  // Helper Methods
  // ========================================================================

  private generateId(prefix: string): string {
    return `${prefix}_${Date.now()}_${Math.random().toString(36).substring(2, 15)}`;
  }
}

export default RatingManager;
