/**
 * @superinstance/errors
 *
 * Unified error handling system for SuperInstance.AI
 *
 * Features:
 * - Type-safe error class hierarchy
 * - Structured error context
 * - Error codes and severity levels
 * - HTTP status code mapping
 * - User-friendly error messages
 * - Error recovery strategies
 * - Monitoring and logging integration
 */

// ============================================================================
// Error Codes
// ============================================================================

/**
 * Standard error codes for all SuperInstance.AI services
 */
export enum ErrorCode {
  // General Errors (1000-1999)
  UNKNOWN_ERROR = 'ERR_1000',
  INTERNAL_ERROR = 'ERR_1001',
  NOT_IMPLEMENTED = 'ERR_1002',

  // Validation Errors (2000-2999)
  VALIDATION_ERROR = 'ERR_2000',
  INVALID_INPUT = 'ERR_2001',
  MISSING_FIELD = 'ERR_2002',
  INVALID_FORMAT = 'ERR_2003',
  CONSTRAINT_VIOLATION = 'ERR_2004',
  TYPE_MISMATCH = 'ERR_2005',

  // Authentication Errors (3000-3999)
  AUTHENTICATION_ERROR = 'ERR_3000',
  INVALID_TOKEN = 'ERR_3001',
  EXPIRED_TOKEN = 'ERR_3002',
  MISSING_TOKEN = 'ERR_3003',
  INVALID_CREDENTIALS = 'ERR_3004',
  AUTHENTICATION_FAILED = 'ERR_3005',

  // Authorization Errors (4000-4999)
  AUTHORIZATION_ERROR = 'ERR_4000',
  ACCESS_DENIED = 'ERR_4001',
  INSUFFICIENT_PERMISSIONS = 'ERR_4002',
  RESOURCE_LOCKED = 'ERR_4003',

  // Resource Errors (5000-5999)
  NOT_FOUND = 'ERR_5000',
  RESOURCE_NOT_FOUND = 'ERR_5001',
  RESOURCE_DELETED = 'ERR_5002',
  RESOURCE_EXPIRED = 'ERR_5003',
  ALREADY_EXISTS = 'ERR_5004',
  CONFLICT = 'ERR_5005',

  // Network Errors (6000-6999)
  NETWORK_ERROR = 'ERR_6000',
  CONNECTION_ERROR = 'ERR_6001',
  TIMEOUT_ERROR = 'ERR_6002',
  SERVICE_UNAVAILABLE = 'ERR_6003',
  RATE_LIMIT_EXCEEDED = 'ERR_6004',
  REQUEST_TOO_LARGE = 'ERR_6005',

  // Database Errors (7000-7999)
  DATABASE_ERROR = 'ERR_7000',
  CONNECTION_FAILED = 'ERR_7001',
  QUERY_ERROR = 'ERR_7002',
  TRANSACTION_ERROR = 'ERR_7003',
  CONSTRAINT_ERROR = 'ERR_7004',
  DUPLICATE_KEY = 'ERR_7005',

  // External Service Errors (8000-8999)
  EXTERNAL_SERVICE_ERROR = 'ERR_8000',
  API_ERROR = 'ERR_8001',
  THIRD_PARTY_ERROR = 'ERR_8002',
  UPSTREAM_ERROR = 'ERR_8003',

  // Business Logic Errors (9000-9999)
  BUSINESS_LOGIC_ERROR = 'ERR_9000',
  INVALID_STATE = 'ERR_9001',
  OPERATION_NOT_ALLOWED = 'ERR_9002',
  QUOTA_EXCEEDED = 'ERR_9003',
  INVOICE_ERROR = 'ERR_9004',

  // AI/ML Errors (10000-10999)
  AI_ERROR = 'ERR_10000',
  MODEL_ERROR = 'ERR_10001',
  INFERENCE_ERROR = 'ERR_10002',
  TRAINING_ERROR = 'ERR_10003',
  EMBEDDING_ERROR = 'ERR_10004',

