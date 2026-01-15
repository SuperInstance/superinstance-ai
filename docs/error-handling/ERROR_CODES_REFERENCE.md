# Error Code Reference

Complete reference of all error codes used in SuperInstance.AI's unified error handling system.

## Error Code Format

All error codes follow the format: `ERR_XNNN`

- `ERR` - Fixed prefix
- `X` - Category number (1-13)
- `NNN` - Specific error number

## Error Categories

### ERR_1xxx - General Errors (1000-1999)

| Code | Name | Class | Status | Retry |
|------|------|-------|--------|-------|
| ERR_1000 | UNKNOWN_ERROR | SuperInstanceError | 500 | No |
| ERR_1001 | INTERNAL_ERROR | SuperInstanceError | 500 | No |
| ERR_1002 | NOT_IMPLEMENTED | SuperInstanceError | 501 | No |

### ERR_2xxx - Validation Errors (2000-2999)

| Code | Name | Class | Status | Retry |
|------|------|-------|--------|-------|
| ERR_2000 | VALIDATION_ERROR | ValidationError | 400 | No |
| ERR_2001 | INVALID_INPUT | ValidationError | 400 | No |
| ERR_2002 | MISSING_FIELD | MissingFieldError | 400 | No |
| ERR_2003 | INVALID_FORMAT | InvalidFormatError | 400 | No |
| ERR_2004 | CONSTRAINT_VIOLATION | ValidationError | 400 | No |
| ERR_2005 | TYPE_MISMATCH | ValidationError | 400 | No |

**Usage**:
```typescript
throw new ValidationError('Invalid email format', 'email', value);
throw new MissingFieldError('userId');
throw new InvalidFormatError('date', 'ISO-8601');
```

### ERR_3xxx - Authentication Errors (3000-3999)

| Code | Name | Class | Status | Retry |
|------|------|-------|--------|-------|
| ERR_3000 | AUTHENTICATION_ERROR | AuthenticationError | 401 | No |
| ERR_3001 | INVALID_TOKEN | InvalidTokenError | 401 | No |
| ERR_3002 | EXPIRED_TOKEN | ExpiredTokenError | 401 | No |
| ERR_3003 | MISSING_TOKEN | AuthenticationError | 401 | No |
| ERR_3004 | INVALID_CREDENTIALS | AuthenticationError | 401 | No |
| ERR_3005 | AUTHENTICATION_FAILED | AuthenticationError | 401 | No |

**Usage**:
```typescript
throw new AuthenticationError('Invalid credentials');
throw new InvalidTokenError();
throw new ExpiredTokenError();
```

### ERR_4xxx - Authorization Errors (4000-4999)

| Code | Name | Class | Status | Retry |
|------|------|-------|--------|-------|
| ERR_4000 | AUTHORIZATION_ERROR | AuthorizationError | 403 | No |
| ERR_4001 | ACCESS_DENIED | AuthorizationError | 403 | No |
| ERR_4002 | INSUFFICIENT_PERMISSIONS | AuthorizationError | 403 | No |
| ERR_4003 | RESOURCE_LOCKED | AuthorizationError | 403 | No |

**Usage**:
```typescript
throw new AuthorizationError('You do not have permission');
```

### ERR_5xxx - Resource Errors (5000-5999)

| Code | Name | Class | Status | Retry |
|------|------|-------|--------|-------|
| ERR_5000 | NOT_FOUND | NotFoundError | 404 | No |
| ERR_5001 | RESOURCE_NOT_FOUND | NotFoundError | 404 | No |
| ERR_5002 | RESOURCE_DELETED | NotFoundError | 404 | No |
| ERR_5003 | RESOURCE_EXPIRED | NotFoundError | 404 | No |
| ERR_5004 | ALREADY_EXISTS | AlreadyExistsError | 409 | No |
| ERR_5005 | CONFLICT | ConflictError | 409 | No |

**Usage**:
```typescript
throw new NotFoundError('User', userId);
throw new AlreadyExistsError('User', email);
throw new ConflictError('Resource state conflict');
```

### ERR_6xxx - Network Errors (6000-6999)

| Code | Name | Class | Status | Retry |
|------|------|-------|--------|-------|
| ERR_6000 | NETWORK_ERROR | NetworkError | 503 | Yes |
| ERR_6001 | CONNECTION_ERROR | ConnectionError | 503 | Yes |
| ERR_6002 | TIMEOUT_ERROR | TimeoutError | 504 | Yes |
| ERR_6003 | SERVICE_UNAVAILABLE | NetworkError | 503 | Yes |
| ERR_6004 | RATE_LIMIT_EXCEEDED | RateLimitError | 429 | Yes |
| ERR_6005 | REQUEST_TOO_LARGE | ValidationError | 413 | No |

