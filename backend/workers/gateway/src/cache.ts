import { SecurityUtils } from '@superinstance/security';

/**
 * Edge Caching Module
 *
 * Comprehensive HTTP caching implementation for Cloudflare Workers with:
 * - Cache-Control header management
 * - ETag generation and validation
 * - stale-while-revalidate support
 * - Vary header handling
 * - CDN-friendly caching strategies
 * - Cache purging APIs
 *
 * @module cache
 */

import { Context } from './router';

// ============================================================================
// Cache Policy Configuration
// ============================================================================

/**
 * Cache duration presets (in seconds)
 */
export const CacheDuration = {
  /** 15 seconds - highly dynamic data */
  SHORT: 15,
  /** 1 minute - frequently changing data */
  MINUTE: 60,
  /** 5 minutes - semi-dynamic data */
  MEDIUM: 300,
  /** 15 minutes - relatively stable data */
  LONG: 900,
  /** 1 hour - stable data */
  HOUR: 3600,
  /** 6 hours - very stable data */
  HALF_DAY: 21600,
  /** 1 day - rarely changing data */
  DAY: 86400,
  /** 7 days - static assets */
  WEEK: 604800,
  /** 30 days - versioned static assets */
  MONTH: 2592000,
  /** 1 year - immutable assets */
  YEAR: 31536000,
} as const;

/**
 * Cache policy definitions
 */
export interface CachePolicy {
  /** Maximum age of cached content (seconds) */
  maxAge: number;
  /** Time to serve stale content while revalidating (seconds) */
  staleWhileRevalidate?: number;
  /** Time to serve stale content after error (seconds) */
  staleIfError?: number;
  /** Whether content can be stored in shared caches (CDNs) */
  isPublic: boolean;
  /** Whether content must be revalidated before use */
  mustRevalidate?: boolean;
  /** Whether content must not be cached */
  noCache?: boolean;
  /** Whether content must not be stored */
  noStore?: boolean;
  /** Whether transformation is allowed */
  noTransform?: boolean;
  /** Whether content is immutable (allows longer caching) */
  immutable?: boolean;
}

/**
 * Predefined cache policies for different resource types
 */
export const CachePolicies: Record<string, CachePolicy> = {
  /** Health checks - never cache */
  health: {
    maxAge: 0,
    isPublic: true,
    noCache: true,
    noStore: true,
  },

  /** API metrics - cache for 15 seconds with stale-while-revalidate */
  metrics: {
    maxAge: CacheDuration.SHORT,
    staleWhileRevalidate: CacheDuration.MINUTE,
    isPublic: true,
  },

  /** Tool descriptions - cache for 1 hour */
  toolDescriptions: {
    maxAge: CacheDuration.HOUR,
    staleWhileRevalidate: CacheDuration.HOUR,
    isPublic: true,
  },

  /** MCP server info - cache for 5 minutes */
  serverInfo: {
    maxAge: CacheDuration.MEDIUM,
    staleWhileRevalidate: CacheDuration.LONG,
    isPublic: true,
  },

  /** Marketplace search results - cache for 1 minute */
  marketplaceSearch: {
    maxAge: CacheDuration.MINUTE,
    staleWhileRevalidate: CacheDuration.MEDIUM,
    isPublic: true,
  },

  /** Marketplace featured/trending - cache for 5 minutes */
  marketplaceFeatured: {
    maxAge: CacheDuration.MEDIUM,
    staleWhileRevalidate: CacheDuration.LONG,
    isPublic: true,
  },

  /** Individual marketplace listing - cache for 15 minutes */
  marketplaceListing: {
    maxAge: CacheDuration.LONG,
    staleWhileRevalidate: CacheDuration.HOUR,
    isPublic: true,
  },

  /** User-specific listings - cache for 1 minute */
  userListings: {
    maxAge: CacheDuration.MINUTE,
    staleWhileRevalidate: CacheDuration.MEDIUM,
    isPublic: false, // User-specific
  },

  /** Static assets - cache for 1 year with immutable */
  staticAssets: {
    maxAge: CacheDuration.YEAR,
    isPublic: true,
    immutable: true,
  },

  /** API responses - default 5 minute cache */
  apiDefault: {
    maxAge: CacheDuration.MEDIUM,
    staleWhileRevalidate: CacheDuration.LONG,
    isPublic: true,
  },

  /** Session data - never cache */
  sessionData: {
    maxAge: 0,
    isPublic: false,
    noCache: true,
    noStore: true,
    mustRevalidate: true,
  },

  /** User profile - cache for 5 minutes */
  userProfile: {
    maxAge: CacheDuration.MEDIUM,
    staleWhileRevalidate: CacheDuration.LONG,
    isPublic: false,
  },

  /** Configuration data - cache for 1 hour */
  configuration: {
    maxAge: CacheDuration.HOUR,
    staleWhileRevalidate: CacheDuration.DAY,
    isPublic: true,
  },
};

