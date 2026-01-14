import { SecurityUtils } from '@superinstance/security';

/**
 * MCP Server Caching Layer
 *
 * Implements caching for tool descriptions, server info, and MCP protocol
 * responses. Tool descriptions change rarely, so they are excellent
 * candidates for aggressive caching.
 *
 * @module cache
 */

import { MCPTool, ApiResponse } from './types';

// ============================================================================
// Cache Configuration
// ============================================================================

/**
 * MCP cache configuration
 */
export const MCPCacheConfig = {
  /** Cache duration for tool descriptions (rarely change) */
  toolsTTL: 3600, // 1 hour
  /** Cache duration for server info */
  serverInfoTTL: 300, // 5 minutes
  /** Cache duration for resources list */
  resourcesTTL: 300, // 5 minutes
  /** Cache duration for prompts list */
  promptsTTL: 300, // 5 minutes
  /** Cache key prefix */
  keyPrefix: 'mcp',
} as const;

// ============================================================================
// Cache Key Generation
// ============================================================================

/**
 * Generate cache key for tools list
 */
export function toolsListCacheKey(clientId?: string): string {
  return clientId
    ? `${MCPCacheConfig.keyPrefix}:tools:${clientId}`
    : `${MCPCacheConfig.keyPrefix}:tools:default`;
}

/**
 * Generate cache key for server info
 */
export function serverInfoCacheKey(clientId?: string): string {
  return clientId
    ? `${MCPCacheConfig.keyPrefix}:info:${clientId}`
    : `${MCPCacheConfig.keyPrefix}:info:default`;
}

/**
 * Generate cache key for tool execution result (if cacheable)
 */
export function toolResultCacheKey(
  toolName: string,
  paramsHash: string
): string {
  return `${MCPCacheConfig.keyPrefix}:result:${toolName}:${paramsHash}`;
}

/**
 * Generate hash of tool parameters for caching
 */
export async function hashToolParams(params: Record<string, unknown>): Promise<string> {
  const normalized = JSON.stringify(params, Object.keys(params).sort());

  if (typeof crypto !== 'undefined' && crypto.subtle) {
    const encoder = new TextEncoder();
    const data = encoder.encode(normalized);
    const hashBuffer = await crypto.subtle.digest('SHA-256', data);
    const hashArray = Array.from(new Uint8Array(hashBuffer));
    return hashArray.map(b => b.toString(16).padStart(2, '0')).join('').slice(0, 16);
  }

  // Fallback
  let hash = 0;
  for (let i = 0; i < normalized.length; i++) {
    const char = normalized.charCodeAt(i);
    hash = ((hash << 5) - hash) + char;
    hash = hash & hash;
  }
  return Math.abs(hash).toString(36);
}

// ============================================================================
// Cacheable Tool Detection
// ============================================================================

/**
 * Tools that can have their results cached
 */
const CACHEABLE_TOOLS = new Set([
  'studylog_get_hints',  // Hints don't change often
]);

/**
 * Check if a tool result is cacheable
 */
export function isToolCacheable(toolName: string): boolean {
  return CACHEABLE_TOOLS.has(toolName);
}

/**
 * Check if tool should use cached response
 */
export function shouldUseCacheForTool(
  toolName: string,
  params: Record<string, unknown>
): boolean {
  // Only cache hint requests with specific parameters
  if (toolName === 'studylog_get_hints') {
    const hintLevel = (params as any).hintLevel;
    return hintLevel === 1 || hintLevel === 2; // Cache lower hint levels
  }

  return false;
}

/**
 * Get TTL for tool result
 */
export function getToolResultTTL(toolName: string): number {
  switch (toolName) {
    case 'studylog_get_hints':
      return 1800; // 30 minutes
    default:
      return 300; // 5 minutes
  }
}

// ============================================================================
// ETag Generation
// ============================================================================

/**
 * Generate ETag for tools list
 */
export async function generateToolsETag(tools: MCPTool[]): Promise<string> {
  const toolsJson = JSON.stringify(
    tools.map(t => ({ name: t.name, version: t.version || '1.0' }))
  );

  if (typeof crypto !== 'undefined' && crypto.subtle) {
    const encoder = new TextEncoder();
    const data = encoder.encode(toolsJson);
    const hashBuffer = await crypto.subtle.digest('SHA-256', data);
    const hashArray = Array.from(new Uint8Array(hashBuffer));
    const hashHex = hashArray.map(b => b.toString(16).padStart(2, '0')).join('');
    return `"${hashHex}"`;
  }

  // Fallback
  let hash = 0;
  for (let i = 0; i < toolsJson.length; i++) {
    const char = toolsJson.charCodeAt(i);
    hash = ((hash << 5) - hash) + char;
    hash = hash & hash;
  }
  return `"${Math.abs(hash).toString(16)}"`;
}