**Usage**:
```typescript
throw new NetworkError('Failed to connect to API');
throw new ConnectionError('api.example.com');
throw new TimeoutError('database query', 5000);
throw new RateLimitError(60, 100); // retryAfter, limit
```

### ERR_7xxx - Database Errors (7000-7999)

| Code | Name | Class | Status | Retry |
|------|------|-------|--------|-------|
| ERR_7000 | DATABASE_ERROR | DatabaseError | 500 | Yes |
| ERR_7001 | CONNECTION_FAILED | ConnectionFailedError | 500 | Yes |
| ERR_7002 | QUERY_ERROR | QueryError | 500 | Yes |
| ERR_7003 | TRANSACTION_ERROR | DatabaseError | 500 | Yes |
| ERR_7004 | CONSTRAINT_ERROR | DatabaseError | 500 | No |
| ERR_7005 | DUPLICATE_KEY | DatabaseError | 409 | No |

**Usage**:
```typescript
throw new DatabaseError('Transaction failed');
throw new ConnectionFailedError('postgres-primary');
throw new QueryError('SELECT * FROM users', 'syntax error');
```

### ERR_8xxx - External Service Errors (8000-8999)

| Code | Name | Class | Status | Retry |
|------|------|-------|--------|-------|
| ERR_8000 | EXTERNAL_SERVICE_ERROR | ExternalServiceError | 502 | Yes |
| ERR_8001 | API_ERROR | ExternalServiceError | 502 | Yes |
| ERR_8002 | THIRD_PARTY_ERROR | ExternalServiceError | 502 | Yes |
| ERR_8003 | UPSTREAM_ERROR | ExternalServiceError | 502 | Yes |

**Usage**:
```typescript
throw new ExternalServiceError('OpenAI API error', 'openai');
```

### ERR_9xxx - Business Logic Errors (9000-9999)

| Code | Name | Class | Status | Retry |
|------|------|-------|--------|-------|
| ERR_9000 | BUSINESS_LOGIC_ERROR | BusinessLogicError | 400 | No |
| ERR_9001 | INVALID_STATE | InvalidStateError | 400 | No |
| ERR_9002 | OPERATION_NOT_ALLOWED | OperationNotAllowedError | 403 | No |
| ERR_9003 | QUOTA_EXCEEDED | BusinessLogicError | 429 | No |
| ERR_9004 | INVOICE_ERROR | BusinessLogicError | 400 | No |

**Usage**:
```typescript
throw new BusinessLogicError('Account balance insufficient');
throw new InvalidStateError('cancelled', 'pending');
throw new OperationNotAllowedError('delete', 'resource is locked');
```

### ERR_10xxx - AI/ML Errors (10000-10999)

| Code | Name | Class | Status | Retry |
|------|------|-------|--------|-------|
| ERR_10000 | AI_ERROR | AIError | 500 | Yes |
| ERR_10001 | MODEL_ERROR | ModelError | 500 | Yes |
| ERR_10002 | INFERENCE_ERROR | InferenceError | 500 | Yes |
| ERR_10003 | TRAINING_ERROR | AIError | 500 | Yes |
| ERR_10004 | EMBEDDING_ERROR | AIError | 500 | Yes |

**Usage**:
```typescript
throw new AIError('Model loading failed', 'gpt-4');
throw new ModelError('gpt-4', 'model not found');
throw new InferenceError('gpt-4', prompt, 'rate limit exceeded');
```

### ERR_11xxx - Asset Generation Errors (11000-11999)

| Code | Name | Class | Status | Retry |
|------|------|-------|--------|-------|
| ERR_11000 | ASSET_GENERATION_ERROR | AssetGenerationError | 500 | Yes |
| ERR_11001 | IMAGE_GENERATION_ERROR | AssetGenerationError | 500 | Yes |
| ERR_11002 | MODEL_GENERATION_ERROR | AssetGenerationError | 500 | Yes |
| ERR_11003 | AUDIO_GENERATION_ERROR | AssetGenerationError | 500 | Yes |

**Usage**:
```typescript
throw new AssetGenerationError('Image generation failed', 'image');
throw new AssetGenerationError('Model generation failed', '3d');
throw new AssetGenerationError('Audio generation failed', 'audio');
```

### ERR_12xxx - Godot Integration Errors (12000-12999)

| Code | Name | Class | Status | Retry |
|------|------|-------|--------|-------|
| ERR_12000 | GODOT_ERROR | GodotError | 500 | Yes |
| ERR_12001 | SCENE_ERROR | SceneError | 500 | No |
| ERR_12002 | HOT_RELOAD_ERROR | HotReloadError | 500 | No |
| ERR_12003 | WEBSOCKET_ERROR | GodotError | 500 | Yes |

**Usage**:
```typescript
throw new GodotError('Scene sync failed');
throw new SceneError('MainScene', 'node not found');
throw new HotReloadError('scene file is locked');
```

### ERR_13xxx - Memory Errors (13000-13999)

