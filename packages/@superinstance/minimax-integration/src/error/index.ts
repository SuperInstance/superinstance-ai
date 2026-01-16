/**
 * Error Module - Public API
 *
 * Exports all error handling utilities for MiniMax integration
 */

// Error classes
export {
  AIError,
  AuthenticationError,
  AuthorizationError,
  RateLimitError,
  ValidationError,
  NetworkError,
  TimeoutError,
  ServerError,
  ContentFilterError,
  QuotaError,
} from './AIError';

// Error enums
export { ErrorCategory, ErrorCode, ErrorSeverity } from './AIError';

// Error types
export type { ErrorContext } from './AIError';

// Error factory functions
export { createAIError, createAIErrorFromUnknown } from './AIError';

// Type guards
export {
  isAIError,
  isAuthenticationError,
  isRateLimitError,
  isValidationError,
  isNetworkError,
  isTimeoutError,
  isRetryable,
} from './AIError';

// Utility functions
export { getErrorSeverity, aggregateErrors, formatError, logError } from './AIError';

// Error normalization
export {
  normalizeError,
  parseMiniMaxError,
  adaptOpenAIError,
  getMaxRetries,
  getRetryDelay,
  sanitizeError,
  formatErrorForLog,
  formatErrorAsJSON,
  exportError,
} from './ErrorNormalizer';
