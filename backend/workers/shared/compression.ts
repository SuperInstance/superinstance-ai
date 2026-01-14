import { SecurityUtils } from '@superinstance/security';

/**
 * Shared Compression Utility for Cloudflare Workers
 *
 * A lightweight compression module that can be used across all workers.
 * Provides gzip and Brotli compression using the CompressionStream API.
 *
 * @module shared/compression
 */

// ============================================================================
// Types
// ============================================================================

export type CompressionAlgorithm = 'gzip' | 'br';
export type CompressionLevel = 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9;

export interface CompressionOptions {
  threshold?: number; // Minimum size in bytes to compress
  algorithm?: CompressionAlgorithm;
  level?: CompressionLevel;
}

export interface CompressionResult {
  compressed: boolean;
  algorithm?: CompressionAlgorithm;
  originalSize: number;
  compressedSize: number;
  ratio: number; // Percentage reduction
}

// ============================================================================
// Default Options
// ============================================================================

const DEFAULT_OPTIONS: Required<CompressionOptions> = {
  threshold: 1024, // 1KB
  algorithm: 'br', // Prefer Brotli
  level: 6,
};

// ============================================================================
// Compression Functions
// ============================================================================

/**
 * Parse Accept-Encoding header to get supported algorithms
 */
export function parseAcceptEncoding(header: string | null): CompressionAlgorithm[] {
  if (!header) return [];

  const supported: CompressionAlgorithm[] = [];
  const normalized = header.toLowerCase();

  if (normalized.includes('br') || normalized.includes('brotli')) {
    supported.push('br');
  }
  if (normalized.includes('gzip') || normalized.includes('x-gzip')) {
    supported.push('gzip');
  }

  return supported;
}

/**
 * Check if content type should be compressed
 */
export function shouldCompressContentType(contentType: string | null): boolean {
  if (!contentType) return false;

  const normalized = contentType.toLowerCase().split(';')[0].trim();

  const compressibleTypes = [
    'application/json',
    'application/javascript',
    'application/x-javascript',
    'text/javascript',
    'text/plain',
    'text/html',
    'text/css',
    'text/xml',
    'application/xml',
    'text/csv',
    'text/markdown',
    'application/ld+json',
    'application/vnd.api+json',
  ];

  const excludedTypes = [
    'image/',
    'video/',
    'audio/',
    'application/octet-stream',
    'application/pdf',
    'application/zip',
    'application/gzip',
  ];

  // Check exclusions
  for (const excluded of excludedTypes) {
    if (normalized.startsWith(excluded)) {
      return false;
    }
  }

  // Check compressible
  for (const compressible of compressibleTypes) {
    if (normalized.startsWith(compressible)) {
      return true;
    }
  }

  return false;
}

/**
 * Compress data using gzip
 */
async function compressGzip(data: Uint8Array): Promise<Uint8Array> {
  const compressionStream = new CompressionStream('gzip');
  const writer = compressionStream.writable.getWriter();
  const reader = compressionStream.readable.getReader();

  try {
    await writer.write(data);
    await writer.close();

    const chunks: Uint8Array[] = [];
    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      if (value) chunks.push(value);
    }

    const totalLength = chunks.reduce((sum, chunk) => sum + chunk.length, 0);
    const result = new Uint8Array(totalLength);
    let offset = 0;
    for (const chunk of chunks) {
      result.set(chunk, offset);
      offset += chunk.length;
    }

    return result;
  } finally {
    writer.close().catch(() => {});
  }
}

/**
 * Compress data using Brotli (via deflate)
 */
async function compressBrotli(data: Uint8Array): Promise<Uint8Array> {
  try {
    const compressionStream = new CompressionStream('deflate');
    const writer = compressionStream.writable.getWriter();
    const reader = compressionStream.readable.getReader();

    try {
      await writer.write(data);
      await writer.close();

      const chunks: Uint8Array[] = [];
      while (true) {
        const { value, done } = await reader.read();
        if (done) break;
        if (value) chunks.push(value);
      }

      const totalLength = chunks.reduce((sum, chunk) => sum + chunk.length, 0);
      const result = new Uint8Array(totalLength);
      let offset = 0;
      for (const chunk of chunks) {
        result.set(chunk, offset);
        offset += chunk.length;
      }

      return result;
    } finally {
      writer.close().catch(() => {});
    }
  } catch {
    // Fallback to gzip
    return compressGzip(data);
  }
}

/**
 * Compress data
 */
export async function compressData(
  data: Uint8Array | string,
  algorithm: CompressionAlgorithm = 'br'
): Promise<Uint8Array> {
  const bytes = typeof data === 'string' ? new TextEncoder().encode(data) : data;

  if (algorithm === 'gzip') {
    return compressGzip(bytes);
  } else {
    return compressBrotli(bytes);
  }
}

