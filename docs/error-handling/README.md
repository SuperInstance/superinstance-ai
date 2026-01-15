# Error Handling System Documentation

## Overview

SuperInstance.AI uses a unified error handling system that provides consistent, type-safe error handling across all services. The system is built around a hierarchical error class structure with standardized error codes, severity levels, and user-friendly messages.

## Installation

```bash
pnpm install @superinstance/errors
```

## Quick Start

### Basic Usage

```typescript
import {
  ValidationError,
  NotFoundError,
  AuthenticationError,
  wrapError
} from '@superinstance/errors';

// Throw a validation error
throw new ValidationError('Invalid email format', 'email', value);

// Throw a not found error
throw new NotFoundError('User', userId);

// Wrap unknown errors
try {
  await someOperation();
} catch (error) {
  throw wrapError(error, {
    service: 'my-service',
    operation: 'process',
    defaultMessage: 'Processing failed'
  });
}
```

### Cloudflare Workers Integration

```typescript
import { createWorkerHandler } from '@superinstance/errors/middleware';

export default {
  async fetch(request, env, ctx) {
    const handler = createWorkerHandler(async (req, _env, _ctx, reqCtx) => {
      // Your handler logic here
      return Response.json({ success: true });
    }, {
      service: 'my-worker',
      enableLogging: true,
    });

    return handler(request, env, ctx);
  }
};
```

## Error Classes

### Base Error: `SuperInstanceError`

All errors extend from the base `SuperInstanceError` class:

```typescript
import { SuperInstanceError, ErrorCode, ErrorSeverity } from '@superinstance/errors';

const error = new SuperInstanceError(
  'Something went wrong',
  ErrorCode.INTERNAL_ERROR,
  ErrorSeverity.HIGH
)
  .withService('my-service')
  .withOperation('process')
  .withUserId(userId)
  .withRequestId(requestId)
  .withMetadata({ additional: 'info' });
```

### Validation Errors

Used for input validation failures:

```typescript
import {
  ValidationError,
  MissingFieldError,
  InvalidFormatError
} from '@superinstance/errors';

// Generic validation error
throw new ValidationError('Invalid email format', 'email', value);

// Missing required field
throw new MissingFieldError('userId');

// Invalid format
throw new InvalidFormatError('date', 'ISO-8601');
```

### Authentication Errors

Used for authentication failures:

```typescript
import {
  AuthenticationError,
  InvalidTokenError,
  ExpiredTokenError
} from '@superinstance/errors';

throw new AuthenticationError('Invalid credentials');
throw new InvalidTokenError();
throw new ExpiredTokenError();
```

### Authorization Errors

Used for permission failures:

```typescript
import { AuthorizationError } from '@superinstance/errors';

throw new AuthorizationError('You do not have permission to access this resource');
```

### Not Found Errors

Used when resources don't exist:

```typescript
import { NotFoundError, AlreadyExistsError } from '@superinstance/errors';

// Resource not found
throw new NotFoundError('User', userId);

// Resource already exists
throw new AlreadyExistsError('User', email);
```

### Network Errors

Used for network-related failures:

```typescript
import {
  NetworkError,
  ConnectionError,
  TimeoutError,
  RateLimitError
} from '@superinstance/errors';

// Generic network error
throw new NetworkError('Failed to connect to API');

// Connection error
throw new ConnectionError('api.example.com');

// Timeout error
throw new TimeoutError('database query', 5000);

// Rate limit error
throw new RateLimitError(60, 100); // retryAfter: 60s, limit: 100
```

### Database Errors

Used for database-related failures:

```typescript
import {
  DatabaseError,
  ConnectionFailedError,
  QueryError
} from '@superinstance/errors';

throw new DatabaseError('Transaction failed');
throw new ConnectionFailedError('postgres-primary');
throw new QueryError('SELECT * FROM users', 'syntax error');
```

### External Service Errors

Used for third-party service failures:

```typescript
import { ExternalServiceError } from '@superinstance/errors';

throw new ExternalServiceError('OpenAI API error', 'openai');
```

