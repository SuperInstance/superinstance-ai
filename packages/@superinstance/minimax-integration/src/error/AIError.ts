/**
 * AI Error Handling System
 *
 * Comprehensive error class hierarchy for MiniMax integration
 * Provides type-safe error handling with retry logic and context
 *
 * @priority P0 - PLAYABLE VERSION
 * @see packages/@superinstance/minimax-integration/src/error/ErrorNormalizer.ts
 */

// ============================================================================
// Error Categories and Codes
// ============================================================================

/**
 * Error categories for grouping and filtering
 */
export enum ErrorCategory {
  AUTHENTICATION = 'authentication',
  AUTHORIZATION = 'authorization',
  RATE_LIMIT = 'rate_limit',
  VALIDATION = 'validation',
  NETWORK = 'network',
  TIMEOUT = 'timeout',
  SERVER = 'server',
  CONTENT_FILTER = 'content_filter',
  QUOTA = 'quota',
  UNKNOWN = 'unknown',
}

/**
 * Standard error codes
 */
export enum ErrorCode {
  // Authentication (1001-1099)
  INVALID_API_KEY = '1001',
  MISSING_API_KEY = '1002',
  EXPIRED_API_KEY = '1003',

  // Authorization (1101-1199)
  INSUFFICIENT_PERMISSIONS = '1101',
  RESOURCE_NOT_FOUND = '1102',

  // Rate Limit (2001-2099)
  RATE_LIMIT_EXCEEDED = '2001',
  TOO_MANY_REQUESTS = '2002',

  // Validation (3001-3099)
  INVALID_REQUEST = '3001',
  INVALID_PARAMETER = '3002',
  MISSING_PARAMETER = '3003',
  INVALID_MODEL = '3004',

  // Network (4001-4099)
  NETWORK_CONNECTION = '4001',
  DNS_RESOLUTION = '4002',
  NETWORK_TIMEOUT = '4003',

  // Timeout (5001-5099)
  REQUEST_TIMEOUT = '5001',
  STREAM_TIMEOUT = '5002',

  // Server (6001-6099)
  INTERNAL_SERVER = '6001',
  SERVICE_UNAVAILABLE = '6002',
  BAD_GATEWAY = '6003',

  // Content Filter (7001-7099)
  CONTENT_FILTERED = '7001',
  CONTENT_POLICY_VIOLATION = '7002',

  // Quota (8001-8099)
  QUOTA_EXCEEDED = '8001',
  TOKEN_QUOTA_EXCEEDED = '8002',
  BUDGET_EXCEEDED = '8003',

  // Unknown (9001-9999)
  UNKNOWN_ERROR = '9001',
}

/**
 * Error severity levels
 */
export enum ErrorSeverity {
  CRITICAL = 'critical',
  HIGH = 'high',
  MEDIUM = 'medium',
  LOW = 'low',
}

// ============================================================================
// Error Context
// ============================================================================

/**
 * Request context for errors
 */
export interface ErrorContext {
  /** Request identifier */
  requestId?: string;

  /** Model being used */
  model?: string;

  /** Estimated or actual token count */
  tokens?: number;

  /** API endpoint being called */
  endpoint?: string;

  /** HTTP method */
  method?: string;

  /** Request duration in milliseconds */
  duration?: number;

  /** HTTP status code */
  statusCode?: number;

  /** Retry attempt number */
  attempt?: number;

  /** Maximum retry attempts */
  maxRetries?: number;

  /** Delay before next retry in milliseconds */
  delayMs?: number;

  /** Whether error can be retried */
  canRetry?: boolean;

  /** Additional metadata */
  metadata?: Record<string, unknown>;
}

// ============================================================================
// Base AI Error Class
// ============================================================================

/**
 * Base AI Error class
 *
 * All MiniMax integration errors extend this class
 * Provides rich context, retry logic, and metadata
 */
export class AIError extends Error {
  public readonly category: ErrorCategory;
  public readonly code: ErrorCode;
  public readonly retryable: boolean;
  public readonly context: ErrorContext;
  public readonly originalError?: unknown;
  public readonly severity: ErrorSeverity;
  public readonly timestamp: number;