/**
 * Generate weak ETag for server info
 */
export function generateServerInfoETag(): string {
  // Server info ETag is based on version + timestamp
  const version = '1.0.0';
  const timestamp = Date.now();
  return `W/"mcp-${version}-${timestamp}"`;
}

// ============================================================================
// Cached Response Builders
// ============================================================================

/**
 * Build cached tools list response
 */
export async function buildCachedToolsResponse(
  tools: MCPTool[],
  clientId?: string
): Promise<Response> {
  const etag = await generateToolsETag(tools);
  const cacheTags = ['mcp', 'tools', clientId ? `client:${clientId}` : 'public'];

  return Response.json({
    success: true,
    data: { tools },
    timestamp: Date.now(),
  } as ApiResponse<{ tools: MCPTool[] }>, {
    headers: {
      'Cache-Control': `public, max-age=${MCPCacheConfig.toolsTTL}, stale-while-revalidate=${MCPCacheConfig.toolsTTL * 2}, immutable`,
      'ETag': etag,
      'Cache-Tag': cacheTags.join(','),
      'Vary': clientId ? 'X-Client-ID' : '',
    },
  });
}

/**
 * Build conditional tools list response
 */
export async function buildConditionalToolsResponse(
  request: Request,
  tools: MCPTool[],
  clientId?: string
): Promise<Response> {
  const etag = await generateToolsETag(tools);
  const ifNoneMatch = request.headers.get('If-None-Match');

  if (ifNoneMatch && ifNoneMatch === etag) {
    return new Response(null, {
      status: 304,
      headers: {
        'ETag': etag,
        'Cache-Control': `public, max-age=${MCPCacheConfig.toolsTTL}, immutable`,
      },
    });
  }

  return buildCachedToolsResponse(tools, clientId);
}

/**
 * Build cached server info response
 */
export function buildCachedServerInfoResponse(
  serverInfo: Record<string, unknown>,
  clientId?: string
): Response {
  const etag = generateServerInfoETag();
  const cacheTags = ['mcp', 'server-info', clientId ? `client:${clientId}` : 'public'];

  return Response.json({
    success: true,
    data: serverInfo,
    timestamp: Date.now(),
  } as ApiResponse<Record<string, unknown>>, {
    headers: {
      'Cache-Control': `public, max-age=${MCPCacheConfig.serverInfoTTL}, stale-while-revalidate=${MCPCacheConfig.serverInfoTTL * 2}`,
      'ETag': etag,
      'Cache-Tag': cacheTags.join(','),
    },
  });
}

/**
 * Build cached resources list response
 */
export function buildCachedResourcesResponse(
  resources: unknown[]
): Response {
  const cacheTags = ['mcp', 'resources'];

  return Response.json({
    success: true,
    data: { resources },
    timestamp: Date.now(),
  } as ApiResponse<{ resources: unknown[] }>, {
    headers: {
      'Cache-Control': `public, max-age=${MCPCacheConfig.resourcesTTL}, stale-while-revalidate=${MCPCacheConfig.resourcesTTL * 2}`,
      'Cache-Tag': cacheTags.join(','),
    },
  });
}

/**
 * Build cached prompts list response
 */
export function buildCachedPromptsResponse(
  prompts: unknown[]
): Response {
  const cacheTags = ['mcp', 'prompts'];

  return Response.json({
    success: true,
    data: { prompts },
    timestamp: Date.now(),
  } as ApiResponse<{ prompts: unknown[] }>, {
    headers: {
      'Cache-Control': `public, max-age=${MCPCacheConfig.promptsTTL}, stale-while-revalidate=${MCPCacheConfig.promptsTTL * 2}`,
      'Cache-Tag': cacheTags.join(','),
    },
  });
}

// ============================================================================
// KV Cache Operations
// ============================================================================

/**
 * Cached tools entry
 */
interface CachedToolsEntry {
  tools: MCPTool[];
  cachedAt: number;
  etag: string;
}

/**
 * Store tools in KV cache
 */
export async function cacheTools(
  kv: KVNamespace,
  tools: MCPTool[],
  clientId?: string
): Promise<void> {
  const key = toolsListCacheKey(clientId);
  const etag = await generateToolsETag(tools);

  const entry: CachedToolsEntry = {
    tools,
    cachedAt: Date.now(),
    etag,
  };

  await kv.put(key, JSON.stringify(entry), {
    expirationTtl: MCPCacheConfig.toolsTTL,
    metadata: {
      etag,
      tags: ['mcp', 'tools', clientId ? `client:${clientId}` : 'public'].join(','),
    },
  });
}

/**
 * Get cached tools from KV
 */
