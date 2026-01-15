/**
 * Error handling middleware for Cloudflare Workers
 *
 * Provides standardized error handling for worker requests:
 * - Error catching and transformation
 * - Structured error responses
 * - Error logging and monitoring
 * - CORS handling
 * - Request ID tracking
 */

import type {
  ExecutionContext,
  Request as CFRequest,
} from '@cloudflare/workers-types';

import {
  SuperInstanceError,
  isSuperInstanceError,
  errorToResponse,
  wrapError,
  type ErrorResponse,
  type ErrorContext,
} from './index.js';

// ============================================================================
// Types
// ============================================================================

/**
 * Cloudflare Workers environment
 */
export interface Env {
  [key: string]: unknown;
}

/**
 * Extended request context
 */
export interface RequestContext {
  /** Unique request ID */
  requestId: string;
  /** User ID if authenticated */
  userId?: string;
  /** Session ID if available */
  sessionId?: string;
  /** Service name */
  service: string;
  /** Start time */
  startTime: number;
}

/**
 * Middleware context
 */
export interface MiddlewareContext {
  /** Original request */
  request: Request;
  /** Cloudflare environment */
  env: Env;
  /** Execution context */
  ctx: ExecutionContext;
  /** Request context */
  requestContext: RequestContext;
}

/**
 * Handler function type
 */
export type Handler = (
  request: Request,
  env: Env,
  ctx: ExecutionContext,
  requestContext: RequestContext
) => Promise<Response>;

/**
 * Middleware function type
 */
export type Middleware = (
  request: Request,
  env: Env,
  ctx: ExecutionContext,
  requestContext: RequestContext,
  next: () => Promise<Response>
) => Promise<Response>;

// ============================================================================
// Request ID Generation
// ============================================================================

/**
 * Generate or extract request ID
 */
export function getRequestId(request: Request): string {
  const existingId = request.headers.get('X-Request-ID') ||
                    request.headers.get('X-Cf-Request-ID') ||
                    request.headers.get('CF-Ray');

  if (existingId) {
    return existingId;
  }

  // Generate UUID v4
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
    const r = Math.random() * 16 | 0;
    const v = c === 'x' ? r : (r & 0x3 | 0x8);
    return v.toString(16);
  });
}

// ============================================================================
// Response Creation
// ============================================================================

/**
 * Create JSON response with error
 */
export function createErrorResponse(
  errorResponse: ErrorResponse,
  status: number,
  corsHeaders: HeadersInit = {}
): Response {
  const headers: HeadersInit = {
    'Content-Type': 'application/json',
    ...corsHeaders,
  };

  return new Response(JSON.stringify(errorResponse), {
    status,
    headers,
  });
}

/**
 * Create CORS headers
 */
export function createCorsHeaders(
  request: Request,
  additionalHeaders: HeadersInit = {}
): HeadersInit {
  const origin = request.headers.get('Origin') || '*';
  const isDevelopment = process.env.NODE_ENV === 'development';

  const headers: HeadersInit = {
    'Access-Control-Allow-Origin': origin,
    'Access-Control-Allow-Methods': 'GET, POST, PUT, DELETE, PATCH, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type, Authorization, X-Request-ID',
    'Access-Control-Max-Age': '86400',
    ...additionalHeaders,
  };

  if (isDevelopment) {
    headers['Access-Control-Allow-Credentials'] = 'true';
  }

  return headers;
}

// ============================================================================
// Error Logging
// ============================================================================

/**
 * Log error to console
 */
export function logError(
  error: unknown,
  requestContext: RequestContext,
  additionalContext?: Record<string, unknown>
): void {
  const { requestId, service, userId, sessionId } = requestContext;
  const timestamp = new Date().toISOString();

  const logEntry = {
    timestamp,
    requestId,
    service,
    userId,
    sessionId,
    error: isSuperInstanceError(error) ? error.toJSON() : {
      name: error instanceof Error ? error.name : 'UnknownError',
      message: error instanceof Error ? error.message : String(error),
      stack: error instanceof Error ? error.stack : undefined,
    },
    context: additionalContext,
  };

  // Log with appropriate level
  if (isSuperInstanceError(error)) {
    const severity = error.context.severity;
    switch (severity) {
      case 'critical':
      case 'high':
        console.error('[ERROR]', JSON.stringify(logEntry));
        break;
      case 'medium':
        console.warn('[WARN]', JSON.stringify(logEntry));
        break;
      default:
        console.info('[INFO]', JSON.stringify(logEntry));
    }
  } else {
    console.error('[ERROR]', JSON.stringify(logEntry));
  }

  // In production, send to monitoring service
  if (process.env.NODE_ENV === 'production') {
    sendToMonitoring(logEntry);
  }
}

/**
 * Send error to monitoring service (Sentry, DataDog, etc.)
 */