  // Asset Generation Errors (11000-11999)
  ASSET_GENERATION_ERROR = 'ERR_11000',
  IMAGE_GENERATION_ERROR = 'ERR_11001',
  MODEL_GENERATION_ERROR = 'ERR_11002',
  AUDIO_GENERATION_ERROR = 'ERR_11003',

  // Godot Integration Errors (12000-12999)
  GODOT_ERROR = 'ERR_12000',
  SCENE_ERROR = 'ERR_12001',
  HOT_RELOAD_ERROR = 'ERR_12002',
  WEBSOCKET_ERROR = 'ERR_12003',

  // Memory Errors (13000-13999)
  MEMORY_ERROR = 'ERR_13000',
  VECTOR_SEARCH_ERROR = 'ERR_13001',
  CONVERSATION_MEMORY_ERROR = 'ERR_13002',
  RAG_ERROR = 'ERR_13003',
}

// ============================================================================
// Error Severity
// ============================================================================

/**
 * Error severity levels for monitoring and alerting
 */
export enum ErrorSeverity {
  /** Low severity: User error, minor issues */
  LOW = 'low',
  /** Medium severity: Degraded functionality, workarounds available */
  MEDIUM = 'medium',
  /** High severity: Major functionality broken, affects users */
  HIGH = 'high',
  /** Critical severity: System down, data loss risk, emergency */
  CRITICAL = 'critical',
}

/**
 * HTTP status codes mapping
 */
export enum HttpStatusCode {
  // Success
  OK = 200,
  CREATED = 201,
  ACCEPTED = 202,
  NO_CONTENT = 204,

  // Client Errors
  BAD_REQUEST = 400,
  UNAUTHORIZED = 401,
  FORBIDDEN = 403,
  NOT_FOUND = 404,
  METHOD_NOT_ALLOWED = 405,
  CONFLICT = 409,
  PAYLOAD_TOO_LARGE = 413,
  UNSUPPORTED_MEDIA_TYPE = 415,
  TOO_MANY_REQUESTS = 429,

  // Server Errors
  INTERNAL_SERVER_ERROR = 500,
  NOT_IMPLEMENTED = 501,
  BAD_GATEWAY = 502,
  SERVICE_UNAVAILABLE = 503,
  GATEWAY_TIMEOUT = 504,
}

// ============================================================================
// Error Context
// ============================================================================

/**
 * Structured error context for debugging and monitoring
 */
export interface ErrorContext {
  /** Error code */
  code: ErrorCode;
  /** Error severity */
  severity: ErrorSeverity;
  /** HTTP status code */
  statusCode: HttpStatusCode;
  /** Service/component name */
  service: string;
  /** Operation being performed */
  operation: string;
  /** User ID if available */
  userId?: string;
  /** Session ID if available */
  sessionId?: string;
  /** Request ID if available */
  requestId?: string;
  /** Additional metadata */
  metadata?: Record<string, unknown>;
  /** Original error that caused this error */
  cause?: unknown;
  /** Timestamp when error occurred */
  timestamp: number;
  /** Stack trace */
  stack?: string;
}

/**
 * Error response for API responses
 */
export interface ErrorResponse {
  /** Error code */
  code: string;
  /** Error message (user-friendly) */
  message: string;
  /** Detailed error message (developer-friendly) */
  details?: string;
  /** HTTP status code */
  statusCode: number;
  /** Request ID for tracking */
  requestId?: string;
  /** Additional context */
  context?: Record<string, unknown>;
  /** Stack trace in development */
  stack?: string;
}

// ============================================================================
// Base Error Class
// ============================================================================

/**
 * Base error class for all SuperInstance.AI errors
 *
 * @example
 * ```ts
 * throw new SuperInstanceError(
 *   'Something went wrong',
 *   ErrorCode.INTERNAL_ERROR,
 *   ErrorSeverity.HIGH
 * ).withContext({ service: 'my-service', operation: 'process' });
 * ```
 */
