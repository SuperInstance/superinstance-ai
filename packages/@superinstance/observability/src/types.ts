/**
 * @superinstance/observability - Core Type Definitions
 *
 * OpenTelemetry-based observability system with distributed tracing,
 * structured logging, and metrics collection.
 */

import { Span, SpanStatusCode, SpanKind } from '@opentelemetry/api';

// ============================================================================
// Service Identity
// ============================================================================

export interface ServiceIdentity {
  name: string;
  version: string;
  environment: 'development' | 'staging' | 'production';
  instanceId?: string;
  namespace?: string;
}

// ============================================================================
// Trace Context
// ============================================================================

export interface TraceContext {
  traceId: string;
  spanId: string;
  parentSpanId?: string;
  traceState?: string;
  baggage?: Record<string, string>;
}

export interface CorrelationContext {
  correlationId: string;
  sessionId?: string;
  userId?: string;
  requestId?: string;
  projectId?: string;
}

// ============================================================================
// Span Attributes
// ============================================================================

export interface SpanAttributes {
  // HTTP attributes (following OpenTelemetry semantic conventions)
  'http.method'?: string;
  'http.url'?: string;
  'http.status_code'?: number;
  'http.route'?: string;
  'http.user_agent'?: string;
  'http.request_content_length'?: number;
  'http.response_content_length'?: number;

  // Database attributes
  'db.system'?: string;
  'db.name'?: string;
  'db.statement'?: string;
  'db.operation'?: string;
  'db.sql.table'?: string;

  // RPC/GraphQL attributes
  'rpc.system'?: string;
  'rpc.service'?: string;
  'rpc.method'?: string;
  'graphql.operation.name'?: string;
  'graphql.operation.type'?: string;

  // Messaging attributes
  'messaging.system'?: string;
  'messaging.destination'?: string;
  'messaging.message_id'?: string;

  // AI/ML attributes
  'ai.model.name'?: string;
  'ai.model.provider'?: string;
  'ai.prompt.tokens'?: number;
  'ai.completion.tokens'?: number;
  'ai.total.tokens'?: number;
  'ai.response.time'?: number;

  // Application attributes
  'app.user.id'?: string;
  'app.session.id'?: string;
  'app.project.id'?: string;
  'app.agent.type'?: string;
  'app.file.path'?: string;

  // Error attributes
  'error.type'?: string;
  'error.message'?: string;
  'error.stack_trace'?: string;

  // Custom attributes
  [key: string]: string | number | boolean | undefined | string[];
}

// ============================================================================
// Log Levels
// ============================================================================

export enum LogLevel {
  TRACE = 'trace',
  DEBUG = 'debug',
  INFO = 'info',
  WARN = 'warn',
  ERROR = 'error',
  FATAL = 'fatal',
}

// ============================================================================
// Log Entry
// ============================================================================

export interface LogEntry {
  level: LogLevel;
  message: string;
  timestamp: number;
  traceContext?: TraceContext;
  correlationContext?: CorrelationContext;
  attributes?: Record<string, unknown>;
  error?: ErrorInfo;
  stackTrace?: string;
}

export interface ErrorInfo {
  type: string;
  message: string;
  code?: string;
  stack?: string;
  cause?: ErrorInfo;
}

// ============================================================================
// Metrics
// ============================================================================

export enum MetricType {
  COUNTER = 'counter',
  GAUGE = 'gauge',
  HISTOGRAM = 'histogram',
  UP_DOWN_COUNTER = 'up_down_counter',
}

export interface MetricOptions {
  name: string;
  description?: string;
  unit?: string;
  attributes?: Record<string, string | number | boolean>;
  valueType?: 'int' | 'double' | 'boolean';
}

export interface HistogramMetricOptions extends MetricOptions {
  buckets?: number[];
  explicitBoundaries?: number[];
}

// ============================================================================
// Observability Configuration
// ============================================================================

export interface ObservabilityConfig {
  service: ServiceIdentity;
  tracing?: TracingConfig;
  logging?: LoggingConfig;
  metrics?: MetricsConfig;
  exporters?: ExporterConfig;
}

