/**
 * Shared Validation Utilities for SuperInstance Backend Workers
 *
 * Provides common validation functions for:
 * - Request body size limits
 * - Schema validation
 * - Type checking
 * - String sanitization
 * - UUID/email validation
 * - Proper error responses
 *
 * @module shared/validator
 */

// ============================================================================
// Constants
// ============================================================================

/** Maximum request body sizes in bytes */
export const MAX_REQUEST_SIZE = {
  /** Default for most endpoints */
  DEFAULT: 1 * 1024 * 1024, // 1MB
  /** For batch operations */
  BATCH: 5 * 1024 * 1024, // 5MB
  /** For file uploads */
  FILE_UPLOAD: 10 * 1024 * 1024, // 10MB
  /** For export endpoints */
  EXPORT: 20 * 1024 * 1024, // 20MB
} as const;

/** Maximum string lengths */
export const MAX_STRING_LENGTH = {
  /** Default for text fields */
  DEFAULT: 10_000,
  /** For user-generated content */
  CONTENT: 100_000,
  /** For IDs and codes */
  ID: 256,
  /** For emails */
  EMAIL: 254,
  /** For URLs */
  URL: 2048,
  /** For JSON metadata */
  METADATA: 50_000,
} as const;

// ============================================================================
// Types
// ============================================================================

/** Validation result */
export interface ValidationResult {
  valid: boolean;
  errors?: string[];
  data?: unknown;
}

/** Schema definition for validation */
export type ValidationSchema = Record<
  string,
  | 'string'
  | 'number'
  | 'boolean'
  | 'object'
  | 'array'
  | 'email'
  | 'uuid'
  | 'url'
  | SchemaDefinition
>;

/** Schema definition with constraints */
export interface SchemaDefinition {
  type: 'string' | 'number' | 'boolean' | 'object' | 'array' | 'email' | 'uuid' | 'url';
  required?: boolean;
  minLength?: number;
  maxLength?: number;
  min?: number;
  max?: number;
  pattern?: RegExp;
  enum?: unknown[];
  sanitize?: boolean;
}

/** Request validation options */
export interface ValidateRequestOptions {
  /** Maximum request body size in bytes */
  maxSize?: number;
  /** Schema to validate against */
  schema?: ValidationSchema;
  /** Whether to sanitize strings */
  sanitize?: boolean;
  /** Custom error message */
  errorMessage?: string;
}

// ============================================================================
// Error Response Functions
// ============================================================================

/**
 * Create a standardized validation error response
 */
export function validationErrorResponse(
  errors: string[],
  status: number = 400,
  headers: HeadersInit = {}
): Response {
  return Response.json(
    {
      error: 'Validation Error',
      message: 'Request validation failed',
      errors,
      timestamp: Date.now(),
    },
    { status, headers }
  );
}

/**
 * Create a standardized request too large error response
 */
export function requestTooLargeResponse(
  maxSize: number,
  headers: HeadersInit = {}
): Response {
  return Response.json(
    {
      error: 'Request Too Large',
      message: `Request body exceeds maximum size of ${formatBytes(maxSize)}`,
      timestamp: Date.now(),
    },
    { status: 413, headers }
  );
}

/**
 * Create a sanitized error response that doesn't expose internals
 */
export function sanitizeErrorResponse(
  error: unknown,
  headers: HeadersInit = {}
): Response {
  const message =
    error instanceof Error
      ? error.message
      : 'An unexpected error occurred';

  // Don't expose internal errors in production
  const safeMessage = isSafeErrorMessage(message)
    ? message
    : 'An internal error occurred. Please try again later.';

  return Response.json(
    {
      error: 'Internal Server Error',
      message: safeMessage,
      timestamp: Date.now(),
    },
    { status: 500, headers }
  );
}

/**
 * Check if an error message is safe to expose to clients
 */
