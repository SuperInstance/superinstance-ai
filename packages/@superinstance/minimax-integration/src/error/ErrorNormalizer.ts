/**
 * Error Normalization System
 *
 * Normalizes errors from different sources (MiniMax API, OpenAI client, network)
 * into AIError instances with proper context and retry logic
 *
 * @priority P0 - PLAYABLE VERSION
 * @see packages/@superinstance/minimax-integration/src/error/AIError.ts
 */

import type { ErrorResponse } from '../types/api-types';
import {
  AIError,
  createAIError,
  createAIErrorFromUnknown,
  ErrorCode,
  ErrorCategory,
  type ErrorContext,
  isAIError,
} from './AIError';

// ============================================================================
// Error Normalization
// ============================================================================

/**
 * Normalize any error type to AIError
 *
 * Handles Error objects, strings, plain objects, and unknown types
 * Preserves stack traces and original error context
 *
 * @param error - Unknown error to normalize
 * @param context - Optional error context
 * @returns Normalized AIError
 */
export function normalizeError(error: unknown, context?: ErrorContext): AIError {
  // Already an AIError
  if (isAIError(error)) {
    return context ? error.withRetryContext(
      context.attempt || 0,
      context.maxRetries || 0,
      context.delayMs || 0
    ) : error;
  }

  // Error object with stack trace
  if (error instanceof Error) {
    return createAIErrorFromUnknown(error, context);
  }

  // String error
  if (typeof error === 'string') {
    return createAIErrorFromUnknown(new Error(error), context);
  }

  // Plain object (might be API error response)
  if (error !== null && typeof error === 'object') {
    // Try to parse as MiniMax error response
    const minimaxError = parseMiniMaxError(error);
    if (minimaxError) {
      return minimaxError;
    }

    // Generic object error
    const message = (error as any).message || 'Unknown error occurred';
    return createAIErrorFromUnknown(new Error(message), {
      ...context,
      metadata: { originalObject: error },
    });
  }

  // Null or undefined
  if (error === null || error === undefined) {
    return createAIErrorFromUnknown(
      new Error('Null or undefined error'),
      context
    );
  }

  // Unknown type (number, boolean, symbol, etc.)
  return createAIErrorFromUnknown(
    new Error(String(error)),
    context
  );
}

// ============================================================================
// MiniMax API Error Parser
// ============================================================================

/**
 * MiniMax API error response structure
 */
interface MiniMaxErrorResponse {
  error?: {
    code?: string | number;
    message?: string;
    type?: string;
    param?: string;
    details?: unknown;
  };
  status?: number;
  statusCode?: number;
}

/**
 * Parse MiniMax API error response
 *
 * Extracts error code and message from MiniMax response
 * Maps to appropriate AIError subclass
 *
 * @param response - MiniMax error response object
 * @returns AIError or null if not a valid error response
 */
export function parseMiniMaxError(response: unknown): AIError | null {
  if (!response || typeof response !== 'object') {
    return null;
  }

  const minimaxResponse = response as MiniMaxErrorResponse;

  // Extract error from response
  const error = minimaxResponse.error;
  if (!error) {
    return null;
  }

  // Extract error code (handle both string and number)
  let code: string;
  if (typeof error.code === 'number') {
    code = String(error.code);
  } else if (typeof error.code === 'string') {
    code = error.code;
  } else {
    code = '9001'; // UNKNOWN_ERROR
  }

  // Extract error message
  const message = error.message || 'MiniMax API error occurred';

  // Create context from response
  const context: ErrorContext = {
    statusCode: minimaxResponse.status || minimaxResponse.statusCode,
    metadata: {
      param: error.param,
      details: error.details,
    },
  };

  // Map MiniMax error codes to AIError codes
  const mappedCode = mapMiniMaxErrorCode(code);

  return createAIError(message, mappedCode, context);
}

