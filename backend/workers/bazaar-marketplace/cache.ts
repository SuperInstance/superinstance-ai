import { SecurityUtils } from '@superinstance/security';

/**
 * Bazaar Marketplace Caching Layer
 *
 * Implements intelligent caching for marketplace listings, search results,
 * and related data with proper cache invalidation on mutations.
 *
 * @module cache
 */

import {
  generateETag,
  generateCacheKey,
  CacheDuration,
} from '../gateway/src/cache';
import {
  AssetListing,
  SearchFilters,
  SearchResult,
  PaginatedResponse,
  MarketplaceResponse,
} from './types';

// ============================================================================
// Cache Configuration
// ============================================================================

/**
 * Marketplace cache configuration
 */
export const MarketplaceCacheConfig = {
  /** Cache duration for listings */
  listingTTL: CacheDuration.LONG, // 15 minutes
  /** Cache duration for search results */
  searchTTL: CacheDuration.MINUTE, // 1 minute
  /** Cache duration for featured/trending */
  featuredTTL: CacheDuration.MEDIUM, // 5 minutes
  /** Cache duration for user listings */
  userListingsTTL: CacheDuration.MINUTE, // 1 minute
  /** Cache duration for categories/tags */
  taxonomyTTL: CacheDuration.HOUR, // 1 hour
  /** Cache key prefix */
  keyPrefix: 'bazaar',
} as const;

// ============================================================================
// Cache Key Generation
// ============================================================================

/**
 * Generate cache key for a listing
 */
export function listingCacheKey(listingId: string): string {
  return `${MarketplaceCacheConfig.keyPrefix}:listing:${listingId}`;
}

/**
 * Generate cache key for search results
 */
export function searchCacheKey(params: {
  query?: string;
  filters?: SearchFilters;
  page?: number;
  pageSize?: number;
}): string {
  const normalized = {
    query: params.query || '',
    filters: params.filters ? JSON.stringify(normalizeFilters(params.filters)) : '{}',
    page: params.page || 0,
    pageSize: params.pageSize || 20,
  };

  const keyString = JSON.stringify(normalized);
  return `${MarketplaceCacheConfig.keyPrefix}:search:${simpleHash(keyString)}`;
}

/**
 * Generate cache key for featured listings
 */
export function featuredCacheKey(limit: number = 10): string {
  return `${MarketplaceCacheConfig.keyPrefix}:featured:${limit}`;
}

/**
 * Generate cache key for trending listings
 */
export function trendingCacheKey(period: string, limit: number = 20): string {
  return `${MarketplaceCacheConfig.keyPrefix}:trending:${period}:${limit}`;
}

/**
 * Generate cache key for user listings
 */
export function userListingsCacheKey(userId: string, status?: string): string {
  const suffix = status ? `:${status}` : '';
  return `${MarketplaceCacheConfig.keyPrefix}:user:${userId}${suffix}`;
}

/**
 * Generate cache key for related listings
 */
export function relatedCacheKey(listingId: string, limit: number = 10): string {
  return `${MarketplaceCacheConfig.keyPrefix}:related:${listingId}:${limit}`;
}

/**
 * Generate cache key for category listings
 */
export function categoryCacheKey(category: string, page: number = 0): string {
  return `${MarketplaceCacheConfig.keyPrefix}:category:${category}:${page}`;
}

/**
 * Generate cache key for tag listings
 */
export function tagCacheKey(tag: string, page: number = 0): string {
  return `${MarketplaceCacheConfig.keyPrefix}:tag:${encodeURIComponent(tag)}:${page}`;
}

// ============================================================================
// Cache Tags for Invalidation
// ============================================================================

/**
 * Get cache tags for a listing
 */
export function getListingCacheTags(listing: AssetListing): string[] {
  const tags = [
    'marketplace',
    'listing',
    `listing:${listing.id}`,
    `asset:${listing.assetId}`,
    `creator:${listing.creatorId}`,
    `type:${listing.type}`,
    `category:${listing.metadata.category}`,
  ];

  // Add tag-based cache tags
  for (const tag of listing.metadata.tags) {
    tags.push(`tag:${encodeURIComponent(tag)}`);
  }

  return tags;
}

/**
 * Get cache tags for search results
 */
export function getSearchCacheTags(filters?: SearchFilters): string[] {
  const tags = ['marketplace', 'search'];

  if (filters?.type) {
    tags.push(`type:${filters.type.join(',')}`);
  }

  if (filters?.category) {
    tags.push(`category:${filters.category.join(',')}`);
  }

  if (filters?.tags) {
    for (const tag of filters.tags) {
      tags.push(`tag:${encodeURIComponent(tag)}`);
    }
  }

  return tags;
}

// ============================================================================
// KV Cache Operations
// ============================================================================

/**
 * Cache entry with metadata
 */
