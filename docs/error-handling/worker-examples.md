# Worker Error Handling Examples

This document provides examples of how to refactor existing Cloudflare Workers to use the unified error handling system.

## Memory Worker Example

### Before (Generic Error Handling)

```typescript
export default {
  async fetch(request, env, ctx) {
    try {
      return await router.handle(request);
    } catch (error) {
      EnhancedSecurityHeaders.logSecurityEvent({
        type: "error",
        severity: "high",
        details: { error: 'Memory Worker Error:', error },
        request
      });
      return EnhancedSecurityHeaders.createSecureResponse(
        'Internal Server Error',
        200,
        { status: 500 }
      );
    }
  },
};
```

### After (Unified Error Handling)

```typescript
import {
  createWorkerHandler,
  NotFoundError,
  ValidationError,
  MemoryError,
} from '@superinstance/errors/middleware';

export default {
  async fetch(request: Request, env: Env, ctx: ExecutionContext) {
    const handler = createWorkerHandler(async (req, _env, _ctx, reqCtx) => {
      // Route handling with proper error types
      if (req.method === 'GET' && path.match(/^\/memory\/[^/]+$/)) {
        const conversationId = path.split('/').pop();

        // Validation error
        if (!conversationId || conversationId.length < 10) {
          throw new ValidationError(
            'Invalid conversation ID',
            'conversationId',
            conversationId
          );
        }

        // Not found error
        const conversation = await fetchConversation(conversationId);
        if (!conversation) {
          throw new NotFoundError('Conversation', conversationId);
        }

        return Response.json({ conversation });
      }

      throw new NotFoundError('Endpoint', req.url);
    }, {
      service: 'memory-worker',
      enableLogging: true,
    });

    return handler(request, env, ctx);
  },
};
```

## Asset Generation Worker Example

### Before (Generic Error Handling)

```typescript
async handleGenerate2D(request: Generate2DRequest): Promise<Response> {
  try {
    if (!request.prompt || request.prompt.length === 0) {
      return Response.json({ error: 'Prompt is required' }, { status: 400 });
    }

    if (request.prompt.length > 10000) {
      return Response.json({ error: 'Prompt too long' }, { status: 400 });
    }

    const job = await this.pipeline.generate2D(request);
    return Response.json({ success: true, jobId: job.id });
  } catch (error) {
    console.error('Generation failed:', error);
    return Response.json(
      { error: 'Generation failed' },
      { status: 500 }
    );
  }
}
```

### After (Unified Error Handling)

```typescript
import {
  ValidationError,
  AssetGenerationError,
  RateLimitError,
  wrapError,
} from '@superinstance/errors/middleware';

async handleGenerate2D(request: Generate2DRequest): Promise<Response> {
  // Validation errors
  if (!request.prompt || request.prompt.length === 0) {
    throw new ValidationError('Prompt is required', 'prompt', undefined);
  }

  if (request.prompt.length > 10000) {
    throw new ValidationError(
      'Prompt must be less than 10000 characters',
      'prompt',
      request.prompt
    );
  }

  // Check rate limits
  const userRequests = await this.getUserRequestCount(request.userId);
  if (userRequests >= 100) {
    throw new RateLimitError(3600, 100); // retry after 1 hour
  }

  try {
    const job = await this.pipeline.generate2D(request);
    return Response.json({ success: true, jobId: job.id });
  } catch (error) {
    // Wrap unknown errors
    throw wrapError(error, {
      service: 'asset-generation-worker',
      operation: 'generate2d',
      defaultMessage: 'Asset generation failed',
    });
  }
}
```

## Voice Pipeline Worker Example

### Before (Generic Error Handling)

```typescript
async handleSTT(request: Request): Promise<Response> {
  try {
    const formData = await request.formData();
    const audioFile = formData.get('audio') as File;

    if (!audioFile) {
      return Response.json({ error: 'Audio file required' }, { status: 400 });
    }

    const transcript = await this.whisper.transcribe(audioFile);
    return Response.json({ transcript });
  } catch (error) {
    console.error('STT failed:', error);
    return Response.json(
      { error: 'Speech-to-text failed' },
      { status: 500 }
    );
  }
}
```

