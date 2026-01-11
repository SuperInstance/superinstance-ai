/**
 * Bazaar Marketplace - Asset Listing System
 *
 * Handles asset publishing, searching, and management
 * for the community marketplace.
 */

import {
  AssetListing,
  AssetType,
  AssetCategory,
  AssetMetadata,
  Pricing,
  LicenseTerms,
  AssetStats,
  SearchFilters,
  SearchSortOption,
  SearchResult,
  SearchFacets,
  PaginatedResponse,
  MarketplaceResponse,
  MarketplaceConfig,
  DEFAULT_MARKETPLACE_CONFIG
} from './types.js';

// ============================================================================
// Listing Storage
// ============================================================================

interface StoredListing extends AssetListing {
  _indexed: boolean;
}

class ListingStorage {
  private listings: Map<string, StoredListing> = new Map();
  private userListings: Map<string, Set<string>> = new Map();
  private tagIndex: Map<string, Set<string>> = new Map();
  private categoryIndex: Map<string, Set<string>> = new Map();
  private typeIndex: Map<string, Set<string>> = new Map();

  async createListing(listing: AssetListing): Promise<void> {
    const stored: StoredListing = { ...listing, _indexed: false };
    this.listings.set(listing.id, stored);

    // Index by user
    const userListings = this.userListings.get(listing.creatorId) || new Set();
    userListings.add(listing.id);
    this.userListings.set(listing.creatorId, userListings);

    // Index by tags
    for (const tag of listing.metadata.tags) {
      const tagListings = this.tagIndex.get(tag.toLowerCase()) || new Set();
      tagListings.add(listing.id);
      this.tagIndex.set(tag.toLowerCase(), tagListings);
    }

    // Index by category
    const categoryListings = this.categoryIndex.get(listing.metadata.category) || new Set();
    categoryListings.add(listing.id);
    this.categoryIndex.set(listing.metadata.category, categoryListings);

    // Index by type
    const typeListings = this.typeIndex.get(listing.type) || new Set();
    typeListings.add(listing.id);
    this.typeIndex.set(listing.type, typeListings);
  }

  async getListing(id: string): Promise<AssetListing | null> {
    const listing = this.listings.get(id);
    if (!listing) return null;

    // Remove internal flag
    const { _indexed, ...rest } = listing;
    return rest;
  }

  async getListingByAssetId(assetId: string): Promise<AssetListing | null> {
    for (const listing of this.listings.values()) {
      if (listing.assetId === assetId) {
        const { _indexed, ...rest } = listing;
        return rest;
      }
    }
    return null;
  }

  async updateListing(id: string, updates: Partial<AssetListing>): Promise<boolean> {
    const existing = this.listings.get(id);
    if (!existing) return false;

    const updated = { ...existing, ...updates, _indexed: false };
    this.listings.set(id, updated);

    // Update indices if metadata changed
    if (updates.metadata) {
      // Remove old tags
      if (existing.metadata) {
        for (const tag of existing.metadata.tags) {
          const tagListings = this.tagIndex.get(tag.toLowerCase());
          tagListings?.delete(id);
        }
      }

      // Add new tags
      for (const tag of updates.metadata.tags) {
        const tagListings = this.tagIndex.get(tag.toLowerCase()) || new Set();
        tagListings.add(id);
        this.tagIndex.set(tag.toLowerCase(), tagListings);
      }
    }

    return true;
  }

  async deleteListing(id: string): Promise<boolean> {
    const listing = this.listings.get(id);
    if (!listing) return false;

    // Remove from indices
    this.userListings.get(listing.creatorId)?.delete(id);

    for (const tag of listing.metadata.tags) {
      this.tagIndex.get(tag.toLowerCase())?.delete(id);
    }

    this.categoryIndex.get(listing.metadata.category)?.delete(id);
    this.typeIndex.get(listing.type)?.delete(id);

    return this.listings.delete(id);
  }