export class SuperInstanceError extends Error {
  public readonly context: ErrorContext;

  constructor(
    message: string,
    code: ErrorCode,
    severity: ErrorSeverity = ErrorSeverity.MEDIUM,
    statusCode: HttpStatusCode = HttpStatusCode.INTERNAL_SERVER_ERROR
  ) {
    super(message);
    this.name = this.constructor.name;

    this.context = {
      code,
      severity,
      statusCode,
      service: 'unknown',
      operation: 'unknown',
      timestamp: Date.now(),
    };

    Error.captureStackTrace?.(this, this.constructor);
  }

  /**
   * Add context to the error
   */
  withService(service: string): this {
    this.context.service = service;
    return this;
  }

  /**
   * Set the operation name
   */
  withOperation(operation: string): this {
    this.context.operation = operation;
    return this;
  }

  /**
   * Set user ID
   */
  withUserId(userId: string): this {
    this.context.userId = userId;
    return this;
  }

  /**
   * Set session ID
   */
  withSessionId(sessionId: string): this {
    this.context.sessionId = sessionId;
    return this;
  }

  /**
   * Set request ID
   */
  withRequestId(requestId: string): this {
    this.context.requestId = requestId;
    return this;
  }

  /**
   * Add metadata
   */
  withMetadata(metadata: Record<string, unknown>): this {
    this.context.metadata = { ...this.context.metadata, ...metadata };
    return this;
  }

  /**
   * Set the cause of the error
   */
  withCause(cause: unknown): this {
    this.context.cause = cause;
    if (cause instanceof Error) {
      this.context.stack = cause.stack;
    }
    return this;
  }

  /**
   * Add multiple context fields at once
   */
  withContext(context: Partial<ErrorContext>): this {
    Object.assign(this.context, context);
    return this;
  }

  /**
   * Convert to JSON
   */
  toJSON(): ErrorContext {
    return {
      ...this.context,
      message: this.message,
      name: this.name,
    };
  }

  /**
   * Convert to API response format
   */
  toResponse(): ErrorResponse {
    const isDevelopment = process.env.NODE_ENV === 'development';

    return {
      code: this.context.code,
      message: this.toUserMessage(),
      details: isDevelopment ? this.message : undefined,
      statusCode: this.context.statusCode,
      requestId: this.context.requestId,
      context: this.context.metadata,
      stack: isDevelopment ? this.context.stack : undefined,
    };
  }

  /**
   * Convert to user-friendly message
   * Override in subclasses for custom messages
   */
  toUserMessage(): string {
    return this.message;
  }

  /**
   * Check if error is retryable
   */
  isRetryable(): boolean {
    return false;
  }
}

// ============================================================================
// Domain-Specific Error Classes
// ============================================================================

/**
 * Validation error - invalid input or malformed requests
 */
export class ValidationError extends SuperInstanceError {
  constructor(
    message: string,
    public readonly field?: string,
    public readonly value?: unknown
  ) {
    super(
      message,
      ErrorCode.VALIDATION_ERROR,
      ErrorSeverity.LOW,
      HttpStatusCode.BAD_REQUEST
    );
  }

  toUserMessage(): string {
    if (this.field) {
      return `Invalid value for ${this.field}: ${this.message}`;
    }
    return this.message;
  }
}

/**
 * Missing required field
 */
export class MissingFieldError extends ValidationError {
  constructor(field: string) {
    super(`Missing required field: ${field}`, field);
    this.context.code = ErrorCode.MISSING_FIELD;
  }
}

/**
 * Invalid format error
 */
export class InvalidFormatError extends ValidationError {
  constructor(field: string, expectedFormat: string) {
    super(`Invalid format for ${field}. Expected: ${expectedFormat}`, field);
    this.context.code = ErrorCode.INVALID_FORMAT;
  }
}

