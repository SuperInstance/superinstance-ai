# Edge Caching Strategies - SuperInstance.AI

This document describes the edge caching implementation across the SuperInstance.AI backend workers, including cacheable endpoints, caching strategies, expected cache hit rates, and cache invalidation approaches.

## Table of Contents

- [Overview](#overview)
- [Cache Hierarchy](#cache-hierarchy)
- [Cacheable Endpoints](#cacheable-endpoints)
- [Caching Strategies](#caching-strategies)
- [Expected Cache Hit Rates](#expected-cache-hit-rates)
- [Cache Invalidation](#cache-invalidation)
- [Configuration](#configuration)
- [API Reference](#api-reference)

## Overview

The SuperInstance.AI backend implements a multi-tier caching strategy to optimize performance and reduce latency. Caching is implemented at:

1. **Browser/Client Cache** - Based on `Cache-Control` headers
2. **CDN Cache (Cloudflare)** - Edge caching at PoPs worldwide
3. **KV Cache** - Persistent cache storage for dynamic content
4. **Worker Memory** - In-memory caching during request processing

### Key Features

- **Cache-Control Headers** - Proper HTTP caching directives for all responses
- **ETag Support** - Conditional request handling with 304 responses
- **stale-while-revalidate** - Serve stale content while revalidating in background
- **Cache Tags** - Organized tagging for targeted cache purging
- **Cache Metrics** - Hit rate tracking and performance monitoring

## Cache Hierarchy

```
+-------------------+
|   Browser Cache   |  Client-side caching (per resource TTL)
+-------------------+
         ^
         | Cache-Control, ETag
         v
+-------------------+
|  CDN Cache (CF)   |  Edge cache at PoPs (1min - 1day)
+-------------------+
         ^
         | Cache miss or expiration
         v
+-------------------+
|    KV Cache       |  Persistent cache (1min - 1hour)
+-------------------+
         ^
         | KV miss
         v
+-------------------+
|  Worker/Origin    |  Generate fresh response
+-------------------+
```

### Cache Levels by Response Type

| Level | Description | TTL | Use Case |
|-------|-------------|-----|----------|
| Static Assets | Immutable content | 1 year | Versioned assets |
| Tool Descriptions | Rarely changing | 1 hour | MCP tools, API schemas |
| Featured Content | Semi-dynamic | 5-15 min | Featured listings, trending |
| Search Results | Dynamic | 1 min | Marketplace search |
| User Data | Personalized | 1 min | User profiles, listings |
| Session Data | Never cache | 0 | Auth, session management |
| Health Checks | Never cache | 0 | Health endpoints |

## Cacheable Endpoints

### Gateway (`/gateway`)

| Endpoint | Method | TTL | Policy | Tags |
|----------|--------|-----|-------|------|
| `/health` | GET | 0s | no-cache | gateway,health |
| `/health/ready` | GET | 0s | no-cache | gateway,health |
| `/health/live` | GET | 0s | no-cache | gateway,health |
| `/metrics` | GET | 15s | max-age=15, stale-while-revalidate=60 | gateway,metrics |
| `/admin/cache/info` | GET | 5min | max-age=300, stale-while-revalidate=600 | gateway,cache |

### MCP Server (`/mcp-server`)

| Endpoint | Method | TTL | Policy | Tags |
|----------|--------|-----|-------|------|
| `/mcp/initialize` | POST | 5min | max-age=300, stale-while-revalidate=900 | mcp,server-info |
| `/mcp/tools/list` | GET | 1hour | max-age=3600, stale-while-revalidate=7200, immutable | mcp,tools |
| `/mcp/resources/list` | GET | 5min | max-age=300, stale-while-revalidate=600 | mcp,resources |
| `/mcp/prompts/list` | GET | 5min | max-age=300, stale-while-revalidate=600 | mcp,prompts |
| `/api/tools` | GET | 1hour | max-age=3600, stale-while-revalidate=7200 | mcp,tools |

### Bazaar Marketplace (`/bazaar-marketplace`)

| Endpoint | Method | TTL | Policy | Tags |
|----------|--------|-----|-------|------|
| `/api/bazaar/search` | GET | 1min | max-age=60, stale-while-revalidate=300 | marketplace,search |
| `/api/bazaar/featured` | GET | 5min | max-age=300, stale-while-revalidate=900 | marketplace,featured |
| `/api/bazaar/trending` | GET | 5min | max-age=300, stale-while-revalidate=900 | marketplace,trending |
| `/api/bazaar/listing/:id` | GET | 15min | max-age=900, stale-while-revalidate=3600 | marketplace,listing,listing:{id} |
| `/api/bazaar/user/:id` | GET | 1min | max-age=60, stale-while-revalidate=300, private | marketplace,user,user:{id} |
| `/api/bazaar/category/:cat` | GET | 5min | max-age=300, stale-while-revalidate=900 | marketplace,category,category:{cat} |
| `/api/bazaar/tag/:tag` | GET | 5min | max-age=300, stale-while-revalidate=900 | marketplace,tag,tag:{tag} |

### Static Assets

| Endpoint | Method | TTL | Policy | Tags |
|----------|--------|-----|-------|------|
| `/assets/*` | GET | 1year | max-age=31536000, immutable | static,assets |
| `/images/*` | GET | 1year | max-age=31536000, immutable | static,images |

## Caching Strategies

### 1. Static Content Caching

For immutable assets like images, fonts, and versioned JavaScript:

```typescript
// Cache-Control header
"public, max-age=31536000, immutable"

// ETag
"\"abc123def456\""

// Vary (if needed)
"Accept-Encoding"
```

**Expected Hit Rate:** >95%

### 2. Tool Description Caching

MCP tool definitions rarely change:

```typescript
// Cache-Control header
"public, max-age=3600, stale-while-revalidate=7200, immutable"

// Cache-Tag header
"mcp,tools"

// Vary header
"X-Client-ID"
```

**Expected Hit Rate:** 80-90%

### 3. Dynamic Listing Caching

Marketplace listings change infrequently:

```typescript
// Cache-Control header
"public, max-age=900, stale-while-revalidate=3600"

// Cache-Tag header
"marketplace,listing,listing:abc123,creator:user456,type:scene"

// ETag based on content hash
"\"sha256-content-hash\""
```

**Expected Hit Rate:** 60-75%

### 4. Search Results Caching

Search results are cached for short periods:

```typescript
// Cache-Control header
"public, max-age=60, stale-while-revalidate=300"

// Cache-Tag header
"marketplace,search,category:education,tag:stem"

// Vary on encoded search parameters
"Accept-Encoding, Accept-Language"
```

**Expected Hit Rate:** 40-60% (depends on search diversity)

### 5. User-Specific Caching

User-specific data uses private caching:

```typescript
// Cache-Control header
"private, max-age=60, stale-while-revalidate=300"

// No CDN caching (browser only)
// Cache-Tag header for KV invalidation
"marketplace,user,user:abc123"
```

**Expected Hit Rate:** 50-70% (per-user)

## Expected Cache Hit Rates

| Resource Type | Browser Hit Rate | CDN Hit Rate | Overall Hit Rate |
|---------------|------------------|--------------|-----------------|
| Static Assets | 95%+ | 98%+ | 95%+ |
| Tool Descriptions | 85% | 90% | 80% |
| Featured Listings | 70% | 80% | 65% |
| Individual Listings | 60% | 75% | 55% |
| Search Results | 30% | 50% | 40% |
| User Profiles | 50% | N/A (private) | 50% |
| Health/Metrics | 5% | 20% | 5% |

### Cache Hit Rate Optimization

To improve cache hit rates:

1. **Normalize URLs** - Ensure consistent URL formatting
2. **Vary Headers** - Use appropriate `Vary` headers
3. **Cache Tags** - Organize content for targeted purging
4. **ETags** - Enable conditional requests
5. **stale-while-revalidate** - Serve stale during revalidation

## Cache Invalidation

### Invalidation Triggers

Cache is invalidated when:

1. **Content Changes** - Listings are updated, new tools added
2. **Time-Based** - TTL expires
3. **Manual Purge** - Admin-triggered cache purge
4. **Tag-Based** - Purge all content with specific tags

### Invalidation Methods

#### 1. Time-Based (Automatic)

Cache entries expire based on TTL:

```typescript
// KV storage with expiration
await kv.put(key, value, { expirationTtl: 3600 });

// CDN cache via Cache-Control
"public, max-age=3600"
```

#### 2. Tag-Based Purge

Purge all cache entries with specific tags:

```bash
# Purge all marketplace listings
POST /admin/cache/purge
{
  "target": "tags",
  "tags": ["marketplace", "listing"]
}

# Purge specific listing
POST /admin/cache/purge
{
  "target": "tags",
  "tags": ["listing:abc123"]
}
```

#### 3. URL-Based Purge

Purge specific URLs:

```bash
POST /admin/cache/purge
{
  "target": "urls",
  "urls": [
    "https://api.superinstance.ai/api/bazaar/listing/abc123",
    "https://api.superinstance.ai/api/bazaar/search?q=scene"
  ]
}
```

#### 4. Prefix-Based Purge

Purge all URLs matching a prefix:

```bash
POST /admin/cache/purge
{
  "target": "prefixes",
  "prefixes": ["/api/bazaar/", "/mcp/tools/"]
}
```

#### 5. Full Cache Purge

Purge all caches:

```bash
POST /admin/cache/purge
{
  "target": "all"
}
```

### Cache Invalidation Workflows

#### When a Listing is Updated

```typescript
// 1. Invalidate the specific listing
await purgeCache(env, {
  tags: [`listing:${listingId}`]
});

// 2. Invalidate creator's listings
await purgeCache(env, {
  tags: [`creator:${creatorId}`]
});

// 3. Invalidate category caches
await purgeCache(env, {
  tags: [`category:${listing.category}`]
});

// 4. Invalidate tag caches
for (const tag of listing.tags) {
  await purgeCache(env, {
    tags: [`tag:${tag}`]
  });
}
```

#### When Tools are Updated

```typescript
// 1. Invalidate tools list
await purgeCache(env, {
  tags: ['mcp', 'tools']
});

// 2. Purge by URL
await purgeCache(env, {
  urls: ['https://api.superinstance.ai/mcp/tools/list']
});
```

## Configuration

### Environment Variables

```toml
# wrangler.toml
[vars]
CACHE_ADMIN_KEY = "your-admin-key"
CACHE_PURGE_URL = "https://purge.internal.example.com"

[[kv_namespaces]]
binding = "EDGE_CACHE_KV"
id = "your-kv-namespace-id"

# Cloudflare API for cache purging
CLOUDFLARE_API_TOKEN = "your-api-token"
CLOUDFLARE_ZONE_ID = "your-zone-id"
```

### Cache Policy Configuration

Cache policies are defined in `gateway/src/cache.ts`:

```typescript
export const CachePolicies = {
  health: {
    maxAge: 0,
    isPublic: true,
    noCache: true,
    noStore: true,
  },
  toolDescriptions: {
    maxAge: CacheDuration.HOUR,
    staleWhileRevalidate: CacheDuration.HOUR,
    isPublic: true,
  },
  marketplaceListing: {
    maxAge: CacheDuration.LONG,     // 15 minutes
    staleWhileRevalidate: CacheDuration.HOUR,  // 1 hour
    isPublic: true,
  },
  // ... more policies
};
```

## API Reference

### Cache Purge API

#### Purge Cache

```http
POST /admin/cache/purge
Authorization: Bearer <token>
X-Purge-Key: <key>

{
  "target": "all" | "urls" | "tags" | "prefixes" | "marketplace" | "mcp",
  "urls": ["https://..."],
  "tags": ["marketplace", "listing"],
  "prefixes": ["/api/bazaar/"],
  "listingId": "abc123",
  "userId": "user123",
  "category": "education",
  "toolName": "studylog_generate_puzzle"
}
```

**Response:**

```json
{
  "success": true,
  "purged": {
    "urls": 5,
    "tags": 12,
    "prefixes": 0,
    "kv": 3
  },
  "warnings": [],
  "timestamp": 1704067200000
}
```

#### Get Cache Info

```http
GET /admin/cache/info
```

**Response:**

```json
{
  "cacheableEndpoints": {
    "mcpTools": {
      "path": "/mcp/tools/list",
      "policy": "public, max-age=3600, stale-while-revalidate=7200, immutable",
      "ttl": 3600,
      "tags": ["mcp", "tools"]
    }
  },
  "purgeEndpoints": { ... },
  "cacheHierarchy": [ ... ]
}
```

### Cache Headers Reference

#### Cache-Control Directives

| Directive | Description | Example |
|-----------|-------------|---------|
| `max-age` | Maximum time to cache (seconds) | `max-age=3600` |
| `stale-while-revalidate` | Serve stale while revalidating | `stale-while-revalidate=7200` |
| `stale-if-error` | Serve stale on error | `stale-if-error=300` |
| `public` | Cacheable by shared caches | `public` |
| `private` | Not cacheable by shared caches | `private` |
| `no-cache` | Must revalidate before use | `no-cache` |
| `no-store` | Do not store | `no-store` |
| `must-revalidate` | Revalidate after expiration | `must-revalidate` |
| `immutable` | Content never changes | `immutable` |

#### ETag Usage

```http
# First request
GET /api/bazaar/listing/abc123
200 OK
ETag: "abc123def456"

# Subsequent request with If-None-Match
GET /api/bazaar/listing/abc123
If-None-Match: "abc123def456"
304 Not Modified
```

#### Cache-Tag Header (Cloudflare)

```http
Cache-Tag: marketplace,listing,listing:abc123,category:education
```

## Implementation Files

| File | Description |
|------|-------------|
| `gateway/src/cache.ts` | Core caching utilities, policies, middleware |
| `gateway/src/cache-purge-api.ts` | Cache purge API endpoints |
| `gateway/src/cache-metrics.ts` | Cache metrics collection |
| `bazaar-marketplace/cache.ts` | Marketplace-specific caching |
| `mcp-server/src/cache.ts` | MCP server-specific caching |

## Best Practices

1. **Always set Cache-Control** - Every response should have appropriate caching headers
2. **Use ETags for conditional requests** - Reduce bandwidth with 304 responses
3. **Tag your cache entries** - Enable targeted cache purging
4. **Use stale-while-revalidate** - Improve perceived performance
5. **Monitor hit rates** - Track cache effectiveness
6. **Invalidate promptly** - Purge cache when content changes
7. **Vary carefully** - Only use Vary when truly necessary
8. **Private cache for user data** - Use `private` directive for personalized content

## Monitoring

Cache metrics are available at:

- `/admin/cache/stats` - Real-time cache statistics
- `/metrics` - Prometheus-format metrics including cache hit rates

Key metrics to monitor:

- `cache_hit_rate` - Overall cache hit percentage
- `cache_hits_total` - Total cache hits
- `cache_misses_total` - Total cache misses
- `cache_stale_serves_total` - Stale content served
- `cache_not_modified_total` - 304 responses
