/**
 * SuperInstance.AI Error Handling Framework
 *
 * Comprehensive error handling patterns:
 * - Structured error types
 * - Error recovery mechanisms
 * - Circuit breakers
 * - Retry strategies
 * - Error tracking and monitoring
 * - Fallback behaviors
 */

export interface ErrorContext {
  service: string;
  operation: string;
  userId?: string;
  sessionId?: string;
  timestamp: number;
  metadata?: Record<string, any>;
}

export interface ErrorReport {
  error: Error;
  context: ErrorContext;
  severity: ErrorSeverity;
  retryCount: number;
  handled: boolean;
  timestamp: number;
}

export type ErrorSeverity = 'low' | 'medium' | 'high' | 'critical';

/**
 * Base error class for all application errors
 */
export class AppError extends Error {
  public readonly code: string;
  public readonly severity: ErrorSeverity;
  public readonly context: ErrorContext;
  public readonly retryable: boolean;

  constructor(
    message: string,
    code: string,
    severity: ErrorSeverity = 'medium',
    context: ErrorContext = {
      service: 'unknown',
      operation: 'unknown',
      timestamp: Date.now()
    },
    retryable: boolean = false
  ) {
    super(message);
    this.name = 'AppError';
    this.code = code;
    this.severity = severity;
    this.context = context;
    this.retryable = retryable;
    this.stack = new Error().stack;
  }

  toJSON(): ErrorReport {
    return {
      error: this,
      context: this.context,
      severity: this.severity,
      retryCount: 0,
      handled: false,
      timestamp: this.context.timestamp
    };
  }
}

/**
 * Database errors
 */
export class DatabaseError extends AppError {
  constructor(message: string, context: ErrorContext, retryable: boolean = true) {
    super(message, 'DB_ERROR', 'high', context, retryable);
    this.name = 'DatabaseError';
  }
}

/**
 * Network/API errors
 */
export class NetworkError extends AppError {
  constructor(message: string, context: ErrorContext, retryable: boolean = true) {
    super(message, 'NETWORK_ERROR', 'medium', context, retryable);
    this.name = 'NetworkError';
  }
}

/**
 * Authentication errors
 */
export class AuthenticationError extends AppError {
  constructor(message: string, context: ErrorContext) {
    super(message, 'AUTH_ERROR', 'high', context, false);
    this.name = 'AuthenticationError';
  }
}

/**
 * Validation errors
 */
export class ValidationError extends AppError {
  constructor(message: string, context: ErrorContext) {
    super(message, 'VALIDATION_ERROR', 'low', context, false);
    this.name = 'ValidationError';
  }
}

/**
 * Rate limiting errors
 */
export class RateLimitError extends AppError {
  constructor(message: string, context: ErrorContext, retryAfter?: number) {
    super(message, 'RATE_LIMIT_ERROR', 'medium', context, true);
    this.name = 'RateLimitError';
    this.retryAfter = retryAfter;
  }

  retryAfter?: number;
}

/**
 * Resource not found errors
 */
export class NotFoundError extends AppError {
  constructor(message: string, context: ErrorContext) {
    super(message, 'NOT_FOUND_ERROR', 'medium', context, false);
    this.name = 'NotFoundError';
  }
}

/**
 * Permission errors
 */
export class PermissionError extends AppError {
  constructor(message: string, context: ErrorContext) {
    super(message, 'PERMISSION_ERROR', 'high', context, false);
    this.name = 'PermissionError';
  }
}

/**
 * Circuit breaker for error handling
 */
export class CircuitBreaker {
  private state: 'closed' | 'open' | 'half-open' = 'closed';
  private failureCount = 0;
  private successCount = 0;
  private lastFailureTime = 0;
  private nextAttemptTime = 0;

  constructor(
    private threshold: number = 5,
    private timeout: number = 60000,
    private halfOpenMaxAttempts: number = 3
  ) {}

  /**
   * Execute operation with circuit breaker protection
   */
  async execute<T>(operation: () => Promise<T>, fallback?: () => Promise<T>): Promise<T> {
    if (this.state === 'open') {
      if (Date.now() < this.nextAttemptTime) {
        console.warn(`Circuit breaker is open. Next attempt at ${new Date(this.nextAttemptTime).toISOString()}`);
        if (fallback) return fallback();
        throw new AppError('Service unavailable', 'CIRCUIT_BREAKER_OPEN', 'high', {
          service: 'circuit-breaker',
          operation: 'execute',
          timestamp: Date.now()
        });
      }
      this.state = 'half-open';
    }

    try {
      const result = await operation();
      this.onSuccess();
      return result;
    } catch (error) {
      this.onFailure();
      if (fallback && this.state === 'open') return fallback();
      throw error;
    }
  }

  private onSuccess(): void {
    this.failureCount = 0;
    this.successCount++;

    if (this.state === 'half-open') {
      if (this.successCount >= this.halfOpenMaxAttempts) {
        this.state = 'closed';
        console.log('Circuit breaker closed after successful recovery');
      }
    }
  }