/**
 * Authentication error - failed authentication
 */
export class AuthenticationError extends SuperInstanceError {
  constructor(message: string = 'Authentication failed') {
    super(
      message,
      ErrorCode.AUTHENTICATION_ERROR,
      ErrorSeverity.MEDIUM,
      HttpStatusCode.UNAUTHORIZED
    );
  }

  toUserMessage(): string {
    return 'Authentication required. Please log in.';
  }
}

/**
 * Invalid token error
 */
export class InvalidTokenError extends AuthenticationError {
  constructor() {
    super('Invalid authentication token');
    this.context.code = ErrorCode.INVALID_TOKEN;
  }
}

/**
 * Expired token error
 */
export class ExpiredTokenError extends AuthenticationError {
  constructor() {
    super('Authentication token has expired');
    this.context.code = ErrorCode.EXPIRED_TOKEN;
  }
}

/**
 * Authorization error - insufficient permissions
 */
export class AuthorizationError extends SuperInstanceError {
  constructor(message: string = 'Access denied') {
    super(
      message,
      ErrorCode.AUTHORIZATION_ERROR,
      ErrorSeverity.MEDIUM,
      HttpStatusCode.FORBIDDEN
    );
  }

  toUserMessage(): string {
    return 'You do not have permission to perform this action.';
  }
}

/**
 * Not found error - resource doesn't exist
 */
export class NotFoundError extends SuperInstanceError {
  constructor(resource: string, identifier?: string) {
    const message = identifier
      ? `${resource} not found: ${identifier}`
      : `${resource} not found`;

    super(
      message,
      ErrorCode.NOT_FOUND,
      ErrorSeverity.LOW,
      HttpStatusCode.NOT_FOUND
    );

    this.withMetadata({ resource, identifier });
  }

  toUserMessage(): string {
    const { resource, identifier } = this.context.metadata as {
      resource?: string;
      identifier?: string;
    };

    if (identifier) {
      return `${resource} "${identifier}" not found.`;
    }
    return `${resource} not found.`;
  }
}

/**
 * Conflict error - resource state conflict
 */
export class ConflictError extends SuperInstanceError {
  constructor(message: string) {
    super(
      message,
      ErrorCode.CONFLICT,
      ErrorSeverity.MEDIUM,
      HttpStatusCode.CONFLICT
    );
  }
}

/**
 * Already exists error
 */
export class AlreadyExistsError extends ConflictError {
  constructor(resource: string, identifier: string) {
    super(`${resource} already exists: ${identifier}`);
    this.context.code = ErrorCode.ALREADY_EXISTS;
    this.withMetadata({ resource, identifier });
  }
}

/**
 * Network error - connection or network issues
 */
export class NetworkError extends SuperInstanceError {
  constructor(message: string, statusCode: HttpStatusCode = HttpStatusCode.SERVICE_UNAVAILABLE) {
    super(
      message,
      ErrorCode.NETWORK_ERROR,
      ErrorSeverity.HIGH,
      statusCode
    );
  }

  isRetryable(): boolean {
    return true;
  }

  toUserMessage(): string {
    return 'Network connection failed. Please check your internet connection.';
  }
}

/**
 * Connection error
 */
export class ConnectionError extends NetworkError {
  constructor(host: string) {
    super(`Failed to connect to ${host}`);
    this.context.code = ErrorCode.CONNECTION_ERROR;
  }
}

/**
 * Timeout error
 */
export class TimeoutError extends SuperInstanceError {
  constructor(operation: string, timeoutMs: number) {
    super(
      `${operation} timed out after ${timeoutMs}ms`,
      ErrorCode.TIMEOUT_ERROR,
      ErrorSeverity.HIGH,
      HttpStatusCode.GATEWAY_TIMEOUT
    );

    this.withMetadata({ operation, timeoutMs });
  }

  isRetryable(): boolean {
    return true;
  }

  toUserMessage(): string {
    return 'Operation timed out. Please try again.';
  }
}

