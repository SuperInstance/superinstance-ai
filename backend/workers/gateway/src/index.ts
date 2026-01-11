/**
 * SuperInstance.AI API Gateway
 *
 * Single entry point for all SuperInstance backend services
 * Handles routing, authentication, rate limiting, CORS, logging, and metrics
 */

import { Router } from 'itty-router';
import type { Env } from './types';

// Import middleware
import { authMiddleware } from './auth';
import { rateLimitMiddleware, skipRateLimitForServices } from './rate-limit';
import { corsMiddleware, getCORSOptions } from './cors';
import { loggingMiddleware } from './logging';
import { metricsMiddleware, metricsHandler } from './metrics';
import { healthHandler, readinessHandler, livenessHandler } from './health';
import { cacheMiddleware, cachePurgeHandler } from './cache';
import { compressionMiddleware, getCompressionMetrics } from './compression';
import { handleCacheInfo } from './cache-purge-api';

// Import router
import { routeRequest, notFoundHandler, type Context } from './router';

/**
 * Create gateway router
 */
function createGatewayRouter() {
  const router = Router();

  // Cache management endpoints (admin only)
  router.post('/admin/cache/purge', async (request) => {
    const req = request as unknown as Request;
    const ctx: Context = {
      request: req,
      url: new URL(request.url),
      env: (request as any).env
    };
    return cachePurgeHandler(ctx);
  });

  router.get('/admin/cache/stats', async (request) => {
    const req = request as unknown as Request;
    const ctx: Context = {
      request: req,
      url: new URL(request.url),
      env: (request as any).env
    };
    // Simple stats endpoint - in production would query KV for actual stats
    return new Response(JSON.stringify({
      status: 'ok',
      message: 'Cache stats endpoint',
      note: 'Implement KV-based cache metrics collection'
    }, null, 2), {
      status: 200,
      headers: { 'Content-Type': 'application/json' }
    });
  });

  router.get('/admin/cache/info', async () => {
    return handleCacheInfo();
  });

  // Health check endpoints (no auth required)
  router.get('/health', async (request) => {
    const ctx: Context = {
      request: request as unknown as Request,
      url: new URL(request.url),
      env: (request as any).env,
      metrics: {
        recordRequest: () => {},
        recordRequestDuration: () => {},
        recordRateLimitHit: () => {},
        recordAuthFailure: () => {},
        recordError: () => {},
        recordWorkerHealth: () => {}
      }
    };
    return healthHandler(ctx);
  });

  router.get('/health/ready', async (request) => {
    const ctx: Context = {
      request: request as unknown as Request,
      url: new URL(request.url),
      env: (request as any).env
    };
    return readinessHandler(ctx);
  });

  router.get('/health/live', livenessHandler);

  // Metrics endpoint (no auth required)
  router.get('/metrics', async (request) => {
    const ctx: Context = {
      request: request as unknown as Request,
      url: new URL(request.url),
      env: (request as any).env
    };
    return metricsHandler(ctx);
  });

  // Compression metrics endpoint (no auth required)
  router.get('/metrics/compression', async () => {
    const compressionMetrics = getCompressionMetrics();
    return new Response(JSON.stringify(compressionMetrics, null, 2), {
      status: 200,
      headers: {
        'Content-Type': 'application/json',
        'Cache-Control': 'no-cache'
      }
    });
  });

  // API routes with middleware chain
  router.all('/api/*', async (request) => {
    const req = request as unknown as Request;
    const ctx: Context = {
      request: req,
      url: new URL(request.url),
      env: (request as any).env
    };

    try {
      // Middleware chain
      let response: Response;

      // 1. CORS
      const corsOptions = getCORSOptions(ctx.url.pathname);
      response = await corsMiddleware(ctx, async () => {
        // 2. Logging
        return loggingMiddleware(ctx, async () => {
          // 3. Metrics
          return metricsMiddleware(ctx, async () => {
            // 4. Authentication
            return authMiddleware(ctx, async () => {
              // 5. Rate limiting (skip for service accounts)
              if (skipRateLimitForServices(ctx)) {
                // 6. Compression (applied after response is generated)
                return compressionMiddleware(ctx, () => routeRequest(ctx));
              }
              return compressionMiddleware(ctx, () => rateLimitMiddleware(ctx, () => routeRequest(ctx)));
            });
          });
        });
      }, corsOptions);

      return response;
    } catch (error) {
      console.error('Gateway error:', error);

      return new Response(
        JSON.stringify({
          error: 'Internal Server Error',
          message: error instanceof Error ? error.message : 'Unknown error'
        }),
        {
          status: 500,
          headers: {
            'Content-Type': 'application/json',
            'X-Request-ID': ctx.requestId || 'unknown'
          }
        }
      );
    }
  });

  // 404 handler
  router.all('*', notFoundHandler);

  return router;
}

/**
 * Cloudflare Worker fetch handler
 */
export default {
  async fetch(
    request: Request,
    env: Env,
    ctx: ExecutionContext
  ): Promise<Response> {
    // Attach environment to request
    const requestWithEnv = new Request(request, {
      ...Object.fromEntries(request.headers.entries())
    });
    (requestWithEnv as any).env = env;

    // Handle request
    const router = createGatewayRouter();
    return router.handle(requestWithEnv);
  }
};

/**
 * Type definitions
 */
export interface Env {
  // KV Namespaces
  RATE_LIMIT_KV: KVNamespace;

  // Environment variables
  ENVIRONMENT: string;
  JWT_SECRET: string;
  DEFAULT_RATE_LIMIT: string;
  RATE_LIMIT_WINDOW: string;

  // Worker URLs
  WORKER_SESSION_URL: string;
  WORKER_MEMORY_URL: string;
  WORKER_ESCALATION_URL: string;
  WORKER_TRAINING_URL: string;
  WORKER_GODOT_URL: string;
  WORKER_ASSET_3D_URL: string;
  WORKER_ASSET_AUDIO_URL: string;
  WORKER_ASSET_2D_URL: string;
  WORKER_BAZAAR_URL: string;
  WORKER_GAMIFICATION_URL: string;
  WORKER_GODOT_GEN_URL: string;
  WORKER_MCP_URL: string;
}
