/**
 * Tracer - Core Distributed Tracing Implementation
 *
 * Provides distributed tracing capabilities using OpenTelemetry.
 * Handles span creation, context propagation, and trace management.
 */

import {
  trace,
  context,
  Span,
  SpanStatusCode,
  SpanKind,
  Tracer as OtelTracer,
  Context as OtelContext,
  ROOT_CONTEXT,
} from '@opentelemetry/api';
import { AttributeValue } from '@opentelemetry/api';
import { v4 as uuidv4 } from 'uuid';

import type {
  ServiceIdentity,
  TraceContext,
  SpanAttributes,
  CorrelationContext,
  PerformanceMetrics,
  SpanWrapper,
} from '../types';

// ============================================================================
// Tracer Class
// ============================================================================

export class Tracer {
  private tracer: OtelTracer;
  private service: ServiceIdentity;

  constructor(service: ServiceIdentity, tracerName: string = '@superinstance/observability') {
    this.service = service;
    this.tracer = trace.getTracer(tracerName, service.version);
  }

  // ========================================================================
  // Span Creation
  // ========================================================================

  /**
   * Start a new root span (no parent)
   */
  startRootSpan(name: string, attributes?: SpanAttributes): SpanWrapper {
    const span = this.tracer.startSpan(name, {
      kind: SpanKind.INTERNAL,
      attributes: {
        ...this.getServiceAttributes(),
        ...attributes,
      } as Record<string, AttributeValue>,
    });

    return this.wrapSpan(span);
  }

  /**
   * Start a child span (inherits current context)
   */
  startSpan(name: string, attributes?: SpanAttributes): SpanWrapper {
    const ctx = context.active();
    const span = this.tracer.startSpan(name, {
      kind: SpanKind.INTERNAL,
      attributes: {
        ...this.getServiceAttributes(),
        ...attributes,
      } as Record<string, AttributeValue>,
    }, ctx);

    return this.wrapSpan(span);
  }

  /**
   * Start a child span with explicit parent
   */
  startChildSpan(
    name: string,
    parentSpan: Span,
    attributes?: SpanAttributes
  ): SpanWrapper {
    const ctx = trace.setSpan(ROOT_CONTEXT, parentSpan);
    const span = this.tracer.startSpan(name, {
      kind: SpanKind.INTERNAL,
      attributes: {
        ...this.getServiceAttributes(),
        ...attributes,
      } as Record<string, AttributeValue>,
    }, ctx);

    return this.wrapSpan(span);
  }

  /**
   * Run a function within a span context
   */
  async withSpan<T>(
    name: string,
    fn: (span: SpanWrapper) => Promise<T> | T,
    attributes?: SpanAttributes
  ): Promise<T> {
    const span = this.startSpan(name, attributes);

    try {
      const result = await fn(span);
      span.setStatus({ code: SpanStatusCode.OK });
      return result;
    } catch (error) {
      if (error instanceof Error) {
        span.recordException(error);
        span.setStatus({
          code: SpanStatusCode.ERROR,
          description: error.message,
        });
      }
      throw error;
    } finally {
      span.end();
    }
  }

  /**
   * Run a function within a root span context
   */
  async withRootSpan<T>(
    name: string,
    fn: (span: SpanWrapper) => Promise<T> | T,
    attributes?: SpanAttributes
  ): Promise<T> {
    const span = this.startRootSpan(name, attributes);

    try {
      const result = await fn(span);
      span.setStatus({ code: SpanStatusCode.OK });
      return result;
    } catch (error) {
      if (error instanceof Error) {
        span.recordException(error);
        span.setStatus({
          code: SpanStatusCode.ERROR,
          description: error.message,
        });
      }
      throw error;
    } finally {
      span.end();
    }
  }

  // ========================================================================
  // Context Management
  // ========================================================================

  /**
   * Get current trace context
   */
  getTraceContext(): TraceContext {
    const currentSpan = trace.getSpan(context.active());

    if (!currentSpan) {
      return {
        traceId: uuidv4(),
        spanId: uuidv4().substring(0, 16),
      };
    }

    const spanContext = currentSpan.spanContext();
    return {
      traceId: spanContext.traceId,
      spanId: spanContext.spanId,
    };
  }

  /**
   * Set correlation context
   */
  withCorrelation<T>(
    correlation: CorrelationContext,
    fn: () => T
  ): T {
    const span = trace.getSpan(context.active());
    if (!span) {
      return fn();
    }

    // Set correlation attributes
    if (correlation.correlationId) {
      span.setAttribute('app.correlation.id', correlation.correlationId);
    }
    if (correlation.sessionId) {
      span.setAttribute('app.session.id', correlation.sessionId);
    }
    if (correlation.userId) {
      span.setAttribute('app.user.id', correlation.userId);
    }
    if (correlation.requestId) {
      span.setAttribute('app.request.id', correlation.requestId);
    }
    if (correlation.projectId) {
      span.setAttribute('app.project.id', correlation.projectId);
    }

    return fn();
  }