| Code | Name | Class | Status | Retry |
|------|------|-------|--------|-------|
| ERR_13000 | MEMORY_ERROR | MemoryError | 500 | Yes |
| ERR_13001 | VECTOR_SEARCH_ERROR | VectorSearchError | 500 | Yes |
| ERR_13002 | CONVERSATION_MEMORY_ERROR | MemoryError | 500 | Yes |
| ERR_13003 | RAG_ERROR | MemoryError | 500 | Yes |

**Usage**:
```typescript
throw new MemoryError('Conversation memory corrupted');
throw new VectorSearchError(query, 'index not found');
```

## HTTP Status Code Mapping

| Status Code | Error Classes |
|-------------|---------------|
| 200 | Success (no error) |
| 400 | ValidationError, BusinessLogicError |
| 401 | AuthenticationError |
| 403 | AuthorizationError |
| 404 | NotFoundError |
| 409 | ConflictError, AlreadyExistsError |
| 413 | ValidationError (request too large) |
| 429 | RateLimitError |
| 500 | DatabaseError, AIError, MemoryError, etc. |
| 501 | SuperInstanceError (not implemented) |
| 502 | ExternalServiceError |
| 503 | NetworkError |
| 504 | TimeoutError |

## Error Severity Levels

| Severity | Description | Examples |
|----------|-------------|----------|
| **LOW** | User error, minor issues | ValidationError, NotFoundError |
| **MEDIUM** | Degraded functionality | AuthenticationError, BusinessLogicError |
| **HIGH** | Major functionality broken | NetworkError, ExternalServiceError |
| **CRITICAL** | System down, data loss risk | DatabaseError, ConfigurationError |

## Retry Strategy

### Retryable Errors
- NetworkError
- TimeoutError
- RateLimitError
- DatabaseError
- ExternalServiceError
- AIError
- AssetGenerationError
- GodotError (most)
- MemoryError (most)

### Non-Retryable Errors
- ValidationError
- AuthenticationError
- AuthorizationError
- NotFoundError
- ConflictError
- BusinessLogicError

## User-Friendly Messages

| Error Code | User Message |
|------------|--------------|
| ERR_2000 | Invalid input data |
| ERR_3000 | Authentication required. Please log in. |
| ERR_4000 | You do not have permission to perform this action. |
| ERR_5000 | Resource not found. |
| ERR_6000 | Network connection failed. Please check your internet connection. |
| ERR_6002 | Operation timed out. Please try again. |
| ERR_6004 | Rate limit exceeded. Please wait and try again. |
| ERR_7000 | Database operation failed. Please try again. |
| ERR_8000 | Service temporarily unavailable. |
| ERR_10000 | AI processing failed. Please try again. |
| ERR_11000 | Asset generation failed. Please try again. |
| ERR_12000 | Game engine integration error. Please try again. |
| ERR_13000 | Memory system error. Please try again. |

## Usage Examples

### Checking Error Codes

```typescript
import { ErrorCode, getErrorCode } from '@superinstance/errors';

try {
  await someOperation();
} catch (error) {
  const code = getErrorCode(error);

  if (code === ErrorCode.RATE_LIMIT_EXCEEDED) {
    // Handle rate limit
    const retryAfter = error.retryAfter;
    await wait(retryAfter * 1000);
  }
}
```

### Mapping Error Codes

```typescript
import { ERROR_MESSAGES } from '@superinstance/errors';

function getUserMessage(errorCode: string): string {
  return ERROR_MESSAGES[errorCode] || 'An unexpected error occurred';
}
```

### Custom Error Handling

```typescript
import { ErrorCode, isSuperInstanceError } from '@superinstance/errors';

function handleError(error: unknown) {
  if (isSuperInstanceError(error)) {
    const { code, severity, statusCode } = error.context;

    console.log(`Error ${code} (${severity}): ${error.message}`);

    // Log to monitoring
    if (severity === 'critical' || severity === 'high') {
      alertTeam(error);
    }

    // Return appropriate response
    return Response.json(
      { error: error.toUserMessage() },
      { status: statusCode }
    );
  }

  // Handle unknown errors
  console.error('Unknown error:', error);
  return Response.json(
    { error: 'An unexpected error occurred' },
    { status: 500 }
  );
}
```

## Best Practices

1. **Always use specific error codes** - Don't use generic ERR_1000
2. **Map errors correctly** - Use appropriate status codes
3. **Set severity levels** - Helps with monitoring and alerting
4. **Provide user messages** - Override `toUserMessage()` for custom messages
5. **Check retryability** - Use `isRetryable()` before retrying
6. **Log error context** - Include service, operation, and user info
7. **Monitor error patterns** - Track errors by code and severity

## See Also

- [Error Handling Documentation](./README.md)
- [Worker Examples](./worker-examples.md)
- [Implementation Summary](./IMPLEMENTATION_SUMMARY.md)