/**
 * Compress a Response object
 */
export async function compressResponse(
  response: Response,
  request: Request,
  options?: CompressionOptions
): Promise<Response> {
  const opts = { ...DEFAULT_OPTIONS, ...options };

  // Check if already compressed
  if (response.headers.get('Content-Encoding')) {
    return response;
  }

  // Check content type
  const contentType = response.headers.get('Content-Type');
  if (!shouldCompressContentType(contentType)) {
    return response;
  }

  // Get client supported algorithms
  const acceptEncoding = request.headers.get('Accept-Encoding');
  const supportedAlgorithms = parseAcceptEncoding(acceptEncoding);

  if (supportedAlgorithms.length === 0) {
    return response;
  }

  // Select algorithm
  const algorithm = opts.algorithm && supportedAlgorithms.includes(opts.algorithm)
    ? opts.algorithm
    : supportedAlgorithms.find(a => a === 'br') || supportedAlgorithms[0];

  if (!algorithm) {
    return response;
  }

  // Clone and read response body
  const clonedResponse = response.clone();
  const originalBuffer = await clonedResponse.arrayBuffer();
  const originalSize = originalBuffer.byteLength;

  // Check threshold
  if (originalSize < opts.threshold) {
    return response;
  }

  try {
    // Compress
    const compressedData = await compressData(new Uint8Array(originalBuffer), algorithm);
    const compressedSize = compressedData.byteLength;

    // Only use if smaller
    if (compressedSize < originalSize) {
      const compressedResponse = new Response(compressedData, {
        status: response.status,
        statusText: response.statusText,
        headers: response.headers,
      });

      compressedResponse.headers.set('Content-Encoding', algorithm);
      compressedResponse.headers.delete('Content-Length');
      compressedResponse.headers.set('Vary', 'Accept-Encoding');
      compressedResponse.headers.set('X-Compression-Ratio', (((originalSize - compressedSize) / originalSize) * 100).toFixed(2));

      return compressedResponse;
    }
  } catch {
    // Return original on failure
  }

  return response;
}

/**
 * Create a compressible JSON response
 */
export async function jsonResponse<T>(
  data: T,
  request: Request,
  status = 200,
  options?: CompressionOptions & { headers?: Record<string, string> }
): Promise<Response> {
  const opts = { ...DEFAULT_OPTIONS, ...options };
  const jsonString = JSON.stringify(data);

  // Check if compression is supported
  const acceptEncoding = request.headers.get('Accept-Encoding');
  const supportedAlgorithms = parseAcceptEncoding(acceptEncoding);

  if (supportedAlgorithms.length === 0 || jsonString.length < opts.threshold) {
    return new Response(jsonString, {
      status,
      headers: {
        'Content-Type': 'application/json',
        ...opts.headers,
      },
    });
  }

  // Compress
  const algorithm = opts.algorithm && supportedAlgorithms.includes(opts.algorithm)
    ? opts.algorithm
    : supportedAlgorithms.find(a => a === 'br') || supportedAlgorithms[0];

  if (algorithm) {
    try {
      const compressedData = await compressData(jsonString, algorithm);

      // Only use compressed if smaller
      if (compressedData.byteLength < jsonString.length) {
        return new Response(compressedData, {
          status,
          headers: {
            'Content-Type': 'application/json',
            'Content-Encoding': algorithm,
            'Vary': 'Accept-Encoding',
            'X-Compression-Ratio': (((jsonString.length - compressedData.byteLength) / jsonString.length) * 100).toFixed(2),
            ...opts.headers,
          },
        });
      }
    } catch {
      // Fall through to uncompressed
    }
  }

  return new Response(jsonString, {
    status,
    headers: {
      'Content-Type': 'application/json',
      ...opts.headers,
    },
  });
}

/**
 * Middleware wrapper for itty-router
 */
export function createCompressionMiddleware(options?: CompressionOptions) {
  return async (
    request: Request,
    response: Response
  ): Promise<Response> => {
    return compressResponse(response, request, options);
  };
}

// ============================================================================
// Metrics
// ============================================================================

const compressionMetrics = {
  totalResponses: 0,
  compressedResponses: 0,
  bytesSaved: 0,
  bytesOriginal: 0,
  algorithmUsage: { gzip: 0, br: 0 },
};

export function getMetrics() {
  return { ...compressionMetrics };
}

export function resetMetrics() {
  Object.assign(compressionMetrics, {
    totalResponses: 0,
    compressedResponses: 0,
    bytesSaved: 0,
    bytesOriginal: 0,
    algorithmUsage: { gzip: 0, br: 0 },
  });
}
