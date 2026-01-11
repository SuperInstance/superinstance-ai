/**
 * Structured Logging Module
 *
 * Provides structured JSON logging with log levels, correlation IDs,
 * and sensitive data redaction for Cloudflare Workers.
 *
 * @module monitoring/logging
 */

// ============================================================================
// Types
// ============================================================================

/**
 * Log levels
 */
export enum LogLevel {
  DEBUG = 0,
  INFO = 1,
  WARN = 2,
  ERROR = 3,
}

/**
 * Log entry structure
 */
export interface LogEntry {
  level: LogLevel;
  levelName: string;
  message: string;
  timestamp: number;
  service: string;
  environment?: string;
  correlationId?: string;
  traceId?: string;
  spanId?: string;
  userId?: string;
  sessionId?: string;
  context?: Record<string, unknown>;
  error?: {
    name: string;
    message: string;
    stack?: string;
    code?: string;
  };
  tags?: string[];
  metadata?: Record<string, unknown>;
}

/**
 * Log configuration
 */
export interface LoggingConfig {
  service: string;
  environment?: 'development' | 'staging' | 'production';
  minLevel?: LogLevel;
  enableConsole?: boolean;
  enableStructured?: boolean;
  redactionEnabled?: boolean;
  redactionPatterns?: RegExp[];
  sampler?: (level: LogLevel, entry: LogEntry) => boolean;
}

/**
 * Sensitive data patterns for redaction
 */