  private onFailure(): void {
    this.failureCount++;
    this.lastFailureTime = Date.now();

    if (this.state === 'half-open') {
      this.state = 'open';
      this.nextAttemptTime = Date.now() + this.timeout;
      console.log(`Circuit breaker opened. Next attempt at ${new Date(this.nextAttemptTime).toISOString()}`);
    } else if (this.failureCount >= this.threshold) {
      this.state = 'open';
      this.nextAttemptTime = Date.now() + this.timeout;
      console.log(`Circuit breaker opened after ${this.failureCount} failures. Next attempt at ${new Date(this.nextAttemptTime).toISOString()}`);
    }
  }

  getState(): 'closed' | 'open' | 'half-open' {
    return this.state;
  }

  getStats(): { failures: number; lastFailure: number; state: string } {
    return {
      failures: this.failureCount,
      lastFailure: this.lastFailureTime,
      state: this.state
    };
  }
}

/**
 * Retry strategy with exponential backoff
 */
export class RetryStrategy {
  constructor(
    private maxAttempts: number = 3,
    private baseDelay: number = 1000,
    private maxDelay: number = 30000,
    private jitter: boolean = true
  ) {}

  /**
   * Execute operation with retry logic
   */
  async execute<T>(
    operation: () => Promise<T>,
    shouldRetry?: (error: Error, attempt: number) => boolean
  ): Promise<T> {
    let lastError: Error;

    for (let attempt = 1; attempt <= this.maxAttempts; attempt++) {
      try {
        return await operation();
      } catch (error) {
        lastError = error;

        // Check if we should retry this error
        if (shouldRetry && !shouldRetry(error, attempt)) {
          throw error;
        }

        if (attempt === this.maxAttempts) {
          throw error;
        }

        const delay = this.calculateDelay(attempt);
        console.warn(`Attempt ${attempt} failed. Retrying in ${delay}ms...`, error.message);

        await this.delay(delay);
      }
    }

    throw lastError!;
  }

  private calculateDelay(attempt: number): number {
    let delay = this.baseDelay * Math.pow(2, attempt - 1);
    delay = Math.min(delay, this.maxDelay);

    if (this.jitter) {
      delay = delay * (0.5 + Math.random() * 0.5);
    }

    return Math.floor(delay);
  }

  private delay(ms: number): Promise<void> {
    return new Promise(resolve => setTimeout(resolve, ms));
  }
}

/**
 * Error handler with fallback support
 */
export class ErrorHandler {
  private circuitBreaker: CircuitBreaker;
  private retryStrategy: RetryStrategy;
  private errorTracking: Map<string, ErrorReport[]> = new Map();
  private maxReportsPerError = 100;

  constructor(
    circuitBreakerThreshold: number = 5,
    maxRetries: number = 3
  ) {
    this.circuitBreaker = new CircuitBreaker(circuitBreakerThreshold);
    this.retryStrategy = new RetryStrategy(maxRetries);
  }

  /**
   * Handle error with recovery strategies
   */
  async handle<T>(
    operation: () => Promise<T>,
    options: {
      fallback?: () => Promise<T>;
      circuitBreaker?: boolean;
      retry?: boolean;
      shouldRetry?: (error: Error, attempt: number) => boolean;
      context?: ErrorContext;
    } = {}
  ): Promise<T> {
    const context = options.context || {
      service: 'unknown',
      operation: 'unknown',
      timestamp: Date.now()
    };

    try {
      let result: T;

      if (options.circuitBreaker !== false) {
        result = await this.circuitBreaker.execute(
          operation,
          options.fallback
        );
      } else if (options.retry !== false) {
        result = await this.retryStrategy.execute(
          operation,
          options.shouldRetry
        );
      } else {
        result = await operation();
      }

      return result;
    } catch (error) {
      this.trackError(error as Error, context);
      throw error;
    }
  }

  /**
   * Track error for monitoring and analysis
   */
  private trackError(error: Error, context: ErrorContext): void {
    const report: ErrorReport = {
      error,
      context,
      severity: this.getSeverity(error),
      retryCount: 0,
      handled: false,
      timestamp: context.timestamp
    };

    const errorKey = `${error.name}:${error.message}`;
    if (!this.errorTracking.has(errorKey)) {
      this.errorTracking.set(errorKey, []);
    }

    const reports = this.errorTracking.get(errorKey)!;
    reports.push(report);

    // Enforce retention policy
    if (reports.length > this.maxReportsPerError) {
      reports.shift();
    }

    // Log error
    this.logError(report);
  }

  /**
   * Get error severity based on error type
   */
  private getSeverity(error: Error): ErrorSeverity {
    if (error instanceof AppError) {
      return error.severity;
    }

    if (error.name === 'NetworkError' || error.name === 'TimeoutError') {
      return 'medium';
    }

    if (error.name === 'TypeError' || error.name === 'SyntaxError') {
      return 'low';
    }

    return 'medium';
  }

