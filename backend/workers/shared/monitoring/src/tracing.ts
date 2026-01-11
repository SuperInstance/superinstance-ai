/**
 * Distributed Tracing Module
 *
 * Implements W3C Trace Context for distributed tracing across workers.
 * Provides trace ID propagation, span creation, and trace context management.
 *
 * @module monitoring/tracing
 */

// ============================================================================
// Types
// ============================================================================

/**
 * Trace context following W3C Trace Context specification
 * https://www.w3.org/TR/trace-context/
 */
export interface TraceContext {
  traceId: string;
  spanId: string;
  parentSpanId?: string;
  sampled: boolean;
  baggage?: Record<string, string>;
}

/**
 * Span representing a unit of work in a distributed trace
 */
export interface Span {
  traceId: string;
  spanId: string;
  parentSpanId?: string;
  name: string;
  startTime: number;
  endTime?: number;
  duration?: number;
  tags: Record<string, string | number | boolean>;
  status: 'ok' | 'error';
  error?: Error;
  service: string;
  resource?: string;
}

/**
 * Span events for timeline tracking
 */
export interface SpanEvent {
  name: string;
  timestamp: number;
  attributes?: Record<string, string | number | boolean>;
}

/**
 * Span links for causal relationships
 */
export interface SpanLink {
  traceId: string;
  spanId: string;
  attributes?: Record<string, string>;
}

/**
 * Trace propagation headers
 */
export interface TraceHeaders {
  traceparent: string;
  tracestate?: string;
  baggage?: string;
}

// ============================================================================
// Trace ID Generation
// ============================================================================

/**
 * Generate a random span ID (16 hex characters)
 */
export function generateSpanId(): string {
  return Array.from(crypto.getRandomValues(new Uint8Array(8)))
    .map(b => b.toString(16).padStart(2, '0'))
    .join('');
}

/**
 * Generate a random trace ID (32 hex characters)
 */
export function generateTraceId(): string {
  return Array.from(crypto.getRandomValues(new Uint8Array(16)))
    .map(b => b.toString(16).padStart(2, '0'))
    .join('');
}

/**
 * Generate a correlation ID for request tracking
 */
export function generateCorrelationId(): string {
  return `corr_${Date.now()}_${generateSpanId().slice(0, 8)}`;
}

// ============================================================================
// Trace Context Extraction/Injection
// ============================================================================

/**
 * Extract trace context from headers
 * Supports W3C traceparent format: 00-traceId-spanId-traceFlags
 */
export function extractTraceContext(headers: Headers): TraceContext | null {
  const traceParent = headers.get('traceparent');
  if (!traceParent) return null;

  // W3C trace context format: version-traceId-parentId-flags
  const parts = traceParent.split('-');
  if (parts.length < 4) return null;

  const version = parts[0];
  if (version !== '00') return null; // Only support version 00

  const traceId = parts[1];
  const spanId = parts[2];
  const flags = parts[3];

  // Parse trace flags
  const sampled = flags.endsWith('1') || flags.endsWith('3') || flags.endsWith('5') || flags.endsWith('7');

  // Extract baggage if present
  let baggage: Record<string, string> | undefined;
  const baggageHeader = headers.get('baggage');
  if (baggageHeader) {
    baggage = parseBaggage(baggageHeader);
  }

  return {
    traceId,
    spanId,
    sampled,
    baggage,
  };
}

/**
 * Create trace context headers for propagation
 */
export function createTraceHeaders(context: TraceContext): HeadersInit {
  const flags = context.sampled ? '01' : '00';

  const headers: Record<string, string> = {
    'traceparent': `00-${context.traceId}-${context.spanId}-${flags}`,
  };

  // Add baggage if present
  if (context.baggage && Object.keys(context.baggage).length > 0) {
    const baggage = Object.entries(context.baggage)
      .map(([k, v]) => `${encodeURIComponent(k)}=${encodeURIComponent(v)}`)
      .join('&');
    headers['baggage'] = baggage;
  }

  return headers;
}

/**
 * Parse baggage header
 */
function parseBaggage(baggage: string): Record<string, string> {
  const result: Record<string, string> = {};

  for (const part of baggage.split('&')) {
    const eqIndex = part.indexOf('=');
    if (eqIndex > 0) {
      const key = decodeURIComponent(part.slice(0, eqIndex));
      const value = decodeURIComponent(part.slice(eqIndex + 1));
      result[key] = value;
    }
  }

  return result;
}

/**
 * Inject trace context into existing headers
 */
export function injectTraceContext(headers: Headers, context: TraceContext): void {
  const traceHeaders = createTraceHeaders(context);

  for (const [key, value] of Object.entries(traceHeaders)) {
    headers.set(key, value);
  }
}

// ============================================================================
// Span Management
// ============================================================================

const activeSpans = new Map<string, Span>();

/**
 * Create a new span
 */
export function createSpan(
  name: string,
  parentContext?: TraceContext,
  options?: {
    service?: string;
    resource?: string;
    tags?: Record<string, string | number | boolean>;
  }
): Span {
  const traceId = parentContext?.traceId || generateTraceId();
  const spanId = generateSpanId();

  const span: Span = {
    traceId,
    spanId,
    parentSpanId: parentContext?.spanId,
    name,
    startTime: Date.now(),
    tags: options?.tags || {},
    status: 'ok',
    service: options?.service || 'unknown',
    resource: options?.resource,
  };

  activeSpans.set(spanId, span);

  return span;
}

/**
 * Finish a span and record its duration
 */
export function finishSpan(
  span: Span,
  options?: {
    tags?: Record<string, string | number | boolean>;
    error?: Error;
  }
): Span {
  span.endTime = Date.now();
  span.duration = span.endTime - span.startTime;

  if (options?.tags) {
    span.tags = { ...span.tags, ...options.tags };
  }

  if (options?.error) {
    span.status = 'error';
    span.error = options.error;
  }

  activeSpans.delete(span.spanId);

  return span;
}