// ============================================================================
// ETag Generation
// ============================================================================

/**
 * Generate ETag from data
 *
 * Uses SHA-256 hash for strong ETags
 */
export async function generateETag(data: unknown): Promise<string> {
  const dataString = typeof data === 'string' ? data : JSON.stringify(data);

  if (typeof crypto !== 'undefined' && crypto.subtle) {
    const encoder = new TextEncoder();
    const dataBuffer = encoder.encode(dataString);
    const hashBuffer = await crypto.subtle.digest('SHA-256', dataBuffer);
    const hashArray = Array.from(new Uint8Array(hashBuffer));
    const hashHex = hashArray.map(b => b.toString(16).padStart(2, '0')).join('');
    return `"${hashHex}"`;
  }

  // Fallback: simple hash
  let hash = 0;
  for (let i = 0; i < dataString.length; i++) {
    const char = dataString.charCodeAt(i);
    hash = ((hash << 5) - hash) + char;
    hash = hash & hash;
  }
  return `"${Math.abs(hash).toString(16)}"`;
}

/**
 * Generate weak ETag for resources that change semantically
 */
export function generateWeakETag(data: unknown): string {
  const dataString = typeof data === 'string' ? data : JSON.stringify(data);
  let hash = 0;
  for (let i = 0; i < dataString.length; i++) {
    const char = dataString.charCodeAt(i);
    hash = ((hash << 5) - hash) + char;
    hash = hash & hash;
  }
  return `W/"${Math.abs(hash).toString(16)}"`;
}

// ============================================================================
// Cache-Control Header Builder
// ============================================================================

/**
 * Build Cache-Control header from policy
 */
export function buildCacheControl(policy: CachePolicy): string {
  const directives: string[] = [];

  if (policy.noStore) {
    directives.push('no-store');
    return directives.join(', ');
  }

  if (policy.noCache) {
    directives.push('no-cache');
  }

  if (policy.isPublic) {
    directives.push('public');
  } else {
    directives.push('private');
  }

  if (policy.mustRevalidate) {
    directives.push('must-revalidate');
  }

  if (policy.noTransform) {
    directives.push('no-transform');
  }

  if (policy.immutable) {
    directives.push('immutable');
  }

  // max-age
  directives.push(`max-age=${policy.maxAge}`);

  // stale-while-revalidate (Cloudflare supports this)
  if (policy.staleWhileRevalidate && policy.staleWhileRevalidate > 0) {
    directives.push(`stale-while-revalidate=${policy.staleWhileRevalidate}`);
  }

  // stale-if-error
  if (policy.staleIfError && policy.staleIfError > 0) {
    directives.push(`stale-if-error=${policy.staleIfError}`);
  }

  return directives.join(', ');
}

/**
 * Parse Cache-Control header
 */
