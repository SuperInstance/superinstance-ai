# Compression Middleware for Cloudflare Workers

HTTP response compression middleware with support for gzip, Brotli, and zstd algorithms. Designed for Cloudflare Workers runtime.

## Features

- **Multiple Algorithms**: gzip, Brotli (br), and zstd support
- **Automatic Content-Type Detection**: Intelligently compresses only compressible content
- **Client Capability Detection**: Respects `Accept-Encoding` header
- **Configurable Thresholds**: Minimum size thresholds before compression
- **Metrics Collection**: Built-in compression ratio and performance metrics
- **Streaming Support**: Compatible with streaming responses
- **Type-Safe**: Full TypeScript support

## Installation

```bash
# In your worker directory
pnpm add ../compression-middleware
```

## Quick Start

```typescript
import { createCompressionMiddleware } from '@superinstance/compression-middleware';

// Create middleware instance
const compression = createCompressionMiddleware({
  threshold: 1024,        // Compress responses >= 1KB
  algorithms: ['br', 'gzip'],
  enableMetrics: true,
});

// Use in your fetch handler
export default {
  async fetch(request: Request, env: Env, ctx: ExecutionContext) {
    // Your request handling
    const data = { message: 'Hello, World!', data: new Array(1000).fill('test') };

    // Create JSON response with compression
    const response = Response.json(data);
    const compressed = await compression.compress(request, response);

    return compressed.response;
  },
};
```

## Configuration

```typescript
interface CompressionConfig {
  // Enable/disable compression (default: true)
  enabled?: boolean;

  // Minimum response size to compress in bytes (default: 1024)
  threshold?: number;

  // Algorithms to use in order of preference (default: ['br', 'gzip'])
  algorithms?: CompressionAlgorithm[];

  // Compression levels per algorithm (default: { gzip: 6, brotli: 4, zstd: 3 })
  levels?: CompressionLevels;

  // Content types to compress
  contentTypes?: string[];

  // Content types to explicitly exclude (images, videos, etc.)
  excludeContentTypes?: string[];

  // Always compress these regardless of threshold
  alwaysCompress?: string[];

  // Enable metrics collection (default: true)
  enableMetrics?: boolean;
}
```

## Algorithm Comparison

| Algorithm | Compression Ratio | Speed | Browser Support | Recommended For |
|-----------|------------------|-------|-----------------|----------------|
| **Brotli (br)** | Best (15-25% better than gzip) | Fast | All modern browsers | JSON, JS, CSS, HTML |
| **gzip** | Good (60-75% reduction) | Very Fast | Universal | Fallback for older clients |
| **zstd** | Very Good (接近 Brotli) | Very Fast | Limited | APIs with modern clients |

### Expected Compression Ratios

| Content Type | Expected Reduction |
|--------------|-------------------|
| JSON | 70-80% |
| JavaScript | 65-75% |
| HTML | 70-80% |
| CSS | 75-85% |
| Plain Text | 60-70% |

## CPU Trade-off Analysis

### Compression Level Impact

```
gzip (level 6):
  - Compression: ~2-5ms per MB
  - Decompression: ~1-2ms per MB
  - Use for: General purpose, good balance

Brotli (level 4):
  - Compression: ~5-10ms per MB (Cloudflare edge)
  - Decompression: ~2-4ms per MB
  - Use for: Static assets, API responses

zstd (level 3):
  - Compression: ~1-3ms per MB
  - Decompression: ~0.5-1ms per MB
  - Use for: Real-time data, streaming
```

### Recommendations by Use Case

| Use Case | Recommended Algorithm | Level |
|----------|----------------------|-------|
| API Responses (JSON) | Brotli | 4 |
| Static Assets (JS/CSS) | Brotli | 6-9 |
| Real-time Streaming | zstd | 1-3 |
| WebSocket Messages | gzip | 6 |
| Legacy Client Support | gzip | 4-6 |

## Integration with itty-router

```typescript
import { Router } from 'itty-router';
import { compressionMiddleware } from '@superinstance/compression-middleware';

const router = Router();
const compress = compressionMiddleware({ threshold: 512 });

router.get('/api/data', async (request, env, ctx) => {
  const data = await fetchData();
  return Response.json(data);
});

export default {
  async fetch(request, env, ctx) {
    const response = await router.handle(request, env, ctx);

    // Apply compression
    const compressed = await compress(request).then(c =>
      c.compressResponse(response)
    );

    return compressed;
  },
};
```

## Metrics

Access compression metrics to monitor performance:

```typescript
const compression = createCompressionMiddleware({ enableMetrics: true });

// After some requests...
const metrics = compression.getMetrics();
console.log({
  totalResponses: metrics.totalResponses,
  compressedResponses: metrics.compressedResponses,
  compressionRatio: metrics.compressionRatio, // percentage
  bytesSaved: metrics.bytesSaved,
  algorithmUsage: metrics.algorithmUsage,
  byContentType: metrics.byContentType,
});
```

## Compression Level Recommendations

### By Content Type

```typescript
const getRecommendedLevel = (contentType: string): CompressionLevels => {
  if (contentType.includes('json')) {
    return { gzip: 6, brotli: 4, zstd: 3 };
  }
  if (contentType.includes('javascript') || contentType.includes('css')) {
    return { gzip: 9, brotli: 9, zstd: 10 }; // Max compression for static assets
  }
  if (contentType.includes('html')) {
    return { gzip: 6, brotli: 5, zstd: 3 };
  }
  return { gzip: 4, brotli: 3, zstd: 1 }; // Faster for dynamic content
};
```

### By Request Pattern

```typescript
const getConfigByPattern = (request: Request): CompressionConfig => {
  const url = new URL(request.url);

  // High-traffic endpoints: Use lighter compression
  if (url.pathname.startsWith('/api/v1/stream')) {
    return { algorithms: ['gzip'], levels: { gzip: 4 }, threshold: 512 };
  }

  // Static assets: Max compression
  if (url.pathname.startsWith('/static/')) {
    return { algorithms: ['br', 'gzip'], levels: { brotli: 9, gzip: 9 } };
  }

  // API responses: Balanced
  return { algorithms: ['br', 'gzip'], threshold: 1024 };
};
```

## Excluding Content

Certain content should not be compressed:

```typescript
const config: CompressionConfig = {
  excludeContentTypes: [
    'image/',           // Already compressed
    'video/',           // Already compressed
    'audio/',           // Already compressed
    'application/pdf',  // Already compressed
    'application/zip',  // Archives
  ],
};
```

## License

MIT
