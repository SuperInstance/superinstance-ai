/**
 * @superinstance/observability - Main Export
 *
 * OpenTelemetry-based observability system for SuperInstance.AI
 * providing distributed tracing, structured logging, and metrics.
 */

// Types
export type {
  ServiceIdentity,
  TraceContext,
  CorrelationContext,
  SpanAttributes,
  LogLevel,
  LogEntry,
  ErrorInfo,
  MetricType,
  MetricOptions,
  HistogramMetricOptions,
  ObservabilityConfig,
  TracingConfig,
  LoggingConfig,
  MetricsConfig,
  ExporterConfig,
  InstrumentationConfig,
  InstrumentationHooks,
  InstrumentationContext,
  HealthStatus,
  HealthCheck,
  PerformanceMetrics,
  DistributedContext,
  ContextEntry,
  ContextMetadata,
  SpanWrapper,
  TraceExport,
  ExportedSpan,
  SpanEvent,
  SpanLink,
} from './types';

export { LogLevel } from './types';

// Tracing
export { Tracer } from './tracing/Tracer';
export { createTracer } from './tracing/Tracer';
export { TraceManager } from './tracing/TraceManager';
export { createTraceManager } from './tracing/TraceManager';
export {
  initGlobalTraceManager,
  getGlobalTraceManager,
  destroyGlobalTraceManager,
} from './tracing/TraceManager';
export {
  extractTraceContext,
  injectTraceContext,
  generateCorrelationId,
} from './tracing/Tracer';

// Logging
export { Logger } from './logging/Logger';
export { createLogger } from './logging/Logger';
export {
  initGlobalLogger,
  getGlobalLogger,
  destroyGlobalLogger,
} from './logging/Logger';

// Metrics
export { MetricsManager } from './metrics/Metrics';
export { createMetricsManager } from './metrics/Metrics';
export {
  initGlobalMetricsManager,
  getGlobalMetricsManager,
  destroyGlobalMetricsManager,
} from './metrics/Metrics';

// Instrumentation
export { AutoInstrumentation } from './instrumentation/autoInstrumentation';
export { setupAutoInstrumentation } from './instrumentation/autoInstrumentation';
export {
  createHonoMiddleware,
  createCfWorkerMiddleware,
  createExpressMiddleware,
  extractTraceContextFromRequest,
  injectTraceContextToResponse,
} from './instrumentation/middleware';
export type {
  ObservabilityMiddlewareOptions,
  CfWorkerMiddlewareOptions,
  ExpressMiddlewareOptions,
} from './instrumentation/middleware';

// Initialization
export { initOpenTelemetry, shutdownOpenTelemetry } from './init';
export type { InitOptions } from './init';

// ============================================================================
// Convenience Functions
// ============================================================================

import type { ObservabilityConfig, ServiceIdentity } from './types';
import { initOpenTelemetry as initOtel } from './init';
import { TraceManager } from './tracing/TraceManager';
import { Logger } from './logging/Logger';
import { MetricsManager } from './metrics/Metrics';
import { AutoInstrumentation } from './instrumentation/autoInstrumentation';

/**
 * Initialize complete observability system
 */
export function initObservability(
  service: ServiceIdentity,
  config: ObservabilityConfig
): {
  sdk: ReturnType<typeof initOtel>;
  tracer: TraceManager;
  logger: Logger;
  metrics: MetricsManager;
  instrumentation: AutoInstrumentation;
} {
  // Initialize OpenTelemetry SDK
  const sdk = initOtel({ service, config });

  // Initialize components
  const tracer = new TraceManager(service, config.tracing);
  const logger = new Logger(service.name, config.logging);
  const metrics = new MetricsManager(service, config.metrics);
  const instrumentation = new AutoInstrumentation(service, config);

  return {
    sdk,
    tracer,
    logger,
    metrics,
    instrumentation,
  };
}

/**
 * Create observability instance without global SDK
 */
export function createObservability(
  service: ServiceIdentity,
  config: ObservabilityConfig
): {
  tracer: TraceManager;
  logger: Logger;
  metrics: MetricsManager;
} {
  const tracer = new TraceManager(service, config.tracing);
  const logger = new Logger(service.name, config.logging);
  const metrics = new MetricsManager(service, config.metrics);

  return {
    tracer,
    logger,
    metrics,
  };
}