  constructor(
    message: string,
    category: ErrorCategory,
    code: ErrorCode,
    options?: {
      severity?: ErrorSeverity;
      retryable?: boolean;
      context?: ErrorContext;
      originalError?: unknown;
    }
  ) {
    super(message);
    this.name = 'AIError';
    this.category = category;
    this.code = code;
    this.severity = options?.severity || ErrorSeverity.MEDIUM;
    this.retryable = options?.retryable ?? this.getDefaultRetryability();
    this.context = options?.context || {};
    this.originalError = options?.originalError;
    this.timestamp = Date.now();

    // Maintain proper stack trace
    if (Error.captureStackTrace) {
      Error.captureStackTrace(this, AIError);
    }
  }

  /**
   * Get default retryability based on error category
   */
  private getDefaultRetryability(): boolean {
    switch (this.category) {
      case ErrorCategory.RATE_LIMIT:
      case ErrorCategory.NETWORK:
      case ErrorCategory.TIMEOUT:
      case ErrorCategory.SERVER:
        return true;
      default:
        return false;
    }
  }

  /**
   * Check if error can be retried
   */
  canRetryNow(): boolean {
    return this.retryable;
  }

  /**
   * Get delay before next retry (exponential backoff)
   *
   * @param baseDelay - Base delay in milliseconds
   * @param maxDelay - Maximum delay in milliseconds
   * @param attempt - Current retry attempt (0-indexed)
   */
  getNextRetryDelay(baseDelay: number = 1000, maxDelay: number = 30000, attempt: number = 0): number {
    if (!this.retryable) {
      return 0;
    }

    // Exponential backoff with jitter
    const exponentialDelay = Math.min(baseDelay * Math.pow(2, attempt), maxDelay);
    const jitter = Math.random() * 0.25 * exponentialDelay; // ±25% jitter
    return Math.ceil(exponentialDelay + jitter);
  }

  /**
   * Update retry context
   */
  withRetryContext(attempt: number, maxRetries: number, delayMs: number): AIError {
    return new AIError(this.message, this.category, this.code, {
      severity: this.severity,
      retryable: this.retryable,
      context: {
        ...this.context,
        attempt,
        maxRetries,
        delayMs,
        canRetry: attempt < maxRetries,
      },
      originalError: this.originalError,
    });
  }

  /**
   * Convert error to JSON (for logging)
   */
  toJSON(): Record<string, unknown> {
    const result: Record<string, unknown> = {
      name: this.name,
      message: this.message,
      category: this.category,
      code: this.code,
      severity: this.severity,
      retryable: this.retryable,
      context: this.context,
      timestamp: new Date(this.timestamp).toISOString(),
    };

    if (this.originalError) {
      result.originalError = String(this.originalError);
    }

    return result;
  }

  /**
   * Format error for logging
   */
  toString(): string {
    const parts = [
      `[${this.category.toUpperCase()}]`,
      `${this.code}:`,
      this.message,
    ];

    if (this.context.model) {
      parts.push(`(model: ${this.context.model})`);
    }

    if (this.context.attempt !== undefined) {
      parts.push(`(attempt: ${this.context.attempt}/${this.context.maxRetries})`);
    }

    return parts.join(' ');
  }

  /**
   * Get error severity
   */
  getSeverity(): ErrorSeverity {
    return this.severity;
  }
}

// ============================================================================
// Specific Error Classes
// ============================================================================

/**
 * Authentication error (invalid API key, expired key, etc.)
 * Non-retryable without fixing credentials
 */
export class AuthenticationError extends AIError {
  constructor(
    message: string,
    code: ErrorCode = ErrorCode.INVALID_API_KEY,
    options?: { context?: ErrorContext; originalError?: unknown }
  ) {
    super(message, ErrorCategory.AUTHENTICATION, code, {
      severity: ErrorSeverity.CRITICAL,
      retryable: false,
      ...options,
    });
    this.name = 'AuthenticationError';
  }
}

/**
 * Authorization error (insufficient permissions, resource not found)
 * Non-retryable without changing permissions
 */
