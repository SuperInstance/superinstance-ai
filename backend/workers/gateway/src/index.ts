/**
 * SuperInstance.AI API Gateway - Enhanced Version
 *
 * Unified entry point for all backend services with:
 * - Service discovery and load balancing
 * - API versioning
 * - Request/response transformation
 * - Circuit breaker pattern
 * - Comprehensive monitoring
 * - Rate limiting and caching
 */

import { Router } from 'itty-router';
import { SecurityUtils } from '@superinstance/security';
import { ErrorSanitizer } from '@superinstance/security/error-sanitizer';

// Import gateway modules
import {
  routeRequest,
  proxyRequest,
  matchRoute,
  Context,
  type RouteConfig
} from './router';

import {
  authMiddleware,
  verifyJWT,
  type AuthContext,
  type JWTPayload
} from './auth';

import {
  rateLimitMiddleware,
  type RateLimitConfig
} from './rate-limit';

import {
  cacheMiddleware,
  initializeDefaultRouteCache,
  cachedJson,
  type CachePolicy
} from './cache';

import {
  healthHandler,
  readinessHandler,
  livenessHandler,
  runHealthChecks
} from './health';

import {
  recordRequest,
  recordRequestDuration,
  recordError,
  getMetrics,
  type MetricsSnapshot
} from './metrics';

import {
  logRequest,
  logResponse,
  type LogLevel
} from './logging';

import {
  addCorsHeaders,
  handleCorsPreflight
} from './cors';

import {
  compressResponse,
  shouldCompress
} from './compression';

// ============================================================================
// Gateway Configuration
// ============================================================================

/**
 * Gateway configuration
 */
interface GatewayConfig {
  /** Gateway version */
  version: string;
  /** Environment */
  environment: string;
  /** Default timeout for requests (ms) */
  defaultTimeout: number;
  /** Enable request logging */
  enableLogging: boolean;
  /** Enable metrics */
  enableMetrics: boolean;
  /** Enable compression */
  enableCompression: boolean;
  /** Maximum request body size (bytes) */
  maxBodySize: number;
  /** Enable circuit breaker */
  enableCircuitBreaker: boolean;
  /** Circuit breaker failure threshold */
  circuitBreakerThreshold: number;
  /** Circuit breaker timeout (ms) */
  circuitBreakerTimeout: number;
}

const GATEWAY_CONFIG: GatewayConfig = {
  version: '2.0.0',
  environment: 'production',
  defaultTimeout: 30000,
  enableLogging: true,
  enableMetrics: true,
  enableCompression: true,
  maxBodySize: 10 * 1024 * 1024, // 10MB
  enableCircuitBreaker: true,
  circuitBreakerThreshold: 5,
  circuitBreakerTimeout: 60000,
};

// ============================================================================
// Circuit Breaker Implementation
// ============================================================================

/**
 * Circuit breaker state
 */
enum CircuitState {
  CLOSED = 'closed',
  OPEN = 'open',
  HALF_OPEN = 'half_open'
}

/**
 * Circuit breaker for service resilience
 */
class CircuitBreaker {
  private state: CircuitState = CircuitState.CLOSED;
  private failureCount: number = 0;
  private lastFailureTime: number = 0;
  private successCount: number = 0;

  constructor(
    private readonly threshold: number,
    private readonly timeout: number,
    private readonly serviceName: string
  ) {}

  /**
   * Execute request with circuit breaker protection
   */
  async execute<T>(requestFn: () => Promise<T>): Promise<T> {
    if (this.state === CircuitState.OPEN) {
      if (Date.now() - this.lastFailureTime > this.timeout) {
        this.state = CircuitState.HALF_OPEN;
        this.successCount = 0;
      } else {
        throw new Error(`Circuit breaker OPEN for ${this.serviceName}`);
      }
    }

    try {
      const result = await requestFn();
      this.onSuccess();
      return result;
    } catch (error) {
      this.onFailure();
      throw error;
    }
  }

