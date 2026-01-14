import { SecurityUtils } from '@superinstance/security';

/**
 * Request Router
 *
 * Route incoming requests to appropriate worker services
 * Enhanced with concurrency control, request prioritization, and cancellation.
 */

import { AuthContext } from './auth';
import {
  ConcurrencyLimiter,
  AbortControllerPool,
  allSettled,
  ConcurrencyMetrics,
  DEFAULT_CONCURRENCY_LIMITS,
} from '../../shared/src/concurrency';

// ============================================================================
// Concurrency Configuration
// ============================================================================

/**
 * Request priority levels
 */
export type RequestPriority = 'urgent' | 'high' | 'normal' | 'low';

/**
 * Priority to numeric value mapping
 */
const PRIORITY_VALUES: Record<RequestPriority, number> = {
  urgent: 100,
  high: 75,
  normal: 50,
  low: 25,
};

/**
 * Global concurrency metrics for the gateway
 */
const gatewayMetrics = new ConcurrencyMetrics();

/**
 * Concurrency limiters for different operation types
 */
const limiters = {
  default: new ConcurrencyLimiter(DEFAULT_CONCURRENCY_LIMITS.apiRequests),
  database: new ConcurrencyLimiter(DEFAULT_CONCURRENCY_LIMITS.database),
  gpu: new ConcurrencyLimiter(DEFAULT_CONCURRENCY_LIMITS.gpuOperations),
};

/**
 * AbortController pool for request cancellation
 */
const abortPool = new AbortControllerPool();

/**
 * Gateway context
 */
export interface Context {
  request: Request;
  url: URL;
  env: any;
  auth?: AuthContext;
  requestId?: string;
  metrics?: {
    recordRequest: (method: string, endpoint: string, status: number, userId?: string) => void;
    recordRequestDuration: (endpoint: string, duration: number, userId?: string) => void;
    recordRateLimitHit: (endpoint: string, userId?: string) => void;
    recordAuthFailure: (reason: string) => void;
    recordError: (type: string, endpoint: string) => void;
    recordWorkerHealth: (worker: string, healthy: boolean) => void;
  };
  /** Request priority for concurrent execution */
  priority?: RequestPriority;
  /** Custom abort signal for this request */
  abortSignal?: AbortSignal;
  /** Downstream requests to execute concurrently */
  downstream?: DownstreamRequest[];
}

/**
 * Downstream request for concurrent execution
 */
export interface DownstreamRequest {
  /** Worker URL or route pattern */
  worker: string;
  /** Request method */
  method?: string;
  /** Request body */
  body?: unknown;
  /** Headers to add */
  headers?: Record<string, string>;
  /** Timeout in ms */
  timeout?: number;
  /** Priority for this downstream request */
  priority?: RequestPriority;
}

/**
 * Route configuration
 */
export interface RouteConfig {
  pattern: string | RegExp;
  workerUrl: string;
  methods?: string[];
  timeout?: number;
  /** Concurrency limit for this route */
  concurrency?: number;
  /** Default priority for this route */
  priority?: RequestPriority;
}

/**
 * Route definitions
 */
const ROUTES: RouteConfig[] = [
  {
    pattern: '/api/session',
    workerUrl: 'WORKER_SESSION_URL',
    timeout: 30000,
    concurrency: 20,
    priority: 'high',
  },
  {
    pattern: '/api/memory',
    workerUrl: 'WORKER_MEMORY_URL',
    timeout: 30000,
    concurrency: 15,
    priority: 'normal',
  },
  {
    pattern: '/api/route',
    workerUrl: 'WORKER_ESCALATION_URL',
    timeout: 15000,
    concurrency: 25,
    priority: 'urgent',
  },
  {
    pattern: '/api/training',
    workerUrl: 'WORKER_TRAINING_URL',
    timeout: 60000,
    concurrency: 5,
    priority: 'low',
  },
  {
    pattern: '/api/godot',
    workerUrl: 'WORKER_GODOT_URL',
    timeout: 30000,
    concurrency: 10,
    priority: 'normal',
  },
  {
    pattern: '/api/assets/3d',
    workerUrl: 'WORKER_ASSET_3D_URL',
    timeout: 120000,
    concurrency: 3,
    priority: 'low',
  },
  {
    pattern: '/api/assets/audio',
    workerUrl: 'WORKER_ASSET_AUDIO_URL',
    timeout: 120000,
    concurrency: 3,
    priority: 'normal',
  },
  {
    pattern: '/api/assets/2d',
    workerUrl: 'WORKER_ASSET_2D_URL',
    timeout: 120000,
    concurrency: 5,
    priority: 'normal',
  },
  {
    pattern: '/api/bazaar',
    workerUrl: 'WORKER_BAZAAR_URL',
    timeout: 30000,
    concurrency: 10,
    priority: 'normal',
  },
  {
    pattern: '/api/gamification',
    workerUrl: 'WORKER_GAMIFICATION_URL',
    timeout: 20000,
    concurrency: 15,
    priority: 'normal',
  },
  {
    pattern: '/api/godot-gen',
    workerUrl: 'WORKER_GODOT_GEN_URL',
    timeout: 60000,
    concurrency: 5,
    priority: 'low',
  },
  {
    pattern: '/api/mcp',
    workerUrl: 'WORKER_MCP_URL',
    timeout: 30000,
    concurrency: 10,
    priority: 'high',
  },
];