export class AuthorizationError extends AIError {
  constructor(
    message: string,
    code: ErrorCode = ErrorCode.INSUFFICIENT_PERMISSIONS,
    options?: { context?: ErrorContext; originalError?: unknown }
  ) {
    super(message, ErrorCategory.AUTHORIZATION, code, {
      severity: ErrorSeverity.HIGH,
      retryable: false,
      ...options,
    });
    this.name = 'AuthorizationError';
  }
}

/**
 * Rate limit error (quota exceeded, too many requests)
 * Retryable with exponential backoff
 */
export class RateLimitError extends AIError {
  public readonly retryAfter?: number; // Seconds to wait before retry

  constructor(
    message: string,
    code: ErrorCode = ErrorCode.RATE_LIMIT_EXCEEDED,
    options?: {
      context?: ErrorContext;
      originalError?: unknown;
      retryAfter?: number;
    }
  ) {
    super(message, ErrorCategory.RATE_LIMIT, code, {
      severity: ErrorSeverity.MEDIUM,
      retryable: true,
      ...options,
    });
    this.name = 'RateLimitError';
    this.retryAfter = options?.retryAfter;
  }

  /**
   * Get delay before retry (respect retry-after if available)
   */
  getNextRetryDelay(baseDelay: number = 1000, maxDelay: number = 30000, attempt: number = 0): number {
    if (this.retryAfter !== undefined) {
      return Math.min(this.retryAfter * 1000, maxDelay);
    }
    return super.getNextRetryDelay(baseDelay, maxDelay, attempt);
  }

  toString(): string {
    const base = super.toString();
    if (this.retryAfter !== undefined) {
      return `${base} (retry after: ${this.retryAfter}s)`;
    }
    return base;
  }
}

/**
 * Validation error (invalid request, missing parameter, invalid model)
 * Non-retryable without fixing the request
 */
export class ValidationError extends AIError {
  constructor(
    message: string,
    code: ErrorCode = ErrorCode.INVALID_REQUEST,
    options?: { context?: ErrorContext; originalError?: unknown }
  ) {
    super(message, ErrorCategory.VALIDATION, code, {
      severity: ErrorSeverity.MEDIUM,
      retryable: false,
      ...options,
    });
    this.name = 'ValidationError';
  }
}

/**
 * Network error (connection failed, DNS resolution failed)
 * Retryable with exponential backoff
 */
export class NetworkError extends AIError {
  constructor(
    message: string,
    code: ErrorCode = ErrorCode.NETWORK_CONNECTION,
    options?: { context?: ErrorContext; originalError?: unknown }
  ) {
    super(message, ErrorCategory.NETWORK, code, {
      severity: ErrorSeverity.HIGH,
      retryable: true,
      ...options,
    });
    this.name = 'NetworkError';
  }
}

/**
 * Timeout error (request timeout, stream timeout)
 * Retryable with exponential backoff
 */
export class TimeoutError extends AIError {
  constructor(
    message: string,
    code: ErrorCode = ErrorCode.REQUEST_TIMEOUT,
    options?: { context?: ErrorContext; originalError?: unknown }
  ) {
    super(message, ErrorCategory.TIMEOUT, code, {
      severity: ErrorSeverity.HIGH,
      retryable: true,
      ...options,
    });
    this.name = 'TimeoutError';
  }
}

/**
 * Server error (internal server error, service unavailable, bad gateway)
 * Retryable with exponential backoff
 */
export class ServerError extends AIError {
  constructor(
    message: string,
    code: ErrorCode = ErrorCode.INTERNAL_SERVER,
    options?: { context?: ErrorContext; originalError?: unknown }
  ) {
    super(message, ErrorCategory.SERVER, code, {
      severity: ErrorSeverity.HIGH,
      retryable: true,
      ...options,
    });
    this.name = 'ServerError';
  }
}

/**
 * Content filter error (content flagged, policy violation)
 * Non-retryable without changing the content
 */
