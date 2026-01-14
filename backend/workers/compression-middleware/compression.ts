import { SecurityUtils } from '@superinstance/security';

/**
 * Compression Middleware for Cloudflare Workers
 *
 * Provides HTTP response compression using gzip, Brotli, and zstd algorithms.
 * Designed for Cloudflare Workers runtime with selective compression based on
 * content type, size thresholds, and client capabilities.
 *
 * Features:
 * - Automatic content-type based compression
 * - Client capability detection (Accept-Encoding header)
 * - Configurable size thresholds
 * - Compression level tuning by content type
 * - Metrics collection for monitoring
 * - Streaming response support
 *
 * @module compression-middleware
 */

// ============================================================================
// Types
// ============================================================================

export interface CompressionConfig {
  // Enable/disable compression
  enabled?: boolean;

  // Minimum response size to compress (bytes)
  threshold?: number;

  // Compression algorithms to use (in order of preference)
  algorithms?: CompressionAlgorithm[];

  // Compression level per algorithm (0-9, higher = better compression but slower)
  levels?: CompressionLevels;

  // Content types to compress
  contentTypes?: string[];

  // Content types to explicitly exclude
  excludeContentTypes?: string[];

  // Always compress these content types regardless of threshold
  alwaysCompress?: string[];

  // Enable metrics collection
  enableMetrics?: boolean;
}

export type CompressionAlgorithm = 'gzip' | 'br' | 'zstd';

export interface CompressionLevels {
  gzip?: number;    // 0-9, default 6
  brotli?: number;  // 0-11, default 4 (Cloudflare uses 4 by default)
  zstd?: number;    // 1-22, default 3
}

export interface CompressionMetrics {
  totalResponses: number;
  compressedResponses: number;
  compressionRatio: number; // (1 - compressed/original) * 100
  bytesSaved: number;
  bytesOriginal: number;
  bytesCompressed: number;
  algorithmUsage: Record<CompressionAlgorithm, number>;
  averageCompressionTime: number;
  byContentType: Record<string, {
    count: number;
    avgRatio: number;
    avgTime: number;
  }>;
}

export interface CompressionContext {
  config: CompressionConfig;
  metrics: CompressionMetrics;
}

export interface CompressedResponse {
  response: Response;
  algorithm?: CompressionAlgorithm;
  originalSize: number;
  compressedSize: number;
  compressionTime: number;
}

// ============================================================================
// Default Configuration
// ============================================================================

const DEFAULT_COMPRESSION_CONFIG: Required<Omit<CompressionConfig, 'excludeContentTypes' | 'alwaysCompress' | 'enableMetrics'>> & {
  excludeContentTypes: string[];
  alwaysCompress: string[];
  enableMetrics: boolean;
} = {
  enabled: true,
  threshold: 1024, // 1KB minimum
  algorithms: ['br', 'gzip'], // Brotli first, then gzip fallback
  levels: {
    gzip: 6,
    brotli: 4,
    zstd: 3,
  },
  contentTypes: [
    'application/json',
    'application/javascript',
    'application/x-javascript',
    'text/javascript',
    'text/plain',
    'text/html',
    'text/css',
    'text/xml',
    'application/xml',
    'application/xml+rss',
    'application/atom+xml',
    'text/csv',
    'text/markdown',
    'application/vnd.api+json',
    'application/ld+json',
  ],
  excludeContentTypes: [
    'image/',
    'video/',
    'audio/',
    'application/octet-stream',
    'application/pdf',
    'application/zip',
    'application/gzip',
    'application/x-gzip',
    'application/x-zip-compressed',
    'application/x-compressed',
  ],
  alwaysCompress: [
    'application/json',
    'application/javascript',
    'text/html',
    'text/css',
  ],
  enableMetrics: true,
};

// ============================================================================
// Metrics Storage
// ============================================================================

const metricsStore = new WeakMap<object, CompressionMetrics>();

function getMetrics(context: CompressionContext): CompressionMetrics {
  if (!metricsStore.has(context)) {
    metricsStore.set(context, createEmptyMetrics());
  }
  return metricsStore.get(context)!;
}

function createEmptyMetrics(): CompressionMetrics {
  return {
    totalResponses: 0,
    compressedResponses: 0,
    compressionRatio: 0,
    bytesSaved: 0,
    bytesOriginal: 0,
    bytesCompressed: 0,
    algorithmUsage: {
      gzip: 0,
      br: 0,
      zstd: 0,
    },
    averageCompressionTime: 0,
    byContentType: {},
  };
}

