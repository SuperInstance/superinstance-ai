/**
 * Comprehensive Error Handling and Graceful Degradation
 *
 * Production-grade error handling for SuperInstance.AI
 *
 * Features:
 * - Error classification and categorization
 * - Graceful degradation strategies
 * - Fallback mechanisms
 * - Error recovery and retry
 * - Monitoring and alerting
 */

export enum ErrorCategory {
  // Network errors (connectivity, timeouts)
  NETWORK = 'NETWORK',

  // Database errors (connection, queries, constraints)
  DATABASE = 'DATABASE',

  // External service errors (APIs, third-party)
  EXTERNAL_SERVICE = 'EXTERNAL_SERVICE',

  // Validation errors (invalid input, malformed requests)
  VALIDATION = 'VALIDATION',

  // Authentication/Authorization errors
  AUTHENTICATION = 'AUTHENTICATION',
  AUTHORIZATION = 'AUTHORIZATION',

  // Business logic errors (invariants, constraints)
  BUSINESS_LOGIC = 'BUSINESS_LOGIC',

  // Resource exhaustion (memory, disk, rate limits)
  RESOURCE_EXHAUSTION = 'RESOURCE_EXHAUSTION',

  // Configuration errors (missing/invalid config)
  CONFIGURATION = 'CONFIGURATION',

  // Unknown/unexpected errors
  UNKNOWN = 'UNKNOWN',
}

export enum ErrorSeverity {
  // Critical: System is down or completely non-functional
  CRITICAL = 'CRITICAL',

  // High: Major functionality is broken
  HIGH = 'HIGH',

  // Medium: Partial functionality affected
  MEDIUM = 'MEDIUM',

  // Low: Minor issues, workarounds available
  LOW = 'LOW',
}

export interface ErrorContext {
  // Error details
  message: string;
  code?: string;
  category: ErrorCategory;
  severity: ErrorSeverity;

  // Request context
  userId?: string;
  sessionId?: string;
  requestId?: string;
  operation?: string;
  service?: string;

  // Additional context
  metadata?: Record<string, unknown>;
  stack?: string;
  cause?: unknown;

  // Timestamp
  timestamp: number;
}

/**
 * Application error base class
 */
export class AppError extends Error {
  public readonly context: ErrorContext;

  constructor(
    message: string,
    category: ErrorCategory,
    severity: ErrorSeverity = ErrorSeverity.MEDIUM,
    code?: string
  ) {
    super(message);
    this.name = this.constructor.name;

    this.context = {
      message,
      category,
      severity,
      code,
      timestamp: Date.now(),
    };

    Error.captureStackTrace?.(this, this.constructor);
  }

  /**
   * Add context to error
   */
  withContext(context: Partial<ErrorContext>): this {
    Object.assign(this.context, context);
    return this;
  }

  /**
   * Convert to JSON
   */
  toJSON(): Record<string, unknown> {
    return {
      name: this.name,
      message: this.message,
      context: this.context,
    };
  }

  /**
   * Convert to user-friendly message
   */
  toUserMessage(): string {
    // Override in subclasses for custom messages
    return this.message;
  }
}

/**
 * Specific error classes
 */

export class NetworkError extends AppError {
  constructor(message: string, severity: ErrorSeverity = ErrorSeverity.HIGH) {
    super(message, ErrorCategory.NETWORK, severity, 'NETWORK_ERROR');
  }

  toUserMessage(): string {
    return 'Network connection failed. Please check your internet connection.';
  }
}

export class DatabaseError extends AppError {
  constructor(message: string, severity: ErrorSeverity = ErrorSeverity.CRITICAL) {
    super(message, ErrorCategory.DATABASE, severity, 'DATABASE_ERROR');
  }

  toUserMessage(): string {
    return 'Database operation failed. Please try again.';
  }
}

export class ExternalServiceError extends AppError {
  constructor(
    message: string,
    public readonly serviceName: string,
    severity: ErrorSeverity = ErrorSeverity.HIGH
  ) {
    super(message, ErrorCategory.EXTERNAL_SERVICE, severity, 'EXTERNAL_SERVICE_ERROR');
    this.context.service = serviceName;
  }

  toUserMessage(): string {
    return `Service temporarily unavailable: ${this.serviceName}`;
  }
}

export class ValidationError extends AppError {
  constructor(
    message: string,
    public readonly field?: string,
    public readonly value?: unknown
  ) {
    super(message, ErrorCategory.VALIDATION, ErrorSeverity.LOW, 'VALIDATION_ERROR');
    if (field) this.context.metadata = { field, value };
  }

  toUserMessage(): string {
    if (this.field) {
      return `Invalid value for ${this.field}: ${this.message}`;
    }
    return this.message;
  }
}

export class AuthenticationError extends AppError {
  constructor(message: string = 'Authentication failed') {
    super(message, ErrorCategory.AUTHENTICATION, ErrorSeverity.MEDIUM, 'AUTH_ERROR');
  }

  toUserMessage(): string {
    return 'Authentication required. Please log in.';
  }
}