### After (Unified Error Handling)

```typescript
import {
  ValidationError,
  ExternalServiceError,
  TimeoutError,
} from '@superinstance/errors/middleware';

async handleSTT(request: Request): Promise<Response> {
  try {
    const formData = await request.formData();
    const audioFile = formData.get('audio') as File;

    // Validation error
    if (!audioFile) {
      throw new ValidationError('Audio file is required', 'audio', undefined);
    }

    if (audioFile.size > 50 * 1024 * 1024) { // 50MB limit
      throw new ValidationError(
        'Audio file too large (max 50MB)',
        'audio',
        audioFile.size
      );
    }

    // Set timeout
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 30000);

    try {
      const transcript = await this.whisper.transcribe(audioFile, {
        signal: controller.signal,
      });
      clearTimeout(timeoutId);

      return Response.json({ transcript });
    } catch (error) {
      clearTimeout(timeoutId);

      if (error.name === 'AbortError') {
        throw new TimeoutError('Speech-to-text', 30000);
      }

      // External service error
      throw new ExternalServiceError(
        `Whisper API error: ${error.message}`,
        'whisper'
      );
    }
  } catch (error) {
    // Re-throw if already a SuperInstance error
    if (error instanceof Error && 'context' in error) {
      throw error;
    }

    // Wrap unknown errors
    throw new ExternalServiceError(
      `Speech-to-text failed: ${error instanceof Error ? error.message : String(error)}`,
      'whisper-stt'
    );
  }
}
```

## MCP Server Worker Example

### Before (Generic Error Handling)

```typescript
async handleToolCall(request: ToolCallRequest): Promise<Response> {
  try {
    const tool = this.tools.get(request.toolName);

    if (!tool) {
      return Response.json({ error: 'Tool not found' }, { status: 404 });
    }

    if (!this.hasPermission(request.userId, tool)) {
      return Response.json({ error: 'Access denied' }, { status: 403 });
    }

    const result = await tool.execute(request.params);
    return Response.json({ result });
  } catch (error) {
    console.error('Tool call failed:', error);
    return Response.json({ error: 'Tool execution failed' }, { status: 500 });
  }
}
```

### After (Unified Error Handling)

```typescript
import {
  NotFoundError,
  AuthorizationError,
  ValidationError,
  wrapError,
} from '@superinstance/errors/middleware';

async handleToolCall(request: ToolCallRequest): Promise<Response> {
  // Tool not found
  const tool = this.tools.get(request.toolName);
  if (!tool) {
    throw new NotFoundError('Tool', request.toolName);
  }

  // Permission check
  if (!this.hasPermission(request.userId, tool)) {
    throw new AuthorizationError(
      `You do not have permission to use tool: ${request.toolName}`
    );
  }

  // Validate tool parameters
  const validationError = tool.validateParams(request.params);
  if (validationError) {
    throw new ValidationError(
      validationError.message,
      validationError.field,
      request.params[validationError.field]
    );
  }

  try {
    const result = await tool.execute(request.params);
    return Response.json({ result });
  } catch (error) {
    // Wrap unknown errors with context
    throw wrapError(error, {
      service: 'mcp-server-worker',
      operation: `tool:${request.toolName}`,
      defaultMessage: 'Tool execution failed',
    });
  }
}
```

## Godot Integration Worker Example

### Before (Generic Error Handling)

```typescript
async handleHotReload(request: Request): Promise<Response> {
  try {
    const body = await request.json();
    const { scenePath, sceneData } = body;

    if (!scenePath || !sceneData) {
      return Response.json({ error: 'Invalid request' }, { status: 400 });
    }

    const result = await this.hotReloadSystem.reload(scenePath, sceneData);
    return Response.json({ success: true, result });
  } catch (error) {
    console.error('Hot reload failed:', error);
    return Response.json({ error: 'Hot reload failed' }, { status: 500 });
  }
}
```

### After (Unified Error Handling)