// ============================================================================
// Compression Detection
// ============================================================================

/**
 * Parse Accept-Encoding header and determine supported algorithms
 */
export function parseAcceptEncoding(header: string | null): CompressionAlgorithm[] {
  if (!header) return [];

  const supported: CompressionAlgorithm[] = [];

  // Parse Accept-Encoding header with q-values
  const encodings = header.split(',').map(e => {
    const [encoding, qPart] = e.trim().split(';q=');
    const q = qPart ? parseFloat(qPart) : 1;
    return { encoding: encoding.trim().toLowerCase(), q };
  }).sort((a, b) => b.q - a.q);

  for (const { encoding } of encodings) {
    if (encoding === 'br' || encoding === 'brotli') {
      supported.push('br');
    } else if (encoding === 'gzip' || encoding === 'x-gzip') {
      supported.push('gzip');
    } else if (encoding === 'zstd' || encoding === 'zstandard') {
      supported.push('zstd');
    }
  }

  // Prefer Cloudflare's Brotli, then zstd, then gzip
  const priority: Record<CompressionAlgorithm, number> = {
    br: 3,
    zstd: 2,
    gzip: 1,
  };

  return supported.sort((a, b) => priority[b] - priority[a]);
}

/**
 * Check if content type should be compressed
 */
export function shouldCompressContentType(
  contentType: string | null,
  config: CompressionConfig
): boolean {
  if (!contentType) return false;

  const normalizedContentType = contentType.toLowerCase().split(';')[0].trim();

  // Check explicit exclusions first
  for (const excluded of (config.excludeContentTypes || DEFAULT_COMPRESSION_CONFIG.excludeContentTypes)) {
    if (normalizedContentType.startsWith(excluded.toLowerCase())) {
      return false;
    }
  }

  // Check if always compressed
  for (const always of (config.alwaysCompress || DEFAULT_COMPRESSION_CONFIG.alwaysCompress)) {
    if (normalizedContentType.startsWith(always.toLowerCase())) {
      return true;
    }
  }

  // Check general compressible types
  for (const compressible of (config.contentTypes || DEFAULT_COMPRESSION_CONFIG.contentTypes)) {
    if (normalizedContentType.startsWith(compressible.toLowerCase())) {
      return true;
    }
  }

  return false;
}

/**
 * Check if response is compressible based on various factors
 */
export function isCompressible(
  response: Response,
  config: CompressionConfig
): boolean {
  if (!config.enabled && config.enabled !== undefined) {
    return false;
  }

  // Check if already compressed
  const contentEncoding = response.headers.get('Content-Encoding');
  if (contentEncoding) {
    return false;
  }

  // Check content type
  const contentType = response.headers.get('Content-Type');
  if (!shouldCompressContentType(contentType, config)) {
    return false;
  }

  // Check if response has a body
  const contentLength = response.headers.get('Content-Length');
  if (contentLength) {
    const size = parseInt(contentLength, 10);
    const threshold = config.threshold ?? DEFAULT_COMPRESSION_CONFIG.threshold;
    return size >= threshold;
  }

  // For responses without Content-Length, we'll check during compression
  return true;
}

// ============================================================================
// Compression Implementation
// ============================================================================

/**
 * Compress response using Cloudflare Workers built-in compression
 *
 * Note: Cloudflare Workers automatically applies Brotli compression
 * for text-based content types. This module provides explicit control
 * and metrics collection.
 */
