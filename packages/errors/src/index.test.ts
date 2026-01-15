/**
 * Error Handling System Tests
 */

import { describe, it, expect } from 'vitest';
import {
  // Error classes
  SuperInstanceError,
  ValidationError,
  MissingFieldError,
  InvalidFormatError,
  AuthenticationError,
  InvalidTokenError,
  ExpiredTokenError,
  AuthorizationError,
  NotFoundError,
  AlreadyExistsError,
  ConflictError,
  NetworkError,
  ConnectionError,
  TimeoutError,
  RateLimitError,
  DatabaseError,
  ConnectionFailedError,
  QueryError,
  ExternalServiceError,
  BusinessLogicError,
  InvalidStateError,
  OperationNotAllowedError,
  AIError,
  ModelError,
  InferenceError,
  AssetGenerationError,
  GodotError,
  SceneError,
  HotReloadError,
  MemoryError,
  VectorSearchError,

  // Enums
  ErrorCode,
  ErrorSeverity,
  HttpStatusCode,

  // Utilities
  isSuperInstanceError,
  isRetryable,
  getErrorCode,
  getStatusCode,
  getUserMessage,
  errorToResponse,
  wrapError,
  extractErrorInfo,
} from './index.js';

describe('SuperInstanceError', () => {
  it('should create base error with default values', () => {
    const error = new SuperInstanceError('Test error', ErrorCode.INTERNAL_ERROR);

    expect(error.message).toBe('Test error');
    expect(error.context.code).toBe(ErrorCode.INTERNAL_ERROR);
    expect(error.context.severity).toBe(ErrorSeverity.MEDIUM);
    expect(error.context.statusCode).toBe(HttpStatusCode.INTERNAL_SERVER_ERROR);
  });

  it('should create error with custom severity', () => {
    const error = new SuperInstanceError(
      'Critical error',
      ErrorCode.INTERNAL_ERROR,
      ErrorSeverity.CRITICAL
    );

    expect(error.context.severity).toBe(ErrorSeverity.CRITICAL);
  });

  it('should add context to error', () => {
    const error = new SuperInstanceError('Test error', ErrorCode.INTERNAL_ERROR)
      .withService('test-service')
      .withOperation('test-operation')
      .withUserId('user-123')
      .withRequestId('req-123');

    expect(error.context.service).toBe('test-service');
    expect(error.context.operation).toBe('test-operation');
    expect(error.context.userId).toBe('user-123');
    expect(error.context.requestId).toBe('req-123');
  });

  it('should add metadata to error', () => {
    const error = new SuperInstanceError('Test error', ErrorCode.INTERNAL_ERROR)
      .withMetadata({ key: 'value', number: 123 });

    expect(error.context.metadata).toEqual({ key: 'value', number: 123 });
  });

  it('should convert to JSON', () => {
    const error = new SuperInstanceError('Test error', ErrorCode.INTERNAL_ERROR)
      .withService('test-service');

    const json = error.toJSON();
    expect(json.service).toBe('test-service');
    expect(json.code).toBe(ErrorCode.INTERNAL_ERROR);
  });

  it('should convert to response', () => {
    const error = new SuperInstanceError('Test error', ErrorCode.INTERNAL_ERROR)
      .withRequestId('req-123');

    const response = error.toResponse();
    expect(response.code).toBe(ErrorCode.INTERNAL_ERROR);
    expect(response.statusCode).toBe(HttpStatusCode.INTERNAL_SERVER_ERROR);
    expect(response.requestId).toBe('req-123');
  });

  it('should not be retryable by default', () => {
    const error = new SuperInstanceError('Test error', ErrorCode.INTERNAL_ERROR);
    expect(error.isRetryable()).toBe(false);
  });
});

describe('ValidationError', () => {
  it('should create validation error', () => {
    const error = new ValidationError('Invalid email', 'email', 'invalid-email');

    expect(error.message).toBe('Invalid email');
    expect(error.field).toBe('email');
    expect(error.value).toBe('invalid-email');
    expect(error.context.code).toBe(ErrorCode.VALIDATION_ERROR);
  });

  it('should generate user-friendly message with field', () => {
    const error = new ValidationError('Invalid format', 'email', 'invalid');
    expect(error.toUserMessage()).toBe('Invalid value for email: Invalid format');
  });

  it('should generate user-friendly message without field', () => {
    const error = new ValidationError('Invalid data');
    expect(error.toUserMessage()).toBe('Invalid data');
  });
});

describe('MissingFieldError', () => {
  it('should create missing field error', () => {
    const error = new MissingFieldError('userId');

    expect(error.message).toBe('Missing required field: userId');
    expect(error.context.code).toBe(ErrorCode.MISSING_FIELD);
  });
});

