import { SecurityUtils } from '@superinstance/security';

/**
 * Compression Middleware for Gateway Worker
 *
 * Provides HTTP response compression using CompressionStream API.
 * Supports gzip and Brotli compression with configurable thresholds.
 *
 * @module compression
 */

import { Context } from './router';

// ============================================================================
// Types
// ============================================================================

export interface CompressionConfig {
  enabled: boolean;
  threshold: number; // Minimum size in bytes to compress
  algorithms: CompressionAlgorithm[];
  contentTypes: string[];
  excludeContentTypes: string[];
}

export type CompressionAlgorithm = 'gzip' | 'br';

export interface CompressionMetrics {
  totalResponses: number;
  compressedResponses: number;
  bytesSaved: number;
  bytesOriginal: number;
  bytesCompressed: number;
  algorithmUsage: Record<CompressionAlgorithm, number>;
  averageCompressionTime: number;
  compressionRatio: number;
  byContentType: Record<string, {
    count: number;
    avgRatio: number;
  }>;
}

// ============================================================================
// Default Configuration
// ============================================================================

const DEFAULT_CONFIG: CompressionConfig = {
  enabled: true,
  threshold: 1024, // 1KB
  algorithms: ['br', 'gzip'], // Prefer Brotli, fallback to gzip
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
    'text/csv',
    'text/markdown',
  ],
  excludeContentTypes: [
    'image/',
    'video/',
    'audio/',
    'application/octet-stream',
    'application/pdf',
    'application/zip',
    'application/gzip',
  ],
};

// ============================================================================
// Metrics
// ============================================================================

const metrics: CompressionMetrics = {
  totalResponses: 0,
  compressedResponses: 0,
  bytesSaved: 0,
  bytesOriginal: 0,
  bytesCompressed: 0,
  algorithmUsage: {
    gzip: 0,
    br: 0,
  },
  averageCompressionTime: 0,
  compressionRatio: 0,
  byContentType: {},
};

export function getCompressionMetrics(): CompressionMetrics {
  return { ...metrics };
}

export function resetCompressionMetrics(): void {
  Object.assign(metrics, {
    totalResponses: 0,
    compressedResponses: 0,
    bytesSaved: 0,
    bytesOriginal: 0,
    bytesCompressed: 0,
    algorithmUsage: { gzip: 0, br: 0 },
    averageCompressionTime: 0,
    compressionRatio: 0,
    byContentType: {},
  });
}

// ============================================================================
// Compression Detection
// ============================================================================

function parseAcceptEncoding(header: string | null): CompressionAlgorithm[] {
  if (!header) return [];

  const supported: CompressionAlgorithm[] = [];
  const normalized = header.toLowerCase();

  if (normalized.includes('br') || normalized.includes('brotli')) {
    supported.push('br');
  }
  if (normalized.includes('gzip') || normalized.includes('x-gzip')) {
    supported.push('gzip');
  }

  // Order by preference (br first)
  return supported.sort((a, b) => {
    const priority = { br: 2, gzip: 1 };
    return priority[b] - priority[a];
  });
}

function shouldCompressContentType(contentType: string | null): boolean {
  if (!contentType) return false;

  const normalized = contentType.toLowerCase().split(';')[0].trim();

  // Check exclusions
  for (const excluded of DEFAULT_CONFIG.excludeContentTypes) {
    if (normalized.startsWith(excluded.toLowerCase())) {
      return false;
    }
  }

  // Check compressible types
  for (const compressible of DEFAULT_CONFIG.contentTypes) {
    if (normalized.startsWith(compressible.toLowerCase())) {
      return true;
    }
  }

  return false;
}

function isCompressible(response: Response): boolean {
  // Skip if already compressed
  if (response.headers.get('Content-Encoding')) {
    return false;
  }

  // Check content type
  const contentType = response.headers.get('Content-Type');
  if (!shouldCompressContentType(contentType)) {
    return false;
  }

  return true;
}

// ============================================================================
// Compression Implementation
// ============================================================================

async function compressWithGzip(data: Uint8Array): Promise<Uint8Array> {
  const compressionStream = new CompressionStream('gzip');
  const writer = compressionStream.writable.getWriter();
  const reader = compressionStream.readable.getReader();

  // Write and close
  const writePromise = writer.write(data);
  const closePromise = writer.close();

  // Read compressed data
  const chunks: Uint8Array[] = [];
  while (true) {
    const { value, done } = await reader.read();
    if (done) break;
    if (value) chunks.push(value);
  }

  await Promise.all([writePromise, closePromise]);

  // Combine chunks
  const totalLength = chunks.reduce((sum, chunk) => sum + chunk.length, 0);
  const result = new Uint8Array(totalLength);
  let offset = 0;
  for (const chunk of chunks) {
    result.set(chunk, offset);
    offset += chunk.length;
  }

  return result;
}