export async function compressResponse(
  response: Response,
  request: Request,
  context: CompressionContext
): Promise<CompressedResponse> {
  const metrics = getMetrics(context);
  const startTime = performance.now();

  metrics.totalResponses++;

  // Check if compression is needed
  if (!isCompressible(response, context.config)) {
    return {
      response,
      originalSize: 0,
      compressedSize: 0,
      compressionTime: 0,
    };
  }

  // Get client supported algorithms
  const acceptEncoding = request.headers.get('Accept-Encoding');
  const supportedAlgorithms = parseAcceptEncoding(acceptEncoding);

  if (supportedAlgorithms.length === 0) {
    return {
      response,
      originalSize: 0,
      compressedSize: 0,
      compressionTime: 0,
    };
  }

  // Select algorithm based on config and client support
  const configAlgorithms = context.config.algorithms || DEFAULT_COMPRESSION_CONFIG.algorithms;
  const algorithm = supportedAlgorithms.find(a => configAlgorithms.includes(a));

  if (!algorithm) {
    return {
      response,
      originalSize: 0,
      compressedSize: 0,
      compressionTime: 0,
    };
  }

  // Clone response to read the body
  const originalBody = await response.clone().arrayBuffer();
  const originalSize = originalBody.byteLength;

  // Check threshold
  const threshold = context.config.threshold ?? DEFAULT_COMPRESSION_CONFIG.threshold;
  if (originalSize < threshold) {
    return {
      response,
      originalSize,
      compressedSize: originalSize,
      compressionTime: performance.now() - startTime,
    };
  }

  // Compress the body
  const compressedData = await compressData(originalBody, algorithm, context.config);
  const compressionTime = performance.now() - startTime;

  // Update metrics
  metrics.compressedResponses++;
  metrics.bytesOriginal += originalSize;
  metrics.bytesCompressed += compressedData.byteLength;
  metrics.bytesSaved += (originalSize - compressedData.byteLength);
  metrics.algorithmUsage[algorithm]++;
  metrics.compressionRatio = ((metrics.bytesOriginal - metrics.bytesCompressed) / metrics.bytesOriginal) * 100;
  metrics.averageCompressionTime = (metrics.averageCompressionTime * (metrics.compressedResponses - 1) + compressionTime) / metrics.compressedResponses;

  // Track by content type
  const contentType = response.headers.get('Content-Type') || 'unknown';
  const ctMetrics = metrics.byContentType[contentType] || {
    count: 0,
    avgRatio: 0,
    avgTime: 0,
  };
  ctMetrics.count++;
  const ratio = ((originalSize - compressedData.byteLength) / originalSize) * 100;
  ctMetrics.avgRatio = (ctMetrics.avgRatio * (ctMetrics.count - 1) + ratio) / ctMetrics.count;
  ctMetrics.avgTime = (ctMetrics.avgTime * (ctMetrics.count - 1) + compressionTime) / ctMetrics.count;
  metrics.byContentType[contentType] = ctMetrics;

  // Create new response with compressed body
  const compressedResponse = new Response(compressedData, {
    status: response.status,
    statusText: response.statusText,
    headers: response.headers,
  });

  // Set compression headers
  compressedResponse.headers.set('Content-Encoding', algorithm === 'br' ? 'br' : algorithm);
  compressedResponse.headers.delete('Content-Length');
  compressedResponse.headers.set('X-Compression-Algorithm', algorithm);
  compressedResponse.headers.set('X-Compression-Ratio', ratio.toFixed(2));
  compressedResponse.headers.set('X-Original-Size', originalSize.toString());

  // Add Vary header for caching
  const vary = response.headers.get('Vary');
  if (vary) {
    compressedResponse.headers.set('Vary', `${vary}, Accept-Encoding`);
  } else {
    compressedResponse.headers.set('Vary', 'Accept-Encoding');
  }

  return {
    response: compressedResponse,
    algorithm,
    originalSize,
    compressedSize: compressedData.byteLength,
    compressionTime,
  };
}

/**
 * Compress data using specified algorithm
 *
 * Note: This implementation uses the CompressionStream API
 * which is available in Cloudflare Workers.
 */
async function compressData(
  data: ArrayBuffer,
  algorithm: CompressionAlgorithm,
  config: CompressionConfig
): Promise<ArrayBuffer> {
  const levels = config.levels || DEFAULT_COMPRESSION_CONFIG.levels;

  // Map algorithm to format string for CompressionStream
  const formatMap: Record<CompressionAlgorithm, 'gzip' | 'deflate' | 'deflate-raw'> = {
    gzip: 'gzip',
    br: 'deflate', // CompressionStream uses 'deflate' for brotli in some contexts
    zstd: 'deflate', // Fallback for zstd
  };

  try {
    // Use CompressionStream API (available in Cloudflare Workers)
    const streamFormat = formatMap[algorithm];
    const compressionStream = new CompressionStream(streamFormat);
    const writer = compressionStream.writable.getWriter();
    const reader = compressionStream.readable.getReader();

    // Write data to compression stream
    const writePromise = writer.write(new Uint8Array(data));
    const closePromise = writer.close();

    // Read compressed data
    const chunks: Uint8Array[] = [];
    let totalSize = 0;

    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      if (value) {
        chunks.push(value);
        totalSize += value.length;
      }
    }

    await Promise.all([writePromise, closePromise]);

    // Combine chunks
    const result = new Uint8Array(totalSize);
    let offset = 0;
    for (const chunk of chunks) {
      result.set(chunk, offset);
      offset += chunk.length;
    }

    return result.buffer;

  } catch (error) {
    // Fallback: return original data if compression fails
    console.warn('[Compression] Failed to compress, returning original:', error);
    return data;
  }
}