function sendToMonitoring(logEntry: Record<string, unknown>): void {
  // TODO: Integrate with monitoring service
  // This would typically send to Sentry, DataDog, Cloudflare Analytics, etc.
  console.error('[MONITORING]', JSON.stringify(logEntry));
}

// ============================================================================
// Error Middleware
// ============================================================================

/**
 * Error handling middleware factory
 */
export function createErrorMiddleware(options: {
  service: string;
  enableLogging?: boolean;
  enableMonitoring?: boolean;
  exposeStackTraces?: boolean;
}): Middleware {
  return async (
    request: Request,
    env: Env,
    ctx: ExecutionContext,
    requestContext: RequestContext,
    next: () => Promise<Response>
  ): Promise<Response> => {
    try {
      return await next();
    } catch (error) {
      // Wrap error if not already a SuperInstanceError
      const wrappedError = isSuperInstanceError(error)
        ? error
        : wrapError(error, {
          service: options.service,
          operation: requestContext.requestId,
          defaultMessage: 'An unexpected error occurred',
        });

      // Add request context to error
      wrappedError
        .withRequestId(requestContext.requestId)
        .withUserId(requestContext.userId)
        .withSessionId(requestContext.sessionId)
        .withService(options.service);

      // Log error
      if (options.enableLogging !== false) {
        logError(wrappedError, requestContext);
      }

      // Convert to response
      const errorResponse = errorToResponse(wrappedError, requestContext.requestId);

      // Add stack trace in development if enabled
      if (options.exposeStackTraces && process.env.NODE_ENV === 'development') {
        errorResponse.stack = wrappedError.context.stack;
      }

      // Create CORS headers
      const corsHeaders = createCorsHeaders(request);

      return createErrorResponse(errorResponse, wrappedError.context.statusCode, corsHeaders);
    }
  };
}

// ============================================================================
// CORS Middleware
// ============================================================================

/**
 * CORS middleware factory
 */
export function createCorsMiddleware(options: {
  allowedOrigins?: string[];
  allowedMethods?: string[];
  allowedHeaders?: string[];
  allowCredentials?: boolean;
  maxAge?: number;
} = {}): Middleware {
  return async (
    request: Request,
    _env: Env,
    _ctx: ExecutionContext,
    _requestContext: RequestContext,
    next: () => Promise<Response>
  ): Promise<Response> => {
    // Handle preflight requests
    if (request.method === 'OPTIONS') {
      const corsHeaders = createPreflightHeaders(request, options);
      return new Response(null, { status: 204, headers: corsHeaders });
    }

    const response = await next();

    // Add CORS headers to response
    const corsHeaders = createCorsHeaders(request);
    const newHeaders = new Headers(response.headers);

    for (const [key, value] of Object.entries(corsHeaders)) {
      newHeaders.set(key, value);
    }

    return new Response(response.body, {
      status: response.status,
      headers: newHeaders,
    });
  };
}

/**
 * Create preflight CORS headers
 */
function createPreflightHeaders(
  request: Request,
  options: {
    allowedOrigins?: string[];
    allowedMethods?: string[];
    allowedHeaders?: string[];
    allowCredentials?: boolean;
    maxAge?: number;
  }
): HeadersInit {
  const origin = request.headers.get('Origin') || '*';

  const headers: HeadersInit = {
    'Access-Control-Allow-Origin': options.allowedOrigins?.includes(origin) ? origin : '*',
    'Access-Control-Allow-Methods': options.allowedMethods?.join(', ') || 'GET, POST, PUT, DELETE, PATCH, OPTIONS',
    'Access-Control-Allow-Headers': options.allowedHeaders?.join(', ') || 'Content-Type, Authorization, X-Request-ID',
    'Access-Control-Max-Age': (options.maxAge || 86400).toString(),
  };

  if (options.allowCredentials) {
    headers['Access-Control-Allow-Credentials'] = 'true';
  }

  return headers;
}

// ============================================================================
// Request Context Middleware
// ============================================================================

/**
 * Request context middleware factory
 */
export function createRequestContextMiddleware(options: {
  service: string;
}): Middleware {
  return async (
    request: Request,
    _env: Env,
    _ctx: ExecutionContext,
    _requestContext: RequestContext,
    next: () => Promise<Response>
  ): Promise<Response> => {
    const requestId = getRequestId(request);

    // Extract user ID from JWT or session
    let userId: string | undefined;
    let sessionId: string | undefined;

    const authHeader = request.headers.get('Authorization');
    if (authHeader?.startsWith('Bearer ')) {
      // TODO: Validate JWT and extract user ID
      // userId = await validateJWT(authHeader.substring(7));
    }

    const sessionHeader = request.headers.get('X-Session-ID');
    if (sessionHeader) {
      sessionId = sessionHeader;
    }

    // Create request context
    const requestContext: RequestContext = {
      requestId,
      userId,
      sessionId,
      service: options.service,
      startTime: Date.now(),
    };

    // Attach to request for downstream handlers
    (request as any).context = requestContext;

    return await next();
  };
}

