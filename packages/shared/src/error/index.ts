/**
 * Standardized error types for SuperInstance.AI backend workers
 * Provides consistent error handling across all services
 */

export class SuperInstanceError extends Error {
  /**
   * Base error class for all SuperInstance.AI errors
   * @param message - Error message
   * @param code - Error code for programmatic handling
   * @param statusCode - HTTP status code
   * @param details - Additional error details
   */
  constructor(
    message: string,
    public readonly code: string,
    public readonly statusCode: number = 500,
    public readonly details?: Record<string, unknown>
  ) {
    super(message);
    this.name = this.constructor.name;
    Error.captureStackTrace(this, this.constructor);
  }
}

export class ValidationError extends SuperInstanceError {
  /**
   * Error for validation failures
   */
  constructor(message: string, details?: Record<string, unknown>) {
    super(message, 'VALIDATION_ERROR', 400, details);
  }
}

export class AuthenticationError extends SuperInstanceError {
  /**
   * Error for authentication failures
   */
  constructor(message: string = 'Authentication failed', details?: Record<string, unknown>) {
    super(message, 'AUTHENTICATION_ERROR', 401, details);
  }
}

export class AuthorizationError extends SuperInstanceError {
  /**
   * Error for authorization failures
   */
  constructor(message: string = 'Insufficient permissions', details?: Record<string, unknown>) {
    super(message, 'AUTHORIZATION_ERROR', 403, details);
  }
}

export class NotFoundError extends SuperInstanceError {
  /**
   * Error for resource not found
   */
  constructor(message: string, details?: Record<string, unknown>) {
    super(message, 'NOT_FOUND', 404, details);
  }
}

export class ConflictError extends SuperInstanceError {
  /**
   * Error for resource conflicts
   */
  constructor(message: string, details?: Record<string, unknown>) {
    super(message, 'CONFLICT', 409, details);
  }
}

export class RateLimitError extends SuperInstanceError {
  /**
   * Error for rate limiting
   */
  constructor(message: string = 'Rate limit exceeded', details?: Record<string, unknown>) {
    super(message, 'RATE_LIMIT_EXCEEDED', 429, details);
  }
}

export class DatabaseError extends SuperInstanceError {
  /**
   * Error for database operations
   */
  constructor(message: string, details?: Record<string, unknown>) {
    super(message, 'DATABASE_ERROR', 500, details);
  }
}

export class NetworkError extends SuperInstanceError {
  /**
   * Error for network/external API calls
   */
  constructor(message: string, details?: Record<string, unknown>) {
    super(message, 'NETWORK_ERROR', 503, details);
  }
}

export class TimeoutError extends SuperInstanceError {
  /**
   * Error for operation timeouts
   */
  constructor(message: string = 'Operation timed out', details?: Record<string, unknown>) {
    super(message, 'TIMEOUT_ERROR', 504, details);
  }
}

export class ExternalServiceError extends SuperInstanceError {
  /**
   * Error for external service failures
   */
  constructor(message: string, details?: Record<string, unknown>) {
    super(message, 'EXTERNAL_SERVICE_ERROR', 502, details);
  }
}

/**
 * Error severity levels
 */
export enum ErrorSeverity {
  LOW = 'low',
  MEDIUM = 'medium',
  HIGH = 'high',
  CRITICAL = 'critical'
}

/**
 * Error context for structured error handling
 */
export interface ErrorContext {
  operation: string;
  service?: string;
  requestId?: string;
  userId?: string;
  timestamp: string;
  severity: ErrorSeverity;
  stackTrace?: string;
  [key: string]: unknown;
}

/**
 * Creates a structured error with context
 */
export function createStructuredError(
  error: SuperInstanceError,
  context: Partial<ErrorContext> = {}
): {
  error: SuperInstanceError;
  context: ErrorContext;
} {
  const fullContext: ErrorContext = {
    operation: context.operation || 'unknown',
    service: context.service || 'unknown',
    requestId: context.requestId,
    userId: context.userId,
    timestamp: new Date().toISOString(),
    severity: context.severity || ErrorSeverity.MEDIUM,
    stackTrace: error.stack,
    ...context
  };

  return { error, context: fullContext };
}

/**
 * Checks if an error is a SuperInstance error
 */
export function isSuperInstanceError(error: unknown): error is SuperInstanceError {
  return error instanceof SuperInstanceError;
}

/**
 * Safely extracts error information
 */
export function extractErrorInfo(error: unknown): {
  message: string;
  code: string;
  statusCode: number;
  details?: Record<string, unknown>;
} {
  if (isSuperInstanceError(error)) {
    return {
      message: error.message,
      code: error.code,
      statusCode: error.statusCode,
      details: error.details
    };
  }

  if (error instanceof Error) {
    return {
      message: error.message,
      code: 'UNKNOWN_ERROR',
      statusCode: 500
    };
  }

  return {
    message: String(error),
    code: 'UNKNOWN_ERROR',
    statusCode: 500
  };
}

/**
 * Maps error codes to user-friendly messages
 */
export const ERROR_MESSAGES: Record<string, string> = {
  VALIDATION_ERROR: 'Invalid input data',
  AUTHENTICATION_ERROR: 'Authentication failed',
  AUTHORIZATION_ERROR: 'Insufficient permissions',
  NOT_FOUND: 'Resource not found',
  CONFLICT: 'Resource conflict',
  RATE_LIMIT_EXCEEDED: 'Too many requests',
  DATABASE_ERROR: 'Database operation failed',
  NETWORK_ERROR: 'Network connection failed',
  TIMEOUT_ERROR: 'Operation took too long',
  EXTERNAL_SERVICE_ERROR: 'External service unavailable',
  UNKNOWN_ERROR: 'An unexpected error occurred'
};