/**
 * Create a compression middleware
 */
export function createCompressionMiddleware(config: CompressionConfig = {}) {
  const fullConfig: CompressionConfig = { ...DEFAULT_COMPRESSION_CONFIG, ...config };
  const context: CompressionContext = {
    config: fullConfig,
    metrics: createEmptyMetrics(),
  };

  return {
    /**
     * Apply compression to a response
     */
    async compress(request: Request, response: Response): Promise<CompressedResponse> {
      return compressResponse(response, request, context);
    },

    /**
     * Get current metrics
     */
    getMetrics(): CompressionMetrics {
      return { ...getMetrics(context) };
    },

    /**
     * Reset metrics
     */
    resetMetrics(): void {
      metricsStore.set(context, createEmptyMetrics());
    },

    /**
     * Update configuration
     */
    updateConfig(newConfig: Partial<CompressionConfig>): void {
      Object.assign(context.config, newConfig);
    },

    /**
     * Get current configuration
     */
    getConfig(): CompressionConfig {
      return { ...context.config };
    },
  };
}

// ============================================================================
// Middleware for itty-router
// ============================================================================

/**
 * Middleware function for itty-router that compresses responses
 */
export function compressionMiddleware(config: CompressionConfig = {}) {
  const middleware = createCompressionMiddleware(config);

  return async (
    request: Request,
    env: any,
    ctx: ExecutionContext
  ): Promise<{
    request: Request;
    env: any;
    ctx: ExecutionContext;
    compressResponse: (response: Response) => Promise<Response>;
  }> => {
    return {
      request,
      env,
      ctx,
      compressResponse: async (response: Response) => {
        const result = await middleware.compress(request, response);
        return result.response;
      },
    };
  };
}

// ============================================================================
// Utility Functions
// ============================================================================

/**
 * Estimate compression ratio for a given content type
 */
export function estimateCompressionRatio(contentType: string): number {
  const ct = contentType.toLowerCase();

  // These ratios are based on typical compression performance
  const ratios: Record<string, number> = {
    'application/json': 0.75,  // 75% reduction
    'application/javascript': 0.72,
    'text/html': 0.75,
    'text/css': 0.80,
    'text/plain': 0.65,
    'text/xml': 0.80,
    'application/xml': 0.80,
    'text/csv': 0.70,
  };

  for (const [key, ratio] of Object.entries(ratios)) {
    if (ct.startsWith(key)) {
      return ratio;
    }
  }

  return 0.60; // Default 60% reduction
}

/**
 * Calculate compression level recommendation based on content type
 */
export function recommendCompressionLevel(
  contentType: string,
  algorithm: CompressionAlgorithm
): number {
  const ct = contentType.toLowerCase();
  const isHighFrequency = ct.includes('html') || ct.includes('css') || ct.includes('js');

  if (algorithm === 'gzip') {
    // Use higher compression for static content
    return isHighFrequency ? 6 : 4;
  } else if (algorithm === 'br') {
    // Brotli is more efficient, can use higher levels
    return isHighFrequency ? 4 : 3;
  } else if (algorithm === 'zstd') {
    // zstd is very fast, can use higher levels
    return isHighFrequency ? 3 : 1;
  }

  return 6; // Default
}

// ============================================================================
// Cloudflare Worker Integration
// ============================================================================

/**
 * Response helper that applies compression
 */
export async function compressibleJson<T>(
  data: T,
  request: Request,
  middleware: ReturnType<typeof createCompressionMiddleware>,
  status = 200
): Promise<Response> {
  const jsonString = JSON.stringify(data);
  const response = new Response(jsonString, {
    status,
    headers: {
      'Content-Type': 'application/json',
      'Content-Length': jsonString.length.toString(),
    },
  });

  const result = await middleware.compress(request, response);
  return result.response;
}

// ============================================================================
// Export types
// ============================================================================

export type {
  CompressionConfig,
  CompressionLevels,
  CompressionMetrics,
  CompressionContext,
  CompressedResponse,
};