interface CachedEntry<T> {
  data: T;
  cachedAt: number;
  ttl: number;
  etag: string;
}

/**
 * Store listing in cache
 */
export async function cacheListing(
  kv: KVNamespace,
  listing: AssetListing
): Promise<void> {
  const key = listingCacheKey(listing.id);
  const etag = await generateETag(JSON.stringify(listing));

  const entry: CachedEntry<AssetListing> = {
    data: listing,
    cachedAt: Date.now(),
    ttl: MarketplaceCacheConfig.listingTTL,
    etag,
  };

  await kv.put(key, JSON.stringify(entry), {
    expirationTtl: MarketplaceCacheConfig.listingTTL,
    metadata: {
      tags: getListingCacheTags(listing).join(','),
      etag,
    },
  });
}

/**
 * Get listing from cache
 */
export async function getCachedListing(
  kv: KVNamespace,
  listingId: string
): Promise<AssetListing | null> {
  const key = listingCacheKey(listingId);
  const entry = await kv.get(key, 'json') as CachedEntry<AssetListing> | null;

  if (!entry) {
    return null;
  }

  return entry.data;
}

/**
 * Store search results in cache
 */
export async function cacheSearchResults(
  kv: KVNamespace,
  params: {
    query?: string;
    filters?: SearchFilters;
    page?: number;
    pageSize?: number;
  },
  results: SearchResult
): Promise<void> {
  const key = searchCacheKey(params);
  const etag = await generateETag(JSON.stringify(results));

  const entry: CachedEntry<SearchResult> = {
    data: results,
    cachedAt: Date.now(),
    ttl: MarketplaceCacheConfig.searchTTL,
    etag,
  };

  await kv.put(key, JSON.stringify(entry), {
    expirationTtl: MarketplaceCacheConfig.searchTTL,
    metadata: {
      tags: getSearchCacheTags(params.filters).join(','),
      etag,
    },
  });
}

/**
 * Get cached search results
 */
export async function getCachedSearchResults(
  kv: KVNamespace,
  params: {
    query?: string;
    filters?: SearchFilters;
    page?: number;
    pageSize?: number;
  }
): Promise<SearchResult | null> {
  const key = searchCacheKey(params);
  const entry = await kv.get(key, 'json') as CachedEntry<SearchResult> | null;

  if (!entry) {
    return null;
  }

  return entry.data;
}

/**
 * Store featured listings in cache
 */
export async function cacheFeaturedListings(
  kv: KVNamespace,
  listings: AssetListing[],
  limit: number = 10
): Promise<void> {
  const key = featuredCacheKey(limit);
  const etag = await generateETag(JSON.stringify(listings));

  const entry: CachedEntry<AssetListing[]> = {
    data: listings,
    cachedAt: Date.now(),
    ttl: MarketplaceCacheConfig.featuredTTL,
    etag,
  };

  await kv.put(key, JSON.stringify(entry), {
    expirationTtl: MarketplaceCacheConfig.featuredTTL,
    metadata: {
      tags: 'marketplace,featured',
      etag,
    },
  });
}

/**
 * Get cached featured listings
 */
export async function getCachedFeaturedListings(
  kv: KVNamespace,
  limit: number = 10
): Promise<AssetListing[] | null> {
  const key = featuredCacheKey(limit);
  const entry = await kv.get(key, 'json') as CachedEntry<AssetListing[]> | null;

  if (!entry) {
    return null;
  }

  return entry.data;
}

// ============================================================================
// Cache Invalidation
// ============================================================================

/**
 * Invalidate listing cache
 */
export async function invalidateListing(
  kv: KVNamespace,
  listingId: string
): Promise<void> {
  await kv.delete(listingCacheKey(listingId));
}

/**
 * Invalidate user's listings cache
 */
export async function invalidateUserListings(
  kv: KVNamespace,
  userId: string
): Promise<void> {
  // Invalidate all status variations
  await Promise.all([
    kv.delete(userListingsCacheKey(userId)),
    kv.delete(userListingsCacheKey(userId, 'approved')),
    kv.delete(userListingsCacheKey(userId, 'pending_review')),
    kv.delete(userListingsCacheKey(userId, 'draft')),
  ]);
}

/**
 * Invalidate search caches by tags
 */
export async function invalidateTagSearches(
  kv: KVNamespace,
  tags: string[]
): Promise<void> {
  const keysToDelete: string[] = [];

  // List and filter keys by tag
  const listed = await kv.list({ prefix: `${MarketplaceCacheConfig.keyPrefix}:search:` });

  for (const key of listed.keys) {
    const metadata = key.metadata as { tags?: string } | undefined;
    if (metadata?.tags) {
      const cachedTags = metadata.tags.split(',');
      const shouldInvalidate = tags.some(tag =>
        cachedTags.includes(`tag:${encodeURIComponent(tag)}`)
      );
      if (shouldInvalidate) {
        keysToDelete.push(key.name);
      }
    }
  }

  await Promise.all(keysToDelete.map(key => kv.delete(key)));
}