export function parseCacheControl(header: string | null): Partial<CachePolicy> {
  const policy: Partial<CachePolicy> = {};

  if (!header) {
    return policy;
  }

  const directives = header.split(',').map(d => d.trim());

  for (const directive of directives) {
    const [name, value] = directive.split('=');

    switch (name) {
      case 'max-age':
        policy.maxAge = parseInt(value, 10);
        break;
      case 'stale-while-revalidate':
        policy.staleWhileRevalidate = parseInt(value, 10);
        break;
      case 'stale-if-error':
        policy.staleIfError = parseInt(value, 10);
        break;
      case 'public':
        policy.isPublic = true;
        break;
      case 'private':
        policy.isPublic = false;
        break;
      case 'no-cache':
        policy.noCache = true;
        break;
      case 'no-store':
        policy.noStore = true;
        break;
      case 'must-revalidate':
        policy.mustRevalidate = true;
        break;
      case 'immutable':
        policy.immutable = true;
        break;
    }
  }

  return policy;
}

// ============================================================================
// HTTP Response Headers
// ============================================================================

/**
 * Apply cache headers to a response
 */
export interface CacheHeadersOptions {
  /** Cache policy to apply */
  policy?: CachePolicy;
  /** Custom ETag */
  etag?: string;
  /** Generate ETag from response body */
  generateETag?: boolean;
  /** Last-Modified timestamp */
  lastModified?: Date;
  /** Vary header values */
  vary?: string[];
  /** CDN cache tags (for Cloudflare) */
  cacheTags?: string[];
  /** Cache key (for custom cache keys) */
  cacheKey?: string;
}

/**
 * Apply caching headers to a Response
 */
export async function applyCacheHeaders(
  response: Response,
  options: CacheHeadersOptions
): Promise<Response> {
  const newHeaders = new Headers(response.headers);

  // Apply Cache-Control
  if (options.policy) {
    newHeaders.set('Cache-Control', buildCacheControl(options.policy));
  }

  // Apply ETag
  if (options.etag) {
    newHeaders.set('ETag', options.etag);
  } else if (options.generateETag) {
    const body = await response.clone().text();
    const etag = await generateETag(body);
    newHeaders.set('ETag', etag);
  }

  // Apply Last-Modified
  if (options.lastModified) {
    newHeaders.set('Last-Modified', options.lastModified.toUTCString());
  }

  // Apply Vary
  if (options.vary && options.vary.length > 0) {
    newHeaders.set('Vary', options.vary.join(', '));
  }

  // Apply Cloudflare-specific cache tags
  if (options.cacheTags && options.cacheTags.length > 0) {
    newHeaders.set('Cache-Tag', options.cacheTags.join(','));
  }

  // Apply custom cache key (Cloudflare supports this)
  if (options.cacheKey) {
    newHeaders.set('Cache-Key', options.cacheKey);
  }

  return new Response(response.body, {
    status: response.status,
    statusText: response.statusText,
    headers: newHeaders,
  });
}

// ============================================================================
// Conditional Request Handling
// ============================================================================

/**
 * Check if ETag matches
 */
export function etagMatches(etag: string, request: Request): boolean {
  const ifNoneMatch = request.headers.get('If-None-Match');
  if (!ifNoneMatch) return false;

  // Handle multiple ETags
  const tags = ifNoneMatch.split(',').map(t => t.trim());
  return tags.some(tag => tag === etag || tag === '*');
}

/**
 * Check if modified since
 */
export function modifiedSince(lastModified: Date, request: Request): boolean {
  const ifModifiedSince = request.headers.get('If-Modified-Since');
  if (!ifModifiedSince) return true;

  const modifiedTime = new Date(ifModifiedSince).getTime();
  const lastModifiedTime = lastModified.getTime();

  return lastModifiedTime > modifiedTime;
}

/**
 * Handle conditional request - returns 304 if conditions match
 */
