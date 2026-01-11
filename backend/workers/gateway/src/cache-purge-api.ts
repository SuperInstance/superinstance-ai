/**
 * Cache Purge API Module
 *
 * Provides a unified cache purging API that can invalidate caches
 * across all workers via Cloudflare's cache purge API or internal KV.
 *
 * @module cache-purge-api
 */

import type { Context } from './router';
import type { Env } from './types';

// ============================================================================
// Purge Request Types
// ============================================================================

/**
 * Cache purge target
 */
export type CachePurgeTarget =
  | 'all'
  | 'urls'
  | 'tags'
  | 'prefixes'
  | 'marketplace'
  | 'mcp'
  | 'tools'
  | 'listings'
  | 'user'
  | 'health'
  | 'metrics';

/**
 * Cache purge request
 */
export interface CachePurgeRequest {
  /** What to purge */
  target: CachePurgeTarget;
  /** Specific URLs to purge (when target=urls) */
  urls?: string[];
  /** Specific tags to purge (when target=tags) */
  tags?: string[];
  /** Specific prefixes to purge (when target=prefixes) */
  prefixes?: string[];
  /** User ID for user-specific cache purge */
  userId?: string;
  /** Listing ID for listing-specific cache purge */
  listingId?: string;
  /** Category for category-specific cache purge */
  category?: string;
  /** Tool name for tool-specific cache purge */
  toolName?: string;
  /** Client ID for client-specific cache purge */
  clientId?: string;
  /** Force purge even if cache is fresh */
  force?: boolean;
}

/**
 * Cache purge response
 */
export interface CachePurgeResponse {
  success: boolean;
  purged: {
    urls?: number;
    tags?: number;
    prefixes?: number;
    kv?: number;
  };
  warnings: string[];
  timestamp: number;
}

// ============================================================================
// Tag Generation
// ============================================================================

/**
 * Marketplace cache tags
 */
export const MarketplaceTags = {
  ALL: 'marketplace',
  LISTINGS: 'marketplace,listing',
  FEATURED: 'marketplace,featured',
  TRENDING: 'marketplace,trending',
  SEARCH: 'marketplace,search',
} as const;

/**
 * MCP cache tags
 */
export const MCPTags = {
  ALL: 'mcp',
  TOOLS: 'mcp,tools',
  SERVER_INFO: 'mcp,server-info',
  RESOURCES: 'mcp,resources',
  PROMPTS: 'mcp,prompts',
} as const;

/**
 * Gateway cache tags
 */
export const GatewayTags = {
  ALL: 'gateway',
  HEALTH: 'gateway,health',
  METRICS: 'gateway,metrics',
} as const;

// ============================================================================
// Tag Builders
// ============================================================================

/**
 * Build listing cache tags
 */
export function buildListingTags(listingId: string): string[] {
  return [
    MarketplaceTags.ALL,
    MarketplaceTags.LISTINGS,
    `listing:${listingId}`,
  ];
}

/**
 * Build user cache tags
 */
export function buildUserTags(userId: string): string[] {
  return [
    MarketplaceTags.ALL,
    `user:${userId}`,
  ];
}

/**
 * Build tool cache tags
 */
export function buildToolTags(toolName: string): string[] {
  return [
    MCPTags.ALL,
    MCPTags.TOOLS,
    `tool:${toolName}`,
  ];
}

/**
 * Build category cache tags
 */
export function buildCategoryTags(category: string): string[] {
  return [
    MarketplaceTags.ALL,
    MarketplaceTags.LISTINGS,
    `category:${category}`,
  ];
}

// ============================================================================
// URL Builders
// ============================================================================

/**
 * Get base URL for the current request
 */
function getBaseUrl(request: Request): string {
  const url = new URL(request.url);
  return `${url.protocol}//${url.host}`;
}

/**
 * Build cache purge URLs
 */
