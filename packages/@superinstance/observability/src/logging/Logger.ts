/**
 * Logger - Structured Logging with OpenTelemetry Integration
 *
 * Provides structured logging capabilities with automatic correlation ID
 * management, trace context injection, and redaction support.
 */

import pino from 'pino';
import { v4 as uuidv4 } from 'uuid';
import { trace, context as otelContext } from '@opentelemetry/api';

import type {
  LogLevel,
  LogEntry,
  TraceContext,
  CorrelationContext,
  LoggingConfig,
  ErrorInfo,
} from '../types';

// ============================================================================
// Logger Class
// ============================================================================

export class Logger {
  private pino: pino.Logger;
  private config: Required<LoggingConfig>;
  private correlationContext: CorrelationContext;
  private redactionFields: Set<string>;

  constructor(
    serviceName: string,
    config: LoggingConfig = {}
  ) {
    this.config = {
      level: config.level ?? LogLevel.INFO,
      format: config.format ?? 'json',
      destination: config.destination ?? 'console',
      filePath: config.filePath ?? '/var/log/superinstance.log',
      includeTraceContext: config.includeTraceContext ?? true,
      includeCorrelationContext: config.includeCorrelationContext ?? true,
      redactionFields: config.redactionFields ?? [
        'password', 'token', 'apiKey', 'secret', 'creditCard',
        'ssn', 'authorization', 'cookie', 'session.token'
      ],
    };

    this.redactionFields = new Set(this.config.redactionFields);

    // Initialize Pino logger
    const pinoConfig: pino.LoggerOptions = {
      level: this.config.level,
      formatters: {
        level: (label) => {
          return { level: label };
        },
      },
      timestamp: pino.stdTimeFunctions.isoTime,
      serializers: {
        err: pino.stdSerializers.err,
        error: pino.stdSerializers.err,
      },
      redact: {
        paths: Array.from(this.redactionFields).map((field) => `*.${field}`),
        remove: true,
      },
    };

    // Configure destination
    if (this.config.destination === 'file' && this.config.filePath) {
      pinoConfig.transport = {
        target: 'pino/file',
        options: { destination: this.config.filePath },
      };
    } else if (this.config.format === 'pretty') {
      pinoConfig.transport = {
        target: 'pino-pretty',
        options: {
          colorize: true,
          translateTime: 'SYS:standard',
          ignore: 'pid,hostname',
        },
      };
    }

    this.pino = pino(pinoConfig);

    // Initialize correlation context
    this.correlationContext = {
      correlationId: uuidv4(),
    };
  }

  // ========================================================================
  // Log Methods
  // ========================================================================

  /**
   * Log at TRACE level
   */
  trace(message: string, meta?: Record<string, unknown>): void {
    this.log(LogLevel.TRACE, message, meta);
  }

  /**
   * Log at DEBUG level
   */
  debug(message: string, meta?: Record<string, unknown>): void {
    this.log(LogLevel.DEBUG, message, meta);
  }

  /**
   * Log at INFO level
   */
  info(message: string, meta?: Record<string, unknown>): void {
    this.log(LogLevel.INFO, message, meta);
  }

  /**
   * Log at WARN level
   */
  warn(message: string, meta?: Record<string, unknown>): void {
    this.log(LogLevel.WARN, message, meta);
  }

  /**
   * Log at ERROR level
   */
  error(message: string, error?: Error | ErrorInfo | unknown, meta?: Record<string, unknown>): void {
    const errorInfo = this.extractErrorInfo(error);

    this.log(LogLevel.ERROR, message, {
      ...meta,
      error: errorInfo,
    });
  }

  /**
   * Log at FATAL level
   */
  fatal(message: string, error?: Error | ErrorInfo | unknown, meta?: Record<string, unknown>): void {
    const errorInfo = this.extractErrorInfo(error);

    this.log(LogLevel.FATAL, message, {
      ...meta,
      error: errorInfo,
    });
  }

  /**
   * Generic log method
   */
  log(level: LogLevel, message: string, meta?: Record<string, unknown>): void {
    const entry: LogEntry = {
      level,
      message,
      timestamp: Date.now(),
      attributes: this.redactFields(meta || {}),
    };

    // Add trace context if enabled
    if (this.config.includeTraceContext) {
      entry.traceContext = this.getCurrentTraceContext();
    }

    // Add correlation context if enabled
    if (this.config.includeCorrelationContext) {
      entry.correlationContext = { ...this.correlationContext };
    }

    // Log using Pino
    this.pino[level](this.buildLogObject(entry));
  }

  // ========================================================================
  // Correlation Management
  // ========================================================================