/**
 * Match route for request
 */
export function matchRoute(pathname: string): RouteConfig | null {
  for (const route of ROUTES) {
    if (typeof route.pattern === 'string') {
      if (pathname.startsWith(route.pattern)) {
        return route;
      }
    } else if (route.pattern instanceof RegExp) {
      if (route.pattern.test(pathname)) {
        return route;
      }
    }
  }
  return null;
}

/**
 * Extract priority from request headers
 */
export function extractPriority(request: Request): RequestPriority {
  const priorityHeader = request.headers.get('X-Priority');
  if (priorityHeader) {
    const normalized = priorityHeader.toLowerCase();
    if (normalized === 'urgent' || normalized === 'high' || normalized === 'normal' || normalized === 'low') {
      return normalized as RequestPriority;
    }
  }
  return 'normal';
}

/**
 * Get concurrency limiter for route
 */
function getLimiterForRoute(route: RouteConfig): ConcurrencyLimiter {
  // Use custom concurrency from route config
  if (route.concurrency) {
    return new ConcurrencyLimiter(route.concurrency);
  }
  return limiters.default;
}

/**
 * Proxy request to worker service with concurrency control
 */
export async function proxyRequest(
  ctx: Context,
  workerUrl: string,
  timeout: number = 30000,
  route?: RouteConfig
): Promise<Response> {
  const requestId = ctx.requestId || crypto.randomUUID();
  const priority = ctx.priority || route?.priority || extractPriority(ctx.request);
  const priorityValue = PRIORITY_VALUES[priority];

  // Get appropriate limiter for this route
  const limiter = route ? getLimiterForRoute(route) : limiters.default;

  // Execute with concurrency control
  return limiter.add(async () => {
    // Create abort controller
    const controller = abortPool.create(requestId, timeout);

    // Chain with external abort signal if provided
    if (ctx.abortSignal) {
      ctx.abortSignal.addEventListener('abort', () => controller.abort());
    }

    gatewayMetrics.recordStart(requestId);

    try {
      // Build target URL
      const targetUrl = new URL(ctx.url.pathname + ctx.url.search, workerUrl);

      // Forward request with headers
      const headers = new Headers();

      // Copy original headers (except hop-by-hop)
      const hopByHop = [
        'connection', 'keep-alive', 'proxy-authenticate',
        'proxy-authorization', 'te', 'trailers', 'transfer-encoding'
      ];

      for (const [key, value] of ctx.request.headers.entries()) {
        if (!hopByHop.includes(key.toLowerCase())) {
          headers.set(key, value);
        }
      }

      // Add gateway-specific headers
      headers.set('X-Forwarded-By', 'SuperInstance-Gateway/1.0');
      headers.set('X-Request-ID', requestId);
      headers.set('X-Priority', priority);

      if (ctx.auth?.userId) {
        headers.set('X-User-ID', ctx.auth.userId);
      }

      if (ctx.auth?.sessionId) {
        headers.set('X-Session-ID', ctx.auth.sessionId);
      }

      // Forward request
      const response = await fetch(targetUrl.toString(), {
        method: ctx.request.method,
        headers,
        body: ctx.request.body,
        signal: controller.signal
      });

      gatewayMetrics.recordComplete(requestId, response.ok);
      abortPool.remove(requestId);

      // Forward response headers
      const responseHeaders = new Headers();
      for (const [key, value] of response.headers.entries()) {
        if (!hopByHop.includes(key.toLowerCase())) {
          responseHeaders.set(key, value);
        }
      }

      // Add concurrency metrics headers
      responseHeaders.set('X-Gateway-Metrics', JSON.stringify({
        active: gatewayMetrics.getSnapshot().activeRequests,
        queued: limiter.getQueueLength(),
        peak: gatewayMetrics.getSnapshot().peakConcurrency,
      }));

      return new Response(response.body, {
        status: response.status,
        statusText: response.statusText,
        headers: responseHeaders
      });
    } catch (error) {
      gatewayMetrics.recordComplete(requestId, false);
      abortPool.remove(requestId);

      // Handle timeout/abort
      if (error instanceof Error && (error.name === 'AbortError' || error.message.includes('abort'))) {
        return new Response(
          JSON.stringify({
            error: 'Gateway Timeout',
            message: 'Worker service did not respond in time or was aborted'
          }),
          {
            status: 504,
            headers: { 'Content-Type': 'application/json' }
          }
        );
      }

      // Handle other errors
      console.error('[Gateway] Proxy error:', error);

      return new Response(
        JSON.stringify({
          error: 'Bad Gateway',
          message: error instanceof Error ? error.message : 'Unknown error'
        }),
        {
          status: 502,
          headers: { 'Content-Type': 'application/json' }
        }
      );
    }
  }, priorityValue, controller => {
    // Register abort callback
    if (ctx.abortSignal) {
      ctx.abortSignal.addEventListener('abort', () => controller.abort());
    }
    return ctx.abortSignal;
  });
}