function isSafeErrorMessage(message: string): boolean {
  const unsafePatterns = [
    /SQL/i,
    /database/i,
    /connection/i,
    /credentials/i,
    /secret/i,
    /password/i,
    /token/i,
    /internal/i,
    /\/[a-z]/i, // File paths
  ];

  return !unsafePatterns.some((pattern) => pattern.test(message));
}

// ============================================================================
// Size Validation Functions
// ============================================================================

/**
 * Validate request body size
 *
 * @param request - The Request object to validate
 * @param maxSize - Maximum size in bytes (default: 1MB)
 * @returns ValidationResult with valid=true if size is acceptable
 */
export async function validateRequestSize(
  request: Request,
  maxSize: number = MAX_REQUEST_SIZE.DEFAULT
): Promise<ValidationResult> {
  const contentLength = request.headers.get('Content-Length');

  if (!contentLength) {
    // If no Content-Length header, try to check body size
    try {
      const clone = request.clone();
      const body = await clone.text();
      const size = new Blob([body]).size;

      if (size > maxSize) {
        return {
          valid: false,
          errors: [
            `Request body size (${formatBytes(size)}) exceeds maximum (${formatBytes(maxSize)})`,
          ],
        };
      }

      return { valid: true };
    } catch {
      // If we can't check, allow it (will be caught by parsing)
      return { valid: true };
    }
  }

  const size = parseInt(contentLength, 10);

  if (isNaN(size)) {
    return { valid: false, errors: ['Invalid Content-Length header'] };
  }

  if (size > maxSize) {
    return {
      valid: false,
      errors: [
        `Request body size (${formatBytes(size)}) exceeds maximum (${formatBytes(maxSize)})`,
      ],
    };
  }

  return { valid: true };
}

/**
 * Estimate request size from JSON body
 */
export function estimateJsonSize(body: unknown): number {
  return new Blob([JSON.stringify(body)]).size;
}

/**
 * Format bytes to human-readable string
 */
export function formatBytes(bytes: number): string {
  const units = ['B', 'KB', 'MB', 'GB'];
  let size = bytes;
  let unitIndex = 0;

  while (size >= 1024 && unitIndex < units.length - 1) {
    size /= 1024;
    unitIndex++;
  }

  return `${size.toFixed(1)} ${units[unitIndex]}`;
}

// ============================================================================
// Type Validation Functions
// ============================================================================

/**
 * Validate a value is of the expected type
 */
export function validateType(
  value: unknown,
  type: string
): boolean {
  switch (type) {
    case 'string':
      return typeof value === 'string';
    case 'number':
      return typeof value === 'number' && !isNaN(value);
    case 'boolean':
      return typeof value === 'boolean';
    case 'object':
      return typeof value === 'object' && value !== null && !Array.isArray(value);
    case 'array':
      return Array.isArray(value);
    case 'email':
      return typeof value === 'string' && validateEmail(value);
    case 'uuid':
      return typeof value === 'string' && validateUuid(value);
    case 'url':
      return typeof value === 'string' && validateUrl(value);
    default:
      return true;
  }
}

/**
 * Validate email format
 */
