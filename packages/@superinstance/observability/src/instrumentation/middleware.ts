/**
 * Middleware - Request/Response Instrumentation Middleware
 *
 * Provides middleware for common web frameworks (Express, Hono, Cloudflare Workers)
 * with automatic tracing, logging, and metrics collection.
 */

import type { Span } from '@opentelemetry/api';
import type { Context } from 'hono';
import type { Env } from 'hono';

import type { Tracer } from '../tracing/Tracer';
import type { Logger } from '../logging/Logger';
import type { MetricsManager } from '../metrics/Metrics';
import type { SpanAttributes } from '../types';

// ============================================================================
// Hono Middleware
// ============================================================================

export interface ObservabilityMiddlewareOptions {
  tracer: Tracer;
  logger: Logger;
  metrics: MetricsManager;
  ignorePaths?: string[];
  logBody?: boolean;
  logHeaders?: boolean;
  captureRequestHeaders?: string[];
  captureResponseHeaders?: string[];
}

/**
 * Create Hono middleware for observability
 */
export function createHonoMiddleware(options: ObservabilityMiddlewareOptions) {
  const {
    tracer,
    logger,
    metrics,
    ignorePaths = ['/health', '/metrics', '/readiness'],
    captureRequestHeaders = ['user-agent', 'x-request-id', 'x-correlation-id'],
    captureResponseHeaders = ['content-type', 'content-length'],
  } = options;

  return async (c: Context, next: () => Promise<void>) => {
    const path = c.req.path;
    const method = c.req.method;
    const startTime = Date.now();

    // Skip health/metrics endpoints
    if (ignorePaths.includes(path)) {
      return next();
    }

    // Extract correlation context
    const correlationId = c.req.header('x-correlation-id') ||
                         c.req.header('x-request-id') ||
                         `corr_${Date.now()}`;
    const sessionId = c.req.header('x-session-id');
    const userId = c.req.header('x-user-id');
    const projectId = c.req.header('x-project-id');

    // Set correlation context
    logger.setCorrelationContext({
      correlationId,
      sessionId,
      userId,
      projectId,
      requestId: c.req.header('x-request-id'),
    });

    // Create span
    const span = tracer.startSpan(`HTTP ${method} ${path}`, {
      'http.method': method,
      'http.url': c.req.url,
      'http.route': path,
      'http.scheme': c.req.header('x-forwarded-proto') || 'http',
      'http.host': c.req.header('host') || 'localhost',
      'http.user_agent': c.req.header('user-agent'),
      'http.remote_addr': c.req.header('cf-connecting-ip') ||
                        c.req.header('x-forwarded-for') ||
                        c.req.header('x-real-ip'),
      'http.flavor': '1.1',
    });

    try {
      // Capture request headers
      const requestHeaders: Record<string, string> = {};
      for (const header of captureRequestHeaders) {
        const value = c.req.header(header);
        if (value) {
          requestHeaders[header] = value;
        }
      }

      // Log request start
      logger.logRequest(method, path, {
        requestId: correlationId,
        userAgent: c.req.header('user-agent'),
        ip: c.req.header('cf-connecting-ip') ||
           c.req.header('x-forwarded-for') ||
           c.req.header('x-real-ip'),
      });

      // Add event to span
      span.addEvent('request.start', {
        'http.request.headers': JSON.stringify(requestHeaders),
      });

      // Continue to next middleware
      await next();

      // Calculate duration
      const duration = Date.now() - startTime;

      // Get response info
      const statusCode = c.res.status;
      const contentLength = c.res.headers.get('content-length');

      // Capture response headers
      const responseHeaders: Record<string, string> = {};
      for (const header of captureResponseHeaders) {
        const value = c.res.headers.get(header);
        if (value) {
          responseHeaders[header] = value;
        }
      }

      // Update span attributes
      span.setAttributes({
        'http.status_code': statusCode,
        'http.response_content_length': contentLength ? Number(contentLength) : undefined,
        'http.response.headers': JSON.stringify(responseHeaders),
      });

      // Set span status
      if (statusCode >= 400) {
        span.setStatus({
          code: 2, // ERROR
          description: `HTTP ${statusCode}`,
        });
      } else {
        span.setStatus({ code: 1 }); // OK
      }

      // Add event to span
      span.addEvent('request.complete', {
        'http.status_code': statusCode,
        'http.duration_ms': duration,
      });

      // Log response
      logger.logResponse(method, path, statusCode, duration);

      // Record metrics
      metrics.recordHttpRequest(method, path, statusCode);
      metrics.recordHttpDuration(method, path, duration);
      if (contentLength) {
        metrics.recordHttpResponseSize(method, path, Number(contentLength));
      }

      // Add timing header
      c.res.headers.set('X-Server-Timing', `total;dur=${duration}`);
      c.res.headers.set('X-Trace-Id', span.spanContext().traceId);
      c.res.headers.set('X-Span-Id', span.spanContext().spanId);
      c.res.headers.set('X-Correlation-Id', correlationId);

    } catch (error) {
      const duration = Date.now() - startTime;

      // Record exception
      span.recordException(error as Error);
      span.setStatus({
        code: 2, // ERROR
        description: (error as Error).message,
      });

      // Log error
      logger.error(`Request failed: ${method} ${path}`, error);

      // Record error metrics
      metrics.recordHttpRequest(method, path, 500);
      metrics.recordHttpDuration(method, path, duration);

      throw error;
    } finally {
      span.end();
    }
  };
}