describe('InvalidFormatError', () => {
  it('should create invalid format error', () => {
    const error = new InvalidFormatError('date', 'ISO-8601');

    expect(error.message).toContain('ISO-8601');
    expect(error.context.code).toBe(ErrorCode.INVALID_FORMAT);
  });
});

describe('AuthenticationError', () => {
  it('should create authentication error', () => {
    const error = new AuthenticationError('Invalid credentials');

    expect(error.message).toBe('Invalid credentials');
    expect(error.context.code).toBe(ErrorCode.AUTHENTICATION_ERROR);
    expect(error.context.statusCode).toBe(HttpStatusCode.UNAUTHORIZED);
  });

  it('should use default message', () => {
    const error = new AuthenticationError();
    expect(error.message).toBe('Authentication failed');
  });

  it('should generate user-friendly message', () => {
    const error = new AuthenticationError();
    expect(error.toUserMessage()).toBe('Authentication required. Please log in.');
  });
});

describe('InvalidTokenError', () => {
  it('should create invalid token error', () => {
    const error = new InvalidTokenError();

    expect(error.message).toBe('Invalid authentication token');
    expect(error.context.code).toBe(ErrorCode.INVALID_TOKEN);
  });
});

describe('ExpiredTokenError', () => {
  it('should create expired token error', () => {
    const error = new ExpiredTokenError();

    expect(error.message).toBe('Authentication token has expired');
    expect(error.context.code).toBe(ErrorCode.EXPIRED_TOKEN);
  });
});

describe('AuthorizationError', () => {
  it('should create authorization error', () => {
    const error = new AuthorizationError('Access denied');

    expect(error.message).toBe('Access denied');
    expect(error.context.code).toBe(ErrorCode.AUTHORIZATION_ERROR);
    expect(error.context.statusCode).toBe(HttpStatusCode.FORBIDDEN);
  });

  it('should generate user-friendly message', () => {
    const error = new AuthorizationError();
    expect(error.toUserMessage()).toBe('You do not have permission to perform this action.');
  });
});

describe('NotFoundError', () => {
  it('should create not found error with identifier', () => {
    const error = new NotFoundError('User', 'user-123');

    expect(error.message).toBe('User not found: user-123');
    expect(error.context.metadata?.resource).toBe('User');
    expect(error.context.metadata?.identifier).toBe('user-123');
  });

  it('should create not found error without identifier', () => {
    const error = new NotFoundError('User');

    expect(error.message).toBe('User not found');
    expect(error.context.metadata?.resource).toBe('User');
  });

  it('should generate user-friendly message with identifier', () => {
    const error = new NotFoundError('User', 'user-123');
    expect(error.toUserMessage()).toBe('User "user-123" not found.');
  });

  it('should generate user-friendly message without identifier', () => {
    const error = new NotFoundError('User');
    expect(error.toUserMessage()).toBe('User not found.');
  });
});

describe('AlreadyExistsError', () => {
  it('should create already exists error', () => {
    const error = new AlreadyExistsError('User', 'user-123');

    expect(error.message).toBe('User already exists: user-123');
    expect(error.context.code).toBe(ErrorCode.ALREADY_EXISTS);
    expect(error.context.statusCode).toBe(HttpStatusCode.CONFLICT);
  });
});

describe('NetworkError', () => {
  it('should create network error', () => {
    const error = new NetworkError('Connection failed');

    expect(error.message).toBe('Connection failed');
    expect(error.context.code).toBe(ErrorCode.NETWORK_ERROR);
    expect(error.isRetryable()).toBe(true);
  });

  it('should generate user-friendly message', () => {
    const error = new NetworkError();
    expect(error.toUserMessage()).toBe('Network connection failed. Please check your internet connection.');
  });
});

describe('TimeoutError', () => {
  it('should create timeout error', () => {
    const error = new TimeoutError('database query', 5000);

    expect(error.message).toBe('database query timed out after 5000ms');
    expect(error.context.code).toBe(ErrorCode.TIMEOUT_ERROR);
    expect(error.isRetryable()).toBe(true);
  });

  it('should generate user-friendly message', () => {
    const error = new TimeoutError('operation', 1000);
    expect(error.toUserMessage()).toBe('Operation timed out. Please try again.');
  });
});

describe('RateLimitError', () => {
  it('should create rate limit error with retry after', () => {
    const error = new RateLimitError(60, 100);

    expect(error.message).toBe('Rate limit exceeded');
    expect(error.retryAfter).toBe(60);
    expect(error.limit).toBe(100);
    expect(error.isRetryable()).toBe(true);
  });

  it('should create rate limit error without parameters', () => {
    const error = new RateLimitError();

    expect(error.retryAfter).toBeUndefined();
    expect(error.limit).toBeUndefined();
  });

  it('should generate user-friendly message with retry after', () => {
    const error = new RateLimitError(60);
    expect(error.toUserMessage()).toContain('60 seconds');
  });

  it('should generate user-friendly message without retry after', () => {
    const error = new RateLimitError();
    expect(error.toUserMessage()).toBe('Rate limit exceeded. Please wait and try again.');
  });
});