/**
 * Map MiniMax error codes to standard error codes
 *
 * MiniMax error codes:
 * - 1001-1999: Authentication/Authorization
 * - 2001-2999: Rate limiting
 * - 3001-3999: Validation
 * - 4001-4999: Network
 * - 5001-5999: Server
 * - 9001-9999: Unknown
 *
 * @param minimaxCode - MiniMax error code
 * @returns Mapped ErrorCode
 */
function mapMiniMaxErrorCode(minimaxCode: string): ErrorCode {
  // Authentication (1001-1099)
  if (minimaxCode === '1001' || minimaxCode === 'invalid_api_key') {
    return ErrorCode.INVALID_API_KEY;
  }
  if (minimaxCode === '1002' || minimaxCode === 'missing_api_key') {
    return ErrorCode.MISSING_API_KEY;
  }
  if (minimaxCode === '1003' || minimaxCode === 'expired_api_key') {
    return ErrorCode.EXPIRED_API_KEY;
  }

  // Authorization (1101-1199)
  if (minimaxCode === '1101' || minimaxCode === 'insufficient_permissions') {
    return ErrorCode.INSUFFICIENT_PERMISSIONS;
  }
  if (minimaxCode === '1102' || minimaxCode === 'resource_not_found') {
    return ErrorCode.RESOURCE_NOT_FOUND;
  }

  // Rate Limit (2001-2099)
  if (minimaxCode === '2001' || minimaxCode === 'rate_limit_exceeded') {
    return ErrorCode.RATE_LIMIT_EXCEEDED;
  }
  if (minimaxCode === '2002' || minimaxCode === 'too_many_requests') {
    return ErrorCode.TOO_MANY_REQUESTS;
  }

  // Validation (3001-3099)
  if (minimaxCode === '3001' || minimaxCode === 'invalid_request') {
    return ErrorCode.INVALID_REQUEST;
  }
  if (minimaxCode === '3002' || minimaxCode === 'invalid_parameter') {
    return ErrorCode.INVALID_PARAMETER;
  }
  if (minimaxCode === '3003' || minimaxCode === 'missing_parameter') {
    return ErrorCode.MISSING_PARAMETER;
  }
  if (minimaxCode === '3004' || minimaxCode === 'invalid_model') {
    return ErrorCode.INVALID_MODEL;
  }

  // Network (4001-4099)
  if (minimaxCode === '4001' || minimaxCode === 'network_connection') {
    return ErrorCode.NETWORK_CONNECTION;
  }
  if (minimaxCode === '4002' || minimaxCode === 'dns_resolution') {
    return ErrorCode.DNS_RESOLUTION;
  }

  // Server (5001-5099)
  if (minimaxCode === '5001' || minimaxCode === 'internal_server') {
    return ErrorCode.INTERNAL_SERVER;
  }
  if (minimaxCode === '5002' || minimaxCode === 'service_unavailable') {
    return ErrorCode.SERVICE_UNAVAILABLE;
  }
  if (minimaxCode === '5003' || minimaxCode === 'bad_gateway') {
    return ErrorCode.BAD_GATEWAY;
  }

  // Content Filter (7001-7099)
  if (minimaxCode === '7001' || minimaxCode === 'content_filtered') {
    return ErrorCode.CONTENT_FILTERED;
  }
  if (minimaxCode === '7002' || minimaxCode === 'content_policy_violation') {
    return ErrorCode.CONTENT_POLICY_VIOLATION;
  }

  // Quota (8001-8099)
  if (minimaxCode === '8001' || minimaxCode === 'quota_exceeded') {
    return ErrorCode.QUOTA_EXCEEDED;
  }
  if (minimaxCode === '8002' || minimaxCode === 'token_quota_exceeded') {
    return ErrorCode.TOKEN_QUOTA_EXCEEDED;
  }
  if (minimaxCode === '8003' || minimaxCode === 'budget_exceeded') {
    return ErrorCode.BUDGET_EXCEEDED;
  }

  // Unknown
  return ErrorCode.UNKNOWN_ERROR;
}

// ============================================================================
// OpenAI Error Adapter
// ============================================================================

/**
 * OpenAI SDK error structure
 */