export class ContentFilterError extends AIError {
  constructor(
    message: string,
    code: ErrorCode = ErrorCode.CONTENT_FILTERED,
    options?: { context?: ErrorContext; originalError?: unknown }
  ) {
    super(message, ErrorCategory.CONTENT_FILTER, code, {
      severity: ErrorSeverity.MEDIUM,
      retryable: false,
      ...options,
    });
    this.name = 'ContentFilterError';
  }
}

/**
 * Quota error (budget exceeded, token quota exceeded)
 * Non-retryable without increasing quota
 */
export class QuotaError extends AIError {
  constructor(
    message: string,
    code: ErrorCode = ErrorCode.QUOTA_EXCEEDED,
    options?: { context?: ErrorContext; originalError?: unknown }
  ) {
    super(message, ErrorCategory.QUOTA, code, {
      severity: ErrorSeverity.CRITICAL,
      retryable: false,
      ...options,
    });
    this.name = 'QuotaError';
  }
}

// ============================================================================
// Error Code Mapping
// ============================================================================

/**
 * Error code to error class mapping
 */
const ERROR_CODE_MAPPING: Record<ErrorCode, {
  class: typeof AIError | (new (...args: any[]) => AIError);
  category: ErrorCategory;
  retryable: boolean;
}> = {
  [ErrorCode.INVALID_API_KEY]: { class: AuthenticationError, category: ErrorCategory.AUTHENTICATION, retryable: false },
  [ErrorCode.MISSING_API_KEY]: { class: AuthenticationError, category: ErrorCategory.AUTHENTICATION, retryable: false },
  [ErrorCode.EXPIRED_API_KEY]: { class: AuthenticationError, category: ErrorCategory.AUTHENTICATION, retryable: false },
  [ErrorCode.INSUFFICIENT_PERMISSIONS]: { class: AuthorizationError, category: ErrorCategory.AUTHORIZATION, retryable: false },
  [ErrorCode.RESOURCE_NOT_FOUND]: { class: AuthorizationError, category: ErrorCategory.AUTHORIZATION, retryable: false },
  [ErrorCode.RATE_LIMIT_EXCEEDED]: { class: RateLimitError, category: ErrorCategory.RATE_LIMIT, retryable: true },
  [ErrorCode.TOO_MANY_REQUESTS]: { class: RateLimitError, category: ErrorCategory.RATE_LIMIT, retryable: true },
  [ErrorCode.INVALID_REQUEST]: { class: ValidationError, category: ErrorCategory.VALIDATION, retryable: false },
  [ErrorCode.INVALID_PARAMETER]: { class: ValidationError, category: ErrorCategory.VALIDATION, retryable: false },
  [ErrorCode.MISSING_PARAMETER]: { class: ValidationError, category: ErrorCategory.VALIDATION, retryable: false },
  [ErrorCode.INVALID_MODEL]: { class: ValidationError, category: ErrorCategory.VALIDATION, retryable: false },
  [ErrorCode.NETWORK_CONNECTION]: { class: NetworkError, category: ErrorCategory.NETWORK, retryable: true },
  [ErrorCode.DNS_RESOLUTION]: { class: NetworkError, category: ErrorCategory.NETWORK, retryable: true },
  [ErrorCode.NETWORK_TIMEOUT]: { class: TimeoutError, category: ErrorCategory.TIMEOUT, retryable: true },
  [ErrorCode.REQUEST_TIMEOUT]: { class: TimeoutError, category: ErrorCategory.TIMEOUT, retryable: true },
  [ErrorCode.STREAM_TIMEOUT]: { class: TimeoutError, category: ErrorCategory.TIMEOUT, retryable: true },
  [ErrorCode.INTERNAL_SERVER]: { class: ServerError, category: ErrorCategory.SERVER, retryable: true },
  [ErrorCode.SERVICE_UNAVAILABLE]: { class: ServerError, category: ErrorCategory.SERVER, retryable: true },
  [ErrorCode.BAD_GATEWAY]: { class: ServerError, category: ErrorCategory.SERVER, retryable: true },
  [ErrorCode.CONTENT_FILTERED]: { class: ContentFilterError, category: ErrorCategory.CONTENT_FILTER, retryable: false },
  [ErrorCode.CONTENT_POLICY_VIOLATION]: { class: ContentFilterError, category: ErrorCategory.CONTENT_FILTER, retryable: false },
  [ErrorCode.QUOTA_EXCEEDED]: { class: QuotaError, category: ErrorCategory.QUOTA, retryable: false },
  [ErrorCode.TOKEN_QUOTA_EXCEEDED]: { class: QuotaError, category: ErrorCategory.QUOTA, retryable: false },
  [ErrorCode.BUDGET_EXCEEDED]: { class: QuotaError, category: ErrorCategory.QUOTA, retryable: false },
  [ErrorCode.UNKNOWN_ERROR]: { class: AIError, category: ErrorCategory.UNKNOWN, retryable: false },
};