### Business Logic Errors

Used for application-specific errors:

```typescript
import {
  BusinessLogicError,
  InvalidStateError,
  OperationNotAllowedError
} from '@superinstance/errors';

throw new BusinessLogicError('Account balance insufficient');

throw new InvalidStateError('cancelled', 'pending');

throw new OperationNotAllowedError('delete', 'resource is locked');
```

### AI/ML Errors

Used for AI-related failures:

```typescript
import {
  AIError,
  ModelError,
  InferenceError
} from '@superinstance/errors';

throw new AIError('Model loading failed', 'gpt-4');
throw new ModelError('gpt-4', 'model not found');
throw new InferenceError('gpt-4', prompt, 'rate limit exceeded');
```

### Asset Generation Errors

Used for asset generation failures:

```typescript
import { AssetGenerationError } from '@superinstance/errors';

throw new AssetGenerationError('Image generation failed', 'image');
throw new AssetGenerationError('Model generation failed', '3d');
throw new AssetGenerationError('Audio generation failed', 'audio');
```

### Godot Integration Errors

Used for game engine integration failures:

```typescript
import {
  GodotError,
  SceneError,
  HotReloadError
} from '@superinstance/errors';

throw new GodotError('Scene sync failed');
throw new SceneError('MainScene', 'node not found');
throw new HotReloadError('scene file is locked');
```

### Memory Errors

Used for memory system failures:

```typescript
import {
  MemoryError,
  VectorSearchError
} from '@superinstance/errors';

throw new MemoryError('Conversation memory corrupted');
throw new VectorSearchError(query, 'index not found');
```

## Error Codes

All errors are assigned a unique error code from the `ErrorCode` enum:

```typescript
enum ErrorCode {
  // General (1000-1999)
  UNKNOWN_ERROR = 'ERR_1000',
  INTERNAL_ERROR = 'ERR_1001',

  // Validation (2000-2999)
  VALIDATION_ERROR = 'ERR_2000',
  INVALID_INPUT = 'ERR_2001',

  // Authentication (3000-3999)
  AUTHENTICATION_ERROR = 'ERR_3000',
  INVALID_TOKEN = 'ERR_3001',

  // Authorization (4000-4999)
  AUTHORIZATION_ERROR = 'ERR_4000',

  // Resources (5000-5999)
  NOT_FOUND = 'ERR_5000',

  // Network (6000-6999)
  NETWORK_ERROR = 'ERR_6000',
  TIMEOUT_ERROR = 'ERR_6002',

  // Database (7000-7999)
  DATABASE_ERROR = 'ERR_7000',

  // External Services (8000-8999)
  EXTERNAL_SERVICE_ERROR = 'ERR_8000',

  // Business Logic (9000-9999)
  BUSINESS_LOGIC_ERROR = 'ERR_9000',

  // AI/ML (10000-10999)
  AI_ERROR = 'ERR_10000',

  // Asset Generation (11000-11999)
  ASSET_GENERATION_ERROR = 'ERR_11000',

  // Godot Integration (12000-12999)
  GODOT_ERROR = 'ERR_12000',

  // Memory (13000-13999)
  MEMORY_ERROR = 'ERR_13000',
}
```

## Error Severity

Errors are categorized by severity:

```typescript
enum ErrorSeverity {
  LOW = 'low',       // User error, minor issues
  MEDIUM = 'medium', // Degraded functionality
  HIGH = 'high',     // Major functionality broken
  CRITICAL = 'critical' // System down, data loss risk
}
```

## HTTP Status Code Mapping

Error classes automatically map to appropriate HTTP status codes:

| Error Class | Status Code |
|-------------|-------------|
| ValidationError | 400 |
| AuthenticationError | 401 |
| AuthorizationError | 403 |
| NotFoundError | 404 |
| ConflictError | 409 |
| RateLimitError | 429 |
| NetworkError | 503 |
| DatabaseError | 500 |
| ExternalServiceError | 502 |
| TimeoutError | 504 |

## Error Context