// ============================================================================
// Logging Middleware
// ============================================================================

/**
 * Logging middleware factory
 */
export function createLoggingMiddleware(): Middleware {
  return async (
    request: Request,
    _env: Env,
    _ctx: ExecutionContext,
    requestContext: RequestContext,
    next: () => Promise<Response>
  ): Promise<Response> => {
    const startTime = Date.now();
    const { requestId, service } = requestContext;

    // Log request
    console.info('[REQUEST]', {
      requestId,
      service,
      method: request.method,
      url: request.url,
      userAgent: request.headers.get('User-Agent'),
      timestamp: new Date().toISOString(),
    });

    try {
      const response = await next();

      // Log response
      const duration = Date.now() - startTime;
      console.info('[RESPONSE]', {
        requestId,
        service,
        status: response.status,
        duration: `${duration}ms`,
        timestamp: new Date().toISOString(),
      });

      return response;
    } catch (error) {
      // Log error
      const duration = Date.now() - startTime;
      console.error('[ERROR]', {
        requestId,
        service,
        error: error instanceof Error ? error.message : String(error),
        duration: `${duration}ms`,
        timestamp: new Date().toISOString(),
      });

      throw error;
    }
  };
}

// ============================================================================
// Middleware Composition
// ============================================================================

/**
 * Compose multiple middleware
 */
export function composeMiddleware(
  ...middleware: Middleware[]
): Middleware {
  return async (
    request: Request,
    env: Env,
    ctx: ExecutionContext,
    requestContext: RequestContext,
    next: () => Promise<Response>
  ): Promise<Response> => {
    let index = 0;

    const dispatch = async (i: number): Promise<Response> => {
      if (i >= middleware.length) {
        return next();
      }

      return middleware[i](
        request,
        env,
        ctx,
        requestContext,
        () => dispatch(i + 1)
      );
    };

    return dispatch(0);
  };
}

// ============================================================================
// Worker Wrapper
// ============================================================================

/**
 * Wrap a Cloudflare Worker with error handling and middleware
 */
export function createWorkerHandler(
  handler: Handler,
  options: {
    service: string;
    middleware?: Middleware[];
    enableLogging?: boolean;
    enableMonitoring?: boolean;
    exposeStackTraces?: boolean;
  }
): (request: Request, env: Env, ctx: ExecutionContext) => Promise<Response> {
  // Create default middleware stack
  const defaultMiddleware: Middleware[] = [
    createRequestContextMiddleware({ service: options.service }),
    createErrorMiddleware({
      service: options.service,
      enableLogging: options.enableLogging,
      enableMonitoring: options.enableMonitoring,
      exposeStackTraces: options.exposeStackTraces,
    }),
  ];

  // Compose all middleware
  const middlewareStack = composeMiddleware(
    ...defaultMiddleware,
    ...(options.middleware || [])
  );

  // Return wrapped handler
  return async (
    request: Request,
    env: Env,
    ctx: ExecutionContext
  ): Promise<Response> => {
    // Create initial request context
    const requestContext: RequestContext = {
      requestId: getRequestId(request),
      service: options.service,
      startTime: Date.now(),
    };

    // Execute middleware stack
    return middlewareStack(request, env, ctx, requestContext, async () => {
      return handler(request, env, ctx, requestContext);
    });
  };
}

// ============================================================================
// Utility Functions
// ============================================================================

/**
 * Extract request context from request
 */
export function getRequestContext(request: Request): RequestContext | undefined {
  return (request as any).context;
}

/**
 * Create a handler that wraps errors
 */
export function withErrorHandling(
  handler: Handler,
  service: string
): Handler {
  return (request, env, ctx, requestContext) => {
    return createWorkerHandler(handler, { service })(request, env, ctx);
  };
}

/**
 * Create a typed error response
 */
export function errorResponse(
  error: unknown,
  request: Request,
  service: string
): Response {
  const requestId = getRequestId(request);
  const errorResp = errorToResponse(error, requestId);
  const corsHeaders = createCorsHeaders(request);

  if (isSuperInstanceError(error)) {
    error.withService(service).withRequestId(requestId);
  }

  return createErrorResponse(errorResp, getStatusCode(error), corsHeaders);
}

/**
 * Get status code from error
 */
function getStatusCode(error: unknown): number {
  if (isSuperInstanceError(error)) {
    return error.context.statusCode;
  }
  return 500;
}

// ============================================================================
// Re-exports
// ============================================================================

export * from './index.js';
