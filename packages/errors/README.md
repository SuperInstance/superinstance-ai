# @superinstance/errors

Unified error handling system for SuperInstance.AI - Type-safe, consistent error handling across all Cloudflare Workers and services.

## Features

- **Type-Safe Error Classes** - Comprehensive error hierarchy with TypeScript support
- **Structured Error Context** - Rich metadata for debugging and monitoring
- **Standardized Error Codes** - Unique error codes for every error type
- **HTTP Status Mapping** - Automatic mapping to appropriate HTTP status codes
- **User-Friendly Messages** - Separate technical and user-facing messages
- **Retry Support** - Built-in retry detection for transient errors
- **Cloudflare Worker Middleware** - Ready-to-use middleware for Workers
- **Monitoring Integration** - Structured logging for monitoring services
- **Zero Dependencies** - Lightweight, no external dependencies

## Installation

```bash
pnpm install @superinstance/errors
```

## Quick Start

```typescript
import {
  ValidationError,
  NotFoundError,
  AuthenticationError
} from '@superinstance/errors';

// Throw specific errors
throw new ValidationError('Invalid email format', 'email', userInput);
throw new NotFoundError('User', userId);
throw new AuthenticationError('Invalid credentials');
```

## Error Classes

### Core Errors

| Error Class | Use Case | Status Code | Retryable |
|------------|----------|-------------|-----------|
| `ValidationError` | Invalid input | 400 | No |
| `AuthenticationError` | Auth failures | 401 | No |
| `AuthorizationError` | Permission denied | 403 | No |
| `NotFoundError` | Resource not found | 404 | No |
| `ConflictError` | Resource conflicts | 409 | No |
| `NetworkError` | Network issues | 503 | Yes |
| `TimeoutError` | Operation timeout | 504 | Yes |
| `RateLimitError` | Rate limit exceeded | 429 | Yes |
| `DatabaseError` | DB failures | 500 | Yes |
| `ExternalServiceError` | Third-party failures | 502 | Yes |

### Domain-Specific Errors

- **AI/ML**: `AIError`, `ModelError`, `InferenceError`
- **Asset Generation**: `AssetGenerationError`
- **Game Engine**: `GodotError`, `SceneError`, `HotReloadError`
- **Memory**: `MemoryError`, `VectorSearchError`
- **Business Logic**: `BusinessLogicError`, `InvalidStateError`

## Usage Examples

### Basic Error Handling

```typescript
import {
  ValidationError,
  NotFoundError,
  wrapError
} from '@superinstance/errors';

// Validation error
if (!email || !isValidEmail(email)) {
  throw new ValidationError('Invalid email format', 'email', email);
}

// Not found error
const user = await db.findUser(userId);
if (!user) {
  throw new NotFoundError('User', userId);
}

// Wrap unknown errors
try {
  await externalAPI.call();
} catch (error) {
  throw wrapError(error, {
    service: 'my-service',
    operation: 'api-call',
    defaultMessage: 'API call failed'
  });
}
```

### Cloudflare Workers Integration

```typescript
import { createWorkerHandler } from '@superinstance/errors/middleware';

export default {
  async fetch(request: Request, env: Env, ctx: ExecutionContext) {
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

### Adding Context

```typescript
import { ValidationError } from '@superinstance/errors';

throw new ValidationError('Invalid input', 'field', value)
  .withService('my-service')
  .withOperation('validate')
  .withUserId(userId)
  .withRequestId(requestId)
  .withMetadata({ additional: 'info' });
```

### Error Response Format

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
  }
}
```

## Error Codes

All errors use standardized error codes:

- **ERR_1xxx**: General errors
- **ERR_2xxx**: Validation errors
- **ERR_3xxx**: Authentication errors
- **ERR_4xxx**: Authorization errors
- **ERR_5xxx**: Resource errors
- **ERR_6xxx**: Network errors
- **ERR_7xxx**: Database errors
- **ERR_8xxx**: External service errors
- **ERR_9xxx**: Business logic errors
- **ERR_10xxx**: AI/ML errors
- **ERR_11xxx**: Asset generation errors
- **ERR_12xxx**: Game engine errors
- **ERR_13xxx**: Memory errors

See [ErrorCode enum](src/index.ts) for complete list.

## Utility Functions

```typescript
import {
  isSuperInstanceError,
  isRetryable,
  getErrorCode,
  getStatusCode,
  getUserMessage,
  errorToResponse,
  wrapError,
  extractErrorInfo
} from '@superinstance/errors';

// Check error type
if (isSuperInstanceError(error)) {
  console.log(error.context.code);
}

// Check if retryable
if (isRetryable(error)) {
  await retryOperation();
}

// Extract error info
const info = extractErrorInfo(error);
console.log(info.code, info.statusCode, info.userMessage);
```

## Middleware

The package includes middleware for Cloudflare Workers:

```typescript
import {
  createErrorMiddleware,
  createCorsMiddleware,
  createRequestContextMiddleware,
  composeMiddleware
} from '@superinstance/errors/middleware';

// Compose middleware
const middleware = composeMiddleware(
  createRequestContextMiddleware({ service: 'my-worker' }),
  createCorsMiddleware({ allowCredentials: true }),
  createErrorMiddleware({ enableLogging: true })
);
```

## Best Practices

1. **Always use specific error types** - Don't throw generic `Error`
2. **Add context** - Use `.withService()`, `.withOperation()`, etc.
3. **Wrap unknown errors** - Use `wrapError()` for external errors
4. **Check retryability** - Use `isRetryable()` before retrying
5. **Provide user messages** - Override `toUserMessage()` for custom messages

## Documentation

- [Full Documentation](../../docs/error-handling/README.md)
- [Worker Examples](../../docs/error-handling/worker-examples.md)
- [Error Code Reference](../../docs/error-handling/ERROR_CODES.md)

## Testing

```bash
pnpm test
```

## License

MIT

## Contributing

Contributions are welcome! Please read our contributing guidelines.

## Support

For issues and questions, please open an issue on GitHub.