Every error contains structured context:

```typescript
interface ErrorContext {
  code: ErrorCode;
  severity: ErrorSeverity;
  statusCode: HttpStatusCode;
  service: string;
  operation: string;
  userId?: string;
  sessionId?: string;
  requestId?: string;
  metadata?: Record<string, unknown>;
  cause?: unknown;
  timestamp: number;
  stack?: string;
}
```

## Error Responses

API errors return standardized JSON responses:

```json
{
  "code": "ERR_5000",
  "message": "User not found.",
  "details": "User not found: user_123",
  "statusCode": 404,
  "requestId": "req_abc123",
  "context": {
    "resource": "User",
    "identifier": "user_123"
  },
  "stack": "Error: User not found...\n  at ..."
}
```

Note: Stack traces are only included in development mode.

## Utility Functions

### Check Error Types

```typescript
import { isSuperInstanceError, isRetryable } from '@superinstance/errors';

if (isSuperInstanceError(error)) {
  console.log(error.context.code);
  console.log(error.context.severity);
}

if (isRetryable(error)) {
  // Retry the operation
}
```

### Extract Error Information

```typescript
import {
  getErrorCode,
  getStatusCode,
  getUserMessage,
  extractErrorInfo
} from '@superinstance/errors';

const code = getErrorCode(error);
const status = getStatusCode(error);
const message = getUserMessage(error);
const info = extractErrorInfo(error);
```

### Wrap Unknown Errors

```typescript
import { wrapError } from '@superinstance/errors';

try {
  await someOperation();
} catch (error) {
  throw wrapError(error, {
    service: 'my-service',
    operation: 'process',
    defaultMessage: 'Processing failed'
  });
}
```

## Middleware

### Error Handling Middleware

Automatically catch and transform errors:

```typescript
import { createErrorMiddleware } from '@superinstance/errors/middleware';

const errorMiddleware = createErrorMiddleware({
  service: 'my-worker',
  enableLogging: true,
  exposeStackTraces: true,
});
```

### CORS Middleware

Handle CORS preflight requests:

```typescript
import { createCorsMiddleware } from '@superinstance/errors/middleware';

const corsMiddleware = createCorsMiddleware({
  allowedOrigins: ['https://example.com'],
  allowedMethods: ['GET', 'POST'],
  allowCredentials: true,
});
```

### Request Context Middleware

Add request ID and user context:

```typescript
import { createRequestContextMiddleware } from '@superinstance/errors/middleware';

const contextMiddleware = createRequestContextMiddleware({
  service: 'my-worker',
});
```

### Compose Middleware

Combine multiple middleware:

```typescript
import { composeMiddleware } from '@superinstance/errors/middleware';

const middleware = composeMiddleware(
  contextMiddleware,
  corsMiddleware,
  errorMiddleware
);
```

## Best Practices

### 1. Always Use Specific Error Types

```typescript
// Good
throw new NotFoundError('User', userId);

// Bad
throw new Error('User not found');
```

### 2. Add Context to Errors

```typescript
throw new ValidationError('Invalid email', 'email', userInput)
  .withService('auth-service')
  .withOperation('register')
  .withUserId(userId);
```

### 3. Wrap Unknown Errors

```typescript
try {
  await externalAPI.call();
} catch (error) {
  throw wrapError(error, {
    service: 'my-service',
    operation: 'call-external-api',
  });
}
```

### 4. Provide User-Friendly Messages

```typescript
// The error class provides default user messages
// Override for custom messages if needed:

class CustomError extends SuperInstanceError {
  toUserMessage(): string {
    return 'A user-friendly explanation';
  }
}
```

### 5. Use Error Boundaries

```typescript
import { createErrorBoundary } from '@superinstance/errors/middleware';

const boundary = createErrorBoundary({
  onError: (error, context) => {
    // Log to monitoring service
    console.error(error, context);
  },
  fallback: {
    strategy: 'DEFAULT_VALUE',
    defaultValue: { error: true },
  },
});
```

## Examples

### Complete Worker Example