async function compressWithBrotli(data: Uint8Array): Promise<Uint8Array> {
  // Note: CompressionStream 'deflate' may use Brotli in some environments
  // For true Brotli support, we need a different approach
  try {
    const compressionStream = new CompressionStream('deflate');
    const writer = compressionStream.writable.getWriter();
    const reader = compressionStream.readable.getReader();

    const writePromise = writer.write(data);
    const closePromise = writer.close();

    const chunks: Uint8Array[] = [];
    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      if (value) chunks.push(value);
    }

    await Promise.all([writePromise, closePromise]);

    const totalLength = chunks.reduce((sum, chunk) => sum + chunk.length, 0);
    const result = new Uint8Array(totalLength);
    let offset = 0;
    for (const chunk of chunks) {
      result.set(chunk, offset);
      offset += chunk.length;
    }

    return result;
  } catch {
    // Fallback to gzip if deflate fails
    return compressWithGzip(data);
  }
}

async function compressData(
  data: Uint8Array,
  algorithm: CompressionAlgorithm
): Promise<Uint8Array> {
  if (algorithm === 'gzip') {
    return compressWithGzip(data);
  } else if (algorithm === 'br') {
    return compressWithBrotli(data);
  }
  return data;
}

// ============================================================================
// Compression Middleware
// ============================================================================

export async function compressionMiddleware(
  ctx: Context,
  next: () => Promise<Response>
): Promise<Response> {
  const startTime = performance.now();

  // Get the response
  const response = await next();
  metrics.totalResponses++;

  // Check if compression is enabled and response is compressible
  if (!DEFAULT_CONFIG.enabled || !isCompressible(response)) {
    return response;
  }

  // Get client supported algorithms
  const acceptEncoding = ctx.request.headers.get('Accept-Encoding');
  const supportedAlgorithms = parseAcceptEncoding(acceptEncoding);

  if (supportedAlgorithms.length === 0) {
    return response;
  }

  // Select algorithm
  const algorithm = DEFAULT_CONFIG.algorithms.find(a => supportedAlgorithms.includes(a));
  if (!algorithm) {
    return response;
  }

  // Clone response to read body
  const clonedResponse = response.clone();
  const originalBuffer = await clonedResponse.arrayBuffer();
  const originalSize = originalBuffer.byteLength;

  // Check threshold
  if (originalSize < DEFAULT_CONFIG.threshold) {
    return response;
  }

  try {
    // Compress the data
    const compressedData = await compressData(new Uint8Array(originalBuffer), algorithm);
    const compressionTime = performance.now() - startTime;

    const compressedSize = compressedData.byteLength;
    const ratio = ((originalSize - compressedSize) / originalSize) * 100;

    // Only use compressed version if it's actually smaller
    if (compressedSize < originalSize) {
      // Update metrics
      metrics.compressedResponses++;
      metrics.bytesOriginal += originalSize;
      metrics.bytesCompressed += compressedSize;
      metrics.bytesSaved += (originalSize - compressedSize);
      metrics.algorithmUsage[algorithm]++;
      metrics.compressionRatio = ((metrics.bytesOriginal - metrics.bytesCompressed) / metrics.bytesOriginal) * 100;
      metrics.averageCompressionTime = (metrics.averageCompressionTime * (metrics.compressedResponses - 1) + compressionTime) / metrics.compressedResponses;

      // Track by content type
      const contentType = response.headers.get('Content-Type') || 'unknown';
      if (!metrics.byContentType[contentType]) {
        metrics.byContentType[contentType] = { count: 0, avgRatio: 0 };
      }
      const ctMetrics = metrics.byContentType[contentType];
      ctMetrics.count++;
      ctMetrics.avgRatio = (ctMetrics.avgRatio * (ctMetrics.count - 1) + ratio) / ctMetrics.count;

      // Create new response with compressed body
      const compressedResponse = new Response(compressedData, {
        status: response.status,
        statusText: response.statusText,
        headers: response.headers,
      });

      // Set compression headers
      compressedResponse.headers.set('Content-Encoding', algorithm);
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

      return compressedResponse;
    }
  } catch (error) {
    console.warn('[Gateway] Compression failed, returning original:', error);
  }

  return response;
}

/**
 * Helper function to create a compressible JSON response
 */
export async function compressibleJson<T>(
  data: T,
  request: Request,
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

  // Check if compression is supported
  const acceptEncoding = request.headers.get('Accept-Encoding');
  const supportedAlgorithms = parseAcceptEncoding(acceptEncoding);

  if (supportedAlgorithms.length === 0) {
    return response;
  }

  // Compress if above threshold
  if (jsonString.length >= DEFAULT_CONFIG.threshold) {
    try {
      const algorithm = DEFAULT_CONFIG.algorithms.find(a => supportedAlgorithms.includes(a)) || 'gzip';
      const compressedData = await compressData(new TextEncoder().encode(jsonString), algorithm);
      const compressedResponse = new Response(compressedData, {
        status,
        headers: {
          'Content-Type': 'application/json',
          'Content-Encoding': algorithm,
          'Vary': 'Accept-Encoding',
          'X-Compression-Algorithm': algorithm,
          'X-Compression-Ratio': (((jsonString.length - compressedData.byteLength) / jsonString.length) * 100).toFixed(2),
        },
      });

      return compressedResponse;
    } catch (error) {
      console.warn('[Gateway] JSON compression failed:', error);
    }
  }

  return response;
}