export function buildPurgeUrls(base: string, request: CachePurgeRequest): string[] {
  const urls: string[] = [];

  switch (request.target) {
    case 'all':
      // Purge all API endpoints
      urls.push(
        `${base}/api/*`,
        `${base}/mcp/*`,
        `${base}/health`,
        `${base}/metrics`
      );
      break;

    case 'marketplace':
      urls.push(
        `${base}/api/bazaar/search*`,
        `${base}/api/bazaar/featured`,
        `${base}/api/bazaar/trending`
      );
      break;

    case 'mcp':
      urls.push(
        `${base}/mcp/tools/list`,
        `${base}/mcp/resources/list`,
        `${base}/mcp/prompts/list`
      );
      break;

    case 'tools':
      urls.push(`${base}/mcp/tools/list`);
      break;

    case 'listings':
      if (request.listingId) {
        urls.push(`${base}/api/bazaar/listing/${request.listingId}`);
      } else {
        urls.push(`${base}/api/bazaar/listing/*`);
      }
      break;

    case 'user':
      if (request.userId) {
        urls.push(`${base}/api/bazaar/user/${request.userId}/*`);
      }
      break;

    case 'health':
      urls.push(`${base}/health`);
      break;

    case 'metrics':
      urls.push(`${base}/metrics`);
      break;

    case 'urls':
      urls.push(...(request.urls || []));
      break;

    case 'prefixes':
      urls.push(...(request.prefixes || []).map(p => `${base}${p}`));
      break;
  }

  return urls;
}

/**
 * Build purge tags from request
 */
export function buildPurgeTags(request: CachePurgeRequest): string[] {
  const tags: string[] = [];

  switch (request.target) {
    case 'all':
      tags.push(MarketplaceTags.ALL, MCPTags.ALL, GatewayTags.ALL);
      break;

    case 'marketplace':
      tags.push(MarketplaceTags.ALL);
      break;

    case 'mcp':
      tags.push(MCPTags.ALL);
      break;

    case 'tools':
      tags.push(MCPTags.TOOLS);
      if (request.toolName) {
        tags.push(`tool:${request.toolName}`);
      }
      break;

    case 'listings':
      tags.push(MarketplaceTags.LISTINGS);
      if (request.listingId) {
        tags.push(`listing:${request.listingId}`);
      }
      break;

    case 'user':
      if (request.userId) {
        tags.push(`user:${request.userId}`);
      }
      break;

    case 'category':
      if (request.category) {
        tags.push(...buildCategoryTags(request.category));
      }
      break;

    case 'tags':
      tags.push(...(request.tags || []));
      break;
  }

  return tags;
}

// ============================================================================
// Cloudflare API Purge
// ============================================================================

/**
 * Purge via Cloudflare API
 */
async function purgeViaCloudflareAPI(
  env: Env,
  options: {
    urls?: string[];
    tags?: string[];
    purgeAll?: boolean;
  }
): Promise<{ success: boolean; purged: number; error?: string }> {
  const apiToken = env.CLOUDFLARE_API_TOKEN;
  const zoneId = env.CLOUDFLARE_ZONE_ID;

  if (!apiToken || !zoneId) {
    return {
      success: false,
      purged: 0,
      error: 'Cloudflare credentials not configured',
    };
  }

  try {
    const cfApi = 'https://api.cloudflare.com/client/v4';
    let purged = 0;

    if (options.purgeAll) {
      const response = await fetch(`${cfApi}/zones/${zoneId}/purge_cache`, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${apiToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ purge_everything: true }),
      });

      if (!response.ok) {
        const error = await response.text();
        throw new Error(`Cloudflare API error: ${response.status} - ${error}`);
      }
      purged = 1;
    }

    if (options.urls && options.urls.length > 0) {
      const response = await fetch(`${cfApi}/zones/${zoneId}/purge_cache`, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${apiToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ files: options.urls }),
      });

      if (!response.ok) {
        throw new Error(`Cloudflare API error: ${response.status}`);
      }
      purged += options.urls.length;
    }

    if (options.tags && options.tags.length > 0) {
      const response = await fetch(`${cfApi}/zones/${zoneId}/purge_cache`, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${apiToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ tags: options.tags }),
      });

      if (!response.ok) {
        throw new Error(`Cloudflare API error: ${response.status}`);
      }
      purged += options.tags.length;
    }

    return { success: true, purged };
  } catch (error) {
    return {
      success: false,
      purged: 0,
      error: error instanceof Error ? error.message : 'Unknown error',
    };
  }
}