  /**
   * Set correlation ID
   */
  setCorrelationId(correlationId: string): void {
    this.correlationContext.correlationId = correlationId;
  }

  /**
   * Set session ID
   */
  setSessionId(sessionId: string): void {
    this.correlationContext.sessionId = sessionId;
  }

  /**
   * Set user ID
   */
  setUserId(userId: string): void {
    this.correlationContext.userId = userId;
  }

  /**
   * Set request ID
   */
  setRequestId(requestId: string): void {
    this.correlationContext.requestId = requestId;
  }

  /**
   * Set project ID
   */
  setProjectId(projectId: string): void {
    this.correlationContext.projectId = projectId;
  }

  /**
   * Set full correlation context
   */
  setCorrelationContext(context: Partial<CorrelationContext>): void {
    this.correlationContext = {
      ...this.correlationContext,
      ...context,
      correlationId: context.correlationId || this.correlationContext.correlationId,
    };
  }

  /**
   * Get current correlation context
   */
  getCorrelationContext(): CorrelationContext {
    return { ...this.correlationContext };
  }

  /**
   * Clear correlation context
   */
  clearCorrelationContext(): void {
    this.correlationContext = {
      correlationId: uuidv4(),
    };
  }

  /**
   * Run function with correlation context
   */
  withCorrelation<T>(
    context: Partial<CorrelationContext>,
    fn: () => T
  ): T {
    const previousContext = { ...this.correlationContext };
    this.setCorrelationContext(context);

    try {
      return fn();
    } finally {
      this.correlationContext = previousContext;
    }
  }

  // ========================================================================
  // Specialized Logging
  // ========================================================================

  /**
   * Log HTTP request
   */
  logRequest(
    method: string,
    url: string,
    meta?: {
      statusCode?: number;
      duration?: number;
      userAgent?: string;
      ip?: string;
      requestId?: string;
    }
  ): void {
    this.info('HTTP Request', {
      event: 'http.request',
      'http.method': method,
      'http.url': url,
      ...(meta?.statusCode && { 'http.status_code': meta.statusCode }),
      ...(meta?.duration && { 'http.duration_ms': meta.duration }),
      ...(meta?.userAgent && { 'http.user_agent': meta.userAgent }),
      ...(meta?.ip && { 'http.remote_addr': meta.ip }),
      ...(meta?.requestId && { 'app.request.id': meta.requestId }),
    });
  }

  /**
   * Log HTTP response
   */
  logResponse(
    method: string,
    url: string,
    statusCode: number,
    duration: number,
    meta?: Record<string, unknown>
  ): void {
    const level = statusCode >= 400 ? LogLevel.ERROR : LogLevel.INFO;

    this.log(level, 'HTTP Response', {
      event: 'http.response',
      'http.method': method,
      'http.url': url,
      'http.status_code': statusCode,
      'http.duration_ms': duration,
      ...meta,
    });
  }

  /**
   * Log database query
   */
  logDatabaseQuery(
    database: string,
    operation: string,
    table?: string,
    duration?: number,
    error?: Error
  ): void {
    const level = error ? LogLevel.ERROR : LogLevel.DEBUG;

    this.log(level, 'Database Query', {
      event: 'database.query',
      'db.system': database,
      'db.operation': operation,
      ...(table && { 'db.sql.table': table }),
      ...(duration && { 'db.duration_ms': duration }),
      ...(error && { error: this.extractErrorInfo(error) }),
    });
  }

  /**
   * Log AI/LLM call
   */
  logAICall(
    provider: string,
    model: string,
    promptTokens: number,
    completionTokens: number,
    duration: number,
    meta?: Record<string, unknown>
  ): void {
    this.info('AI Call', {
      event: 'ai.call',
      'ai.model.provider': provider,
      'ai.model.name': model,
      'ai.prompt.tokens': promptTokens,
      'ai.completion.tokens': completionTokens,
      'ai.total.tokens': promptTokens + completionTokens,
      'ai.duration_ms': duration,
      ...meta,
    });
  }

  /**
   * Log agent action
   */
  logAgentAction(
    agentType: string,
    action: string,
    meta?: {
      status?: string;
      duration?: number;
      error?: Error;
      result?: unknown;
    }
  ): void {
    const level = meta?.error ? LogLevel.ERROR : LogLevel.INFO;

    this.log(level, 'Agent Action', {
      event: 'agent.action',
      'app.agent.type': agentType,
      'app.agent.action': action,
      ...(meta?.status && { 'app.agent.status': meta.status }),
      ...(meta?.duration && { 'app.agent.duration_ms': meta.duration }),
      ...(meta?.result && { 'app.agent.result': meta.result }),
      ...(meta?.error && { error: this.extractErrorInfo(meta.error) }),
    });
  }