export async function handleConditionalRequest(
  request: Request,
  options: {
    etag?: string;
    lastModified?: Date;
    body?: unknown;
  }
): Promise<Response | null> {
  const { etag, lastModified, body } = options;

  // Generate ETag from body if not provided
  const effectiveETag = etag || (body ? await generateETag(body) : undefined);

  // Check If-None-Match (ETag)
  if (effectiveETag && etagMatches(effectiveETag, request)) {
    return new Response(null, {
      status: 304,
      headers: {
        ETag: effectiveETag,
        'Cache-Control': 'public, max-age=0',
      },
    });
  }

  // Check If-Modified-Since
  if (lastModified && !modifiedSince(lastModified, request)) {
    return new Response(null, {
      status: 304,
      headers: {
        'Last-Modified': lastModified.toUTCString(),
        'Cache-Control': 'public, max-age=0',
      },
    });
  }

  return null;
}

// ============================================================================
// Cache Key Generation
// ============================================================================

/**
 * Generate cache key based on request properties
 */
export interface CacheKeyOptions {
  /** URL pathname */
  pathname: string;
  /** Query string */
  searchParams: URLSearchParams;
  /** Vary headers */
  varyHeaders?: string[];
  /** Request headers */
  headers?: Headers;
  /** Custom key parts */
  customParts?: string[];
}

/**
 * Generate deterministic cache key
 */
export function generateCacheKey(options: CacheKeyOptions): string {
  const parts: string[] = [options.pathname];

  // Add normalized query params
  const sortedParams = Array.from(options.searchParams.entries())
    .filter(([key]) => !['_', 't', 'ts', 'nocache'].includes(key))
    .sort(([a], [b]) => a.localeCompare(b));

  if (sortedParams.length > 0) {
    const paramsString = new URLSearchParams(sortedParams).toString();
    parts.push(paramsString);
  }

  // Add vary headers
  if (options.varyHeaders && options.varyHeaders.length > 0 && options.headers) {
    for (const headerName of options.varyHeaders) {
      const value = options.headers.get(headerName);
      if (value) {
        parts.push(`${headerName}=${value}`);
      }
    }
  }

  // Add custom parts
  if (options.customParts) {
    parts.push(...options.customParts);
  }

  const combined = parts.join('|');

  // Hash for shorter cache key
  let hash = 0;
  for (let i = 0; i < combined.length; i++) {
    const char = combined.charCodeAt(i);
    hash = ((hash << 5) - hash) + char;
    hash = hash & hash;
  }

  return `${options.pathname.replace(/\//g, ':')}_${Math.abs(hash).toString(36)}`;
}

// ============================================================================
// Cached Response Wrapper
// ============================================================================

/**
 * Cached response metadata
 */
export interface CachedResponseMetadata {
  /** When the response was cached */
  cachedAt: number;
  /** TTL in seconds */
  ttl: number;
  /** Number of times served from cache */
  hitCount: number;
  /** ETag */
  etag?: string;
  /** Last modified */
  lastModified?: number;
  /** Cache tags */
  tags?: string[];
}

/**
 * Cache entry for storage
 */
export interface CacheEntry {
  /** Response body */
  body: string;
  /** Response status */
  status: number;
  /** Response headers */
  headers: Record<string, string>;
  /** Metadata */
  metadata: CachedResponseMetadata;
}

// ============================================================================
// Cache Middleware
// ============================================================================

/**
 * Route-specific cache configuration
 */
export interface RouteCacheConfig {
  /** Cache policy name or custom policy */
  policy: string | CachePolicy;
  /** Headers to vary by */
  vary?: string[];
  /** Cache tags for purging */
  tags?: string[];
  /** Whether to generate ETags */
  generateETag?: boolean;
  /** Custom cache key function */
  cacheKeyFn?: (request: Request) => string;
}

/**
 * Route cache registry
 */
const routeCacheRegistry = new Map<string, RouteCacheConfig>();

/**
 * Register cache configuration for a route pattern
 */
export function registerRouteCache(pattern: string | RegExp, config: RouteCacheConfig): void {
  const patternString = typeof pattern === 'string' ? pattern : pattern.toString();
  routeCacheRegistry.set(patternString, config);
}

/**
 * Get cache configuration for a request path
 */