  private onSuccess(): void {
    this.failureCount = 0;
    if (this.state === CircuitState.HALF_OPEN) {
      this.successCount++;
      if (this.successCount >= 3) {
        this.state = CircuitState.CLOSED;
      }
    }
  }

  private onFailure(): void {
    this.failureCount++;
    this.lastFailureTime = Date.now();

    if (this.failureCount >= this.threshold) {
      this.state = CircuitState.OPEN;
    }
  }

  getState(): CircuitState {
    return this.state;
  }

  getFailureCount(): number {
    return this.failureCount;
  }
}

/**
 * Circuit breaker registry
 */
const circuitBreakers = new Map<string, CircuitBreaker>();

function getCircuitBreaker(serviceName: string): CircuitBreaker {
  if (!circuitBreakers.has(serviceName)) {
    circuitBreakers.set(
      serviceName,
      new CircuitBreaker(
        GATEWAY_CONFIG.circuitBreakerThreshold,
        GATEWAY_CONFIG.circuitBreakerTimeout,
        serviceName
      )
    );
  }
  return circuitBreakers.get(serviceName)!;
}

// ============================================================================
// API Versioning
// ============================================================================

/**
 * API version from request
 */
function extractAPIVersion(pathname: string): string {
  const match = pathname.match(/^\/api\/v(\d+)\//);
  return match ? match[1] : '1';
}

/**
 * Normalize path for versioning
 */
function normalizePath(pathname: string): string {
  // Remove version prefix if present
  return pathname.replace(/^\/api\/v\d+\//, '/api/');
}

// ============================================================================
// Request/Response Transformation
// ============================================================================

/**
 * Transform request before forwarding
 */
async function transformRequest(
  request: Request,
  pathname: string
): Promise<Request> {
  const version = extractAPIVersion(pathname);

  // Add version header
  const headers = new Headers(request.headers);
  headers.set('X-API-Version', version);

  // Apply version-specific transformations
  if (version === '2') {
    // V2 specific transformations
    headers.set('Accept', 'application/json');
  }

  return new Request(request, { headers });
}

/**
 * Transform response before returning
 */
async function transformResponse(
  response: Response,
  version: string
): Promise<Response> {
  let body = await response.json().catch(() => null);

  if (!body) {
    return response;
  }

  // Apply version-specific response transformations
  if (version === '2') {
    // V2 response format
    if (typeof body === 'object' && body !== null) {
      body = {
        ...body,
        _meta: {
          version: '2.0',
          timestamp: Date.now(),
          gateway: GATEWAY_CONFIG.version
        }
      };
    }
  }

  const headers = new Headers(response.headers);
  headers.set('X-API-Version', version);
  headers.set('Content-Type', 'application/json');

  return new Response(JSON.stringify(body), {
    status: response.status,
    statusText: response.statusText,
    headers
  });
}

// ============================================================================
// Validation Middleware
// ============================================================================

/**
 * Validate request before processing
 */
async function validateRequest(
  request: Request,
  ctx: Context
): Promise<Response | null> {
  // Check content length
  const contentLength = request.headers.get('Content-Length');
  if (contentLength) {
    const size = parseInt(contentLength, 10);
    if (size > GATEWAY_CONFIG.maxBodySize) {
      return new Response(
        JSON.stringify({
          error: 'Payload Too Large',
          message: `Request body exceeds maximum size of ${GATEWAY_CONFIG.maxBodySize} bytes`
        }),
        {
          status: 413,
          headers: { 'Content-Type': 'application/json' }
        }
      );
    }
  }

  // Check content type for POST/PUT
  if (['POST', 'PUT', 'PATCH'].includes(request.method)) {
    const contentType = request.headers.get('Content-Type');
    if (!contentType?.includes('application/json')) {
      return new Response(
        JSON.stringify({
          error: 'Unsupported Media Type',
          message: 'Content-Type must be application/json'
        }),
        {
          status: 415,
          headers: { 'Content-Type': 'application/json' }
        }
      );
    }
  }

  return null;
}

// ============================================================================
// Router Setup
// ============================================================================

const router = Router();

// ============================================================================
// Health & Info Endpoints
// ============================================================================

router.get('/health', async (request: Request) => {
  const ctx = createBaseContext(request);
  return healthHandler(ctx);
});

router.get('/ready', async (request: Request) => {
  const ctx = createBaseContext(request);
  return readinessHandler(ctx);
});

router.get('/live', () => livenessHandler());

router.get('/api/info', () => {
  return cachedJson({
    name: 'SuperInstance.AI Gateway',
    version: GATEWAY_CONFIG.version,
    description: 'Unified API Gateway for SuperInstance.AI Platform',
    features: [
      'Service Discovery',
      'Load Balancing',
      'API Versioning',
      'Request Transformation',
      'Circuit Breaker',
      'Rate Limiting',
      'Caching',
      'Authentication',
      'Compression'
    ],
    endpoints: {
      health: '/health',
      ready: '/ready',
      live: '/live',
      api: '/api/*',
      metrics: '/metrics',
      info: '/api/info'
    },
    supportedVersions: ['v1', 'v2'],
    timestamp: Date.now()
  }, 'apiDefault');
});

// ============================================================================
// Metrics Endpoints
// ============================================================================

router.get('/metrics', async () => {
  const metrics = getMetrics();
  return cachedJson(metrics, 'metrics');
});

// ============================================================================
// Cache Management Endpoints
// ============================================================================

router.post('/admin/cache/purge', async (request: Request) => {
  // Note: In production, add proper admin authentication
  const ctx = createBaseContext(request);

  // Import cachePurgeHandler dynamically to avoid circular dependencies
  const { cachePurgeHandler } = await import('./cache');
  return cachePurgeHandler(ctx);
});

// ============================================================================
// API Routes - Versioned
// ============================================================================

// V1 API routes
router.all('/api/v1/*', async (request: Request, env: any) => {
  return handleAPIRequest(request, env, '1');
});

// V2 API routes
router.all('/api/v2/*', async (request: Request, env: any) => {
  return handleAPIRequest(request, env, '2');
});

// Default API routes (v1)
router.all('/api/*', async (request: Request, env: any) => {
  return handleAPIRequest(request, env, '1');
});

// ============================================================================
// Request Handler
// ============================================================================

/**
 * Handle API request with full middleware pipeline
 */
async function handleAPIRequest(
  request: Request,
  env: any,
  version: string
): Promise<Response> {
  const startTime = Date.now();
  const ctx = createBaseContext(request, env);

  // Extract pathname
  const pathname = new URL(request.url).pathname;

  try {
    // 1. Log request
    if (GATEWAY_CONFIG.enableLogging) {
      logRequest(ctx.request, 'info');
    }

    // 2. CORS preflight
    if (request.method === 'OPTIONS') {
      return handleCorsPreflight(request);
    }

    // 3. Validate request
    const validationError = await validateRequest(request, ctx);
    if (validationError) {
      return validationError;
    }

    // 4. Authentication middleware
    const authResponse = await authMiddleware(ctx, async () => null);
    if (authResponse) {
      return authResponse;
    }

    // 5. Rate limiting
    const rateLimitResponse = await rateLimitMiddleware(ctx, async () => null);
    if (rateLimitResponse) {
      return rateLimitResponse;
    }

    // 6. Transform request
    const transformedRequest = await transformRequest(request, pathname);

    // 7. Update context with transformed request
    ctx.request = transformedRequest;

    // 8. Cache middleware
    const cacheResponse = await cacheMiddleware(ctx, async () => null);
    if (cacheResponse) {
      return cacheResponse;
    }

    // 9. Route matching
    const normalizedPath = normalizePath(pathname);
    const route = matchRoute(normalizedPath);

    if (!route) {
      return notFoundResponse();
    }

    // 10. Circuit breaker protection
    const circuitBreaker = getCircuitBreaker(route.pattern.toString());

    let response: Response;
    try {
      response = await circuitBreaker.execute(async () => {
        return proxyRequest(ctx, env[route.workerUrl], route.timeout, route);
      });
    } catch (error) {
      if (error instanceof Error && error.message.includes('Circuit breaker')) {
        return serviceUnavailableResponse(
          `Service ${route.pattern} is temporarily unavailable`
        );
      }
      throw error;
    }

    // 11. Transform response
    response = await transformResponse(response, version);

    // 12. Apply compression if enabled
    if (GATEWAY_CONFIG.enableCompression && shouldCompress(request)) {
      response = await compressResponse(response);
    }

    // 13. Add CORS headers
    response = addCorsHeaders(response, request);

    // 14. Record metrics
    if (GATEWAY_CONFIG.enableMetrics) {
      const duration = Date.now() - startTime;
      recordRequest(ctx.request.method, normalizedPath, response.status, ctx.auth?.userId);
      recordRequestDuration(normalizedPath, duration, ctx.auth?.userId);
    }

    // 15. Log response
    if (GATEWAY_CONFIG.enableLogging) {
      logResponse(response, ctx.request, 'info');
    }

    return response;

  } catch (error) {
    console.error('[Gateway] Request handling error:', error);

    // Record error metrics
    if (GATEWAY_CONFIG.enableMetrics) {
      recordError('gateway', pathname);
    }

    return errorResponse(error);
  }
}

// ============================================================================
// Helper Functions
// ============================================================================

/**
 * Create base context from request
 */
function createBaseContext(request: Request, env: any = {}): Context {
  const url = new URL(request.url);
  return {
    request,
    url,
    env,
    requestId: crypto.randomUUID(),
    metrics: {
      recordRequest,
      recordRequestDuration,
      recordRateLimitHit: () => {},
      recordAuthFailure: () => {},
      recordError,
      recordWorkerHealth: () => {}
    }
  };
}

/**
 * 404 response
 */
function notFoundResponse(): Response {
  return new Response(
    JSON.stringify({
      error: 'Not Found',
      message: 'The requested resource was not found',
      timestamp: Date.now()
    }),
    {
      status: 404,
      headers: {
        'Content-Type': 'application/json',
        ...SecurityUtils.createSecurityHeaders()
      }
    }
  );
}

/**
 * 503 response
 */
function serviceUnavailableResponse(message: string): Response {
  return new Response(
    JSON.stringify({
      error: 'Service Unavailable',
      message,
      timestamp: Date.now()
    }),
    {
      status: 503,
      headers: {
        'Content-Type': 'application/json',
        'Retry-After': '60',
        ...SecurityUtils.createSecurityHeaders()
      }
    }
  );
}

/**
 * Error response
 */
function errorResponse(error: unknown): Response {
  const message = error instanceof Error ? error.message : 'Unknown error';
  return new Response(
    JSON.stringify({
      error: 'Internal Server Error',
      message: ErrorSanitizer.sanitizeError(message, 'Gateway'),
      timestamp: Date.now()
    }),
    {
      status: 500,
      headers: {
        'Content-Type': 'application/json',
        ...SecurityUtils.createSecurityHeaders()
      }
    }
  );
}

// ============================================================================
// Export Cloudflare Worker
// ============================================================================

export default {
  async fetch(request: Request, env: any, ctx: ExecutionContext): Promise<Response> {
    try {
      // Initialize default route cache on first request
      initializeDefaultRouteCache();

      // Handle request through router
      return await router.handle(request);
    } catch (error) {
      console.error('[Gateway] Worker error:', error);
      return errorResponse(error);
    }
  }
};

// ============================================================================
// Type Exports
// ============================================================================

export type {
  GatewayConfig,
  Context,
  RouteConfig,
  AuthContext,
  JWTPayload,
  RateLimitConfig,
  CachePolicy,
  MetricsSnapshot
};