  // ========================================================================
  // Helper Methods
  // ========================================================================

  /**
   * Wrap OpenTelemetry span with enhanced methods
   */
  private wrapSpan(span: Span): SpanWrapper {
    const wrapped = span as SpanWrapper;

    // Enhanced setAttributes method
    wrapped.setAttributes = (attributes: SpanAttributes): void => {
      for (const [key, value] of Object.entries(attributes)) {
        if (value !== undefined) {
          span.setAttribute(key, value as AttributeValue);
        }
      }
    };

    // Record exception
    wrapped.recordException = (exception: Error | Record<string, unknown>): void => {
      if (exception instanceof Error) {
        span.recordException(exception);
      } else {
        span.recordException({
          name: String(exception.type || 'Error'),
          message: String(exception.message || 'Unknown error'),
          stackTrace: String(exception.stackTrace || ''),
        });
      }
    };

    // Set status
    wrapped.setStatus = (status: SpanStatusCode, description?: string): void => {
      span.setStatus({
        code: status,
        description,
      });
    };

    // Add event
    wrapped.addEvent = (name: string, attributes?: SpanAttributes): void => {
      span.addEvent(name, attributes as Record<string, AttributeValue>);
    };

    return wrapped;
  }

  /**
   * Get service attributes for all spans
   */
  private getServiceAttributes(): SpanAttributes {
    return {
      'service.name': this.service.name,
      'service.version': this.service.version,
      'service.environment': this.service.environment,
      'service.instance.id': this.service.instanceId || 'unknown',
      'service.namespace': this.service.namespace || 'superinstance',
    };
  }

  // ========================================================================
  // Performance Tracking
  // ========================================================================

  /**
   * Track performance of a function
   */
  async trackPerformance<T>(
    name: string,
    fn: (span: SpanWrapper) => Promise<T> | T,
    attributes?: SpanAttributes
  ): Promise<{ result: T; metrics: PerformanceMetrics }> {
    const startTime = Date.now();
    const startMemory = process.memoryUsage();

    const span = this.startSpan(name, {
      ...attributes,
      'performance.tracking': 'true',
    });

    try {
      const result = await fn(span);

      const endTime = Date.now();
      const endMemory = process.memoryUsage();

      span.setAttributes({
        'performance.duration_ms': endTime - startTime,
        'performance.memory.heap.used': endMemory.heapUsed - startMemory.heapUsed,
      });

      span.setStatus({ code: SpanStatusCode.OK });

      return {
        result,
        metrics: {
          duration: endTime - startTime,
          startTime,
          endTime,
          memoryUsage: {
            heapUsed: endMemory.heapUsed,
            heapTotal: endMemory.heapTotal,
            external: endMemory.external,
          },
        },
      };
    } catch (error) {
      if (error instanceof Error) {
        span.recordException(error);
        span.setStatus({
          code: SpanStatusCode.ERROR,
          description: error.message,
        });
      }
      throw error;
    } finally {
      span.end();
    }
  }
}

// ============================================================================
// Factory Function
// ============================================================================

export function createTracer(
  service: ServiceIdentity,
  tracerName?: string
): Tracer {
  return new Tracer(service, tracerName);
}

// ============================================================================
// Context Utilities
// ============================================================================

/**
 * Extract trace context from headers
 */
export function extractTraceContext(headers: Headers | Record<string, string>): TraceContext {
  const h = headers instanceof Headers ? headers : new Headers(headers);

  const traceParent = h.get('traceparent') || h.get('uber-trace-id');

  if (traceParent) {
    // Parse traceparent header: version-traceId-spanId-flags
    const parts = traceParent.split('-');
    if (parts.length >= 3) {
      return {
        traceId: parts[1],
        spanId: parts[2],
      };
    }
  }

  return {
    traceId: h.get('x-trace-id') || uuidv4(),
    spanId: h.get('x-span-id') || uuidv4().substring(0, 16),
  };
}

/**
 * Inject trace context into headers
 */
export function injectTraceContext(
  traceContext: TraceContext,
  headers: Headers | Record<string, string>
): void {
  const h = headers instanceof Headers ? headers : new Headers(headers);

  h.set('traceparent', `00-${traceContext.traceId}-${traceContext.spanId}-01`);
  h.set('x-trace-id', traceContext.traceId);
  h.set('x-span-id', traceContext.spanId);
}

/**
 * Generate correlation ID
 */
export function generateCorrelationId(): string {
  return `corr_${uuidv4()}`;
}