```typescript
import {
  ValidationError,
  GodotError,
  HotReloadError,
  SceneError,
} from '@superinstance/errors/middleware';

async handleHotReload(request: Request): Promise<Response> {
  try {
    const body = await request.json();
    const { scenePath, sceneData } = body;

    // Validation errors
    if (!scenePath) {
      throw new ValidationError('Scene path is required', 'scenePath', undefined);
    }

    if (!sceneData) {
      throw new ValidationError('Scene data is required', 'sceneData', undefined);
    }

    if (!scenePath.endsWith('.tscn')) {
      throw new ValidationError(
        'Scene path must end with .tscn',
        'scenePath',
        scenePath
      );
    }

    // Attempt hot reload
    try {
      const result = await this.hotReloadSystem.reload(scenePath, sceneData);
      return Response.json({ success: true, result });
    } catch (reloadError) {
      // Specific hot reload errors
      if (reloadError.message.includes('scene not found')) {
        throw new SceneError(scenePath, 'Scene file not found');
      }

      if (reloadError.message.includes('locked')) {
        throw new HotReloadError('Scene file is locked by another process');
      }

      if (reloadError.message.includes('corrupted')) {
        throw new SceneError(scenePath, 'Scene file is corrupted');
      }

      // Generic Godot error
      throw new GodotError(`Hot reload failed: ${reloadError.message}`);
    }
  } catch (error) {
    // Re-throw if already a SuperInstance error
    if (error instanceof Error && 'context' in error) {
      throw error;
    }

    // Wrap unknown errors
    throw new GodotError(
      `Hot reload failed: ${error instanceof Error ? error.message : String(error)}`
    );
  }
}
```

## Session Worker Example

### Before (Generic Error Handling)

```typescript
async handleCreateSession(request: Request): Promise<Response> {
  try {
    const { userId, metadata } = await request.json();

    if (!userId) {
      return Response.json({ error: 'User ID required' }, { status: 400 });
    }

    const session = await this.sessionManager.create(userId, metadata);
    return Response.json({ sessionId: session.id });
  } catch (error) {
    console.error('Session creation failed:', error);
    return Response.json({ error: 'Failed to create session' }, { status: 500 });
  }
}
```

### After (Unified Error Handling)

```typescript
import {
  ValidationError,
  DatabaseError,
  AlreadyExistsError,
  wrapError,
} from '@superinstance/errors/middleware';

async handleCreateSession(request: Request): Promise<Response> {
  try {
    const { userId, metadata } = await request.json();

    // Validation error
    if (!userId || typeof userId !== 'string') {
      throw new ValidationError('Valid user ID is required', 'userId', userId);
    }

    if (userId.length < 10) {
      throw new ValidationError(
        'User ID too short',
        'userId',
        userId
      );
    }

    // Check for existing session
    const existingSession = await this.sessionManager.findByUserId(userId);
    if (existingSession && !existingSession.expired) {
      throw new AlreadyExistsError('Session', userId);
    }

    // Create session
    try {
      const session = await this.sessionManager.create(userId, metadata);
      return Response.json({ sessionId: session.id });
    } catch (dbError) {
      // Database error
      throw new DatabaseError(
        `Failed to create session: ${dbError instanceof Error ? dbError.message : String(dbError)}`
      );
    }
  } catch (error) {
    // Re-throw if already a SuperInstance error
    if (error instanceof Error && 'context' in error) {
      throw error;
    }

    // Wrap unknown errors
    throw wrapError(error, {
      service: 'session-worker',
      operation: 'create-session',
      defaultMessage: 'Failed to create session',
    });
  }
}
```

## Gateway Worker Example

### Before (Generic Error Handling)