  /**
   * Log error to structured logger
   */
  private logError(report: ErrorReport): void {
    console.error(`[${report.severity.toUpperCase()}] ${report.error.message}`, {
      code: report.error.code,
      service: report.context.service,
      operation: report.context.operation,
      userId: report.context.userId,
      stack: report.error.stack
    });
  }

  /**
   * Get error statistics
   */
  getErrorStats(): { [key: string]: { count: number; last: number; severity: ErrorSeverity } } {
    const stats: { [key: string]: { count: number; last: number; severity: ErrorSeverity } } = {};

    for (const [errorKey, reports] of this.errorTracking.entries()) {
      const lastReport = reports[reports.length - 1];
      stats[errorKey] = {
        count: reports.length,
        last: lastReport.timestamp,
        severity: lastReport.severity
      };
    }

    return stats;
  }

  /**
   * Clear error tracking
   */
  clearErrorTracking(): void {
    this.errorTracking.clear();
  }
}

/**
 * Error boundary for React components
 */
export class ErrorBoundary {
  private hasError = false;
  private error?: Error;

  static getDerivedStateFromError(error: Error): { hasError: boolean; error: Error } {
    return { hasError: true, error };
  }

  componentDidCatch(error: Error, errorInfo: React.ErrorInfo): void {
    this.hasError = true;
    this.error = error;

    // Log error to monitoring service
    console.error('Error boundary caught an error:', error, errorInfo);
  }

  render() {
    if (this.hasError) {
      return (
        <div className="error-boundary">
          <h2>Something went wrong</h2>
          <p>{this.error?.message}</p>
          <button onClick={() => window.location.reload()}>
            Reload Page
          </button>
        </div>
      );
    }

    return this.props.children;
  }
}

/**
 * Global error handler instance
 */
export const errorHandler = new ErrorHandler();

/**
 * Decorator for error handling
 */
export function withErrorHandling(
  options: {
    fallback?: () => Promise<any>;
    circuitBreaker?: boolean;
    retry?: boolean;
    shouldRetry?: (error: Error, attempt: number) => boolean;
    context?: ErrorContext;
  } = {}
) {
  return function <T>(
    target: any,
    propertyKey: string,
    descriptor: PropertyDescriptor
  ) {
    const originalMethod = descriptor.value;

    descriptor.value = async function (...args: any[]) {
      const context: ErrorContext = options.context || {
        service: target.constructor.name,
        operation: propertyKey,
        timestamp: Date.now()
      };

      try {
        return await errorHandler.handle(
          () => originalMethod.apply(this, args),
          { ...options, context }
        );
      } catch (error) {
        // Add additional context if needed
        if (error instanceof AppError) {
          error.context.metadata = {
            ...error.context.metadata,
            arguments: args,
            method: propertyKey,
            className: target.constructor.name
          };
        }
        throw error;
      }
    };

    return descriptor;
  };
}

/**
 * Error types mapping
 */
export const ERROR_TYPES = {
  DATABASE: {
    CONNECTION: 'DB_CONNECTION_ERROR',
    TIMEOUT: 'DB_TIMEOUT_ERROR',
    CONSTRAINT: 'DB_CONSTRAINT_ERROR',
    QUERY: 'DB_QUERY_ERROR'
  },
  NETWORK: {
    TIMEOUT: 'NETWORK_TIMEOUT',
    CONNECTION: 'NETWORK_CONNECTION_ERROR',
    RESPONSE: 'NETWORK_RESPONSE_ERROR'
  },
  AUTH: {
    INVALID_TOKEN: 'INVALID_TOKEN',
    EXPIRED_TOKEN: 'EXPIRED_TOKEN',
    UNAUTHORIZED: 'UNAUTHORIZED',
    FORBIDDEN: 'FORBIDDEN'
  },
  VALIDATION: {
    INVALID_INPUT: 'INVALID_INPUT',
    MISSING_FIELD: 'MISSING_FIELD',
    INVALID_FORMAT: 'INVALID_FORMAT'
  },
  SYSTEM: {
    SERVICE_UNAVAILABLE: 'SERVICE_UNAVAILABLE',
    RATE_LIMIT: 'RATE_LIMIT_ERROR',
    NOT_FOUND: 'NOT_FOUND_ERROR'
  }
};

/**
 * Error severity levels
 */
export const ERROR_SEVERITY = {
  LOW: 'low' as const,
  MEDIUM: 'medium' as const,
  HIGH: 'high' as const,
  CRITICAL: 'critical' as const
};

/**
 * Global error handler configuration
 */
export const configureErrorHandler = (config: {
  circuitBreakerThreshold?: number;
  maxRetries?: number;
  enableTracking?: boolean;
  enableCircuitBreaker?: boolean;
  enableRetries?: boolean;
}) => {
  if (config.circuitBreakerThreshold !== undefined) {
    errorHandler['circuitBreaker'] = new CircuitBreaker(config.circuitBreakerThreshold);
  }
  if (config.maxRetries !== undefined) {
    errorHandler['retryStrategy'] = new RetryStrategy(config.maxRetries);
  }
  if (config.enableTracking !== undefined) {
    errorHandler['errorTracking'] = new Map();
  }
};