/**
 * Route request to appropriate worker
 */
export async function routeRequest(ctx: Context): Promise<Response> {
  const route = matchRoute(ctx.url.pathname);

  if (!route) {
    return new Response(
      JSON.stringify({
        error: 'Not Found',
        message: 'No route found for this request'
      }),
      {
        status: 404,
        headers: { 'Content-Type': 'application/json' }
      }
    );
  }

  // Get worker URL from environment
  const workerUrl = ctx.env[route.workerUrl];

  if (!workerUrl) {
    return new Response(
      JSON.stringify({
        error: 'Service Unavailable',
        message: `Worker service not configured: ${route.workerUrl}`
      }),
      {
        status: 503,
        headers: { 'Content-Type': 'application/json' }
      }
    );
  }

  // Check method if specified
  if (route.methods && !route.methods.includes(ctx.request.method)) {
    return new Response(
      JSON.stringify({
        error: 'Method Not Allowed',
        message: `Method ${ctx.request.method} not allowed for this endpoint`
      }),
      {
        status: 405,
        headers: {
          'Content-Type': 'application/json',
          'Allow': route.methods.join(', ')
        }
      }
    );
  }

  // Handle concurrent downstream requests if specified
  if (ctx.downstream && ctx.downstream.length > 0) {
    return await executeConcurrentDownstream(ctx, workerUrl, route);
  }

  // Proxy to worker
  return proxyRequest(ctx, workerUrl, route.timeout, route);
}

/**
 * Execute concurrent downstream requests with Promise.allSettled
 */
async function executeConcurrentDownstream(
  ctx: Context,
  primaryWorkerUrl: string,
  route: RouteConfig
): Promise<Response> {
  const downstreamRequests = ctx.downstream!;
  const requestId = ctx.requestId || crypto.randomUUID();

  // Include primary request in downstream execution
  const allRequests = [
    {
      worker: primaryWorkerUrl,
      method: ctx.request.method,
      body: ctx.request.body,
      priority: ctx.priority || route?.priority || extractPriority(ctx.request),
    },
    ...downstreamRequests,
  ];

  // Execute all requests concurrently with allSettled
  const results = await allSettled(
    allRequests.map((req) => {
      return executeDownstreamRequest(ctx, req, route);
    }),
    {
      continueOnError: true,
      concurrency: route?.concurrency || DEFAULT_CONCURRENCY_LIMITS.apiRequests,
      abortSignal: ctx.abortSignal,
    }
  );

  // Aggregate results
  const successCount = results.successes.length;
  const failureCount = results.failures.length;

  // Build combined response
  const aggregated = {
    requestId,
    primary: results.results[0],
    downstream: results.results.slice(1),
    summary: {
      total: results.results.length,
      successful: successCount,
      failed: failureCount,
      allSuccessful: results.allSuccessful,
    },
    metrics: gatewayMetrics.getSnapshot(),
  };

  const statusCode = results.allSuccessful
    ? 200
    : successCount > 0
    ? 207 // Multi-Status
    : 502;

  return new Response(JSON.stringify(aggregated, null, 2), {
    status: statusCode,
    headers: {
      'Content-Type': 'application/json',
      'X-Request-ID': requestId,
      'X-Concurrent-Results': `${successCount}/${results.results.length}`,
    },
  });
}