export function getRouteCacheConfig(pathname: string): RouteCacheConfig | undefined {
  for (const [pattern, config] of routeCacheRegistry.entries()) {
    if (pattern === pathname) {
      return config;
    }
    // Check if pattern is a regex
    if (pattern.startsWith('/') && pattern.endsWith('/')) {
      try {
        const regex = new RegExp(pattern.slice(1, -1));
        if (regex.test(pathname)) {
          return config;
        }
      } catch {
        // Invalid regex, skip
      }
    }
    // Check prefix match
    if (pathname.startsWith(pattern)) {
      return config;
    }
  }
  return undefined;
}

/**
 * Initialize default route cache configurations
 */
export function initializeDefaultRouteCache(): void {
  // Health endpoints
  registerRouteCache('/health', { policy: CachePolicies.health });
  registerRouteCache('/health/ready', { policy: CachePolicies.health });
  registerRouteCache('/health/live', { policy: CachePolicies.health });

  // Metrics
  registerRouteCache('/metrics', { policy: CachePolicies.metrics });

  // MCP endpoints
  registerRouteCache('/mcp/initialize', { policy: CachePolicies.serverInfo });
  registerRouteCache('/mcp/tools/list', { policy: CachePolicies.toolDescriptions });
  registerRouteCache('/mcp/resources/list', { policy: CachePolicies.toolDescriptions });
  registerRouteCache('/mcp/prompts/list', { policy: CachePolicies.toolDescriptions });

  // API tools
  registerRouteCache('/api/tools', { policy: CachePolicies.toolDescriptions });

  // Marketplace
  registerRouteCache('/api/bazaar/search', { policy: CachePolicies.marketplaceSearch, vary: ['Accept-Encoding'] });
  registerRouteCache('/api/bazaar/featured', { policy: CachePolicies.marketplaceFeatured });
  registerRouteCache('/api/bazaar/trending', { policy: CachePolicies.marketplaceFeatured });
  registerRouteCache('/api/bazaar/listing/', {
    policy: CachePolicies.marketplaceListing,
    tags: ['marketplace', 'listing']
  });
}

// ============================================================================
// Cache Purging
// ============================================================================

/**
 * Cache purge options
 */
export interface CachePurgeOptions {
  /** URLs to purge */
  urls?: string[];
  /** Cache tags to purge (Cloudflare-specific) */
  tags?: string[];
  /** Prefixes to purge */
  prefixes?: string[];
  /** Purge all cache */
  purgeAll?: boolean;
}

/**
 * Cache purge result
 */
export interface CachePurgeResult {
  success: boolean;
  purged: {
    urls?: number;
    tags?: number;
    prefixes?: number;
  };
  errors: string[];
}

/**
 * Purge cache entries via Cloudflare API
 */