export class AuthorizationError extends AppError {
  constructor(message: string = 'Access denied') {
    super(message, ErrorCategory.AUTHORIZATION, ErrorSeverity.MEDIUM, 'AUTHZ_ERROR');
  }

  toUserMessage(): string {
    return 'You do not have permission to perform this action.';
  }
}

export class ResourceExhaustionError extends AppError {
  constructor(message: string, public readonly resourceType?: string) {
    super(message, ErrorCategory.RESOURCE_EXHAUSTION, ErrorSeverity.HIGH, 'RESOURCE_EXHAUSTED');
  }

  toUserMessage(): string {
    if (this.resourceType === 'rate_limit') {
      return 'Rate limit exceeded. Please wait and try again.';
    }
    return 'System resources exhausted. Please try again later.';
  }
}

export class ConfigurationError extends AppError {
  constructor(message: string) {
    super(message, ErrorCategory.CONFIGURATION, ErrorSeverity.CRITICAL, 'CONFIG_ERROR');
  }
}

/**
 * Fallback strategies for graceful degradation
 */
export enum FallbackStrategy {
  // Return cached value if available
  CACHE = 'CACHE',

  // Return default/sensible value
  DEFAULT_VALUE = 'DEFAULT_VALUE',

  // Use alternative service/provider
  ALTERNATIVE_SERVICE = 'ALTERNATIVE_SERVICE',

  // Return empty result (null, empty array, etc.)
  EMPTY_RESULT = 'EMPTY_RESULT',

  // Retry with exponential backoff
  RETRY = 'RETRY',

  // Fail fast and propagate error
  FAIL_FAST = 'FAIL_FAST',
}

export interface FallbackConfig<T> {
  strategy: FallbackStrategy;
  // For CACHE strategy
  cacheKey?: string;
  cacheTtlMs?: number;
  // For DEFAULT_VALUE strategy
  defaultValue?: T;
  // For ALTERNATIVE_SERVICE strategy
  alternativeService?: () => Promise<T>;
  // For RETRY strategy
  retryConfig?: {
    maxAttempts: number;
    delayMs: number;
  };
}

/**
 * Error handler with graceful degradation
 */
export class ErrorHandler {
  private errorLog: ErrorContext[] = [];
  private maxLogSize: number = 1000;
  private fallbackCache: Map<string, { value: unknown; expiresAt: number }> = new Map();

  /**
   * Handle an error with fallback strategy
   */
  async handleWithFallback<T>(
    fn: () => Promise<T>,
    fallback: FallbackConfig<T>
  ): Promise<T> {
    try {
      return await fn();
    } catch (error) {
      const errorContext = this.classifyError(error);
      this.logError(errorContext);

      return this.applyFallback(errorContext, fallback);
    }
  }

  /**
   * Classify an error into context
   */
  private classifyError(error: unknown): ErrorContext {
    if (error instanceof AppError) {
      return error.context;
    }

    if (error instanceof Error) {
      // Try to categorize standard errors
      const category = this.categorizeError(error);
      const severity = this.determineSeverity(category);

      return {
        message: error.message,
        category,
        severity,
        stack: error.stack,
        timestamp: Date.now(),
      };
    }

    return {
      message: String(error),
      category: ErrorCategory.UNKNOWN,
      severity: ErrorSeverity.MEDIUM,
      timestamp: Date.now(),
    };
  }

  /**
   * Categorize an error
   */
  private categorizeError(error: Error): ErrorCategory {
    const message = error.message.toLowerCase();

    // Network errors
    if (
      message.includes('network') ||
      message.includes('econnrefused') ||
      message.includes('etimedout') ||
      message.includes('enotfound') ||
      message.includes('fetch')
    ) {
      return ErrorCategory.NETWORK;
    }

    // Database errors
    if (
      message.includes('database') ||
      message.includes('sql') ||
      message.includes('query') ||
      message.includes('connection')
    ) {
      return ErrorCategory.DATABASE;
    }

    // Validation errors
    if (
      message.includes('invalid') ||
      message.includes('required') ||
      message.includes('validation') ||
      message.includes('malformed')
    ) {
      return ErrorCategory.VALIDATION;
    }

    // Authentication/Authorization
    if (
      message.includes('unauthorized') ||
      message.includes('forbidden') ||
      message.includes('authentication')
    ) {
      return ErrorCategory.AUTHENTICATION;
    }

    // Rate limiting
    if (
      message.includes('rate limit') ||
      message.includes('too many requests')
    ) {
      return ErrorCategory.RESOURCE_EXHAUSTION;
    }

    return ErrorCategory.UNKNOWN;
  }

  /**
   * Determine error severity
   */
  private determineSeverity(category: ErrorCategory): ErrorSeverity {
    switch (category) {
      case ErrorCategory.DATABASE:
      case ErrorCategory.CONFIGURATION:
        return ErrorSeverity.CRITICAL;

      case ErrorCategory.NETWORK:
      case ErrorCategory.EXTERNAL_SERVICE:
      case ErrorCategory.RESOURCE_EXHAUSTION:
        return ErrorSeverity.HIGH;

      case ErrorCategory.AUTHENTICATION:
      case ErrorCategory.AUTHORIZATION:
      case ErrorCategory.BUSINESS_LOGIC:
        return ErrorSeverity.MEDIUM;

      case ErrorCategory.VALIDATION:
        return ErrorSeverity.LOW;

      default:
        return ErrorSeverity.MEDIUM;
    }
  }