  async getUserListings(userId: string): Promise<AssetListing[]> {
    const listingIds = this.userListings.get(userId) || new Set();
    return Array.from(listingIds)
      .map(id => {
        const listing = this.listings.get(id);
        if (!listing) return null;
        const { _indexed, ...rest } = listing;
        return rest;
      })
      .filter((l): l is AssetListing => l !== null);
  }

  async getAllListings(): Promise<AssetListing[]> {
    return Array.from(this.listings.values())
      .map(l => {
        const { _indexed, ...rest } = l;
        return rest;
      });
  }

  async getPublicListings(): Promise<AssetListing[]> {
    return Array.from(this.listings.values())
      .filter(l => l.status === 'approved')
      .map(l => {
        const { _indexed, ...rest } = l;
        return rest;
      });
  }
}

// ============================================================================
// Listing Manager
// ============================================================================

export class ListingManager {
  private storage: ListingStorage;
  private config: MarketplaceConfig;

  // Callbacks for external systems
  private onListingPublished?: (listing: AssetListing) => void;
  private onListingUpdated?: (listing: AssetListing) => void;
  private onListingDeleted?: (listingId: string, creatorId: string) => void;

  constructor(config?: Partial<MarketplaceConfig>) {
    this.storage = new ListingStorage();
    this.config = { ...DEFAULT_MARKETPLACE_CONFIG, ...config };
  }

  /**
   * Set callbacks for listing events
   */
  onListingEvents(callbacks: {
    onPublished?: (listing: AssetListing) => void;
    onUpdated?: (listing: AssetListing) => void;
    onDeleted?: (listingId: string, creatorId: string) => void;
  }): void {
    this.onListingPublished = callbacks.onPublished;
    this.onListingUpdated = callbacks.onUpdated;
    this.onListingDeleted = callbacks.onDeleted;
  }

  // ========================================================================
  // Listing Management
  // ========================================================================