// ============================================================================
// KV Cache Purge
// ============================================================================

/**
 * Purge KV cache entries by prefix
 */
async function purgeKVByPrefix(
  kv: KVNamespace,
  prefix: string
): Promise<number> {
  let purged = 0;
  let hasMore = true;
  let cursor: string | undefined = undefined;

  while (hasMore) {
    const listed = await kv.list({ prefix, cursor });

    await Promise.all(listed.keys.map(key => kv.delete(key.name)));
    purged += listed.keys.length;

    hasMore = listed.list_complete === false;
    cursor = listed.cursor;
  }

  return purged;
}

/**
 * Purge KV cache entries by tag
 */
async function purgeKVByTags(
  kv: KVNamespace,
  tags: string[]
): Promise<number> {
  let purged = 0;

  // Get all keys and check metadata
  let hasMore = true;
  let cursor: string | undefined = undefined;

  while (hasMore) {
    const listed = await kv.list({ cursor });

    const keysToDelete = listed.keys.filter(key => {
      const metadata = key.metadata as { tags?: string } | undefined;
      if (!metadata?.tags) return false;

      const cachedTags = metadata.tags.split(',');
      return tags.some(tag => cachedTags.includes(tag));
    });

    await Promise.all(keysToDelete.map(key => kv.delete(key.name)));
    purged += keysToDelete.length;

    hasMore = listed.list_complete === false;
    cursor = listed.cursor;
  }

  return purged;
}

// ============================================================================
// Main Purge Handler
// ============================================================================

/**
 * Handle cache purge request
 */
export async function handleCachePurge(
  ctx: Context,
  request: CachePurgeRequest
): Promise<Response> {
  const warnings: string[] = [];
  let totalPurged = {
    urls: 0,
    tags: 0,
    prefixes: 0,
    kv: 0,
  };

  // Build purge options
  const baseUrl = getBaseUrl(ctx.request);
  const urls = buildPurgeUrls(baseUrl, request);
  const tags = buildPurgeTags(request);

  // Purge via Cloudflare API (edge cache)
  if (urls.length > 0) {
    const cfResult = await purgeViaCloudflareAPI(ctx.env, { urls });
    if (cfResult.success) {
      totalPurged.urls = cfResult.purged;
    } else {
      warnings.push(`Cloudflare URL purge failed: ${cfResult.error}`);
    }
  }

  if (tags.length > 0) {
    const cfResult = await purgeViaCloudflareAPI(ctx.env, { tags });
    if (cfResult.success) {
      totalPurged.tags = cfResult.purged;
    } else {
      warnings.push(`Cloudflare tag purge failed: ${cfResult.error}`);
    }
  }

  // Purge KV cache (if configured)
  const kvCache = ctx.env.EDGE_CACHE_KV;
  if (kvCache) {
    const prefixes: string[] = [];

    switch (request.target) {
      case 'all':
        prefixes.push('bazaar', 'mcp', 'gateway');
        break;
      case 'marketplace':
        prefixes.push('bazaar');
        break;
      case 'mcp':
      case 'tools':
        prefixes.push('mcp');
        break;
      case 'listings':
        if (request.listingId) {
          await kvCache.delete(`bazaar:listing:${request.listingId}`);
          totalPurged.kv++;
        } else {
          prefixes.push('bazaar:listing');
        }
        break;
      case 'user':
        if (request.userId) {
          const userPurged = await purgeKVByPrefix(kvCache, `bazaar:user:${request.userId}`);
          totalPurged.kv += userPurged;
        }
        break;
      case 'category':
        if (request.category) {
          const catPurged = await purgeKVByPrefix(kvCache, `bazaar:category:${request.category}`);
          totalPurged.kv += catPurged;
        }
        break;
    }

    // Purge by prefixes
    for (const prefix of prefixes) {
      const purged = await purgeKVByPrefix(kvCache, prefix);
      totalPurged.kv += purged;
    }

    // Purge by tags for KV
    if (tags.length > 0) {
      const tagPurged = await purgeKVByTags(kvCache, tags);
      totalPurged.kv += tagPurged;
    }
  }

  const response: CachePurgeResponse = {
    success: true,
    purged: totalPurged,
    warnings,
    timestamp: Date.now(),
  };

  return Response.json(response, {
    status: 200,
    headers: {
      'Content-Type': 'application/json',
      'Cache-Control': 'no-store, no-cache',
    },
  });
}

