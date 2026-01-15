/**
 * Logging Examples
 *
 * Examples demonstrating the logging capabilities of the observability system.
 */

import { Logger } from '../src/logging';
import { LogLevel } from '../src/types';

// ============================================================================
// Basic Setup
// ============================================================================

const logger = new Logger('my-service', {
  level: LogLevel.INFO,
  format: 'json',
  includeTraceContext: true,
  includeCorrelationContext: true,
  redactionFields: ['password', 'token', 'apiKey', 'secret'],
});

// ============================================================================
// Basic Logging
// ============================================================================

// Log at different levels
logger.trace('Detailed debug information', { userId: 'user-123' });
logger.debug('Variable values for debugging', { x: 42, y: 'hello' });
logger.info('User logged in successfully', { userId: 'user-123', ip: '192.168.1.1' });
logger.warn('High memory usage detected', { usage: '90%', threshold: '80%' });
logger.error('Database connection failed', new Error('Connection timeout'));
logger.fatal('Critical system failure', new Error('System out of memory'));

// ============================================================================
// Specialized Logging
// ============================================================================

// HTTP request logging
logger.logRequest('GET', '/api/users', {
  statusCode: 200,
  duration: 45,
  userAgent: 'Mozilla/5.0...',
  ip: '192.168.1.1',
  requestId: 'req-123',
});

// HTTP response logging
logger.logResponse('GET', '/api/users', 200, 45);

// Database query logging
logger.logDatabaseQuery('postgresql', 'select', 'users', 12);

logger.logDatabaseQuery(
  'postgresql',
  'insert',
  'users',
  8,
  undefined,
  new Error('Duplicate key')
);

// AI/LLM call logging
logger.logAICall('openai', 'gpt-4', 100, 50, 1500);

// Agent action logging
logger.logAgentAction('code-agent', 'generate-code', {
  status: 'success',
  duration: 2000,
  result: { files: 5, lines: 500 },
});

logger.logAgentAction('code-agent', 'generate-code', {
  status: 'failed',
  duration: 5000,
  error: new Error('Rate limit exceeded'),
});

// ============================================================================
// Correlation Context
// ============================================================================

// Set correlation context
logger.setCorrelationId('corr-abc-123');
logger.setSessionId('sess-xyz-789');
logger.setUserId('user-123');
logger.setProjectId('proj-456');
logger.setRequestId('req-789');

// Get correlation context
const context = logger.getCorrelationContext();
console.log('Current correlation context:', context);

// Clear correlation context
logger.clearCorrelationContext();

// Run function with correlation context
logger.withCorrelation(
  {
    correlationId: 'corr-new-123',
    userId: 'user-456',
    sessionId: 'sess-new-789',
  },
  () => {
    logger.info('This log has the new correlation context');
    // Logs will include:
    // - correlation_id: "corr-new-123"
    // - user_id: "user-456"
    // - session_id: "sess-new-789"
  }
);

// Previous context is restored after the function
logger.info('This log has the original correlation context');

// ============================================================================
// Field Redaction
// ============================================================================

// Sensitive fields are automatically redacted
logger.info('User credentials', {
  username: 'john@example.com',
  password: 'supersecret123',
  apiKey: 'sk-1234567890abcdef',
  token: 'eyJhbGciOiJIUzI1NiIs...',
});

// Output:
// {
//   "username": "john@example.com",
//   "password": "[REDACTED]",
//   "apiKey": "[REDACTED]",
//   "token": "[REDACTED]"
// }

// Nested objects are also redacted
logger.info('Request data', {
  url: '/api/users',
  headers: {
    'content-type': 'application/json',
    'authorization': 'Bearer secret-token',
  },
  body: {
    username: 'john@example.com',
    password: 'secret123',
  },
});

// Output:
// {
//   "url": "/api/users",
//   "headers": {
//     "content-type": "application/json",
//     "authorization": "[REDACTED]"
//   },
//   "body": {
//     "username": "john@example.com",
//     "password": "[REDACTED]"
//   }
// }

// ============================================================================
// Error Handling
// ============================================================================