/**
 * Execute a single downstream request
 */
async function executeDownstreamRequest(
  ctx: Context,
  req: DownstreamRequest & { method?: string; body?: unknown },
  route?: RouteConfig
): Promise<{ status: number; data: unknown; headers: Headers }> {
  const workerUrl = typeof req.worker === 'string' ? req.worker : ctx.env[req.worker];

  if (!workerUrl) {
    return {
      status: 503,
      data: { error: 'Service Unavailable', message: `Worker not configured: ${req.worker}` },
      headers: new Headers(),
    };
  }

  const controller = abortPool.create(crypto.randomUUID(), req.timeout || route?.timeout || 30000);

  try {
    const headers = new Headers();

    // Copy auth headers
    if (ctx.auth?.userId) {
      headers.set('X-User-ID', ctx.auth.userId);
    }
    if (ctx.auth?.sessionId) {
      headers.set('X-Session-ID', ctx.auth.sessionId);
    }

    // Add custom headers
    if (req.headers) {
      for (const [key, value] of Object.entries(req.headers)) {
        headers.set(key, value);
      }
    }

    const response = await fetch(workerUrl, {
      method: req.method || 'GET',
      headers,
      body: req.body ? JSON.stringify(req.body) : undefined,
      signal: controller.signal,
    });

    const data = await response.json().catch(() => ({ text: await response.text() }));

    return {
      status: response.status,
      data,
      headers: response.headers,
    };
  } catch (error) {
    return {
      status: 502,
      data: {
        error: 'Downstream request failed',
        message: error instanceof Error ? error.message : 'Unknown error',
      },
      headers: new Headers(),
    };
  } finally {
    abortPool.remove(controller);
  }
}

/**
 * 404 handler
 */
export async function notFoundHandler(): Promise<Response> {
  return new Response(
    JSON.stringify({
      error: 'Not Found',
      message: 'The requested resource was not found'
    }),
    {
      status: 404,
      headers: { 'Content-Type': 'application/json' }
    }
  );
}

/**
 * Get gateway concurrency metrics
 */
export function getConcurrencyMetrics(): ConcurrencySnapshot {
  return gatewayMetrics.getSnapshot();
}

/**
 * Get detailed metrics for all limiters
 */
export function getDetailedMetrics(): {
  gateway: ConcurrencySnapshot;
  limiters: {
    default: { active: number; queued: number };
    database: { active: number; queued: number };
    gpu: { active: number; queued: number };
  };
  routes: Array<{
    pattern: string;
    concurrency: number;
    priority: RequestPriority;
  }>;
} {
  return {
    gateway: gatewayMetrics.getSnapshot(),
    limiters: {
      default: {
        active: limiters.default.getActiveCount(),
        queued: limiters.default.getQueueLength(),
      },
      database: {
        active: limiters.database.getActiveCount(),
        queued: limiters.database.getQueueLength(),
      },
      gpu: {
        active: limiters.gpu.getActiveCount(),
        queued: limiters.gpu.getQueueLength(),
      },
    },
    routes: ROUTES.map((r) => ({
      pattern: typeof r.pattern === 'string' ? r.pattern : r.pattern.source,
      concurrency: r.concurrency ?? 10,
      priority: r.priority ?? 'normal',
    })),
  };
}

/**
 * Reset gateway metrics
 */
export function resetMetrics(): void {
  gatewayMetrics.reset();
}

/**
 * Update concurrency limit for a limiter
 */
export function updateConcurrencyLimit(limiter: 'default' | 'database' | 'gpu', newLimit: number): void {
  limiters[limiter].setConcurrency(newLimit);
}