// ============================================================================
// Cloudflare Worker Middleware
// ============================================================================

export interface CfWorkerMiddlewareOptions {
  tracer: Tracer;
  logger: Logger;
  metrics: MetricsManager;
  ignorePaths?: string[];
}

/**
 * Create Cloudflare Worker fetch wrapper
 */
export function createCfWorkerMiddleware(options: CfWorkerMiddlewareOptions) {
  const {
    tracer,
    logger,
    metrics,
    ignorePaths = ['/health', '/metrics'],
  } = options;

  return async (
    request: Request,
    env: any,
    ctx: ExecutionContext
  ): Promise<Response> => {
    const url = new URL(request.url);
    const path = url.pathname;
    const method = request.method;
    const startTime = Date.now();

    // Skip ignored paths
    if (ignorePaths.includes(path)) {
      return fetch(request);
    }

    // Extract correlation context
    const correlationId = request.headers.get('x-correlation-id') ||
                         request.headers.get('x-request-id') ||
                         `corr_${Date.now()}`;
    const sessionId = request.headers.get('x-session-id');
    const userId = request.headers.get('x-user-id');
    const projectId = request.headers.get('x-project-id');

    // Set correlation context
    logger.setCorrelationContext({
      correlationId,
      sessionId,
      userId,
      projectId,
      requestId: request.headers.get('x-request-id') || undefined,
    });

    // Create span
    const span = tracer.startSpan(`HTTP ${method} ${path}`, {
      'http.method': method,
      'http.url': request.url,
      'http.route': path,
      'http.scheme': url.protocol.replace(':', ''),
      'http.host': url.host,
      'http.user_agent': request.headers.get('user-agent') || undefined,
      'http.remote_addr': request.headers.get('cf-connecting-ip') ||
                        request.headers.get('x-forwarded-for') || undefined,
    });

    try {
      // Log request
      logger.logRequest(method, path, {
        requestId: correlationId,
        userAgent: request.headers.get('user-agent') || undefined,
        ip: request.headers.get('cf-connecting-ip') || undefined,
      });

      // Process request (you would call your actual handler here)
      let response: Response;
      try {
        // This is where you'd call the actual request handler
        // For now, we'll just create a response
        response = new Response('OK', { status: 200 });
      } catch (handlerError) {
        throw handlerError;
      }

      const duration = Date.now() - startTime;
      const statusCode = response.status;
      const contentLength = response.headers.get('content-length');

      // Update span
      span.setAttributes({
        'http.status_code': statusCode,
        'http.response_content_length': contentLength ? Number(contentLength) : undefined,
      });

      // Set span status
      if (statusCode >= 400) {
        span.setStatus({
          code: 2,
          description: `HTTP ${statusCode}`,
        });
      } else {
        span.setStatus({ code: 1 });
      }

      // Log response
      logger.logResponse(method, path, statusCode, duration);

      // Record metrics
      metrics.recordHttpRequest(method, path, statusCode);
      metrics.recordHttpDuration(method, path, duration);

      // Add headers
      response.headers.set('X-Server-Timing', `total;dur=${duration}`);
      response.headers.set('X-Trace-Id', span.spanContext().traceId);
      response.headers.set('X-Span-Id', span.spanContext().spanId);
      response.headers.set('X-Correlation-Id', correlationId);

      return response;
    } catch (error) {
      const duration = Date.now() - startTime;

      span.recordException(error as Error);
      span.setStatus({
        code: 2,
        description: (error as Error).message,
      });

      logger.error(`Request failed: ${method} ${path}`, error);

      metrics.recordHttpRequest(method, path, 500);
      metrics.recordHttpDuration(method, path, duration);

      return new Response('Internal Server Error', { status: 500 });
    } finally {
      span.end();
    }
  };
}