/**
 * Rate limit exceeded error
 */
export class RateLimitError extends SuperInstanceError {
  constructor(
    public readonly retryAfter?: number,
    public readonly limit?: number
  ) {
    super(
      'Rate limit exceeded',
      ErrorCode.RATE_LIMIT_EXCEEDED,
      ErrorSeverity.MEDIUM,
      HttpStatusCode.TOO_MANY_REQUESTS
    );

    this.withMetadata({ retryAfter, limit });
  }

  isRetryable(): boolean {
    return true;
  }

  toUserMessage(): string {
    if (this.retryAfter) {
      return `Rate limit exceeded. Please try again in ${this.retryAfter} seconds.`;
    }
    return 'Rate limit exceeded. Please wait and try again.';
  }
}

/**
 * Database error
 */
export class DatabaseError extends SuperInstanceError {
  constructor(message: string) {
    super(
      message,
      ErrorCode.DATABASE_ERROR,
      ErrorSeverity.CRITICAL,
      HttpStatusCode.INTERNAL_SERVER_ERROR
    );
  }

  isRetryable(): boolean {
    return true;
  }

  toUserMessage(): string {
    return 'Database operation failed. Please try again.';
  }
}

/**
 * Connection failed error
 */
export class ConnectionFailedError extends DatabaseError {
  constructor(database: string) {
    super(`Failed to connect to database: ${database}`);
    this.context.code = ErrorCode.CONNECTION_FAILED;
    this.withMetadata({ database });
  }
}

/**
 * Query error
 */
export class QueryError extends DatabaseError {
  constructor(query: string, error: string) {
    super(`Database query failed: ${error}`);
    this.context.code = ErrorCode.QUERY_ERROR;
    this.withMetadata({ query, error });
  }
}

/**
 * External service error
 */
export class ExternalServiceError extends SuperInstanceError {
  constructor(
    message: string,
    public readonly serviceName: string
  ) {
    super(
      message,
      ErrorCode.EXTERNAL_SERVICE_ERROR,
      ErrorSeverity.HIGH,
      HttpStatusCode.BAD_GATEWAY
    );

    this.withMetadata({ service: serviceName });
  }

  isRetryable(): boolean {
    return true;
  }

  toUserMessage(): string {
    return `Service temporarily unavailable: ${this.serviceName}`;
  }
}

/**
 * Business logic error
 */
export class BusinessLogicError extends SuperInstanceError {
  constructor(message: string) {
    super(
      message,
      ErrorCode.BUSINESS_LOGIC_ERROR,
      ErrorSeverity.MEDIUM,
      HttpStatusCode.BAD_REQUEST
    );
  }
}

/**
 * Invalid state error
 */
export class InvalidStateError extends BusinessLogicError {
  constructor(currentState: string, expectedState: string) {
    super(`Invalid state: ${currentState}. Expected: ${expectedState}`);
    this.context.code = ErrorCode.INVALID_STATE;
    this.withMetadata({ currentState, expectedState });
  }
}

/**
 * Operation not allowed error
 */
export class OperationNotAllowedError extends BusinessLogicError {
  constructor(operation: string, reason: string) {
    super(`Operation not allowed: ${operation}. Reason: ${reason}`);
    this.context.code = ErrorCode.OPERATION_NOT_ALLOWED;
    this.withMetadata({ operation, reason });
  }
}

/**
 * AI/ML error
 */
export class AIError extends SuperInstanceError {
  constructor(message: string, public readonly model?: string) {
    super(
      message,
      ErrorCode.AI_ERROR,
      ErrorSeverity.HIGH,
      HttpStatusCode.INTERNAL_SERVER_ERROR
    );

    this.withMetadata({ model });
  }

  toUserMessage(): string {
    return 'AI processing failed. Please try again.';
  }
}

/**
 * Model error
 */