// ============================================================================
// Error Factory Functions
// ============================================================================

/**
 * Create AIError from error code and message
 *
 * @param message - Error message
 * @param code - Error code (string or enum)
 * @param context - Optional error context
 * @returns Appropriate AIError subclass
 */
export function createAIError(
  message: string,
  code: string | ErrorCode,
  context?: ErrorContext
): AIError {
  // Normalize code to string
  const codeStr = String(code) as ErrorCode;

  // Look up error class
  const mapping = ERROR_CODE_MAPPING[codeStr];

  if (!mapping) {
    // Unknown error code, return generic AIError
    return new AIError(message, ErrorCategory.UNKNOWN, ErrorCode.UNKNOWN_ERROR, {
      severity: ErrorSeverity.MEDIUM,
      retryable: false,
      context,
    });
  }

  // Create appropriate error class instance
  const ErrorClass = mapping.class;

  if (ErrorClass === AIError) {
    return new AIError(message, mapping.category, codeStr, {
      severity: ErrorSeverity.MEDIUM,
      retryable: mapping.retryable,
      context,
    });
  } else {
    // All subclasses have the same signature: message, code, options
    const errorClass = ErrorClass as any;
    return new errorClass(message, codeStr, { context });
  }
}

/**
 * Create AIError from unknown error type
 *
 * Intelligently converts Error objects, strings, or unknown types to AIError
 *
 * @param error - Unknown error to convert
 * @param context - Optional error context
 * @returns AIError instance
 */
export function createAIErrorFromUnknown(error: unknown, context?: ErrorContext): AIError {
  if (error instanceof AIError) {
    return error;
  }

  if (error instanceof Error) {
    // Try to extract error code from message
    const message = error.message;

    // Check for common error patterns
    if (message.includes('401') || message.includes('unauthorized') || message.includes('api key')) {
      return new AuthenticationError(message, ErrorCode.INVALID_API_KEY, { context, originalError: error });
    }
    if (message.includes('403') || message.includes('forbidden')) {
      return new AuthorizationError(message, ErrorCode.INSUFFICIENT_PERMISSIONS, { context, originalError: error });
    }
    if (message.includes('429') || message.includes('rate limit')) {
      return new RateLimitError(message, ErrorCode.RATE_LIMIT_EXCEEDED, { context, originalError: error });
    }
    if (message.includes('400') || message.includes('invalid')) {
      return new ValidationError(message, ErrorCode.INVALID_REQUEST, { context, originalError: error });
    }
    if (message.includes('timeout')) {
      return new TimeoutError(message, ErrorCode.REQUEST_TIMEOUT, { context, originalError: error });
    }
    if (message.includes('ECONNREFUSED') || message.includes('ENOTFOUND')) {
      return new NetworkError(message, ErrorCode.NETWORK_CONNECTION, { context, originalError: error });
    }
    if (message.includes('500') || message.includes('502') || message.includes('503')) {
      return new ServerError(message, ErrorCode.INTERNAL_SERVER, { context, originalError: error });
    }

    // Default to unknown error
    return new AIError(message, ErrorCategory.UNKNOWN, ErrorCode.UNKNOWN_ERROR, {
      severity: ErrorSeverity.MEDIUM,
      retryable: false,
      context,
      originalError: error,
    });
  }

  if (typeof error === 'string') {
    return createAIErrorFromUnknown(new Error(error), context);
  }

  // Unknown error type
  return new AIError(
    'Unknown error occurred',
    ErrorCategory.UNKNOWN,
    ErrorCode.UNKNOWN_ERROR,
    {
      severity: ErrorSeverity.MEDIUM,
      retryable: false,
      context,
      originalError: error,
    }
  );
}