  // ========================================================================
  // Helper Methods
  // ========================================================================

  /**
   * Get current trace context from OpenTelemetry
   */
  private getCurrentTraceContext(): TraceContext | undefined {
    const currentSpan = trace.getSpan(otelContext.active());

    if (!currentSpan) {
      return undefined;
    }

    const spanContext = currentSpan.spanContext();

    return {
      traceId: spanContext.traceId,
      spanId: spanContext.spanId,
      traceState: spanContext.traceState?.serialize(),
    };
  }

  /**
   * Extract error information from Error or ErrorInfo
   */
  private extractErrorInfo(error?: Error | ErrorInfo | unknown): ErrorInfo | undefined {
    if (!error) {
      return undefined;
    }

    if (error instanceof Error) {
      return {
        type: error.name,
        message: error.message,
        stack: error.stack,
      };
    }

    if (typeof error === 'object' && error !== null) {
      const err = error as Record<string, unknown>;

      if ('type' in err && 'message' in err) {
        return {
          type: String(err.type),
          message: String(err.message),
          code: err.code ? String(err.code) : undefined,
          stack: err.stack ? String(err.stack) : undefined,
        };
      }
    }

    return {
      type: 'UnknownError',
      message: String(error),
    };
  }

  /**
   * Redact sensitive fields from metadata
   */
  private redactFields(meta: Record<string, unknown>): Record<string, unknown> {
    const redacted: Record<string, unknown> = {};

    for (const [key, value] of Object.entries(meta)) {
      const keyLower = key.toLowerCase();

      // Check if field should be redacted
      if (this.redactionFields.has(key) || this.redactionFields.has(keyLower)) {
        redacted[key] = '[REDACTED]';
      } else if (typeof value === 'object' && value !== null && !Array.isArray(value)) {
        // Recursively redact nested objects
        redacted[key] = this.redactFields(value as Record<string, unknown>);
      } else if (Array.isArray(value)) {
        // Redact arrays
        redacted[key] = value.map((item) => {
          if (typeof item === 'object' && item !== null && !Array.isArray(item)) {
            return this.redactFields(item as Record<string, unknown>);
          }
          return item;
        });
      } else {
        redacted[key] = value;
      }
    }

    return redacted;
  }

  /**
   * Build log object for Pino
   */
  private buildLogObject(entry: LogEntry): Record<string, unknown> {
    const obj: Record<string, unknown> = {
      message: entry.message,
      level: entry.level,
      timestamp: entry.timestamp,
    };

    // Add trace context
    if (entry.traceContext) {
      obj.trace_id = entry.traceContext.traceId;
      obj.span_id = entry.traceContext.spanId;
    }

    // Add correlation context
    if (entry.correlationContext) {
      obj.correlation_id = entry.correlationContext.correlationId;
      if (entry.correlationContext.sessionId) {
        obj.session_id = entry.correlationContext.sessionId;
      }
      if (entry.correlationContext.userId) {
        obj.user_id = entry.correlationContext.userId;
      }
      if (entry.correlationContext.requestId) {
        obj.request_id = entry.correlationContext.requestId;
      }
      if (entry.correlationContext.projectId) {
        obj.project_id = entry.correlationContext.projectId;
      }
    }

    // Add attributes
    if (entry.attributes) {
      Object.assign(obj, entry.attributes);
    }

    return obj;
  }

  // ========================================================================
  // Child Logger
  // ========================================================================

  /**
   * Create a child logger with additional bound context
   */
  child(bindings: Record<string, unknown>): Logger {
    const childLogger = new Logger(this.pinoBindings().service_name as string, this.config);
    childLogger.pino = this.pino.child(bindings);
    childLogger.correlationContext = { ...this.correlationContext };

    return childLogger;
  }

  /**
   * Get current Pino bindings
   */
  private pinoBindings(): Record<string, unknown> {
    return (this.pino as any).bindings || {};
  }
}

// ============================================================================
// Factory Function
// ============================================================================

export function createLogger(
  serviceName: string,
  config?: LoggingConfig
): Logger {
  return new Logger(serviceName, config);
}

// ============================================================================
// Global Instance
// ============================================================================

let globalLogger: Logger | null = null;

export function initGlobalLogger(
  serviceName: string,
  config?: LoggingConfig
): Logger {
  if (!globalLogger) {
    globalLogger = new Logger(serviceName, config);
  }

  return globalLogger;
}

export function getGlobalLogger(): Logger | null {
  return globalLogger;
}

export function destroyGlobalLogger(): void {
  globalLogger = null;
}
