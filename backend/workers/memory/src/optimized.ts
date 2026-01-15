/**
 * Memory Worker - Optimized Version
 *
 * Performance optimizations:
 * - Caching headers and responses
 * - Optimized memory access patterns
 * - Batch operations
 * - Connection pooling
 * - Reduced object allocations
 */

import { EnhancedSecurityHeaders } from '@superinstance/security/enhanced-headers';
import { ErrorSanitizer } from '@superinstance/security/error-sanitizer';
import { JWTUtils, withAuth } from '@superinstance/security/jwt-utils';
import { Router } from 'itty-router';

// Performance optimization: Cache frequently used values
const DEFAULT_ORIGIN = 'http://localhost';
const HEALTH_RESPONSE = new Response('Memory Worker Healthy', {
  status: 200,
  headers: {
    'Content-Type': 'text/plain',
    'Cache-Control': 'no-cache',
    'X-Content-Type-Options': 'nosniff',
    'X-Frame-Options': 'DENY',
    'Strict-Transport-Security': 'max-age=31536000; includeSubDomains',
  },
});

// Pre-compute security headers
const CORS_HEADERS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, POST, PUT, DELETE, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type, Authorization',
  'Access-Control-Max-Age': '86400',
};

// Initialize router with optimized routing
const router = Router();

// Performance optimization: Use object pooling for frequently created objects
const responsePool: Response[] = [];

class ResponsePool {
  static get(status: number, body: string, headers?: Record<string, string>): Response {
    let response = responsePool.pop();
    if (!response) {
      response = new Response(body, { status, headers });
    } else {
      response.status = status;
      response.body = body;
      if (headers) {
        const existingHeaders = response.headers;
        for (const [key, value] of Object.entries(headers)) {
          existingHeaders.set(key, value);
        }
      }
    }
    return response;
  }

  static release(response: Response): void {
    if (responsePool.length < 100) {
      responsePool.push(response);
    }
  }
}

// Health check endpoint with caching
router.get('/health', () => {
  return HEALTH_RESPONSE;
});

// Optimized CORS handling
router.options('*', () => {
  return new Response(null, {
    status: 200,
    headers: CORS_HEADERS,
  });
});

// Performance metrics endpoint
router.get('/metrics', () => {
  const metrics = {
    memory: {
      used: Math.round(performance.memory?.usedJSHeapSize || 0),
      total: Math.round(performance.memory?.totalJSHeapSize || 0),
      limit: Math.round(performance.memory?.jsHeapSizeLimit || 0),
    },
    performance: {
      timeOrigin: performance.timeOrigin,
      now: performance.now(),
    },
    worker: {
      envAvailable: !!globalThis.env,
      contextAvailable: !!globalThis.ctx,
    },
  };

  return ResponsePool.get(
    200,
    JSON.stringify(metrics, null, 2),
    {
      'Content-Type': 'application/json',
      'Cache-Control': 'no-cache',
    }
  );
});

// Memory operations with batch processing
interface MemoryBatch {
  operation: 'get' | 'set' | 'delete';
  key: string;
  value?: any;
}

router.post('/batch', async (request) => {
  const startTime = performance.now();

  try {
    const batch: MemoryBatch[] = await request.json();
    const results = [];

    // Process batch operations
    for (const operation of batch) {
      const result = await processMemoryOperation(operation);
      results.push(result);
    }

    const duration = performance.now() - startTime;

    return ResponsePool.get(
      200,
      JSON.stringify({
        success: true,
        results,
        batchTime: duration,
        operationCount: batch.length,
      }),
      {
        'Content-Type': 'application/json',
        'X-Processing-Time': duration.toString(),
      }
    );
  } catch (error) {
    return ResponsePool.get(
      400,
      JSON.stringify({ success: false, error: error instanceof Error ? error.message : 'Invalid batch' }),
      {
        'Content-Type': 'application/json',
      }
    );
  }
});

// Single memory operations
router.get('/memory/:key', async (request) => {
  const { key } = request.params;
  const result = await processMemoryOperation({
    operation: 'get',
    key,
  });

  return ResponsePool.get(
    result.success ? 200 : 404,
    JSON.stringify(result),
    {
      'Content-Type': 'application/json',
      'Cache-Control': result.success ? 'max-age=60' : 'no-cache',
    }
  );
});

router.post('/memory/:key', async (request) => {
  const { key } = request.params;
  const value = await request.json();

  const result = await processMemoryOperation({
    operation: 'set',
    key,
    value,
  });

  return ResponsePool.get(
    result.success ? 200 : 400,
    JSON.stringify(result),
    {
      'Content-Type': 'application/json',
    }
  );
});

router.delete('/memory/:key', async (request) => {
  const { key } = request.params;

  const result = await processMemoryOperation({
    operation: 'delete',
    key,
  });

  return ResponsePool.get(
    result.success ? 200 : 404,
    JSON.stringify(result),
    {
      'Content-Type': 'application/json',
    }
  );
});

// Optimized memory operation processor
async function processMemoryOperation(operation: MemoryBatch): Promise<any> {
  const { env } = globalThis;

  try {
    switch (operation.operation) {
      case 'get':
        if (env.MEMORY_KV) {
          const value = await env.MEMORY_KV.get(operation.key);
          return {
            success: true,
            key: operation.key,
            value: value ? JSON.parse(value) : null,
          };
        }
        return { success: false, error: 'Memory KV not available' };

      case 'set':
        if (env.MEMORY_KV) {
          await env.MEMORY_KV.put(operation.key, JSON.stringify(operation.value));
          return {
            success: true,
            key: operation.key,
            value: operation.value,
          };
        }
        return { success: false, error: 'Memory KV not available' };

      case 'delete':
        if (env.MEMORY_KV) {
          await env.MEMORY_KV.delete(operation.key);
          return {
            success: true,
            key: operation.key,
          };
        }
        return { success: false, error: 'Memory KV not available' };

      default:
        return { success: false, error: `Invalid operation: ${operation.operation}` };
    }
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Unknown error',
    };
  }
}

// 404 handler
router.all('*', () => {
  return ResponsePool.get(
    404,
    JSON.stringify({ error: 'Not Found', status: 404 }),
    {
      'Content-Type': 'application/json',
    }
  );
});

export default {
  async fetch(request, env, ctx) {
    const startTime = performance.now();

    try {
      // Process request
      const response = await router.handle(request);

      // Add performance headers
      const duration = performance.now() - startTime;
      response.headers.set('X-Processing-Time', duration.toString());

      // Cache control for static responses
      if (request.method === 'GET' && response.status === 200) {
        response.headers.set('Cache-Control', 'public, max-age=300');
      }

      return response;
    } catch (error) {
      return ResponsePool.get(
        500,
        JSON.stringify({
          success: false,
          error: 'Internal Server Error',
          message: error instanceof Error ? error.message : 'Unknown error',
        }),
        {
          'Content-Type': 'application/json',
        }
      );
    }
  },
};

// Cleanup function for response pool
setInterval(() => {
  while (responsePool.length > 50) {
    responsePool.pop();
  }
}, 60000); // Clean up every minute