export class ModelError extends AIError {
  constructor(model: string, error: string) {
    super(`Model error: ${error}`, model);
    this.context.code = ErrorCode.MODEL_ERROR;
  }
}

/**
 * Inference error
 */
export class InferenceError extends AIError {
  constructor(model: string, prompt: string, error: string) {
    super(`Inference error: ${error}`, model);
    this.context.code = ErrorCode.INFERENCE_ERROR;
    this.withMetadata({ model, prompt, error });
  }
}

/**
 * Asset generation error
 */
export class AssetGenerationError extends SuperInstanceError {
  constructor(
    message: string,
    public readonly assetType: 'image' | '3d' | 'audio' | 'video'
  ) {
    super(
      message,
      ErrorCode.ASSET_GENERATION_ERROR,
      ErrorSeverity.HIGH,
      HttpStatusCode.INTERNAL_SERVER_ERROR
    );

    this.withMetadata({ assetType });
  }

  toUserMessage(): string {
    return `Asset generation failed for ${this.assetType}. Please try again.`;
  }
}

/**
 * Godot integration error
 */
export class GodotError extends SuperInstanceError {
  constructor(message: string) {
    super(
      message,
      ErrorCode.GODOT_ERROR,
      ErrorSeverity.HIGH,
      HttpStatusCode.INTERNAL_SERVER_ERROR
    );
  }

  toUserMessage(): string {
    return 'Game engine integration error. Please try again.';
  }
}

/**
 * Scene error
 */
export class SceneError extends GodotError {
  constructor(scene: string, error: string) {
    super(`Scene error in ${scene}: ${error}`);
    this.context.code = ErrorCode.SCENE_ERROR;
    this.withMetadata({ scene, error });
  }
}

/**
 * Hot reload error
 */
export class HotReloadError extends GodotError {
  constructor(reason: string) {
    super(`Hot reload failed: ${reason}`);
    this.context.code = ErrorCode.HOT_RELOAD_ERROR;
  }
}

/**
 * Memory error
 */
export class MemoryError extends SuperInstanceError {
  constructor(message: string) {
    super(
      message,
      ErrorCode.MEMORY_ERROR,
      ErrorSeverity.HIGH,
      HttpStatusCode.INTERNAL_SERVER_ERROR
    );
  }

  toUserMessage(): string {
    return 'Memory system error. Please try again.';
  }
}

/**
 * Vector search error
 */
export class VectorSearchError extends MemoryError {
  constructor(query: string, error: string) {
    super(`Vector search failed: ${error}`);
    this.context.code = ErrorCode.VECTOR_SEARCH_ERROR;
    this.withMetadata({ query, error });
  }
}

// ============================================================================
// Utility Functions
// ============================================================================

/**
 * Check if an error is a SuperInstance error
 */
export function isSuperInstanceError(error: unknown): error is SuperInstanceError {
  return error instanceof SuperInstanceError;
}

/**
 * Check if error is retryable
 */
export function isRetryable(error: unknown): boolean {
  if (isSuperInstanceError(error)) {
    return error.isRetryable();
  }
  return false;
}

/**
 * Get error code from error
 */
export function getErrorCode(error: unknown): ErrorCode {
  if (isSuperInstanceError(error)) {
    return error.context.code;
  }
  return ErrorCode.UNKNOWN_ERROR;
}

/**
 * Get HTTP status code from error
 */
export function getStatusCode(error: unknown): HttpStatusCode {
  if (isSuperInstanceError(error)) {
    return error.context.statusCode;
  }
  return HttpStatusCode.INTERNAL_SERVER_ERROR;
}

/**
 * Get user-friendly message from error
 */
export function getUserMessage(error: unknown): string {
  if (isSuperInstanceError(error)) {
    return error.toUserMessage();
  }
  if (error instanceof Error) {
    return error.message;
  }
  return 'An unexpected error occurred';
}

/**
 * Convert error to API response
 */