// ============================================================================
// Type Guards
// ============================================================================

/**
 * Check if error is an AIError
 */
export function isAIError(error: unknown): error is AIError {
  return error instanceof AIError;
}

/**
 * Check if error is AuthenticationError
 */
export function isAuthenticationError(error: unknown): error is AuthenticationError {
  return error instanceof AuthenticationError;
}

/**
 * Check if error is RateLimitError
 */
export function isRateLimitError(error: unknown): error is RateLimitError {
  return error instanceof RateLimitError;
}

/**
 * Check if error is ValidationError
 */
export function isValidationError(error: unknown): error is ValidationError {
  return error instanceof ValidationError;
}

/**
 * Check if error is NetworkError
 */
export function isNetworkError(error: unknown): error is NetworkError {
  return error instanceof NetworkError;
}

/**
 * Check if error is TimeoutError
 */
export function isTimeoutError(error: unknown): error is TimeoutError {
  return error instanceof TimeoutError;
}

/**
 * Check if error is retryable
 */
export function isRetryable(error: unknown): boolean {
  return isAIError(error) && error.retryable;
}

// ============================================================================
// Utility Functions
// ============================================================================

/**
 * Get error severity
 */
export function getErrorSeverity(error: unknown): ErrorSeverity {
  if (isAIError(error)) {
    return error.getSeverity();
  }
  return ErrorSeverity.MEDIUM;
}

/**
 * Aggregate multiple errors by category
 *
 * @param errors - Array of errors to aggregate
 * @returns Object with error counts by category
 */
export function aggregateErrors(errors: unknown[]): Record<ErrorCategory, number> {
  const aggregates: Record<ErrorCategory, number> = {
    [ErrorCategory.AUTHENTICATION]: 0,
    [ErrorCategory.AUTHORIZATION]: 0,
    [ErrorCategory.RATE_LIMIT]: 0,
    [ErrorCategory.VALIDATION]: 0,
    [ErrorCategory.NETWORK]: 0,
    [ErrorCategory.TIMEOUT]: 0,
    [ErrorCategory.SERVER]: 0,
    [ErrorCategory.CONTENT_FILTER]: 0,
    [ErrorCategory.QUOTA]: 0,
    [ErrorCategory.UNKNOWN]: 0,
  };

  for (const error of errors) {
    if (isAIError(error)) {
      aggregates[error.category]++;
    } else {
      aggregates[ErrorCategory.UNKNOWN]++;
    }
  }

  return aggregates;
}

/**
 * Format error for logging
 *
 * @param error - Error to format
 * @param includeStack - Include stack trace in output
 * @returns Formatted error string
 */
export function formatError(error: unknown, includeStack: boolean = false): string {
  if (isAIError(error)) {
    const output = [error.toString()];

    if (includeStack && error.stack) {
      output.push('\nStack trace:');
      output.push(error.stack);
    }

    if (error.originalError) {
      output.push('\nOriginal error:', String(error.originalError));
    }

    return output.join('\n');
  }

  if (error instanceof Error) {
    const output = [error.message];

    if (includeStack && error.stack) {
      output.push('\nStack trace:');
      output.push(error.stack);
    }

    return output.join('\n');
  }

  return String(error);
}

/**
 * Log error with full context
 *
 * @param error - Error to log
 * @param logger - Logger function (defaults to console.error)
 */
export function logError(
  error: unknown,
  logger: (message: string, ...args: unknown[]) => void = console.error
): void {
  logger(formatError(error, true));

  if (isAIError(error)) {
    logger('Error context:', JSON.stringify(error.context, null, 2));
    logger('Error JSON:', JSON.stringify(error.toJSON(), null, 2));
  }
}

// ============================================================================
// Exports (handled in index.ts barrel file)
// ============================================================================