```typescript
import { createWorkerHandler, ValidationError, NotFoundError } from '@superinstance/errors/middleware';

interface Env {
  DB: D1Database;
}

export default {
  async fetch(request: Request, env: Env, ctx: ExecutionContext) {
    return createWorkerHandler(async (req, _env, _ctx, reqCtx) => {
      const { userId } = await req.json();

      if (!userId) {
        throw new ValidationError('userId is required', 'userId');
      }

      const user = await _env.DB.prepare(
        'SELECT * FROM users WHERE id = ?'
      ).bind(userId).first();

      if (!user) {
        throw new NotFoundError('User', userId);
      }

      return Response.json({ user });
    }, {
      service: 'user-service',
      enableLogging: true,
    })(request, env, ctx);
  },
};
```

### Error Recovery with Retry

```typescript
import { isRetryable } from '@superinstance/errors';

async function fetchWithRetry(url: string, maxRetries = 3) {
  for (let i = 0; i < maxRetries; i++) {
    try {
      return await fetch(url);
    } catch (error) {
      if (!isRetryable(error) || i === maxRetries - 1) {
        throw error;
      }

      // Exponential backoff
      await new Promise(r => setTimeout(r, Math.pow(2, i) * 1000));
    }
  }
}
```

### Custom Error Class

```typescript
import { SuperInstanceError, ErrorCode, ErrorSeverity } from '@superinstance/errors';

class PaymentError extends SuperInstanceError {
  constructor(
    message: string,
    public readonly paymentId: string,
    public readonly amount: number
  ) {
    super(
      message,
      ErrorCode.BUSINESS_LOGIC_ERROR,
      ErrorSeverity.HIGH
    );

    this.withMetadata({ paymentId, amount });
  }

  toUserMessage(): string {
    return `Payment failed for $${this.amount}. Please try again.`;
  }

  isRetryable(): boolean {
    // Payment errors might be retryable for network issues
    return true;
  }
}

// Usage
throw new PaymentError('Card declined', 'pay_123', 99.99);
```

## Migration Guide

### From Generic Errors

```typescript
// Before
throw new Error('User not found');

// After
throw new NotFoundError('User', userId);
```

### From Custom Error Classes

```typescript
// Before
class MyError extends Error {
  constructor(message, code) {
    super(message);
    this.code = code;
  }
}

// After
class MyError extends SuperInstanceError {
  constructor(message) {
    super(message, ErrorCode.MY_ERROR, ErrorSeverity.MEDIUM);
  }
}
```

## Type Safety

The error system is fully typed:

```typescript
function handleError(error: unknown): {
  code: string;
  message: string;
  statusCode: number;
} {
  if (error instanceof SuperInstanceError) {
    return {
      code: error.context.code,
      message: error.message,
      statusCode: error.context.statusCode,
    };
  }

  // Handle unknown errors
  return {
    code: 'ERR_1000',
    message: 'Unknown error',
    statusCode: 500,
  };
}
```

## Testing

```typescript
import { ValidationError, isSuperInstanceError } from '@superinstance/errors';

describe('MyHandler', () => {
  it('should throw ValidationError for invalid input', async () => {
    await expect(myHandler(null)).rejects.toThrow(ValidationError);
  });

  it('should handle errors correctly', async () => {
    try {
      await myHandler(invalidInput);
    } catch (error) {
      expect(isSuperInstanceError(error)).toBe(true);
      expect(error.context.code).toBe('ERR_2000');
    }
  });
});
```

## Monitoring

Errors are automatically logged with context:

```typescript
console.error('[ERROR]', {
  timestamp: '2024-01-15T10:30:00.000Z',
  requestId: 'req_abc123',
  service: 'user-service',
  userId: 'user_123',
  sessionId: 'sess_456',
  error: {
    name: 'NotFoundError',
    message: 'User not found: user_123',
    code: 'ERR_5000',
    severity: 'low',
    statusCode: 404,
  },
});
```

## Additional Resources

- Error Codes Reference
- API Documentation
- Worker Examples
- Migration Guide