export function errorToResponse(error: unknown, requestId?: string): ErrorResponse {
  if (isSuperInstanceError(error)) {
    if (requestId) {
      error.withRequestId(requestId);
    }
    return error.toResponse();
  }

  // Handle generic errors
  if (error instanceof Error) {
    return {
      code: ErrorCode.UNKNOWN_ERROR,
      message: getUserMessage(error),
      details: process.env.NODE_ENV === 'development' ? error.message : undefined,
      statusCode: HttpStatusCode.INTERNAL_SERVER_ERROR,
      requestId,
      stack: process.env.NODE_ENV === 'development' ? error.stack : undefined,
    };
  }

  return {
    code: ErrorCode.UNKNOWN_ERROR,
    message: 'An unexpected error occurred',
    statusCode: HttpStatusCode.INTERNAL_SERVER_ERROR,
    requestId,
  };
}

/**
 * Wrap unknown error in SuperInstanceError
 */
export function wrapError(error: unknown, context: {
  service: string;
  operation: string;
  defaultMessage?: string;
}): SuperInstanceError {
  if (isSuperInstanceError(error)) {
    return error.withContext(context);
  }

  const message = context.defaultMessage || 'An unexpected error occurred';
  const wrapped = new SuperInstanceError(
    message,
    ErrorCode.UNKNOWN_ERROR,
    ErrorSeverity.MEDIUM
  ).withContext(context);

  if (error instanceof Error) {
    wrapped.withCause(error);
  }

  return wrapped;
}

/**
 * Extract error information safely
 */
export function extractErrorInfo(error: unknown): {
  message: string;
  code: string;
  statusCode: number;
  isRetryable: boolean;
  userMessage: string;
} {
  if (isSuperInstanceError(error)) {
    return {
      message: error.message,
      code: error.context.code,
      statusCode: error.context.statusCode,
      isRetryable: error.isRetryable(),
      userMessage: error.toUserMessage(),
    };
  }

  if (error instanceof Error) {
    return {
      message: error.message,
      code: ErrorCode.UNKNOWN_ERROR,
      statusCode: HttpStatusCode.INTERNAL_SERVER_ERROR,
      isRetryable: false,
      userMessage: 'An unexpected error occurred',
    };
  }

  return {
    message: String(error),
    code: ErrorCode.UNKNOWN_ERROR,
    statusCode: HttpStatusCode.INTERNAL_SERVER_ERROR,
    isRetryable: false,
    userMessage: 'An unexpected error occurred',
  };
}

// ============================================================================
// Error Codes Reference
// ============================================================================

/**
 * User-friendly error messages
 */