// ============================================================================
// Cache Info Endpoint
// ============================================================================

/**
 * Cache configuration information
 */
export interface CacheInfo {
  cacheableEndpoints: Record<string, {
    path: string;
    policy: string;
    ttl: number;
    tags: string[];
  }>;
  purgeEndpoints: Record<string, {
    method: string;
    path: string;
    description: string;
  }>;
  cacheHierarchy: {
    level: string;
    description: string;
    ttl: string;
  }[];
}

/**
 * Get cache information
 */
export function getCacheInfo(): CacheInfo {
  return {
    cacheableEndpoints: {
      health: {
        path: '/health',
        policy: 'no-cache',
        ttl: 0,
        tags: ['gateway', 'health'],
      },
      metrics: {
        path: '/metrics',
        policy: 'public, max-age=15, stale-while-revalidate=60',
        ttl: 15,
        tags: ['gateway', 'metrics'],
      },
      mcpTools: {
        path: '/mcp/tools/list',
        policy: 'public, max-age=3600, stale-while-revalidate=7200, immutable',
        ttl: 3600,
        tags: ['mcp', 'tools'],
      },
      marketplaceSearch: {
        path: '/api/bazaar/search',
        policy: 'public, max-age=60, stale-while-revalidate=300',
        ttl: 60,
        tags: ['marketplace', 'search'],
      },
      marketplaceFeatured: {
        path: '/api/bazaar/featured',
        policy: 'public, max-age=300, stale-while-revalidate=900',
        ttl: 300,
        tags: ['marketplace', 'featured'],
      },
      marketplaceListing: {
        path: '/api/bazaar/listing/:id',
        policy: 'public, max-age=900, stale-while-revalidate=3600',
        ttl: 900,
        tags: ['marketplace', 'listing'],
      },
    },
    purgeEndpoints: {
      purgeAll: {
        method: 'POST',
        path: '/admin/cache/purge',
        description: 'Purge all caches or by target type',
      },
      purgeByURL: {
        method: 'POST',
        path: '/admin/cache/purge',
        description: 'Purge specific URLs',
      },
      purgeByTag: {
        method: 'POST',
        path: '/admin/cache/purge',
        description: 'Purge by cache tags',
      },
      cacheInfo: {
        method: 'GET',
        path: '/admin/cache/info',
        description: 'Get cache configuration information',
      },
    },
    cacheHierarchy: [
      {
        level: 'Browser Cache',
        description: 'Client-side caching based on Cache-Control headers',
        ttl: 'Per-resource (0-1 year)',
      },
      {
        level: 'CDN Cache (Cloudflare)',
        description: 'Edge caching at Cloudflare PoPs worldwide',
        ttl: 'Per-resource (1 minute - 1 day)',
      },
      {
        level: 'KV Cache',
        description: 'Cloudflare KV for persistent caching',
        ttl: 'Per-resource (1 minute - 1 hour)',
      },
      {
        level: 'Worker Memory',
        description: 'In-memory cache during request handling',
        ttl: 'Single request',
      },
    ],
  };
}

/**
 * Handle cache info request
 */
export function handleCacheInfo(): Response {
  const info = getCacheInfo();

  return Response.json(info, {
    status: 200,
    headers: {
      'Content-Type': 'application/json',
      'Cache-Control': 'public, max-age=300, stale-while-revalidate=600',
    },
  });
}

// ============================================================================
// Export
// ============================================================================

export default {
  handleCachePurge,
  handleCacheInfo,
  getCacheInfo,
  buildPurgeUrls,
  buildPurgeTags,
  buildListingTags,
  buildUserTags,
  buildToolTags,
  buildCategoryTags,
  MarketplaceTags,
  MCPTags,
  GatewayTags,
};