describe('DatabaseError', () => {
  it('should create database error', () => {
    const error = new DatabaseError('Query failed');

    expect(error.message).toBe('Query failed');
    expect(error.context.code).toBe(ErrorCode.DATABASE_ERROR);
    expect(error.isRetryable()).toBe(true);
  });
});

describe('ExternalServiceError', () => {
  it('should create external service error', () => {
    const error = new ExternalServiceError('API error', 'openai');

    expect(error.message).toBe('API error');
    expect(error.serviceName).toBe('openai');
    expect(error.context.code).toBe(ErrorCode.EXTERNAL_SERVICE_ERROR);
    expect(error.isRetryable()).toBe(true);
  });

  it('should generate user-friendly message', () => {
    const error = new ExternalServiceError('Failed', 'service-name');
    expect(error.toUserMessage()).toBe('Service temporarily unavailable: service-name');
  });
});

describe('BusinessLogicError', () => {
  it('should create business logic error', () => {
    const error = new BusinessLogicError('Insufficient balance');

    expect(error.message).toBe('Insufficient balance');
    expect(error.context.code).toBe(ErrorCode.BUSINESS_LOGIC_ERROR);
  });
});

describe('AIError', () => {
  it('should create AI error', () => {
    const error = new AIError('Model failed', 'gpt-4');

    expect(error.message).toBe('Model failed');
    expect(error.model).toBe('gpt-4');
    expect(error.context.code).toBe(ErrorCode.AI_ERROR);
  });

  it('should generate user-friendly message', () => {
    const error = new AIError('Failed');
    expect(error.toUserMessage()).toBe('AI processing failed. Please try again.');
  });
});

describe('AssetGenerationError', () => {
  it('should create asset generation error', () => {
    const error = new AssetGenerationError('Generation failed', 'image');

    expect(error.message).toBe('Generation failed');
    expect(error.assetType).toBe('image');
    expect(error.context.code).toBe(ErrorCode.ASSET_GENERATION_ERROR);
  });
});

describe('GodotError', () => {
  it('should create Godot error', () => {
    const error = new GodotError('Scene sync failed');

    expect(error.message).toBe('Scene sync failed');
    expect(error.context.code).toBe(ErrorCode.GODOT_ERROR);
  });
});

describe('MemoryError', () => {
  it('should create memory error', () => {
    const error = new MemoryError('Vector search failed');

    expect(error.message).toBe('Vector search failed');
    expect(error.context.code).toBe(ErrorCode.MEMORY_ERROR);
  });
});

