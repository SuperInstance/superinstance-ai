/**
 * TraceManager - High-level Trace Management
 *
 * Provides simplified API for common tracing patterns
 * and automatic instrumentation.
 */

import { Tracer } from './Tracer';
import type {
  ServiceIdentity,
  TraceContext,
  SpanAttributes,
  ObservabilityConfig,
} from '../types';

// ============================================================================
// TraceManager Class
// ============================================================================

export class TraceManager {
  private tracer: Tracer;
  private config: ObservabilityConfig['tracing'];
  private service: ServiceIdentity;

  constructor(service: ServiceIdentity, config: ObservabilityConfig['tracing'] = {}) {
    this.service = service;
    this.config = {
      enabled: config.enabled ?? true,
      sampleRate: config.sampleRate ?? 1.0,
      batchTimeout: config.batchTimeout ?? 5000,
      batchCount: config.batchCount ?? 100,
      exporter: config.exporter ?? 'console',
      propagators: config.propagators ?? ['trace-context'],
      instrumentations: config.instrumentations ?? [],
    };

    this.tracer = new Tracer(service, '@superinstance/trace-manager');
  }

  // ========================================================================
  // Convenience Methods
  // ========================================================================

  /**
   * Trace an async function
   */
  async trace<T>(
    name: string,
    fn: (span: any) => Promise<T>,
    attributes?: SpanAttributes
  ): Promise<T> {
    if (!this.config.enabled) {
      return fn(null as any);
    }

    return this.tracer.withSpan(name, fn, attributes);
  }

  /**
   * Trace a function with error handling
   */
  async traceSafe<T>(
    name: string,
    fn: (span: any) => Promise<T>,
    attributes?: SpanAttributes,
    fallback?: T
  ): Promise<T | null> {
    if (!this.config.enabled) {
      try {
        return await fn(null as any);
      } catch {
        return fallback ?? null;
      }
    }

    const span = this.tracer.startSpan(name, attributes);

    try {
      const result = await fn(span);
      span.setStatus({ code: 1 }); // OK
      return result;
    } catch (error) {
      span.recordException(error as Error);
      span.setStatus({ code: 2, description: (error as Error).message });
      return fallback ?? null;
    } finally {
      span.end();
    }
  }

  /**
   * Trace a synchronous function
   */
  traceSync<T>(
    name: string,
    fn: (span: any) => T,
    attributes?: SpanAttributes
  ): T {
    if (!this.config.enabled) {
      return fn(null as any);
    }

    const span = this.tracer.startSpan(name, attributes);

    try {
      const result = fn(span);
      span.setStatus({ code: 1 });
      return result;
    } catch (error) {
      span.recordException(error as Error);
      span.setStatus({ code: 2, description: (error as Error).message });
      throw error;
    } finally {
      span.end();
    }
  }

  // ========================================================================
  // HTTP Request Tracing
  // ========================================================================

  /**
   * Trace an HTTP request
   */
  async traceRequest<T>(
    url: string,
    fn: (span: any) => Promise<T>,
    method: string = 'GET',
    headers?: HeadersInit
  ): Promise<T> {
    const attributes: SpanAttributes = {
      'http.method': method,
      'http.url': url,
      'http.user_agent': typeof headers !== 'undefined' ?
        this.extractUserAgent(headers) : undefined,
    };

    return this.trace(`HTTP ${method} ${url}`, fn, attributes);
  }

  /**
   * Create HTTP middleware for Express/Fetch
   */
  createHttpMiddleware() {
    return async (req: any, res: any, next: any) => {
      if (!this.config.enabled) {
        return next();
      }

      const span = this.tracer.startSpan(`HTTP ${req.method}`, {
        'http.method': req.method,
        'http.url': req.url,
        'http.route': req.route?.path,
        'http.user_agent': req.headers['user-agent'],
        'http.remote_addr': req.ip || req.socket.remoteAddress,
      });

      // Attach span to request for downstream use
      req.span = span;
      req.traceContext = this.tracer.getTraceContext();

      // Listen for response finish
      res.on('finish', () => {
        span.setAttributes({
          'http.status_code': res.statusCode,
          'http.response_content_length': res.getHeader('content-length'),
        });

        if (res.statusCode >= 400) {
          span.setStatus({
            code: 2,
            description: `HTTP ${res.statusCode}`,
          });
        } else {
          span.setStatus({ code: 1 });
        }

        span.end();
      });

      next();
    };
  }