```typescript
async handleProxyRequest(request: Request): Promise<Response> {
  try {
    const url = new URL(request.url);
    const targetService = url.searchParams.get('service');

    if (!targetService) {
      return Response.json({ error: 'Service parameter required' }, { status: 400 });
    }

    const targetUrl = this.serviceRegistry.get(targetService);
    if (!targetUrl) {
      return Response.json({ error: 'Service not found' }, { status: 404 });
    }

    const proxyRequest = new Request(targetUrl + url.pathname + url.search, {
      method: request.method,
      headers: request.headers,
      body: request.body,
    });

    const response = await fetch(proxyRequest);
    return response;
  } catch (error) {
    console.error('Proxy request failed:', error);
    return Response.json({ error: 'Proxy request failed' }, { status: 502 });
  }
}
```

### After (Unified Error Handling)

```typescript
import {
  ValidationError,
  NotFoundError,
  NetworkError,
  TimeoutError,
  wrapError,
} from '@superinstance/errors/middleware';

async handleProxyRequest(request: Request): Promise<Response> {
  try {
    const url = new URL(request.url);
    const targetService = url.searchParams.get('service');

    // Validation error
    if (!targetService) {
      throw new ValidationError('Service parameter is required', 'service', undefined);
    }

    // Service not found
    const targetUrl = this.serviceRegistry.get(targetService);
    if (!targetUrl) {
      throw new NotFoundError('Service', targetService);
    }

    // Proxy with timeout
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 30000);

    try {
      const proxyRequest = new Request(targetUrl + url.pathname + url.search, {
        method: request.method,
        headers: request.headers,
        body: request.body,
        signal: controller.signal,
      });

      const response = await fetch(proxyRequest);
      clearTimeout(timeoutId);

      return response;
    } catch (proxyError) {
      clearTimeout(timeoutId);

      // Handle specific proxy errors
      if (proxyError.name === 'AbortError') {
        throw new TimeoutError('Proxy request', 30000);
      }

      if (proxyError instanceof TypeError && proxyError.message.includes('fetch')) {
        throw new NetworkError(`Failed to connect to ${targetService}`);
      }

      // Wrap other errors
      throw wrapError(proxyError, {
        service: 'gateway-worker',
        operation: 'proxy-request',
        defaultMessage: 'Proxy request failed',
      });
    }
  } catch (error) {
    // Re-throw if already a SuperInstance error
    if (error instanceof Error && 'context' in error) {
      throw error;
    }

    // Wrap unknown errors
    throw wrapError(error, {
      service: 'gateway-worker',
      operation: 'proxy-request',
      defaultMessage: 'Proxy request failed',
    });
  }
}
```

## Best Practices for Worker Error Handling

### 1. Always Use Specific Error Types

```typescript
// Good
throw new ValidationError('Invalid input', 'field', value);

// Bad
throw new Error('Invalid input');
```

### 2. Add Context to Errors

```typescript
throw new ValidationError('Invalid user ID', 'userId', userId)
  .withService('my-worker')
  .withOperation('getUser')
  .withUserId(userId)
  .withRequestId(requestId);
```

### 3. Wrap Unknown Errors

```typescript
try {
  await externalAPI.call();
} catch (error) {
  throw wrapError(error, {
    service: 'my-worker',
    operation: 'external-api-call',
    defaultMessage: 'External API call failed',
  });
}
```

### 4. Use the Worker Handler

```typescript
const handler = createWorkerHandler(async (req, _env, _ctx, reqCtx) => {
  // Your handler logic
}, {
  service: 'my-worker',
  enableLogging: true,
});

export default {
  async fetch(request, env, ctx) {
    return handler(request, env, ctx);
  }
};
```

### 5. Re-throw SuperInstance Errors

```typescript
try {
  await someOperation();
} catch (error) {
  // Re-throw if already a SuperInstance error
  if (error instanceof Error && 'context' in error) {
    throw error;
  }

  // Wrap unknown errors
  throw wrapError(error, {
    service: 'my-worker',
    operation: 'someOperation',
  });
}
```

## Error Response Format

All errors return consistent JSON responses:

```json
{
  "code": "ERR_2000",
  "message": "Invalid input data",
  "details": "Invalid user ID: abc",
  "statusCode": 400,
  "requestId": "req_123",
  "context": {
    "field": "userId",
    "value": "abc"
  }
}
```

Stack traces are included in development mode only.