  /**
   * Create a new asset listing
   */
  async createListing(params: {
    assetId: string;
    type: AssetType;
    metadata: AssetMetadata;
    pricing: Pricing;
    license: LicenseTerms;
    creatorId: string;
    creatorName: string;
    creatorAvatar?: string;
    parentAssetId?: string;
    technicalRequirements?: Parameters<typeof ListingManager>[0]['config'];
  }): Promise<MarketplaceResponse<AssetListing>> {
    try {
      const {
        assetId,
        type,
        metadata,
        pricing,
        license,
        creatorId,
        creatorName,
        creatorAvatar,
        parentAssetId,
        technicalRequirements
      } = params;

      // Validate pricing
      if (pricing.type === 'paid' && (!pricing.grainAmount || pricing.grainAmount < this.config.minListingPrice)) {
        return {
          success: false,
          error: {
            code: 'INVALID_PRICE',
            message: `Price must be at least ${this.config.minListingPrice} grain`
          }
        };
      }

      if (pricing.grainAmount && pricing.grainAmount > this.config.maxListingPrice) {
        return {
          success: false,
          error: {
            code: 'INVALID_PRICE',
            message: `Price cannot exceed ${this.config.maxListingPrice} grain`
          }
        };
      }

      // Validate tags
      if (metadata.tags.length > this.config.maxTagsPerAsset) {
        return {
          success: false,
          error: {
            code: 'TOO_MANY_TAGS',
            message: `Maximum ${this.config.maxTagsPerAsset} tags allowed`
          }
        };
      }

      // Check user's listing count
      const userListings = await this.storage.getUserListings(creatorId);
      if (userListings.length >= this.config.maxListingsPerUser) {
        return {
          success: false,
          error: {
            code: 'LIMIT_REACHED',
            message: 'Maximum listing limit reached'
          }
        };
      }

      // Check if asset already has a listing
      const existing = await this.storage.getListingByAssetId(assetId);
      if (existing) {
        return {
          success: false,
          error: {
            code: 'ALREADY_LISTED',
            message: 'Asset already has a listing'
          }
        };
      }

      // Create listing
      const now = new Date();
      const listing: AssetListing = {
        id: this.generateId('lst'),
        assetId,
        type,
        metadata,
        pricing,
        license,
        creatorId,
        creatorName,
        creatorAvatar,
        parentAssetId,
        status: this.config.requireModeration ? 'pending_review' : 'approved',
        stats: this.createEmptyStats(),
        technicalRequirements,
        createdAt: now,
        updatedAt: now,
        publishedAt: this.config.requireModeration ? undefined : now
      };

      await this.storage.createListing(listing);

      // Trigger callback
      if (listing.status === 'approved' && this.onListingPublished) {
        this.onListingPublished(listing);
      }

      return {
        success: true,
        data: listing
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
   * Update an existing listing
   */
  async updateListing(
    listingId: string,
    userId: string,
    updates: {
      metadata?: Partial<AssetMetadata>;
      pricing?: Pricing;
      license?: LicenseTerms;
      technicalRequirements?: Parameters<typeof ListingManager>[0]['config'];
    }
  ): Promise<MarketplaceResponse<AssetListing>> {
    try {
      const listing = await this.storage.getListing(listingId);

      if (!listing) {
        return {
          success: false,
          error: {
            code: 'NOT_FOUND',
            message: 'Listing not found'
          }
        };
      }

      // Only creator can update
      if (listing.creatorId !== userId) {
        return {
          success: false,
          error: {
            code: 'FORBIDDEN',
            message: 'Only the creator can update this listing'
          }
        };
      }

      // Validate updates
      if (updates.pricing?.grainAmount) {
        if (updates.pricing.grainAmount < this.config.minListingPrice) {
          return {
            success: false,
            error: {
              code: 'INVALID_PRICE',
              message: `Price must be at least ${this.config.minListingPrice} grain`
            }
          };
        }
      }

      const updatedListing = {
        ...listing,
        ...updates,
        metadata: updates.metadata ? { ...listing.metadata, ...updates.metadata } : listing.metadata,
        updatedAt: new Date()
      };

      await this.storage.updateListing(listingId, updatedListing);

      // Trigger callback
      if (this.onListingUpdated) {
        this.onListingUpdated(updatedListing);
      }

      return {
        success: true,
        data: updatedListing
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
   * Delete a listing
   */
  async deleteListing(listingId: string, userId: string): Promise<MarketplaceResponse<void>> {
    try {
      const listing = await this.storage.getListing(listingId);

      if (!listing) {
        return {
          success: false,
          error: {
            code: 'NOT_FOUND',
            message: 'Listing not found'
          }
        };
      }

      // Only creator can delete
      if (listing.creatorId !== userId) {
        return {
          success: false,
          error: {
            code: 'FORBIDDEN',
            message: 'Only the creator can delete this listing'
          }
        };
      }

      await this.storage.deleteListing(listingId);

      // Trigger callback
      if (this.onListingDeleted) {
        this.onListingDeleted(listingId, listing.creatorId);
      }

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

  /**
   * Get listing by ID
   */
  async getListing(listingId: string): Promise<MarketplaceResponse<AssetListing>> {
    try {
      const listing = await this.storage.getListing(listingId);

      if (!listing) {
        return {
          success: false,
          error: {
            code: 'NOT_FOUND',
            message: 'Listing not found'
          }
        };
      }

      // Increment view count
      await this.incrementViewCount(listingId);

      return {
        success: true,
        data: listing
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
   * Get listing by asset ID
   */
  async getListingByAssetId(assetId: string): Promise<MarketplaceResponse<AssetListing>> {
    try {
      const listing = await this.storage.getListingByAssetId(assetId);

      if (!listing) {
        return {
          success: false,
          error: {
            code: 'NOT_FOUND',
            message: 'Listing not found'
          }
        };
      }

      return {
        success: true,
        data: listing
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
   * Get user's listings
   */
  async getUserListings(
    userId: string,
    status?: AssetListing['status']
  ): Promise<MarketplaceResponse<AssetListing[]>> {
    try {
      let listings = await this.storage.getUserListings(userId);

      if (status) {
        listings = listings.filter(l => l.status === status);
      }

      return {
        success: true,
        data: listings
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
  // Search & Discovery
  // ========================================================================

  /**
   * Search listings with filters
   */
  async search(params: {
    query?: string;
    filters?: SearchFilters;
    page?: number;
    pageSize?: number;
  }): Promise<MarketplaceResponse<SearchResult>> {
    try {
      const { query = '', filters = {}, page = 0, pageSize = 20 } = params;

      let listings = await this.storage.getPublicListings();

      // Apply filters
      if (filters.type && filters.type.length > 0) {
        listings = listings.filter(l => filters.type!.includes(l.type));
      }

      if (filters.category && filters.category.length > 0) {
        listings = listings.filter(l => filters.category!.includes(l.metadata.category));
      }

      if (filters.priceRange) {
        const [min, max] = filters.priceRange;
        listings = listings.filter(l => {
          const price = l.pricing.grainAmount || 0;
          return price >= min && price <= max;
        });
      }

      if (filters.ratingMin !== undefined) {
        listings = listings.filter(l => l.stats.averageRating >= filters.ratingMin!);
      }

      if (filters.license && filters.license.length > 0) {
        listings = listings.filter(l => filters.license!.includes(l.license.type));
      }

      if (filters.tags && filters.tags.length > 0) {
        listings = listings.filter(l =>
          filters.tags!.some(tag => l.metadata.tags.includes(tag))
        );
      }

      if (filters.creatorId) {
        listings = listings.filter(l => l.creatorId === filters.creatorId);
      }

      if (filters.verifiedOnly) {
        listings = listings.filter(l => l.stats.ratingCount >= 5 && l.stats.averageRating >= 4);
      }

      if (!filters.includeForks) {
        listings = listings.filter(l => !l.parentAssetId);
      }

      // Text search (simple implementation)
      if (query) {
        const queryLower = query.toLowerCase();
        listings = listings.filter(l =>
          l.metadata.name.toLowerCase().includes(queryLower) ||
          l.metadata.description.toLowerCase().includes(queryLower) ||
          l.metadata.tags.some(t => t.toLowerCase().includes(queryLower))
        );
      }

      // Sort
      listings = this.sortListings(listings, filters.sortBy);

      // Calculate facets
      const facets = this.calculateFacets(listings);

      // Paginate
      const total = listings.length;
      const start = page * pageSize;
      const paginatedListings = listings.slice(start, start + pageSize);

      return {
        success: true,
        data: {
          listings: paginatedListings,
          total,
          page,
          pageSize,
          hasMore: start + pageSize < total,
          facets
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
   * Get trending listings
   */
  async getTrending(
    period: 'day' | 'week' | 'month' = 'week',
    limit: number = 20
  ): Promise<MarketplaceResponse<AssetListing[]>> {
    try {
      const listings = await this.storage.getPublicListings();

      // Score based on recent engagement
      const scored = listings.map(listing => {
        let score = 0;

        // Recent purchases/downloads
        const recentPurchases = listing.stats.purchases * 10;
        const recentViews = listing.stats.views * 1;
        const ratingBonus = listing.stats.averageRating * 5;

        score = recentPurchases + recentViews + ratingBonus;

        // Time decay (newer gets boost)
        const daysSincePublish = listing.publishedAt
          ? (Date.now() - listing.publishedAt.getTime()) / (1000 * 60 * 60 * 24)
          : 999;
        const timeMultiplier = Math.max(0.1, 1 - daysSincePublish / 30);

        return { listing, score: score * timeMultiplier };
      });

      const sorted = scored
        .sort((a, b) => b.score - a.score)
        .slice(0, limit)
        .map(s => s.listing);

      return {
        success: true,
        data: sorted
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
   * Get featured listings
   */
  async getFeatured(limit: number = 10): Promise<MarketplaceResponse<AssetListing[]>> {
    try {
      const listings = await this.storage.getPublicListings();

      // Featured = high rating + good sales + recent
      const featured = listings
        .filter(l => l.stats.ratingCount >= 10 && l.stats.averageRating >= 4.5)
        .sort((a, b) => {
          // Combined score
          const scoreA = a.stats.averageRating * 10 + a.stats.purchases + a.stats.downloads;
          const scoreB = b.stats.averageRating * 10 + b.stats.purchases + b.stats.downloads;
          return scoreB - scoreA;
        })
        .slice(0, limit);

      return {
        success: true,
        data: featured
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
   * Get related listings
   */
  async getRelated(
    listingId: string,
    limit: number = 10
  ): Promise<MarketplaceResponse<AssetListing[]>> {
    try {
      const listing = await this.storage.getListing(listingId);
      if (!listing) {
        return {
          success: false,
          error: {
            code: 'NOT_FOUND',
            message: 'Listing not found'
          }
        };
      }

      const allListings = await this.storage.getPublicListings();

      // Score by similarity
      const scored = allListings
        .filter(l => l.id !== listingId)
        .map(l => {
          let score = 0;

          // Same type
          if (l.type === listing.type) score += 10;

          // Same category
          if (l.metadata.category === listing.metadata.category) score += 5;

          // Shared tags
          const sharedTags = l.metadata.tags.filter(t =>
            listing.metadata.tags.includes(t)
          );
          score += sharedTags.length * 3;

          // Related by fork
          if (l.parentAssetId === listing.assetId || listing.parentAssetId === l.assetId) {
            score += 15;
          }

          return { listing: l, score };
        })
        .filter(s => s.score > 0)
        .sort((a, b) => b.score - a.score)
        .slice(0, limit)
        .map(s => s.listing);

      return {
        success: true,
        data: scored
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
  // Analytics
  // ========================================================================

  /**
   * Record a download
   */
  async recordDownload(listingId: string): Promise<void> {
    const listing = await this.storage.getListing(listingId);
    if (listing) {
      await this.storage.updateListing(listingId, {
        stats: {
          ...listing.stats,
          downloads: listing.stats.downloads + 1
        }
      });
    }
  }

  /**
   * Record a purchase
   */
  async recordPurchase(listingId: string, amount: number): Promise<void> {
    const listing = await this.storage.getListing(listingId);
    if (listing) {
      await this.storage.updateListing(listingId, {
        stats: {
          ...listing.stats,
          purchases: listing.stats.purchases + 1,
          totalRevenue: listing.stats.totalRevenue + amount
        }
      });
    }
  }

  /**
   * Update listing stats (from rating system)
   */
  async updateListingStats(
    listingId: string,
    stats: Partial<AssetStats>
  ): Promise<void> {
    const listing = await this.storage.getListing(listingId);
    if (listing) {
      await this.storage.updateListing(listingId, {
        stats: { ...listing.stats, ...stats }
      });
    }
  }

  // ========================================================================
  // Helper Methods
  // ========================================================================

  private createEmptyStats(): AssetStats {
    return {
      views: 0,
      downloads: 0,
      purchases: 0,
      forks: 0,
      ratingSum: 0,
      ratingCount: 0,
      averageRating: 0,
      totalRevenue: 0,
      wishlistCount: 0,
      commentCount: 0,
      shareCount: 0,
      dailyViews: {},
      dailyPurchases: {}
    };
  }

  private async incrementViewCount(listingId: string): Promise<void> {
    const listing = await this.storage.getListing(listingId);
    if (listing) {
      await this.storage.updateListing(listingId, {
        stats: {
          ...listing.stats,
          views: listing.stats.views + 1
        }
      });
    }
  }

  private sortListings(listings: AssetListing[], sortBy?: SearchSortOption): AssetListing[] {
    switch (sortBy) {
      case SearchSortOption.NEWEST:
        return listings.sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());
      case SearchSortOption.POPULAR:
        return listings.sort((a, b) => b.stats.views - a.stats.views);
      case SearchSortOption.TOP_RATED:
        return listings.sort((a, b) => b.stats.averageRating - a.stats.averageRating);
      case SearchSortOption.MOST_DOWNLOADED:
        return listings.sort((a, b) => b.stats.downloads - a.stats.downloads);
      case SearchSortOption.PRICE_LOW:
        return listings.sort((a, b) => (a.pricing.grainAmount || 0) - (b.pricing.grainAmount || 0));
      case SearchSortOption.PRICE_HIGH:
        return listings.sort((a, b) => (b.pricing.grainAmount || 0) - (a.pricing.grainAmount || 0));
      case SearchSortOption.TRENDING:
        // Combined score
        return listings.sort((a, b) => {
          const scoreA = a.stats.purchases * 10 + a.stats.downloads + a.stats.averageRating * 5;
          const scoreB = b.stats.purchases * 10 + b.stats.downloads + b.stats.averageRating * 5;
          return scoreB - scoreA;
        });
      case SearchSortOption.RELEVANT:
      default:
        // For semantic search, would use vector similarity
        // For now, use a combination of rating and popularity
        return listings.sort((a, b) => {
          const scoreA = a.stats.averageRating * Math.log(a.stats.ratingCount + 1);
          const scoreB = b.stats.averageRating * Math.log(b.stats.ratingCount + 1);
          return scoreB - scoreA;
        });
    }
  }

  private calculateFacets(listings: AssetListing[]): SearchFacets {
    const typeCount = new Map<AssetType, number>();
    const categoryCount = new Map<AssetCategory, number>();
    const tagCount = new Map<string, number>();
    let totalRating = 0;
    let ratedCount = 0;

    for (const listing of listings) {
      // Type facet
      typeCount.set(listing.type, (typeCount.get(listing.type) || 0) + 1);

      // Category facet
      categoryCount.set(listing.metadata.category, (categoryCount.get(listing.metadata.category) || 0) + 1);

      // Tag facet
      for (const tag of listing.metadata.tags) {
        tagCount.set(tag, (tagCount.get(tag) || 0) + 1);
      }

      // Average rating
      if (listing.stats.ratingCount > 0) {
        totalRating += listing.stats.averageRating;
        ratedCount++;
      }
    }

    return {
      types: Array.from(typeCount.entries()).map(([type, count]) => ({ type, count })),
      categories: Array.from(categoryCount.entries()).map(([category, count]) => ({ category, count })),
      priceRanges: [
        { range: 'free', count: listings.filter(l => l.pricing.type === 'free').length },
        { range: '1-100', count: listings.filter(l => l.pricing.grainAmount && l.pricing.grainAmount <= 100).length },
        { range: '101-500', count: listings.filter(l => l.pricing.grainAmount && l.pricing.grainAmount > 100 && l.pricing.grainAmount <= 500).length },
        { range: '500+', count: listings.filter(l => l.pricing.grainAmount && l.pricing.grainAmount > 500).length }
      ],
      tags: Array.from(tagCount.entries())
        .map(([tag, count]) => ({ tag, count }))
        .sort((a, b) => b.count - a.count)
        .slice(0, 20),
      avgRating: ratedCount > 0 ? totalRating / ratedCount : 0
    };
  }

  private generateId(prefix: string): string {
    return `${prefix}_${Date.now()}_${Math.random().toString(36).substring(2, 15)}`;
  }
}

export default ListingManager;