// Log errors with context
try {
  // Some operation that might fail
  throw new Error('Something went wrong');
} catch (error) {
  logger.error('Operation failed', error, {
    'operation.type': 'database-query',
    'operation.retry': 3,
    'db.table': 'users',
  });
}

// Log errors with custom error info
logger.error('Custom error', {
  type: 'ValidationError',
  message: 'Invalid user input',
  code: 'VALIDATION_ERROR',
  stack: 'Error: Invalid user input\n    at ...',
  cause: {
    type: 'TypeError',
    message: 'Expected string but got number',
  },
});

// ============================================================================
// Child Logger
// ============================================================================

// Create a child logger with bound context
const childLogger = logger.child({
  'module': 'user-service',
  'version': '2.0.0',
  'feature': 'authentication',
});

// Child logger inherits correlation context and adds bound fields
childLogger.info('Processing authentication request');

// Output includes:
// - module: "user-service"
// - version: "2.0.0"
// - feature: "authentication"
// - Plus all correlation context fields

// ============================================================================
// Real-World Examples
// ============================================================================

// Example 1: API request handler
async function handleApiRequest(request: Request) {
  const requestId = crypto.randomUUID();

  logger.setCorrelationId(requestId);
  logger.setRequestId(requestId);

  logger.info('API request received', {
    'http.method': request.method,
    'http.url': request.url,
  });

  try {
    const data = await processRequest(request);

    logger.info('API request completed', {
      'http.status_code': 200,
      'duration_ms': Date.now() - startTime,
    });

    return new Response(JSON.stringify(data), { status: 200 });
  } catch (error) {
    logger.error('API request failed', error, {
      'http.method': request.method,
      'http.url': request.url,
    });

    return new Response('Internal Server Error', { status: 500 });
  } finally {
    logger.clearCorrelationContext();
  }
}

// Example 2: Agent execution
async function executeAgent(agentType: string, task: string) {
  const startTime = Date.now();

  logger.info('Starting agent execution', {
    'app.agent.type': agentType,
    'app.agent.task': task,
  });

  try {
    const result = await runAgent(agentType, task);

    const duration = Date.now() - startTime;

    logger.logAgentAction(agentType, task, {
      status: 'success',
      duration,
      result,
    });

    return result;
  } catch (error) {
    const duration = Date.now() - startTime;

    logger.error('Agent execution failed', error, {
      'app.agent.type': agentType,
      'app.agent.task': task,
      'duration_ms': duration,
    });

    throw error;
  }
}

// Example 3: Database operation
async function queryDatabase(sql: string, params: any[]) {
  const startTime = Date.now();

  logger.debug('Executing database query', {
    'db.operation': 'select',
    'db.statement': sql,
  });

  try {
    const result = await db.execute(sql, params);

    const duration = Date.now() - startTime;

    logger.logDatabaseQuery('postgresql', 'select', undefined, duration);

    logger.debug('Query result', {
      'db.rows.count': result.rows.length,
      'duration_ms': duration,
    });

    return result;
  } catch (error) {
    const duration = Date.now() - startTime;

    logger.logDatabaseQuery('postgresql', 'select', undefined, duration, error as Error);

    throw error;
  }
}

// Example 4: LLM call
async function callLLM(provider: string, model: string, prompt: string) {
  const startTime = Date.now();

  logger.info('Calling LLM', {
    'ai.model.provider': provider,
    'ai.model.name': model,
    'ai.prompt.length': prompt.length,
  });

  try {
    const response = await llmClient.chat.completions.create({
      model,
      messages: [{ role: 'user', content: prompt }],
    });

    const duration = Date.now() - startTime;

    logger.logAICall(
      provider,
      model,
      response.usage.prompt_tokens,
      response.usage.completion_tokens,
      duration
    );

    logger.debug('LLM response received', {
      'ai.completion.length': response.choices[0].message.content?.length,
      'ai.finish_reason': response.choices[0].finish_reason,
    });

    return response;
  } catch (error) {
    const duration = Date.now() - startTime;

    logger.error('LLM call failed', error, {
      'ai.model.provider': provider,
      'ai.model.name': model,
      'duration_ms': duration,
    });

    throw error;
  }
}

export { logger };