interface OpenAIError {
  message: string;
  type?: string;
  code?: string;
  param?: string;
  status?: number;
}

/**
 * Adapt OpenAI client error to AIError
 *
 * Converts OpenAI SDK errors to appropriate AIError subclasses
 *
 * @param error - OpenAI error object
 * @param context - Optional error context
 * @returns AIError or null if not a valid OpenAI error
 */
export function adaptOpenAIError(error: unknown, context?: ErrorContext): AIError | null {
  if (!error || typeof error !== 'object') {
    return null;
  }

  const openaiError = error as OpenAIError;

  // Check for required OpenAI error properties
  if (!openaiError.message) {
    return null;
  }

  const message = openaiError.message;
  const errorType = openaiError.type || '';
  const errorCode = openaiError.code || '';

  // Map OpenAI error types to AIError codes
  let mappedCode: ErrorCode;

  if (errorType === 'invalid_api_key' || errorCode === 'invalid_api_key') {
    mappedCode = ErrorCode.INVALID_API_KEY;
  } else if (errorType === 'insufficient_permissions' || errorCode === 'permission_denied') {
    mappedCode = ErrorCode.INSUFFICIENT_PERMISSIONS;
  } else if (errorType === 'rate_limit_exceeded' || errorCode === 'rate_limit_exceeded') {
    mappedCode = ErrorCode.RATE_LIMIT_EXCEEDED;
  } else if (errorType === 'invalid_request_error' || errorCode === 'invalid_request') {
    mappedCode = ErrorCode.INVALID_REQUEST;
  } else if (errorType === 'invalid_request_error' && errorCode === 'invalid_model') {
    mappedCode = ErrorCode.INVALID_MODEL;
  } else if (errorType === 'api_error' || errorCode === 'internal_error') {
    mappedCode = ErrorCode.INTERNAL_SERVER;
  } else if (errorType === 'api_error' || errorCode === 'service_unavailable') {
    mappedCode = ErrorCode.SERVICE_UNAVAILABLE;
  } else if (openaiError.status === 429) {
    mappedCode = ErrorCode.RATE_LIMIT_EXCEEDED;
  } else if (openaiError.status === 401) {
    mappedCode = ErrorCode.INVALID_API_KEY;
  } else if (openaiError.status === 403) {
    mappedCode = ErrorCode.INSUFFICIENT_PERMISSIONS;
  } else if (openaiError.status === 400) {
    mappedCode = ErrorCode.INVALID_REQUEST;
  } else if (openaiError.status === 500 || openaiError.status === 502 || openaiError.status === 503) {
    mappedCode = ErrorCode.INTERNAL_SERVER;
  } else {
    // Unknown OpenAI error
    return null;
  }

  // Create context from OpenAI error
  const errorContext: ErrorContext = {
    ...context,
    statusCode: openaiError.status,
    metadata: {
      param: openaiError.param,
      openaiType: errorType,
      openaiCode: errorCode,
    },
  };

  return createAIError(message, mappedCode, errorContext);
}

// ============================================================================
// Retry Logic
// ============================================================================

/**
 * Get maximum retry attempts for error category
 *
 * @param error - Error to check
 * @returns Maximum retry attempts (0 for non-retryable errors)
 */
export function getMaxRetries(error: AIError): number {
  switch (error.category) {
    case ErrorCategory.RATE_LIMIT:
      return 5; // Retry rate limits more aggressively
    case ErrorCategory.NETWORK:
    case ErrorCategory.TIMEOUT:
    case ErrorCategory.SERVER:
      return 3; // Standard retry count for network/server issues
    default:
      return 0; // Don't retry other errors
  }
}

/**
 * Check if error is retryable
 *
 * Wrapper around AIError.retryable with additional logic
 *
 * @param error - Error to check
 * @returns True if error should be retried
 */
export function isRetryable(error: unknown): boolean {
  if (!isAIError(error)) {
    return false;
  }

  // Check if error is inherently retryable
  if (!error.retryable) {
    return false;
  }

  // Check if we haven't exceeded max retries
  if (error.context.attempt !== undefined && error.context.maxRetries !== undefined) {
    return error.context.attempt < error.context.maxRetries;
  }

  return true;
}