export function validateEmail(email: string): boolean {
  // RFC 5322 compliant email regex (simplified)
  const emailRegex =
    /^[a-zA-Z0-9.!#$%&'*+/=?^_`{|}~-]+@[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?(?:\.[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?)*$/;

  return (
    email.length <= MAX_STRING_LENGTH.EMAIL &&
    emailRegex.test(email) &&
    !email.includes('..')
  );
}

/**
 * Validate UUID format (v4 or v5)
 */
export function validateUuid(uuid: string): boolean {
  const uuidRegex =
    /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

  return uuidRegex.test(uuid);
}

/**
 * Validate URL format
 */
export function validateUrl(url: string): boolean {
  try {
    const parsed = new URL(url);
    // Only allow http/https protocols
    return ['http:', 'https:'].includes(parsed.protocol);
  } catch {
    return false;
  }
}

/**
 * Validate enum value
 */
export function validateEnum(value: unknown, allowed: unknown[]): boolean {
  return allowed.includes(value);
}

// ============================================================================
// String Sanitization Functions
// ============================================================================

/**
 * Sanitize a string to prevent injection attacks
 *
 * - Removes null bytes
 * - Trims whitespace
 * - Removes potentially dangerous characters
 * - Limits length
 */
export function sanitizeString(
  input: string,
  maxLength: number = MAX_STRING_LENGTH.DEFAULT
): string {
  if (typeof input !== 'string') {
    return '';
  }

  // Remove null bytes
  let sanitized = input.replace(/\0/g, '');

  // Trim whitespace
  sanitized = sanitized.trim();

  // Remove control characters (except newlines and tabs)
  sanitized = sanitized.replace(/[\x00-\x08\x0B\x0C\x0E-\x1F\x7F]/g, '');

  // Limit length
  if (sanitized.length > maxLength) {
    sanitized = sanitized.slice(0, maxLength);
  }

  return sanitized;
}

/**
 * Sanitize HTML content to prevent XSS
 */
export function sanitizeHtml(input: string): string {
  if (typeof input !== 'string') {
    return '';
  }

  return input
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#x27;')
    .replace(/\//g, '&#x2F;');
}

/**
 * Sanitize SQL input (basic protection)
 *
 * Note: This is NOT a substitute for parameterized queries!
 */
export function sanitizeSql(input: string): string {
  if (typeof input !== 'string') {
    return '';
  }

  // Remove common SQL injection patterns
  return input
    .replace(/['";\\]/g, '')
    .replace(/--/g, '')
    .replace(/\/\*/g, '')
    .replace(/\*\//g, '');
}

/**
 * Sanitize object recursively
 */
export function sanitizeObject<T extends Record<string, unknown>>(
  obj: T,
  options: { sanitizeKeys?: boolean; maxDepth?: number } = {}
): T {
  const { sanitizeKeys = false, maxDepth = 10 } = options;
  const result: Record<string, unknown> = {};
  let depth = 0;

  function sanitize(value: unknown, currentDepth: number): unknown {
    if (currentDepth > maxDepth) {
      return null;
    }

    if (typeof value === 'string') {
      return sanitizeString(value);
    }

    if (Array.isArray(value)) {
      return value.map((v) => sanitize(v, currentDepth + 1));
    }

    if (typeof value === 'object' && value !== null) {
      const sanitized: Record<string, unknown> = {};
      for (const [key, val] of Object.entries(value)) {
        const sanitizedKey = sanitizeKeys ? sanitizeString(key, MAX_STRING_LENGTH.ID) : key;
        sanitized[sanitizedKey] = sanitize(val, currentDepth + 1);
      }
      return sanitized;
    }

    return value;
  }

  for (const [key, value] of Object.entries(obj)) {
    const sanitizedKey = sanitizeKeys ? sanitizeString(key, MAX_STRING_LENGTH.ID) : key;
    result[sanitizedKey] = sanitize(value, depth);
  }

  return result as T;
}

// ============================================================================
// Schema Validation Functions
// ============================================================================

/**
 * Validate request body against a schema
 */
export function validateSchema(
  body: Record<string, unknown>,
  schema: ValidationSchema,
  options: { sanitize?: boolean } = {}
): ValidationResult {
  const errors: string[] = [];
  const sanitized: Record<string, unknown> = {};

  for (const [field, fieldSchema] of Object.entries(schema)) {
    const value = body[field];

    // Handle SchemaDefinition objects
    if (typeof fieldSchema === 'object' && 'type' in fieldSchema) {
      const def = fieldSchema as SchemaDefinition;

      // Check required
      if (def.required && (value === undefined || value === null)) {
        errors.push(`${field} is required`);
        continue;
      }

      // Skip optional validation if value is undefined/null
      if (!def.required && (value === undefined || value === null)) {
        continue;
      }

      // Validate type
      if (value !== undefined && value !== null) {
        if (!validateType(value, def.type)) {
          errors.push(`${field} must be of type ${def.type}`);
          continue;
        }

        // String-specific validations
        if (def.type === 'string' && typeof value === 'string') {
          if (def.minLength && value.length < def.minLength) {
            errors.push(
              `${field} must be at least ${def.minLength} characters`
            );
          }
          if (def.maxLength && value.length > def.maxLength) {
            errors.push(
              `${field} must be at most ${def.maxLength} characters`
            );
          }
          if (def.pattern && !def.pattern.test(value)) {
            errors.push(`${field} format is invalid`);
          }
        }

        // Number-specific validations
        if (def.type === 'number' && typeof value === 'number') {
          if (def.min !== undefined && value < def.min) {
            errors.push(`${field} must be at least ${def.min}`);
          }
          if (def.max !== undefined && value > def.max) {
            errors.push(`${field} must be at most ${def.max}`);
          }
        }

        // Enum validation
        if (def.enum && !validateEnum(value, def.enum)) {
          errors.push(
            `${field} must be one of: ${def.enum.map(String).join(', ')}`
          );
        }

        // Sanitize if requested
        if (options.sanitize && def.sanitize !== false && typeof value === 'string') {
          sanitized[field] = sanitizeString(value);
        } else {
          sanitized[field] = value;
        }
      }
    } else {
      // Handle simple type strings
      if (value === undefined || value === null) {
        errors.push(`${field} is required`);
        continue;
      }

      if (!validateType(value, fieldSchema as string)) {
        errors.push(`${field} must be of type ${fieldSchema}`);
      } else if (options.sanitize && typeof value === 'string') {
        sanitized[field] = sanitizeString(value);
      } else {
        sanitized[field] = value;
      }
    }
  }

  if (errors.length > 0) {
    return { valid: false, errors };
  }

  return { valid: true, data: Object.keys(sanitized).length > 0 ? sanitized : body };
}

// ============================================================================
// Request Validation Wrapper
// ============================================================================

/**
 * Validate a request with comprehensive checks
 *
 * This is the main validation function that should be used in route handlers.
 * It combines size, schema, and sanitization validation.
 *
 * @example
 * ```ts
 * router.post('/api/endpoint', async (request) => {
 *   const validation = await validateRequest(request, {
 *     maxSize: MAX_REQUEST_SIZE.DEFAULT,
 *     schema: {
 *       name: 'string',
 *       email: 'email',
 *       age: { type: 'number', min: 0, max: 120 },
 *     },
 *     sanitize: true,
 *   });
 *
 *   if (!validation.valid) {
 *     return validationErrorResponse(validation.errors!);
 *   }
 *
 *   // Use validated data
 *   const data = validation.data as YourDataType;
 *   // ...process request
 * });
 * ```
 */
export async function validateRequest<T = Record<string, unknown>>(
  request: Request,
  options: ValidateRequestOptions = {}
): Promise<ValidationResult & { data?: T }> {
  const {
    maxSize = MAX_REQUEST_SIZE.DEFAULT,
    schema,
    sanitize = false,
    errorMessage,
  } = options;

  // Check request size first
  const sizeCheck = await validateRequestSize(request, maxSize);
  if (!sizeCheck.valid) {
    return sizeCheck;
  }

  // If no schema, return early with valid result
  if (!schema) {
    return { valid: true, data: undefined as T };
  }

  try {
    // Parse body
    const body = await request.json();

    // Validate schema
    const schemaResult = validateSchema(
      body as Record<string, unknown>,
      schema,
      { sanitize }
    );

    if (!schemaResult.valid) {
      return {
        valid: false,
        errors: errorMessage
          ? [errorMessage, ...schemaResult.errors!]
          : schemaResult.errors,
      };
    }

    return {
      valid: true,
      data: schemaResult.data as T,
    };
  } catch (error) {
    return {
      valid: false,
      errors: [
        'Invalid JSON in request body',
        error instanceof Error ? error.message : String(error),
      ],
    };
  }
}

// ============================================================================
// Specialized Validators
// ============================================================================

/**
 * Validate student ID
 */
export function validateStudentId(studentId: unknown): boolean {
  if (typeof studentId !== 'string') {
    return false;
  }

  // Accept UUID format or alphanumeric with dashes/underscores
  const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
  const customPattern = /^[a-zA-Z0-9_-]{1,64}$/;

  return uuidPattern.test(studentId) || customPattern.test(studentId);
}

/**
 * Validate session ID
 */
export function validateSessionId(sessionId: unknown): boolean {
  return validateUuid(sessionId as string) || validateStudentId(sessionId);
}

/**
 * Validate task ID
 */
export function validateTaskId(taskId: unknown): boolean {
  return typeof taskId === 'string' && taskId.length > 0 && taskId.length <= 256;
}

/**
 * Validate pagination parameters
 */
export function validatePagination(params: {
  limit?: string | number;
  offset?: string | number;
}): { valid: boolean; limit?: number; offset?: number; errors?: string[] } {
  const errors: string[] = [];
  let limit: number | undefined;
  let offset: number | undefined;

  if (params.limit !== undefined) {
    limit = typeof params.limit === 'string'
      ? parseInt(params.limit, 10)
      : params.limit;

    if (isNaN(limit)) {
      errors.push('limit must be a valid number');
    } else if (limit < 1) {
      errors.push('limit must be at least 1');
    } else if (limit > 1000) {
      errors.push('limit cannot exceed 1000');
    }
  }

  if (params.offset !== undefined) {
    offset = typeof params.offset === 'string'
      ? parseInt(params.offset, 10)
      : params.offset;

    if (isNaN(offset)) {
      errors.push('offset must be a valid number');
    } else if (offset < 0) {
      errors.push('offset cannot be negative');
    }
  }

  if (errors.length > 0) {
    return { valid: false, errors };
  }

  return { valid: true, limit, offset };
}

/**
 * Validate search query parameters
 */
export function validateSearchParams(params: {
  query?: string;
  limit?: string | number;
  threshold?: string | number;
}): { valid: boolean; errors?: string[]; query?: string; limit?: number; threshold?: number } {
  const errors: string[] = [];

  if (!params.query || params.query.trim().length === 0) {
    errors.push('query parameter is required');
  } else if (params.query.length > MAX_STRING_LENGTH.DEFAULT) {
    errors.push(`query cannot exceed ${MAX_STRING_LENGTH.DEFAULT} characters`);
  }

  const pagination = validatePagination({
    limit: params.limit,
    offset: 0,
  });

  if (!pagination.valid) {
    errors.push(...(pagination.errors || []));
  }

  let threshold: number | undefined;
  if (params.threshold !== undefined) {
    threshold = typeof params.threshold === 'string'
      ? parseFloat(params.threshold)
      : params.threshold;

    if (isNaN(threshold) || threshold < 0 || threshold > 1) {
      errors.push('threshold must be a number between 0 and 1');
    }
  }

  if (errors.length > 0) {
    return { valid: false, errors };
  }

  return {
    valid: true,
    query: params.query?.trim(),
    limit: pagination.limit,
    threshold,
  };
}

// ============================================================================
// CORS Headers for Validation Responses
// ============================================================================

/**
 * Default CORS headers for validation error responses
 */
export const VALIDATION_CORS_HEADERS: HeadersInit = {
  'Access-Control-Allow-Origin': process.env.ENVIRONMENT === 'production' ? 'null' : 'https://localhost:3000'*',
  'Access-Control-Allow-Methods': 'GET, POST, PATCH, DELETE, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type, Authorization',
};

// ============================================================================
// Exports
// ============================================================================

export default {
  validateRequest,
  validateRequestSize,
  validateSchema,
  validateType,
  validateEmail,
  validateUuid,
  validateUrl,
  validateStudentId,
  validateSessionId,
  validateTaskId,
  validatePagination,
  validateSearchParams,
  sanitizeString,
  sanitizeHtml,
  sanitizeSql,
  sanitizeObject,
  validationErrorResponse,
  requestTooLargeResponse,
  sanitizeErrorResponse,
  MAX_REQUEST_SIZE,
  MAX_STRING_LENGTH,
};