const DEFAULT_REDACTION_PATTERNS = [
  // API keys
  /api[_-]?key["\']?\s*[:=]\s*["\']([^"\']+)["\']/gi,
  /["\']([A-Za-z0-9/_-]{20,})["\']/g,

  // Email addresses
  /\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Z|a-z]{2,}\b/g,

  // IP addresses
  /\b(?:\d{1,3}\.){3}\d{1,3}\b/g,

  // Credit card numbers (basic pattern)
  /\b(?:\d[ -]*?){13,16}\b/g,

  // Tokens and secrets
  /Bearer\s+([A-Za-z0-9._-]+)/gi,
  /token["\']?\s*[:=]\s*["\']([^"\']+)["\']/gi,
];

// ============================================================================
// Logger Class
// ============================================================================

/**
 * Structured logger for Cloudflare Workers
 */
export class Logger {
  private config: Required<LoggingConfig>;
  private currentContext: Record<string, unknown> = {};

  constructor(config: LoggingConfig) {
    this.config = {
      service: config.service,
      environment: config.environment || 'development',
      minLevel: config.minLevel ?? LogLevel.DEBUG,
      enableConsole: config.enableConsole ?? true,
      enableStructured: config.enableStructured ?? true,
      redactionEnabled: config.redactionEnabled ?? true,
      redactionPatterns: config.redactionPatterns || DEFAULT_REDACTION_PATTERNS,
      sampler: config.sampler || (() => true),
    };
  }

  /**
   * Set contextual information for all subsequent logs
   */
  setContext(context: Record<string, unknown>): void {
    this.currentContext = { ...this.currentContext, ...context };
  }

  /**
   * Clear contextual information
   */
  clearContext(): void {
    this.currentContext = {};
  }

  /**
   * Log a debug message
   */
  debug(message: string, context?: Record<string, unknown>): void {
    this.log(LogLevel.DEBUG, message, context);
  }

  /**
   * Log an info message
   */
  info(message: string, context?: Record<string, unknown>): void {
    this.log(LogLevel.INFO, message, context);
  }

  /**
   * Log a warning message
   */
  warn(message: string, context?: Record<string, unknown>): void {
    this.log(LogLevel.WARN, message, context);
  }

  /**
   * Log an error message
   */
  error(message: string, error?: Error | unknown, context?: Record<string, unknown>): void {
    const errorContext = this.parseError(error);
    this.log(LogLevel.ERROR, message, { ...context, ...errorContext });
  }

  /**
   * Log at a specific level
   */
  private log(level: LogLevel, message: string, context?: Record<string, unknown>): void {
    if (level < this.config.minLevel) return;

    const entry: LogEntry = {
      level,
      levelName: LogLevel[level],
      message,
      timestamp: Date.now(),
      service: this.config.service,
      environment: this.config.environment,
      context: { ...this.currentContext, ...context },
    };

    // Apply sampling
    if (!this.config.sampler(level, entry)) return;

    // Redact sensitive data
    if (this.config.redactionEnabled) {
      entry.context = this.redact(entry.context);
      entry.message = this.redactString(entry.message);
    }

    // Console output
    if (this.config.enableConsole) {
      this.writeToConsole(entry);
    }

    // Structured output (for metrics collection)
    if (this.config.enableStructured) {
      this.writeStructured(entry);
    }
  }

  /**
   * Write to console with appropriate method
   */
  private writeToConsole(entry: LogEntry): void {
    const prefix = this.formatPrefix(entry);
    const message = `${prefix} ${entry.message}`;

    switch (entry.level) {
      case LogLevel.DEBUG:
        console.debug(message, entry.context);
        break;
      case LogLevel.INFO:
        console.info(message, entry.context);
        break;
      case LogLevel.WARN:
        console.warn(message, entry.context);
        break;
      case LogLevel.ERROR:
        console.error(message, entry.context);
        break;
    }
  }

  /**
   * Format log prefix
   */
  private formatPrefix(entry: LogEntry): string {
    const parts = [
      `[${entry.levelName}]`,
      `[${new Date(entry.timestamp).toISOString()}]`,
      `[${entry.service}]`,
    ];

    if (entry.traceId) {
      parts.push(`[${entry.traceId.slice(0, 8)}]`);
    }

    if (entry.correlationId) {
      parts.push(`[${entry.correlationId.slice(0, 8)}]`);
    }

    return parts.join(' ');
  }

  /**
   * Write structured log (for collection)
   */
  private writeStructured(entry: LogEntry): void {
    // In production, this would send to a log aggregation service
    // For now, we expose it via a method for collection
    if (typeof self !== 'undefined' && (self as any).logBuffer) {
      (self as any).logBuffer.push(JSON.stringify(entry));
    }
  }

  /**
   * Parse error for logging
   */
  private parseError(error?: Error | unknown): Record<string, unknown> | undefined {
    if (!error) return undefined;

    if (error instanceof Error) {
      return {
        error: {
          name: error.name,
          message: error.message,
          stack: this.config.environment === 'development' ? error.stack : undefined,
        },
      };
    }

    if (typeof error === 'string') {
      return {
        error: {
          message: error,
        },
      };
    }

    return {
      error: {
        message: String(error),
        data: error,
      },
    };
  }

  /**
   * Redact sensitive data from context object
   */
  private redact(obj: unknown): unknown {
    if (typeof obj !== 'object' || obj === null) {
      return obj;
    }

    if (Array.isArray(obj)) {
      return obj.map(item => this.redact(item));
    }

    const result: Record<string, unknown> = {};

    for (const [key, value] of Object.entries(obj as Record<string, unknown>)) {
      // Check if key looks sensitive
      if (this.isSensitiveKey(key)) {
        result[key] = '[REDACTED]';
        continue;
      }

      // Recursively redact nested objects
      if (typeof value === 'object' && value !== null) {
        result[key] = this.redact(value);
      } else if (typeof value === 'string') {
        result[key] = this.redactString(value);
      } else {
        result[key] = value;
      }
    }

    return result;
  }

  /**
   * Redact sensitive data from string
   */
  private redactString(str: string): string {
    let result = str;

    for (const pattern of this.config.redactionPatterns) {
      result = result.replace(pattern, (match) => {
        // Show first 4 and last 4 characters
        if (match.length <= 8) return '[REDACTED]';
        return `${match.slice(0, 4)}...${match.slice(-4)}`;
      });
    }

    return result;
  }

  /**
   * Check if a key name suggests sensitive data
   */
  private isSensitiveKey(key: string): boolean {
    const sensitiveKeys = [
      'password', 'secret', 'token', 'apiKey', 'apikey', 'api_key',
      'authorization', 'auth', 'credential', 'credentials',
      'private_key', 'privatekey', 'ssh_key', 'sshkey',
      'access_token', 'accesstoken', 'refresh_token', 'refreshtoken',
      'session', 'cookie', 'ssn', 'social_security', 'credit_card',
      'card', 'pin', 'otp', 'totp', '2fa',
    ];

    const lowerKey = key.toLowerCase();
    return sensitiveKeys.some(sk => lowerKey.includes(sk));
  }

  /**
   * Get all buffered logs
   */
  getBufferedLogs(): string[] {
    if (typeof self !== 'undefined' && (self as any).logBuffer) {
      return (self as any).logBuffer.slice();
    }
    return [];
  }

  /**
   * Clear buffered logs
   */
  clearBufferedLogs(): void {
    if (typeof self !== 'undefined' && (self as any).logBuffer) {
      (self as any).logBuffer = [];
    }
  }
}

// ============================================================================
// Logger Factory
// ============================================================================

const loggers = new Map<string, Logger>();

/**
 * Get or create a logger instance
 */
export function getLogger(config: LoggingConfig): Logger {
  const key = `${config.service}:${config.environment || 'default'}`;

  let logger = loggers.get(key);
  if (!logger) {
    logger = new Logger(config);
    loggers.set(key, logger);
  }

  return logger;
}

/**
 * Create a logger with trace context
 */
export function createTraceLogger(
  config: LoggingConfig,
  traceId?: string,
  correlationId?: string
): Logger {
  const logger = getLogger(config);

  if (traceId || correlationId) {
    logger.setContext({
      traceId,
      correlationId,
    });
  }

  return logger;
}

// ============================================================================
// Request Logger Middleware
// ============================================================================

/**
 * Create a request logging middleware
 */
export function createRequestLogger(
  service: string,
  options?: {
    logRequest?: boolean;
    logResponse?: boolean;
    logError?: boolean;
    logHeaders?: boolean;
    logBody?: boolean;
  }
) {
  const opts = {
    logRequest: options?.logRequest ?? true,
    logResponse: options?.logResponse ?? false,
    logError: options?.logError ?? true,
    logHeaders: options?.logHeaders ?? false,
    logBody: options?.logBody ?? false,
  };

  const logger = getLogger({ service });

  return async (
    request: Request,
    env: unknown,
    ctx: ExecutionContext
  ): Promise<{
    request: Request;
    env: unknown;
    ctx: ExecutionContext;
    logger: Logger;
    correlationId: string;
  }> => {
    const correlationId = request.headers.get('X-Correlation-ID') ||
                          request.headers.get('X-Request-ID') ||
                          `corr_${Date.now()}_${crypto.randomUUID().slice(0, 8)}`;

    const url = new URL(request.url);

    logger.setContext({
      correlationId,
      method: request.method,
      path: url.pathname,
      query: url.search,
      userAgent: request.headers.get('User-Agent'),
    });

    if (opts.logRequest) {
      const context: Record<string, unknown> = {
        method: request.method,
        path: url.pathname,
        query: url.search,
      };

      if (opts.logHeaders) {
        const headers: Record<string, string> = {};
        request.headers.forEach((value, key) => {
          headers[key] = value;
        });
        context.headers = headers;
      }

      if (opts.logBody && request.method !== 'GET') {
        try {
          const cloned = request.clone();
          context.body = await cloned.text();
        } catch {
          context.body = '[Unable to read body]';
        }
      }

      logger.info('Incoming request', context);
    }

    return {
      request,
      env,
      ctx,
      logger,
      correlationId,
    };
  };
}

// ============================================================================
// Utility Functions
// ============================================================================

/**
 * Convert log entry to JSON string
 */
export function logEntryToJSON(entry: LogEntry): string {
  return JSON.stringify(entry);
}

/**
 * Parse log entry from JSON string
 */
export function logEntryFromJSON(json: string): LogEntry {
  return JSON.parse(json) as LogEntry;
}

/**
 * Format log entry for human-readable output
 */
export function formatLogEntry(entry: LogEntry): string {
  const timestamp = new Date(entry.timestamp).toISOString();
  const parts = [
    `[${timestamp}]`,
    `[${entry.levelName}]`,
    `[${entry.service}]`,
    entry.message,
  ];

  if (entry.correlationId) {
    parts.push(`(corr: ${entry.correlationId.slice(0, 8)})`);
  }

  if (entry.traceId) {
    parts.push(`(trace: ${entry.traceId.slice(0, 8)})`);
  }

  let result = parts.join(' ');

  if (entry.context && Object.keys(entry.context).length > 0) {
    result += '\n' + JSON.stringify(entry.context, null, 2);
  }

  return result;
}

/**
 * Create a child logger with inherited context
 */
export function createChildLogger(parent: Logger, additionalContext: Record<string, unknown>): Logger {
  const child = new Logger({
    service: parent['config'].service,
    environment: parent['config'].environment,
  });

  child.setContext({
    ...parent['currentContext'],
    ...additionalContext,
  });

  return child;
}

/**
 * Log level helpers
 */
export const LogLevels = {
  DEBUG: LogLevel.DEBUG,
  INFO: LogLevel.INFO,
  WARN: LogLevel.WARN,
  ERROR: LogLevel.ERROR,
};