// ============================================================================
// Express Middleware
// ============================================================================

export interface ExpressMiddlewareOptions {
  tracer: Tracer;
  logger: Logger;
  metrics: MetricsManager;
  ignorePaths?: string[];
}

/**
 * Create Express middleware for observability
 */
export function createExpressMiddleware(options: ExpressMiddlewareOptions) {
  const {
    tracer,
    logger,
    metrics,
    ignorePaths = ['/health', '/metrics'],
  } = options;

  return (req: any, res: any, next: any) => {
    const path = req.path;
    const method = req.method;
    const startTime = Date.now();

    // Skip ignored paths
    if (ignorePaths.includes(path)) {
      return next();
    }

    // Extract correlation context
    const correlationId = req.headers['x-correlation-id'] ||
                         req.headers['x-request-id'] ||
                         `corr_${Date.now()}`;
    const sessionId = req.headers['x-session-id'];
    const userId = req.headers['x-user-id'];
    const projectId = req.headers['x-project-id'];

    // Set correlation context
    logger.setCorrelationContext({
      correlationId,
      sessionId,
      userId,
      projectId,
      requestId: req.headers['x-request-id'],
    });

    // Create span
    const span = tracer.startSpan(`HTTP ${method} ${path}`, {
      'http.method': method,
      'http.url': req.originalUrl || req.url,
      'http.route': path,
      'http.user_agent': req.headers['user-agent'],
      'http.remote_addr': req.ip || req.socket.remoteAddress,
    });

    // Log request
    logger.logRequest(method, path, {
      requestId: correlationId,
      userAgent: req.headers['user-agent'],
      ip: req.ip,
    });

    // Listen for response finish
    res.on('finish', () => {
      const duration = Date.now() - startTime;
      const statusCode = res.statusCode;
      const contentLength = res.getHeader('content-length');

      // Update span
      span.setAttributes({
        'http.status_code': statusCode,
        'http.response_content_length': contentLength ? Number(contentLength) : undefined,
      });

      // Set span status
      if (statusCode >= 400) {
        span.setStatus({
          code: 2,
          description: `HTTP ${statusCode}`,
        });
      } else {
        span.setStatus({ code: 1 });
      }

      // Log response
      logger.logResponse(method, path, statusCode, duration);

      // Record metrics
      metrics.recordHttpRequest(method, path, statusCode);
      metrics.recordHttpDuration(method, path, duration);

      // Add headers
      res.setHeader('X-Server-Timing', `total;dur=${duration}`);
      res.setHeader('X-Trace-Id', span.spanContext().traceId);
      res.setHeader('X-Span-Id', span.spanContext().spanId);
      res.setHeader('X-Correlation-Id', correlationId);

      span.end();
    });

    // Listen for response error
    res.on('error', (error: Error) => {
      const duration = Date.now() - startTime;

      span.recordException(error);
      span.setStatus({
        code: 2,
        description: error.message,
      });

      logger.error(`Response error: ${method} ${path}`, error);

      metrics.recordHttpRequest(method, path, 500);
      metrics.recordHttpDuration(method, path, duration);

      span.end();
    });

    next();
  };
}

// ============================================================================
// Helper Functions
// ============================================================================

/**
 * Extract trace context from request
 */
export function extractTraceContextFromRequest(
  headers: Headers | Record<string, string>
): { traceId: string; spanId: string; correlationId: string } {
  const h = headers instanceof Headers ? headers : new Headers(headers);

  const traceParent = h.get('traceparent');
  const correlationId = h.get('x-correlation-id') ||
                       h.get('x-request-id') ||
                       `corr_${Date.now()}`;

  let traceId = '';
  let spanId = '';

  if (traceParent) {
    const parts = traceParent.split('-');
    if (parts.length >= 3) {
      traceId = parts[1];
      spanId = parts[2];
    }
  }

  if (!traceId) {
    traceId = h.get('x-trace-id') || crypto.randomUUID();
  }

  if (!spanId) {
    spanId = h.get('x-span-id') || crypto.randomUUID().substring(0, 16);
  }

  return { traceId, spanId, correlationId };
}

/**
 * Inject trace context into response
 */
export function injectTraceContextToResponse(
  headers: Headers,
  traceId: string,
  spanId: string,
  correlationId: string
): void {
  headers.set('X-Trace-Id', traceId);
  headers.set('X-Span-Id', spanId);
  headers.set('X-Correlation-Id', correlationId);
}