export async function purgeCache(
  env: Context['env'],
  options: CachePurgeOptions
): Promise<CachePurgeResult> {
  const result: CachePurgeResult = {
    success: true,
    purged: {},
    errors: [],
  };

  // Check if CACHE_PURGE_URL is configured
  const purgeUrl = env.CACHE_PURGE_URL as string | undefined;
  const apiToken = env.CLOUDFLARE_API_TOKEN as string | undefined;
  const zoneId = env.CLOUDFLARE_ZONE_ID as string | undefined;

  if (!purgeUrl && (!apiToken || !zoneId)) {
    return {
      success: false,
      purged: {},
      errors: ['Cache purge not configured: missing CACHE_PURGE_URL or Cloudflare credentials'],
    };
  }

  try {
    if (purgeUrl && env.CACHE_PURGE_KEY) {
      // Use internal purge endpoint
      if (options.purgeAll) {
        await fetch(purgeUrl, {
          method: 'POST',
          headers: {
            'X-Purge-Key': env.CACHE_PURGE_KEY as string,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({ purgeAll: true }),
        });
        result.purged.prefixes = 1;
      }

      if (options.urls && options.urls.length > 0) {
        await fetch(purgeUrl, {
          method: 'POST',
          headers: {
            'X-Purge-Key': env.CACHE_PURGE_KEY as string,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({ urls: options.urls }),
        });
        result.purged.urls = options.urls.length;
      }

      if (options.tags && options.tags.length > 0) {
        await fetch(purgeUrl, {
          method: 'POST',
          headers: {
            'X-Purge-Key': env.CACHE_PURGE_KEY as string,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({ tags: options.tags }),
        });
        result.purged.tags = options.tags.length;
      }
    } else if (apiToken && zoneId) {
      // Use Cloudflare API directly
      const cfApi = 'https://api.cloudflare.com/client/v4';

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
          throw new Error(`Cloudflare API error: ${response.status}`);
        }
        result.purged.prefixes = 1;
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
        result.purged.urls = options.urls.length;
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
        result.purged.tags = options.tags.length;
      }
    }
  } catch (error) {
    result.success = false;
    result.errors.push(error instanceof Error ? error.message : 'Unknown error');
  }

  return result;
}

// ============================================================================
// KV Cache Storage
// ============================================================================

/**
 * Store response in KV cache
 */
export async function storeInKV(
  kv: KVNamespace,
  key: string,
  response: Response,
  ttl: number
): Promise<void> {
  const body = await response.text();
  const headers: Record<string, string> = {};
  response.headers.forEach((value, name) => {
    headers[name] = value;
  });

  const entry: CacheEntry = {
    body,
    status: response.status,
    headers,
    metadata: {
      cachedAt: Date.now(),
      ttl,
      hitCount: 0,
      etag: headers['ETag'],
      lastModified: headers['Last-Modified'] ? new Date(headers['Last-Modified']).getTime() : undefined,
    },
  };

  await kv.put(key, JSON.stringify(entry), { expirationTtl: ttl });
}

/**
 * Retrieve from KV cache
 */
export async function retrieveFromKV(
  kv: KVNamespace,
  key: string
): Promise<Response | null> {
  const entry = await kv.get(key, 'json') as CacheEntry | null;

  if (!entry) {
    return null;
  }

  // Update hit count
  entry.metadata.hitCount++;

  return new Response(entry.body, {
    status: entry.status,
    headers: {
      ...entry.headers,
      'X-Cache': 'HIT',
      'X-Cache-Hits': entry.metadata.hitCount.toString(),
      'Age': ((Date.now() - entry.metadata.cachedAt) / 1000).toFixed(0),
    },
  });
}

// ============================================================================
// Cache Middleware for Gateway
// ============================================================================

/**
 * Cache middleware for applying cache headers based on route
 */
export async function cacheMiddleware(
  ctx: Context,
  next: () => Promise<Response>
): Promise<Response> {
  const config = getRouteCacheConfig(ctx.url.pathname);

  if (!config) {
    // No caching configured for this route
    return next();
  }

  const policy = typeof config.policy === 'string'
    ? CachePolicies[config.policy]
    : config.policy;

  if (!policy) {
    return next();
  }

  // Check conditional request headers
  const ifNoneMatch = ctx.request.headers.get('If-None-Match');
  const ifModifiedSince = ctx.request.headers.get('If-Modified-Since');

  if (ifNoneMatch || ifModifiedSince) {
    // For GET/HEAD requests, try to serve from cache or return 304
    if (ctx.request.method === 'GET' || ctx.request.method === 'HEAD') {
      // Generate response
      const response = await next();

      // Check if we should return 304
      const etag = response.headers.get('ETag');
      const lastModified = response.headers.get('Last-Modified');

      if (etag && ifNoneMatch && etagMatches(etag, ctx.request)) {
        return new Response(null, {
          status: 304,
          headers: {
            ETag: etag,
            'Cache-Control': response.headers.get('Cache-Control') || '',
          },
        });
      }

      if (lastModified && ifModifiedSince) {
        const lastModifiedDate = new Date(lastModified);
        if (!modifiedSince(lastModifiedDate, ctx.request)) {
          return new Response(null, {
            status: 304,
            headers: {
              'Last-Modified': lastModified,
              'Cache-Control': response.headers.get('Cache-Control') || '',
            },
          });
        }
      }

      return applyCacheHeaders(response, {
        policy,
        vary: config.vary,
        cacheTags: config.tags,
        generateETag: config.generateETag,
      });
    }
  }

  // Apply cache headers to response
  const response = await next();

  // Don't cache error responses
  if (response.status >= 400) {
    return response;
  }

  return applyCacheHeaders(response, {
    policy,
    vary: config.vary,
    cacheTags: config.tags,
    generateETag: config.generateETag,
  });
}

/**
 * Cache purge handler
 */
export async function cachePurgeHandler(ctx: Context): Promise<Response> {
  // Verify admin authentication
  const authHeader = ctx.request.headers.get('Authorization');
  const purgeKey = ctx.request.headers.get('X-Purge-Key');

  // Simple authentication check
  const adminKey = ctx.env.CACHE_ADMIN_KEY as string | undefined;
  if (!adminKey || (!purgeKey || purgeKey !== adminKey)) {
    // Also check JWT auth
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      return new Response(
        JSON.stringify({
          error: 'Unauthorized',
          message: 'Missing or invalid authentication',
        }),
        {
          status: 401,
          headers: { 'Content-Type': 'application/json' },
        }
      );
    }
  }

  try {
    const body = await ctx.request.json() as CachePurgeOptions;
    const result = await purgeCache(ctx.env, body);

    return new Response(
      JSON.stringify({
        success: result.success,
        purged: result.purged,
        errors: result.errors,
        timestamp: Date.now(),
      }, null, 2),
      {
        status: result.success ? 200 : 500,
        headers: {
          'Content-Type': 'application/json',
          'Cache-Control': 'no-store, no-cache',
        },
      }
    );
  } catch (error) {
    return new Response(
      JSON.stringify({
        error: 'Invalid request',
        message: error instanceof Error ? error.message : 'Unknown error',
      }),
      {
        status: 400,
        headers: { 'Content-Type': 'application/json' },
      }
    );
  }
}