/**
 * Get retry delay with exponential backoff and jitter
 *
 * @param error - Error to get delay for
 * @param attempt - Current retry attempt (0-indexed)
 * @param baseDelay - Base delay in milliseconds (default: 1000)
 * @param maxDelay - Maximum delay in milliseconds (default: 30000)
 * @returns Delay in milliseconds before next retry
 */
export function getRetryDelay(
  error: AIError,
  attempt: number = 0,
  baseDelay: number = 1000,
  maxDelay: number = 30000
): number {
  return error.getNextRetryDelay(baseDelay, maxDelay, attempt);
}

// ============================================================================
// Logging and Sanitization
// ============================================================================

/**
 * Sensitive patterns to remove from error logs
 */
const SENSITIVE_PATTERNS = [
  { pattern: /sk-[a-zA-Z0-9]{32,}/g, replacement: 'sk-***' }, // API keys
  { pattern: /Bearer [a-zA-Z0-9._-]+/g, replacement: 'Bearer ***' }, // Bearer tokens
  { pattern: /password["\s:=]+[^\s"']+/gi, replacement: 'password=***' }, // Passwords
  { pattern: /token["\s:=]+[^\s"']+/gi, replacement: 'token=***' }, // Generic tokens
];

/**
 * Sanitize error for logging (remove sensitive data)
 *
 * @param error - Error to sanitize
 * @returns Sanitized error object
 */
export function sanitizeError(error: AIError): Record<string, unknown> {
  const json = error.toJSON();

  // Sanitize message
  let message = String(json.message);
  for (const { pattern, replacement } of SENSITIVE_PATTERNS) {
    message = message.replace(pattern, replacement);
  }
  (json as any).message = message;

  // Sanitize context metadata
  if (json.context && typeof json.context === 'object') {
    const context = json.context as any;
    if (context.metadata) {
      let metadataStr = JSON.stringify(context.metadata);
      for (const { pattern, replacement } of SENSITIVE_PATTERNS) {
        metadataStr = metadataStr.replace(pattern, replacement);
      }
      context.metadata = JSON.parse(metadataStr);
    }
  }

  // Sanitize original error
  if (json.originalError) {
    let originalErrorStr = String(json.originalError);
    for (const { pattern, replacement } of SENSITIVE_PATTERNS) {
      originalErrorStr = originalErrorStr.replace(pattern, replacement);
    }
    (json as any).originalError = originalErrorStr;
  }

  return json;
}

/**
 * Format error for structured logging
 *
 * @param error - Error to format
 * @param sanitize - Whether to sanitize sensitive data (default: true)
 * @returns Formatted error object
 */
export function formatErrorForLog(error: unknown, sanitize: boolean = true): Record<string, unknown> {
  if (!isAIError(error)) {
    const normalized = normalizeError(error);
    return sanitize ? sanitizeError(normalized) : normalized.toJSON();
  }

  return sanitize ? sanitizeError(error) : error.toJSON();
}

/**
 * Format error as JSON string for logging
 *
 * @param error - Error to format
 * @param sanitize - Whether to sanitize sensitive data (default: true)
 * @returns JSON string
 */
export function formatErrorAsJSON(error: unknown, sanitize: boolean = true): string {
  const formatted = formatErrorForLog(error, sanitize);
  return JSON.stringify(formatted, null, 2);
}

// ============================================================================
// Export Utility
// ============================================================================

/**
 * Export error to external format (e.g., for monitoring)
 *
 * @param error - Error to export
 * @returns Plain object with error data
 */
export function exportError(error: AIError): Record<string, unknown> {
  return {
    name: error.name,
    message: error.message,
    category: error.category,
    code: error.code,
    severity: error.severity,
    retryable: error.retryable,
    context: error.context,
    timestamp: error.timestamp,
    isoTimestamp: new Date(error.timestamp).toISOString(),
  };
}