export async function getCachedTools(
  kv: KVNamespace,
  clientId?: string
): Promise<MCPTool[] | null> {
  const key = toolsListCacheKey(clientId);
  const entry = await kv.get(key, 'json') as CachedToolsEntry | null;

  if (!entry) {
    return null;
  }

  return entry.tools;
}

/**
 * Store tool result in KV cache
 */
export async function cacheToolResult(
  kv: KVNamespace,
  toolName: string,
  params: Record<string, unknown>,
  result: unknown
): Promise<void> {
  const paramsHash = await hashToolParams(params);
  const key = toolResultCacheKey(toolName, paramsHash);
  const ttl = getToolResultTTL(toolName);

  const entry = {
    result,
    cachedAt: Date.now(),
    toolName,
    paramsHash,
  };

  await kv.put(key, JSON.stringify(entry), {
    expirationTtl: ttl,
    metadata: {
      tags: ['mcp', 'tool-result', `tool:${toolName}`].join(','),
    },
  });
}

/**
 * Get cached tool result from KV
 */
export async function getCachedToolResult(
  kv: KVNamespace,
  toolName: string,
  params: Record<string, unknown>
): Promise<unknown | null> {
  const paramsHash = await hashToolParams(params);
  const key = toolResultCacheKey(toolName, paramsHash);
  const entry = await kv.get(key, 'json') as { result: unknown; cachedAt: number } | null;

  if (!entry) {
    return null;
  }

  return entry.result;
}

// ============================================================================
// Cache Invalidation
// ============================================================================

/**
 * Invalidate all MCP caches
 */
export async function invalidateAllMCPCache(kv: KVNamespace): Promise<void> {
  let hasMore = true;
  let cursor: string | undefined = undefined;

  while (hasMore) {
    const listed = await kv.list({
      prefix: MCPCacheConfig.keyPrefix,
      cursor,
    });

    await Promise.all(listed.keys.map(key => kv.delete(key.name)));

    hasMore = listed.list_complete === false;
    cursor = listed.cursor;
  }
}

/**
 * Invalidate tools cache for a client
 */
export async function invalidateToolsCache(
  kv: KVNamespace,
  clientId?: string
): Promise<void> {
  await kv.delete(toolsListCacheKey(clientId));
}

/**
 * Invalidate tool result caches
 */
export async function invalidateToolResults(
  kv: KVNamespace,
  toolName: string
): Promise<void> {
  let hasMore = true;
  let cursor: string | undefined = undefined;

  while (hasMore) {
    const listed = await kv.list({
      prefix: `${MCPCacheConfig.keyPrefix}:result:${toolName}`,
      cursor,
    });

    await Promise.all(listed.keys.map(key => kv.delete(key.name)));

    hasMore = listed.list_complete === false;
    cursor = listed.cursor;
  }
}

// ============================================================================
// Cache Tags for Cloudflare
// ============================================================================

/**
 * Get cache tags for MCP operations
 */
export function getMCPCacheTags(operation: string, clientId?: string): string[] {
  const tags = ['mcp', operation];

  if (clientId) {
    tags.push(`client:${clientId}`);
  }

  return tags;
}

/**
 * Get purge options for MCP operations
 */
export function getMCPPurgeOptions(operation: {
  type: 'all' | 'tools' | 'tool-results';
  toolName?: string;
  clientId?: string;
}): { urls?: string[]; tags?: string[]; prefixes?: string[] } {
  const baseUrl = '/api/mcp';

  switch (operation.type) {
    case 'all':
      return {
        tags: ['mcp'],
        prefixes: [baseUrl],
      };

    case 'tools':
      return {
        tags: ['mcp', 'tools'],
        urls: operation.clientId
          ? [`${baseUrl}/tools/list?client=${operation.clientId}`]
          : [`${baseUrl}/tools/list`],
      };

    case 'tool-results':
      return {
        tags: operation.toolName
          ? ['mcp', 'tool-result', `tool:${operation.toolName}`]
          : ['mcp', 'tool-result'],
      };

    default:
      return { tags: ['mcp'] };
  }
}

// ============================================================================
// Export
// ============================================================================

export default {
  MCPCacheConfig,
  toolsListCacheKey,
  serverInfoCacheKey,
  toolResultCacheKey,
  hashToolParams,
  isToolCacheable,
  shouldUseCacheForTool,
  getToolResultTTL,
  generateToolsETag,
  generateServerInfoETag,
  buildCachedToolsResponse,
  buildConditionalToolsResponse,
  buildCachedServerInfoResponse,
  buildCachedResourcesResponse,
  buildCachedPromptsResponse,
  cacheTools,
  getCachedTools,
  cacheToolResult,
  getCachedToolResult,
  invalidateAllMCPCache,
  invalidateToolsCache,
  invalidateToolResults,
  getMCPCacheTags,
  getMCPPurgeOptions,
};