  /**
   * Apply fallback strategy
   */
  private async applyFallback<T>(error: ErrorContext, fallback: FallbackConfig<T>): Promise<T> {
    switch (fallback.strategy) {
      case FallbackStrategy.CACHE:
        return this.getFromCache(fallback.cacheKey!) as T;

      case FallbackStrategy.DEFAULT_VALUE:
        return fallback.defaultValue as T;

      case FallbackStrategy.ALTERNATIVE_SERVICE:
        if (fallback.alternativeService) {
          try {
            return await fallback.alternativeService();
          } catch (altError) {
            // Alternative service also failed, fall through to other strategies
            console.error('[ErrorHandler] Alternative service failed:', altError);
          }
        }
        return fallback.defaultValue as T;

      case FallbackStrategy.EMPTY_RESULT:
        return null as T;

      case FallbackStrategy.RETRY:
        // This is handled by the retry mechanism
        throw error;

      case FallbackStrategy.FAIL_FAST:
        throw error;

      default:
        throw error;
    }
  }

  /**
   * Get value from cache
   */
  private getFromCache<T>(key: string): T {
    const cached = this.fallbackCache.get(key);

    if (cached && cached.expiresAt > Date.now()) {
      return cached.value as T;
    }

    throw new Error('Cache miss or expired');
  }

  /**
   * Set value in cache
   */
  setCache(key: string, value: unknown, ttlMs: number = 60000): void {
    this.fallbackCache.set(key, {
      value,
      expiresAt: Date.now() + ttlMs,
    });
  }

  /**
   * Log error
   */
  private logError(context: ErrorContext): void {
    this.errorLog.push(context);

    // Trim log if too large
    if (this.errorLog.length > this.maxLogSize) {
      this.errorLog = this.errorLog.slice(-this.maxLogSize);
    }

    // Log to console in development
    if (process.env.NODE_ENV === 'development') {
      console.error('[ErrorHandler]', context);
    }

    // In production, send to monitoring service
    this.sendToMonitoring(context);
  }

  /**
   * Send error to monitoring service
   */
  private sendToMonitoring(context: ErrorContext): void {
    // In production, this would send to Sentry, DataDog, etc.
    if (context.severity === ErrorSeverity.CRITICAL) {
      console.error('[CRITICAL]', context);
    }
  }

  /**
   * Get error statistics
   */
  getErrorStats(): {
    total: number;
    byCategory: Record<ErrorCategory, number>;
    bySeverity: Record<ErrorSeverity, number>;
    recentErrors: ErrorContext[];
  } {
    const byCategory: Record<ErrorCategory, number> = {} as any;
    const bySeverity: Record<ErrorSeverity, number> = {} as any;

    for (const error of this.errorLog) {
      byCategory[error.category] = (byCategory[error.category] || 0) + 1;
      bySeverity[error.severity] = (bySeverity[error.severity] || 0) + 1;
    }

    return {
      total: this.errorLog.length,
      byCategory,
      bySeverity,
      recentErrors: this.errorLog.slice(-100),
    };
  }

  /**
   * Clear error log
   */
  clearErrors(): void {
    this.errorLog = [];
  }

  /**
   * Clear expired cache entries
   */
  clearExpiredCache(): void {
    const now = Date.now();

    for (const [key, value] of this.fallbackCache.entries()) {
      if (value.expiresAt < now) {
        this.fallbackCache.delete(key);
      }
    }
  }
}

/**
 * Global error handler instance
 */
export const globalErrorHandler = new ErrorHandler();

/**
 * Wrap a function with error handling and fallback
 */
export function withErrorHandling<T extends (...args: any[]) => Promise<any>>(
  fn: T,
  fallback?: FallbackConfig<ReturnType<T>>
): T {
  return (async (...args: any[]) => {
    if (fallback) {
      return globalErrorHandler.handleWithFallback(() => fn(...args), fallback);
    }

    try {
      return await fn(...args);
    } catch (error) {
      const context = globalErrorHandler['classifyError'](error);
      globalErrorHandler['logError'](context);
      throw error;
    }
  }) as T;
}

/**
 * Create error boundary for async operations
 */
export function createErrorBoundary<T>(
  config: {
    onError?: (error: unknown, context: ErrorContext) => void;
    fallback?: FallbackConfig<T>;
  } = {}
) {
  return async (fn: () => Promise<T>): Promise<T> => {
    try {
      return await fn();
    } catch (error) {
      const context = globalErrorHandler['classifyError'](error);

      if (config.onError) {
        config.onError(error, context);
      }

      if (config.fallback) {
        return globalErrorHandler['applyFallback'](context, config.fallback);
      }

      throw error;
    }
  };
}