export const ERROR_MESSAGES: Record<string, string> = {
  [ErrorCode.UNKNOWN_ERROR]: 'An unexpected error occurred',
  [ErrorCode.INTERNAL_ERROR]: 'Internal server error',
  [ErrorCode.NOT_IMPLEMENTED]: 'Feature not implemented',

  [ErrorCode.VALIDATION_ERROR]: 'Invalid input data',
  [ErrorCode.INVALID_INPUT]: 'Invalid input provided',
  [ErrorCode.MISSING_FIELD]: 'Required field is missing',
  [ErrorCode.INVALID_FORMAT]: 'Invalid data format',
  [ErrorCode.CONSTRAINT_VIOLATION]: 'Data constraint violated',
  [ErrorCode.TYPE_MISMATCH]: 'Data type mismatch',

  [ErrorCode.AUTHENTICATION_ERROR]: 'Authentication failed',
  [ErrorCode.INVALID_TOKEN]: 'Invalid authentication token',
  [ErrorCode.EXPIRED_TOKEN]: 'Authentication token expired',
  [ErrorCode.MISSING_TOKEN]: 'Authentication token required',
  [ErrorCode.INVALID_CREDENTIALS]: 'Invalid credentials',
  [ErrorCode.AUTHENTICATION_FAILED]: 'Authentication failed',

  [ErrorCode.AUTHORIZATION_ERROR]: 'Access denied',
  [ErrorCode.ACCESS_DENIED]: 'Access denied',
  [ErrorCode.INSUFFICIENT_PERMISSIONS]: 'Insufficient permissions',
  [ErrorCode.RESOURCE_LOCKED]: 'Resource is locked',

  [ErrorCode.NOT_FOUND]: 'Resource not found',
  [ErrorCode.RESOURCE_NOT_FOUND]: 'Resource not found',
  [ErrorCode.RESOURCE_DELETED]: 'Resource has been deleted',
  [ErrorCode.RESOURCE_EXPIRED]: 'Resource has expired',
  [ErrorCode.ALREADY_EXISTS]: 'Resource already exists',
  [ErrorCode.CONFLICT]: 'Resource conflict',

  [ErrorCode.NETWORK_ERROR]: 'Network error',
  [ErrorCode.CONNECTION_ERROR]: 'Connection failed',
  [ErrorCode.TIMEOUT_ERROR]: 'Operation timed out',
  [ErrorCode.SERVICE_UNAVAILABLE]: 'Service unavailable',
  [ErrorCode.RATE_LIMIT_EXCEEDED]: 'Rate limit exceeded',
  [ErrorCode.REQUEST_TOO_LARGE]: 'Request too large',

  [ErrorCode.DATABASE_ERROR]: 'Database error',
  [ErrorCode.CONNECTION_FAILED]: 'Database connection failed',
  [ErrorCode.QUERY_ERROR]: 'Database query failed',
  [ErrorCode.TRANSACTION_ERROR]: 'Database transaction failed',
  [ErrorCode.CONSTRAINT_ERROR]: 'Database constraint violated',
  [ErrorCode.DUPLICATE_KEY]: 'Duplicate entry',

  [ErrorCode.EXTERNAL_SERVICE_ERROR]: 'External service error',
  [ErrorCode.API_ERROR]: 'API error',
  [ErrorCode.THIRD_PARTY_ERROR]: 'Third-party service error',
  [ErrorCode.UPSTREAM_ERROR]: 'Upstream service error',

  [ErrorCode.BUSINESS_LOGIC_ERROR]: 'Operation not allowed',
  [ErrorCode.INVALID_STATE]: 'Invalid state',
  [ErrorCode.OPERATION_NOT_ALLOWED]: 'Operation not allowed',
  [ErrorCode.QUOTA_EXCEEDED]: 'Quota exceeded',
  [ErrorCode.INVOICE_ERROR]: 'Invoice error',

  [ErrorCode.AI_ERROR]: 'AI processing error',
  [ErrorCode.MODEL_ERROR]: 'Model error',
  [ErrorCode.INFERENCE_ERROR]: 'Inference error',
  [ErrorCode.TRAINING_ERROR]: 'Training error',
  [ErrorCode.EMBEDDING_ERROR]: 'Embedding error',

  [ErrorCode.ASSET_GENERATION_ERROR]: 'Asset generation failed',
  [ErrorCode.IMAGE_GENERATION_ERROR]: 'Image generation failed',
  [ErrorCode.MODEL_GENERATION_ERROR]: '3D model generation failed',
  [ErrorCode.AUDIO_GENERATION_ERROR]: 'Audio generation failed',

  [ErrorCode.GODOT_ERROR]: 'Game engine error',
  [ErrorCode.SCENE_ERROR]: 'Scene error',
  [ErrorCode.HOT_RELOAD_ERROR]: 'Hot reload failed',
  [ErrorCode.WEBSOCKET_ERROR]: 'WebSocket error',

  [ErrorCode.MEMORY_ERROR]: 'Memory system error',
  [ErrorCode.VECTOR_SEARCH_ERROR]: 'Vector search failed',
  [ErrorCode.CONVERSATION_MEMORY_ERROR]: 'Conversation memory error',
  [ErrorCode.RAG_ERROR]: 'RAG system error',
};
