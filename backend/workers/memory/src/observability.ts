/**
 * Observability Integration for Memory Worker
 *
 * Provides distributed tracing, structured logging, and metrics
 * for the memory management service.
 */

import { createObservability } from '@superinstance/observability';
import type { ObservabilityConfig } from '@superinstance/observability';
import type { Env } from './types';

// ============================================================================
// Observability Instance
// ============================================================================

let observability: ReturnType<typeof createObservability> | null = null;

/**
 * Initialize observability for memory worker
 */
export function initObservability(env: Env) {
  if (observability) {
    return observability;
  }

  const config: ObservabilityConfig = {
    service: {
      name: 'memory-worker',
      version: '1.0.0',
      environment: (env as any).ENVIRONMENT || 'development',
      instanceId: (env as any).INSTANCE_ID || 'memory-1',
      namespace: 'superinstance',
    },
    tracing: {
      enabled: true,
      sampleRate: 1.0,
      exporter: 'console', // Use console for Cloudflare Workers
    },
    logging: {
      level: 'info',
      format: 'json',
      includeTraceContext: true,
      includeCorrelationContext: true,
      redactionFields: ['apiKey', 'token', 'secret', 'password'],
    },
    metrics: {
      enabled: true,
      exporter: 'console',
    },
  };

  observability = createObservability(config.service, config);

  return observability;
}

/**
 * Get observability instance
 */
export function getObservability() {
  if (!observability) {
    throw new Error('Observability not initialized. Call initObservability first.');
  }

  return observability;
}

// ============================================================================
// Memory-Specific Tracing Helpers
// ============================================================================

/**
 * Trace memory operations
 */
export async function traceMemoryOperation<T>(
  operation: string,
  fn: (span: any) => Promise<T>,
  attributes?: {
    sessionId?: string;
    userId?: string;
    memoryTier?: string;
    operationType?: string;
  }
): Promise<T> {
  const { tracer, logger } = getObservability();

  return tracer.traceAgentAction(
    'memory-worker',
    operation,
    async (span) => {
      logger.info(`Memory operation: ${operation}`, {
        'memory.operation': operation,
        ...attributes,
      });

      const result = await fn(span);

      span.setAttributes({
        'memory.operation': operation,
        ...(attributes?.sessionId && { 'app.session.id': attributes.sessionId }),
        ...(attributes?.userId && { 'app.user.id': attributes.userId }),
        ...(attributes?.memoryTier && { 'memory.tier': attributes.memoryTier }),
        ...(attributes?.operationType && { 'memory.operation.type': attributes.operationType }),
      });

      return result;
    },
    attributes
  );
}

/**
 * Trace hierarchical memory operations
 */
export async function traceHierarchicalMemory<T>(
  tier: 'sensory' | 'working' | 'episodic' | 'semantic' | 'procedural' | 'declarative',
  operation: string,
  fn: (span: any) => Promise<T>,
  attributes?: Record<string, unknown>
): Promise<T> {
  const { tracer, logger, metrics } = getObservability();

  // Record tier-specific metric
  metrics.increment('memory_operations_total', 1, {
    'memory.tier': tier,
    'memory.operation': operation,
  });

  return traceMemoryOperation(
    `hierarchical.${tier}.${operation}`,
    fn,
    {
      memoryTier: tier,
      operationType: 'hierarchical',
      ...attributes,
    }
  );
}

/**
 * Trace Confucius pattern operations
 */
export async function traceConfuciusOperation<T>(
  operation: 'workspace' | 'persistent-notes' | 'execution-trajectory',
  fn: (span: any) => Promise<T>,
  attributes?: Record<string, unknown>
): Promise<T> {
  const { tracer, logger } = getObservability();

  logger.debug(`Confucius operation: ${operation}`, {
    'confucius.operation': operation,
    ...attributes,
  });

  return tracer.traceAgentAction(
    'memory-worker',
    `confucius.${operation}`,
    fn,
    attributes
  );
}

/**
 * Trace Spreader integration
 */
export async function traceSpreaderOperation<T>(
  operation: 'extract' | 'vectorize' | 'search',
  fn: (span: any) => Promise<T>,
  attributes?: Record<string, unknown>
): Promise<T> {
  const { tracer, logger, metrics } = getObservability();

  const startTime = Date.now();

  try {
    logger.debug(`Spreader operation: ${operation}`, {
      'spreader.operation': operation,
      ...attributes,
    });

    const result = await fn(span);

    const duration = Date.now() - startTime;

    // Record metrics
    metrics.recordDuration('spreader_operation_duration_ms', duration, {
      'spreader.operation': operation,
    });

    logger.info(`Spreader operation complete: ${operation}`, {
      'spreader.operation': operation,
      'duration_ms': duration,
      ...attributes,
    });

    return result;
  } catch (error) {
    const duration = Date.now() - startTime;

    logger.error(`Spreader operation failed: ${operation}`, error, {
      'spreader.operation': operation,
      'duration_ms': duration,
    });

    metrics.increment('spreader_errors_total', 1, {
      'spreader.operation': operation,
      'error.type': error instanceof Error ? error.name : 'unknown',
    });

    throw error;
  }
}

// ============================================================================
// Request Context Helpers
// ============================================================================

/**
 * Extract and set correlation context from request
 */
export function setRequestContext(request: Request, env: Env) {
  const { logger } = getObservability();

  const correlationId = request.headers.get('x-correlation-id') ||
                       request.headers.get('x-request-id') ||
                       `corr_${Date.now()}`;
  const sessionId = request.headers.get('x-session-id') || undefined;
  const userId = request.headers.get('x-user-id') || undefined;
  const projectId = request.headers.get('x-project-id') || undefined;

  logger.setCorrelationContext({
    correlationId,
    sessionId,
    userId,
    projectId,
    requestId: request.headers.get('x-request-id') || undefined,
  });

  return { correlationId, sessionId, userId, projectId };
}

/**
 * Add observability headers to response
 */
export function setResponseHeaders(response: Response, request: Request): Response {
  const { tracer } = getObservability();
  const traceContext = tracer.getTraceContext();

  response.headers.set('X-Trace-Id', traceContext.traceId);
  response.headers.set('X-Span-Id', traceContext.spanId);
  response.headers.set('X-Correlation-Id', request.headers.get('x-correlation-id') || traceContext.traceId);

  return response;
}

// ============================================================================
// Middleware Factory
// ============================================================================

/**
 * Create observability middleware for memory worker
 */
export function createMemoryObservabilityMiddleware(env: Env) {
  return async (request: Request, ctx: ExecutionContext): Promise<void> => {
    const { logger } = getObservability();

    // Set request context
    const { correlationId } = setRequestContext(request, env);

    // Log request
    logger.info('Memory worker request', {
      'http.method': request.method,
      'http.url': request.url,
      'correlation.id': correlationId,
    });

    // Cleanup after request
    ctx.waitUntil(Promise.resolve().then(() => {
      logger.clearCorrelationContext();
    }));
  };
}