export interface TracingConfig {
  enabled: boolean;
  sampleRate: number;
  batchTimeout?: number;
  batchCount?: number;
  maxQueueSize?: number;
  exporter?: 'otlp-grpc' | 'otlp-http' | 'console' | 'none';
  propagators?: Array<'trace-context' | 'b3' | 'jaeger'>;
  instrumentations?: InstrumentationConfig[];
}

export interface LoggingConfig {
  level: LogLevel;
  format: 'json' | 'pretty';
  destination?: 'console' | 'file' | 'otlp';
  filePath?: string;
  includeTraceContext: boolean;
  includeCorrelationContext: boolean;
  redactionFields?: string[];
}

export interface MetricsConfig {
  enabled: boolean;
  exporter?: 'otlp-grpc' | 'otlp-http' | 'console' | 'prometheus';
  exportInterval?: number;
  exportTimeout?: number;
  defaultDimensions?: Record<string, string>;
}

export interface ExporterConfig {
  otlp?: {
    endpoint?: string;
    headers?: Record<string, string>;
    compression?: 'gzip' | 'none';
    timeout?: number;
  };
  prometheus?: {
    port?: number;
    endpoint?: string;
  };
}

// ============================================================================
// Instrumentation
// ============================================================================

export interface InstrumentationConfig {
  type: 'http' | 'fetch' | 'ws' | 'graphql' | 'database' | 'custom';
  enabled: boolean;
  options?: Record<string, unknown>;
}

export interface InstrumentationHooks {
  preRequest?: (context: InstrumentationContext) => void;
  postRequest?: (context: InstrumentationContext) => void;
  onError?: (context: InstrumentationContext, error: Error) => void;
}

export interface InstrumentationContext {
  span: Span;
  request: Request | any;
  attributes: SpanAttributes;
}

// ============================================================================
// Health & Status
// ============================================================================

export interface HealthStatus {
  status: 'healthy' | 'degraded' | 'unhealthy';
  timestamp: number;
  checks: Record<string, HealthCheck>;
}

export interface HealthCheck {
  status: 'pass' | 'fail' | 'warn';
  message?: string;
  duration?: number;
  lastCheck?: number;
}

// ============================================================================
// Performance
// ============================================================================

export interface PerformanceMetrics {
  duration: number;
  startTime: number;
  endTime: number;
  memoryUsage?: {
    heapUsed: number;
    heapTotal: number;
    external: number;
  };
  cpuUsage?: {
    user: number;
    system: number;
  };
}

// ============================================================================
// Distributed Context
// ============================================================================

export interface DistributedContext {
  traceId: string;
  spanId: string;
  baggage: Map<string, string>;
  entries: ContextEntry[];
}

export interface ContextEntry {
  key: string;
  value: string;
  metadata?: ContextMetadata;
}

export interface ContextMetadata {
  entryTtl?: number;
  entryMetadata?: string;
}

// ============================================================================
// Span Wrapper
// ============================================================================

export interface SpanWrapper extends Span {
  setAttributes(attributes: SpanAttributes): void;
  setAttribute(key: keyof SpanAttributes | string, value: SpanAttributes[keyof SpanAttributes]): void;
  recordException(exception: Error | ErrorInfo): void;
  setStatus(status: SpanStatusCode, description?: string): void;
  addEvent(name: string, attributes?: SpanAttributes): void;
}

// ============================================================================
// Export Types
// ============================================================================

export interface TraceExport {
  traceId: string;
  spans: ExportedSpan[];
  startTime: number;
  endTime: number;
  service: ServiceIdentity;
}

export interface ExportedSpan {
  traceId: string;
  spanId: string;
  parentSpanId?: string;
  name: string;
  kind: SpanKind;
  startTime: number;
  endTime: number;
  status: SpanStatusCode;
  attributes: SpanAttributes;
  events: SpanEvent[];
  links: SpanLink[];
}

export interface SpanEvent {
  name: string;
  timestamp: number;
  attributes: SpanAttributes;
}

export interface SpanLink {
  traceId: string;
  spanId: string;
  attributes?: SpanAttributes;
}