// ============================================================================
// Cache-Control Middleware
// ============================================================================

/**
 * Wrap a response with appropriate cache headers
 */
export async function withCacheHeaders(
  response: Response,
  policy: CachePolicy | string,
  options?: Partial<CacheHeadersOptions>
): Promise<Response> {
  const cachePolicy = typeof policy === 'string' ? CachePolicies[policy] : policy;

  if (!cachePolicy) {
    return response;
  }

  return applyCacheHeaders(response, {
    policy: cachePolicy,
    ...options,
  });
}

/**
 * Create a cached JSON response
 */
export async function cachedJson<T>(
  data: T,
  policy: CachePolicy | string,
  options?: Partial<CacheHeadersOptions>
): Promise<Response> {
  const cachePolicy = typeof policy === 'string' ? CachePolicies[policy] : policy;

  const body = JSON.stringify(data);
  const etag = await generateETag(body);
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    'Cache-Control': buildCacheControl(cachePolicy),
    'ETag': etag,
  };

  if (options?.cacheTags && options.cacheTags.length > 0) {
    headers['Cache-Tag'] = options.cacheTags.join(',');
  }

  if (options?.vary && options.vary.length > 0) {
    headers['Vary'] = options.vary.join(', ');
  }

  if (options?.lastModified) {
    headers['Last-Modified'] = options.lastModified.toUTCString();
  }

  return new Response(body, { headers });
}

// ============================================================================
// Exports
// ============================================================================

export default {
  CacheDuration,
  CachePolicies,
  generateETag,
  generateWeakETag,
  buildCacheControl,
  parseCacheControl,
  applyCacheHeaders,
  handleConditionalRequest,
  generateCacheKey,
  registerRouteCache,
  getRouteCacheConfig,
  initializeDefaultRouteCache,
  purgeCache,
  withCacheHeaders,
  cachedJson,
  storeInKV,
  retrieveFromKV,
  cacheMiddleware,
  cachePurgeHandler,
};