  // ========================================================================
  // Agent/Workflow Tracing
  // ========================================================================

  /**
   * Trace an AI agent action
   */
  async traceAgentAction<T>(
    agentType: string,
    action: string,
    fn: (span: any) => Promise<T>,
    context?: {
      sessionId?: string;
      userId?: string;
      projectId?: string;
    }
  ): Promise<T> {
    const attributes: SpanAttributes = {
      'app.agent.type': agentType,
      'app.agent.action': action,
      ...(context?.sessionId && { 'app.session.id': context.sessionId }),
      ...(context?.userId && { 'app.user.id': context.userId }),
      ...(context?.projectId && { 'app.project.id': context.projectId }),
    };

    return this.trace(`${agentType}: ${action}`, fn, attributes);
  }

  /**
   * Trace a file operation
   */
  async traceFileOperation<T>(
    operation: 'read' | 'write' | 'delete' | 'modify',
    filePath: string,
    fn: (span: any) => Promise<T>
  ): Promise<T> {
    const attributes: SpanAttributes = {
      'app.file.operation': operation,
      'app.file.path': filePath,
    };

    return this.trace(`File ${operation}: ${filePath}`, fn, attributes);
  }

  /**
   * Trace an LLM call
   */
  async traceLLMCall<T>(
    provider: string,
    model: string,
    fn: (span: any) => Promise<T>,
    promptTokens?: number
  ): Promise<T> {
    const attributes: SpanAttributes = {
      'ai.model.provider': provider,
      'ai.model.name': model,
      ...(promptTokens && { 'ai.prompt.tokens': promptTokens }),
    };

    return this.trace(`LLM Call: ${model}`, async (span) => {
      const result = await fn(span);

      // The span should be updated with token counts after the call
      return result;
    }, attributes);
  }

  // ========================================================================
  // Context Propagation
  // ========================================================================

  /**
   * Get current trace context
   */
  getTraceContext(): TraceContext {
    return this.tracer.getTraceContext();
  }

  /**
   * Create a child tracer with different service identity
   */
  createChildTracer(service: ServiceIdentity): Tracer {
    return new Tracer(service);
  }

  // ========================================================================
  // Utility Methods
  // ========================================================================

  private extractUserAgent(headers: HeadersInit): string | undefined {
    if (headers instanceof Headers) {
      return headers.get('user-agent') || undefined;
    }

    if (Array.isArray(headers)) {
      const entry = headers.find(([key]) => key.toLowerCase() === 'user-agent');
      return entry?.[1];
    }

    return headers['user-agent'] || headers['User-Agent'];
  }

  /**
   * Check if tracing is enabled
   */
  isEnabled(): boolean {
    return this.config.enabled;
  }

  /**
   * Get the underlying tracer
   */
  getTracer(): Tracer {
    return this.tracer;
  }
}

// ============================================================================
// Factory Function
// ============================================================================

export function createTraceManager(
  service: ServiceIdentity,
  config?: ObservabilityConfig['tracing']
): TraceManager {
  return new TraceManager(service, config);
}

// ============================================================================
// Global Instance
// ============================================================================

let globalTraceManager: TraceManager | null = null;

export function initGlobalTraceManager(
  service: ServiceIdentity,
  config?: ObservabilityConfig['tracing']
): TraceManager {
  if (!globalTraceManager) {
    globalTraceManager = new TraceManager(service, config);
  }

  return globalTraceManager;
}

export function getGlobalTraceManager(): TraceManager | null {
  return globalTraceManager;
}

export function destroyGlobalTraceManager(): void {
  globalTraceManager = null;
}