describe('Utility Functions', () => {
  describe('isSuperInstanceError', () => {
    it('should return true for SuperInstance errors', () => {
      const error = new ValidationError('Test');
      expect(isSuperInstanceError(error)).toBe(true);
    });

    it('should return false for generic errors', () => {
      const error = new Error('Test');
      expect(isSuperInstanceError(error)).toBe(false);
    });

    it('should return false for non-errors', () => {
      expect(isSuperInstanceError('string')).toBe(false);
      expect(isSuperInstanceError(null)).toBe(false);
    });
  });

  describe('isRetryable', () => {
    it('should return true for retryable errors', () => {
      expect(isRetryable(new NetworkError('Test'))).toBe(true);
      expect(isRetryable(new TimeoutError('op', 1000))).toBe(true);
      expect(isRetryable(new RateLimitError(60))).toBe(true);
    });

    it('should return false for non-retryable errors', () => {
      expect(isRetryable(new ValidationError('Test'))).toBe(false);
      expect(isRetryable(new NotFoundError('Resource'))).toBe(false);
    });

    it('should return false for unknown errors', () => {
      expect(isRetryable(new Error('Test'))).toBe(false);
    });
  });

  describe('getErrorCode', () => {
    it('should return code from SuperInstance error', () => {
      const error = new ValidationError('Test');
      expect(getErrorCode(error)).toBe(ErrorCode.VALIDATION_ERROR);
    });

    it('should return UNKNOWN_ERROR for unknown error', () => {
      expect(getErrorCode(new Error('Test'))).toBe(ErrorCode.UNKNOWN_ERROR);
    });
  });

  describe('getStatusCode', () => {
    it('should return status from SuperInstance error', () => {
      const error = new NotFoundError('User', '123');
      expect(getStatusCode(error)).toBe(HttpStatusCode.NOT_FOUND);
    });

    it('should return 500 for unknown error', () => {
      expect(getStatusCode(new Error('Test'))).toBe(HttpStatusCode.INTERNAL_SERVER_ERROR);
    });
  });

  describe('getUserMessage', () => {
    it('should return user message from SuperInstance error', () => {
      const error = new ValidationError('Test', 'field');
      expect(getUserMessage(error)).toBe('Invalid value for field: Test');
    });

    it('should return message from generic error', () => {
      const error = new Error('Test message');
      expect(getUserMessage(error)).toBe('Test message');
    });

    it('should return default message for non-error', () => {
      expect(getUserMessage('string')).toBe('An unexpected error occurred');
    });
  });

  describe('errorToResponse', () => {
    it('should convert SuperInstance error to response', () => {
      const error = new NotFoundError('User', '123')
        .withRequestId('req-123');

      const response = errorToResponse(error, 'req-123');

      expect(response.code).toBe(ErrorCode.NOT_FOUND);
      expect(response.statusCode).toBe(HttpStatusCode.NOT_FOUND);
      expect(response.requestId).toBe('req-123');
      expect(response.message).toBe('User "123" not found.');
    });

    it('should convert generic error to response', () => {
      const error = new Error('Test error');

      const response = errorToResponse(error, 'req-123');

      expect(response.code).toBe(ErrorCode.UNKNOWN_ERROR);
      expect(response.statusCode).toBe(HttpStatusCode.INTERNAL_SERVER_ERROR);
      expect(response.requestId).toBe('req-123');
    });

    it('should include stack trace in development', () => {
      const originalEnv = process.env.NODE_ENV;
      process.env.NODE_ENV = 'development';

      const error = new ValidationError('Test');
      const response = errorToResponse(error);

      expect(response.stack).toBeDefined();

      process.env.NODE_ENV = originalEnv;
    });

    it('should not include stack trace in production', () => {
      const originalEnv = process.env.NODE_ENV;
      process.env.NODE_ENV = 'production';

      const error = new ValidationError('Test');
      const response = errorToResponse(error);

      expect(response.stack).toBeUndefined();

      process.env.NODE_ENV = originalEnv;
    });
  });

  describe('wrapError', () => {
    it('should return SuperInstance error as-is', () => {
      const originalError = new ValidationError('Test');
      const wrapped = wrapError(originalError, {
        service: 'test-service',
        operation: 'test-operation',
      });

      expect(wrapped).toBe(originalError);
    });

    it('should wrap generic Error', () => {
      const originalError = new Error('Test error');
      const wrapped = wrapError(originalError, {
        service: 'test-service',
        operation: 'test-operation',
      });

      expect(wrapped).toBeInstanceOf(SuperInstanceError);
      expect(wrapped.message).toBe('Test error');
      expect(wrapped.context.service).toBe('test-service');
      expect(wrapped.context.operation).toBe('test-operation');
    });

    it('should wrap non-error', () => {
      const wrapped = wrapError('string error', {
        service: 'test-service',
        operation: 'test-operation',
      });

      expect(wrapped).toBeInstanceOf(SuperInstanceError);
      expect(wrapped.message).toBe('An unexpected error occurred');
    });

    it('should use custom default message', () => {
      const wrapped = wrapError(new Error('Test'), {
        service: 'test-service',
        operation: 'test-operation',
        defaultMessage: 'Custom message',
      });

      expect(wrapped.message).toBe('Custom message');
    });
  });

  describe('extractErrorInfo', () => {
    it('should extract info from SuperInstance error', () => {
      const error = new NotFoundError('User', '123');

      const info = extractErrorInfo(error);

      expect(info.message).toBe('User not found: 123');
      expect(info.code).toBe(ErrorCode.NOT_FOUND);
      expect(info.statusCode).toBe(HttpStatusCode.NOT_FOUND);
      expect(info.isRetryable).toBe(false);
      expect(info.userMessage).toBe('User "123" not found.');
    });

    it('should extract info from generic error', () => {
      const error = new Error('Test error');

      const info = extractErrorInfo(error);

      expect(info.message).toBe('Test error');
      expect(info.code).toBe(ErrorCode.UNKNOWN_ERROR);
      expect(info.statusCode).toBe(HttpStatusCode.INTERNAL_SERVER_ERROR);
      expect(info.isRetryable).toBe(false);
      expect(info.userMessage).toBe('An unexpected error occurred');
    });

    it('should extract info from non-error', () => {
      const info = extractErrorInfo('string error');

      expect(info.message).toBe('string error');
      expect(info.code).toBe(ErrorCode.UNKNOWN_ERROR);
      expect(info.statusCode).toBe(HttpStatusCode.INTERNAL_SERVER_ERROR);
      expect(info.isRetryable).toBe(false);
      expect(info.userMessage).toBe('An unexpected error occurred');
    });
  });
});