/**
 * Get active span by ID
 */
export function getActiveSpan(spanId: string): Span | undefined {
  return activeSpans.get(spanId);
}

/**
 * Get all active spans
 */
export function getAllActiveSpans(): Span[] {
  return Array.from(activeSpans.values());
}

/**
 * Add event to span
 */
export function addSpanEvent(span: Span, event: SpanEvent): void {
  if (!span.tags.events) {
    span.tags.events = [];
  }
  (span.tags.events as SpanEvent[]).push(event);
}

/**
 * Add link to span
 */
export function addSpanLink(span: Span, link: SpanLink): void {
  if (!span.tags.links) {
    span.tags.links = [];
  }
  (span.tags.links as SpanLink[]).push(link);
}

/**
 * Create child span from parent
 */
export function createChildSpan(
  parent: Span,
  name: string,
  options?: {
    tags?: Record<string, string | number | boolean>;
    resource?: string;
  }
): Span {
  return createSpan(name, {
    traceId: parent.traceId,
    spanId: parent.spanId,
    sampled: true,
  }, {
    service: parent.service,
    resource: options?.resource || parent.resource,
    tags: options?.tags,
  });
}

// ============================================================================
// Trace Export
// ============================================================================

/**
 * Export span in OpenTelemetry format
 */
export function exportSpanOTel(span: Span): Record<string, unknown> {
  return {
    traceId: span.traceId,
    spanId: span.spanId,
    parentSpanId: span.parentSpanId,
    name: span.name,
    startTimeUnixNano: span.startTime * 1_000_000,
    endTimeUnixNano: (span.endTime || span.startTime) * 1_000_000,
    durationNano: (span.duration || 0) * 1_000_000,
    attributes: {
      ...span.tags,
      'service.name': span.service,
      'service.resource': span.resource,
    },
    status: {
      code: span.status === 'error' ? 2 : 1,
      message: span.error?.message,
    },
    kind: 1, // SPAN_KIND_INTERNAL
  };
}

/**
 * Export span in Cloudflare Tracing format
 */
export function exportSpanCloudflare(span: Span): Record<string, unknown> {
  return {
    traceId: span.traceId,
    spanId: span.spanId,
    parentSpanId: span.parentSpanId,
    name: span.name,
    duration: span.duration,
    startTime: span.startTime,
    endTime: span.endTime,
    service: span.service,
    resource: span.resource,
    tags: span.tags,
    status: span.status,
    error: span.error ? {
      message: span.error.message,
      stack: span.error.stack,
    } : undefined,
  };
}

/**
 * Export span in JSON format for logging
 */
export function exportSpanJSON(span: Span): string {
  return JSON.stringify({
    trace: span.traceId,
    span: span.spanId,
    parent: span.parentSpanId,
    name: span.name,
    start: span.startTime,
    end: span.endTime,
    duration: span.duration,
    service: span.service,
    resource: span.resource,
    tags: span.tags,
    status: span.status,
    error: span.error?.message,
  });
}

// ============================================================================
// Trace Propagation Middleware
// ============================================================================

/**
 * Create a trace propagation middleware for fetch
 */
export function createTracePropagationMiddleware(serviceName: string) {
  return async (
    request: Request,
    init?: RequestInit
  ): Promise<{ request: Request; init: RequestInit; context: TraceContext }> => {
    // Extract incoming trace context
    let context = extractTraceContext(request.headers);

    // Create new context if none exists
    if (!context) {
      context = {
        traceId: generateTraceId(),
        spanId: generateSpanId(),
        sampled: true,
      };
    }

    // Create a new span for this request
    const span = createSpan(
      `${request.method} ${new URL(request.url).pathname}`,
      context,
      { service: serviceName }
    );

    // Add trace headers to outgoing request if we're making a sub-request
    const headers = new Headers(init?.headers || request.headers);
    injectTraceContext(headers, {
      traceId: span.traceId,
      spanId: span.spanId,
      sampled: context.sampled,
    });

    return {
      request,
      init: { ...init, headers: Object.fromEntries(headers.entries()) },
      context: {
        traceId: span.traceId,
        spanId: span.spanId,
        sampled: context.sampled,
      },
    };
  };
}

// ============================================================================
// Utility Functions
// ============================================================================

/**
 * Format trace ID for display
 */
export function formatTraceId(traceId: string): string {
  return traceId.slice(0, 16);
}

/**
 * Validate trace ID format
 */
export function isValidTraceId(traceId: string): boolean {
  return /^[a-f0-9]{32}$/i.test(traceId);
}

/**
 * Validate span ID format
 */
export function isValidSpanId(spanId: string): boolean {
  return /^[a-f0-9]{16}$/i.test(spanId);
}

/**
 * Create a trace summary
 */
export function createTraceSummary(spans: Span[]): {
  traceId: string;
  spanCount: number;
  totalDuration: number;
  services: string[];
  errors: number;
  rootSpan: Span | null;
} {
  if (spans.length === 0) {
    return {
      traceId: '',
      spanCount: 0,
      totalDuration: 0,
      services: [],
      errors: 0,
      rootSpan: null,
    };
  }

  const traceId = spans[0].traceId;
  const rootSpan = spans.find(s => !s.parentSpanId) || spans[0];
  const services = [...new Set(spans.map(s => s.service))];
  const errors = spans.filter(s => s.status === 'error').length;
  const totalDuration = Math.max(...spans.map(s => s.duration || 0));

  return {
    traceId,
    spanCount: spans.length,
    totalDuration,
    services,
    errors,
    rootSpan,
  };
}
