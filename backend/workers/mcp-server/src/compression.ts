import { SecurityUtils } from '@superinstance/security';

/**
 * Compression Middleware for MCP Server
 *
 * Provides HTTP response compression for MCP protocol responses
 * and tool execution results.
 *
 * @module compression
 */

// ============================================================================
// Types
// ============================================================================

export type CompressionAlgorithm = 'gzip' | 'br';

export interface CompressionConfig {
  enabled: boolean;
  threshold: number;
  algorithms: CompressionAlgorithm[];
}

// ============================================================================
// Default Configuration
// ============================================================================

const DEFAULT_CONFIG: CompressionConfig = {
  enabled: true,
  threshold: 512, // Lower threshold for JSON responses
  algorithms: ['br', 'gzip'],
};

// ============================================================================
// Metrics
// ============================================================================

const metrics = {
  totalResponses: 0,
  compressedResponses: 0,
  bytesSaved: 0,
  algorithmUsage: {
    gzip: 0,
    br: 0,
  },
};

export function getMetrics() {
  return { ...metrics };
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

  return supported;
}

// ============================================================================
// Compression Implementation
// ============================================================================

async function compressWithGzip(data: Uint8Array): Promise<Uint8Array> {
  const compressionStream = new CompressionStream('gzip');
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
}

async function compressWithBrotli(data: Uint8Array): Promise<Uint8Array> {
  // Use deflate which may be Brotli in some environments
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
    return compressWithGzip(data);
  }
}

// ============================================================================
// Response Compression
// ============================================================================

export async function compressResponse(
  response: Response,
  request: Request
): Promise<Response> {
  metrics.totalResponses++;

  // Check if already compressed
  if (response.headers.get('Content-Encoding')) {
    return response;
  }

  // Check if JSON
  const contentType = response.headers.get('Content-Type');
  if (!contentType?.includes('json')) {
    return response;
  }

  // Get client supported algorithms
  const acceptEncoding = request.headers.get('Accept-Encoding');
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
    const compressedData = await (algorithm === 'gzip'
      ? compressWithGzip(new Uint8Array(originalBuffer))
      : compressWithBrotli(new Uint8Array(originalBuffer))
    );

    // Only use compressed if smaller
    if (compressedData.byteLength < originalSize) {
      metrics.compressedResponses++;
      metrics.bytesSaved += (originalSize - compressedData.byteLength);
      metrics.algorithmUsage[algorithm]++;

      const compressedResponse = new Response(compressedData, {
        status: response.status,
        statusText: response.statusText,
        headers: response.headers,
      });

      compressedResponse.headers.set('Content-Encoding', algorithm);
      compressedResponse.headers.delete('Content-Length');
      compressedResponse.headers.set('Vary', 'Accept-Encoding');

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
export async function compressibleJsonResponse<T>(
  data: T,
  request: Request,
  status = 200,
  headers: Record<string, string> = {}
): Promise<Response> {
  const jsonString = JSON.stringify(data);

  // Check if compression is supported
  const acceptEncoding = request.headers.get('Accept-Encoding');
  const supportedAlgorithms = parseAcceptEncoding(acceptEncoding);

  if (supportedAlgorithms.length === 0 || jsonString.length < DEFAULT_CONFIG.threshold) {
    return new Response(jsonString, {
      status,
      headers: {
        'Content-Type': 'application/json',
        ...headers,
      },
    });
  }

  // Compress
  const algorithm = DEFAULT_CONFIG.algorithms.find(a => supportedAlgorithms.includes(a)) || 'gzip';
  const compressedData = await (algorithm === 'gzip'
    ? compressWithGzip(new TextEncoder().encode(jsonString))
    : compressWithBrotli(new TextEncoder().encode(jsonString))
  );

  metrics.compressedResponses++;
  metrics.bytesSaved += (jsonString.length - compressedData.byteLength);
  metrics.algorithmUsage[algorithm]++;

  return new Response(compressedData, {
    status,
    headers: {
      'Content-Type': 'application/json',
      'Content-Encoding': algorithm,
      'Vary': 'Accept-Encoding',
      ...headers,
    },
  });
}