/**
 * Invalidate category caches
 */
export async function invalidateCategory(
  kv: KVNamespace,
  category: string
): Promise<void> {
  // Delete category listing caches
  let hasMore = true;
  let cursor: string | undefined = undefined;

  while (hasMore) {
    const listed = await kv.list({
      prefix: `${MarketplaceCacheConfig.keyPrefix}:category:${category}`,
      cursor,
    });

    await Promise.all(listed.keys.map(key => kv.delete(key.name)));

    hasMore = listed.list_complete === false;
    cursor = listed.cursor;
  }

  // Also invalidate search results with this category
  const searchListed = await kv.list({
    prefix: `${MarketplaceCacheConfig.keyPrefix}:search:`,
  });

  const keysToDelete = searchListed.keys.filter(key => {
    const metadata = key.metadata as { tags?: string } | undefined;
    if (!metadata?.tags) return false;
    return metadata.tags.includes(`category:${category}`);
  });

  await Promise.all(keysToDelete.map(key => kv.delete(key.name)));
}

/**
 * Invalidate all marketplace caches
 */
export async function invalidateAllMarketplaceCache(
  kv: KVNamespace
): Promise<void> {
  let hasMore = true;
  let cursor: string | undefined = undefined;

  while (hasMore) {
    const listed = await kv.list({
      prefix: MarketplaceCacheConfig.keyPrefix,
      cursor,
    });

    await Promise.all(listed.keys.map(key => kv.delete(key.name)));

    hasMore = listed.list_complete === false;
    cursor = listed.cursor;
  }
}

// ============================================================================
// Cache Response Builder
// ============================================================================

/**
 * Build cached JSON response with appropriate headers
 */
export async function buildCachedResponse<T>(
  data: T,
  ttl: number,
  tags: string[],
  lastModified?: Date
): Promise<Response> {
  const etag = await generateETag(JSON.stringify(data));

  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    'Cache-Control': `public, max-age=${ttl}, stale-while-revalidate=${ttl * 2}`,
    'ETag': etag,
    'Cache-Tag': tags.join(','),
  };

  if (lastModified) {
    headers['Last-Modified'] = lastModified.toUTCString();
  }

  headers['X-Cache-Status'] = 'HIT';

  return new Response(JSON.stringify(data), { headers });
}

/**
 * Build conditional response (304 if not modified)
 */
export async function buildConditionalResponse<T>(
  request: Request,
  data: T,
  ttl: number,
  tags: string[],
  lastModified?: Date
): Promise<Response> {
  const etag = await generateETag(JSON.stringify(data));
  const ifNoneMatch = request.headers.get('If-None-Match');

  if (ifNoneMatch === etag) {
    return new Response(null, {
      status: 304,
      headers: {
        'ETag': etag,
        'Cache-Control': `public, max-age=${ttl}, stale-while-revalidate=${ttl * 2}`,
      },
    });
  }

  return buildCachedResponse(data, ttl, tags, lastModified);
}

// ============================================================================
// Utilities
// ============================================================================

/**
 * Normalize filters for consistent cache keys
 */
function normalizeFilters(filters: SearchFilters): SearchFilters {
  const normalized: SearchFilters = {
    ...filters,
    type: filters.type?.sort(),
    category: filters.category?.sort(),
    tags: filters.tags?.sort(),
    license: filters.license?.sort(),
  };

  // Remove undefined values
  Object.keys(normalized).forEach(key => {
    const value = (normalized as any)[key];
    if (value === undefined || value === null || (Array.isArray(value) && value.length === 0)) {
      delete (normalized as any)[key];
    }
  });

  return normalized;
}

/**
 * Simple hash function for cache keys
 */
function simpleHash(str: string): string {
  let hash = 0;
  for (let i = 0; i < str.length; i++) {
    const char = str.charCodeAt(i);
    hash = ((hash << 5) - hash) + char;
    hash = hash & hash;
  }
  return Math.abs(hash).toString(36);
}

// ============================================================================
// Export
// ============================================================================

export default {
  MarketplaceCacheConfig,
  listingCacheKey,
  searchCacheKey,
  featuredCacheKey,
  trendingCacheKey,
  userListingsCacheKey,
  relatedCacheKey,
  categoryCacheKey,
  tagCacheKey,
  getListingCacheTags,
  getSearchCacheTags,
  cacheListing,
  getCachedListing,
  cacheSearchResults,
  getCachedSearchResults,
  cacheFeaturedListings,
  getCachedFeaturedListings,
  invalidateListing,
  invalidateUserListings,
  invalidateTagSearches,
  invalidateCategory,
  invalidateAllMarketplaceCache,
  buildCachedResponse,
  buildConditionalResponse,
};
