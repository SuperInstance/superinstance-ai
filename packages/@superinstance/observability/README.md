# @superinstance/observability

OpenTelemetry-based observability system for SuperInstance.AI, providing distributed tracing, structured logging, and metrics collection.

## Features

- **Distributed Tracing**: Complete request tracing across services with OpenTelemetry
- **Structured Logging**: JSON logging with automatic correlation IDs and trace context injection
- **Metrics Collection**: Counters, gauges, and histograms with Prometheus/OTLP export
- **Auto Instrumentation**: Automatic instrumentation for HTTP, fetch, WebSocket, and more
- **Middleware**: Ready-to-use middleware for Hono, Express, and Cloudflare Workers
- **Type Safety**: Full TypeScript support with comprehensive type definitions

## Installation

```bash
pnpm add @superinstance/observability
```

## Quick Start

### Basic Setup

```typescript
import { initObservability } from '@superinstance/observability';

const obs = initObservability(
  {
    name: 'my-service',
    version: '1.0.0',
    environment: 'production',
    instanceId: 'service-1',
    namespace: 'superinstance',
  },
  {
    tracing: {
      enabled: true,
      sampleRate: 1.0,
      exporter: 'otlp-grpc',
    },
    logging: {
      level: 'info',
      format: 'json',
      includeTraceContext: true,
      includeCorrelationContext: true,
    },
    metrics: {
      enabled: true,
      exporter: 'otlp-grpc',
    },
    exporters: {
      otlp: {
        endpoint: 'http://localhost:4317',
      },
    },
  }
);

// Use the observability components
const { tracer, logger, metrics } = obs;
```

### Cloudflare Workers

```typescript
import { createObservability } from '@superinstance/observability';
import { createCfWorkerMiddleware } from '@superinstance/observability/instrumentation';

const { tracer, logger, metrics } = createObservability(
  {
    name: 'my-worker',
    version: '1.0.0',
    environment: 'production',
  },
  {
    tracing: { enabled: true },
    logging: { level: 'info' },
    metrics: { enabled: true },
  }
);

export default {
  async fetch(request: Request, env: any, ctx: ExecutionContext) {
    const middleware = createCfWorkerMiddleware({
      tracer,
      logger,
      metrics,
    });

    return middleware(request, env, ctx);
  },
};
```

### Hono (Backend Workers)

```typescript
import { Hono } from 'hono';
import { createObservability } from '@superinstance/observability';
import { createHonoMiddleware } from '@superinstance/observability/instrumentation';

const app = new Hono();
const { tracer, logger, metrics } = createObservability(
  { name: 'my-api', version: '1.0.0', environment: 'production' },
  { tracing: { enabled: true }, logging: { level: 'info' } }
);

// Add observability middleware
app.use('*', createHonoMiddleware({ tracer, logger, metrics }));

app.get('/api/users', async (c) => {
  // Logger automatically has trace context
  logger.info('Fetching users');

  // Trace database query
  const users = await tracer.trace('db.query', async (span) => {
    span.setAttribute('db.operation', 'select');
    span.setAttribute('db.table', 'users');
    return await db.query('SELECT * FROM users');
  });

  return c.json(users);
});
```

## Distributed Tracing

### Manual Tracing

```typescript
import { Tracer } from '@superinstance/observability/tracing';

const tracer = new Tracer(serviceIdentity);

// Start a root span
const span = tracer.startRootSpan('process-order', {
  'order.id': orderId,
  'order.value': orderValue,
});

try {
  // Do work
  await processOrder(orderId);
  span.setStatus({ code: 1 }); // OK
} catch (error) {
  span.recordException(error);
  span.setStatus({ code: 2, description: error.message });
} finally {
  span.end();
}
```

### Automatic Tracing

```typescript
import { TraceManager } from '@superinstance/observability/tracing';

const tracer = new TraceManager(serviceIdentity);

// Trace an async function
const result = await tracer.trace('process-payment', async (span) => {
  span.setAttribute('payment.amount', amount);
  span.setAttribute('payment.method', method);

  return await processPayment(amount, method);
});

// Trace with error handling
const result = await tracer.traceSafe(
  'send-email',
  async (span) => {
    return await sendEmail(to, subject, body);
  },
  { 'email.to': to },
  null // fallback value on error
);

// Trace AI agent action
const result = await tracer.traceAgentAction(
  'code-agent',
  'generate-code',
  async (span) => {
    return await generateCode(prompt);
  },
  { sessionId, userId, projectId }
);

// Trace LLM call
const response = await tracer.traceLLMCall(
  'openai',
  'gpt-4',
  async (span) => {
    const result = await openai.chat.completions.create({ ... });
    span.setAttribute('ai.completion.tokens', result.usage.completion_tokens);
    return result;
  },
  promptTokens
);
```

## Structured Logging

### Basic Logging

```typescript
import { Logger } from '@superinstance/observability/logging';

const logger = new Logger('my-service', {
  level: 'info',
  format: 'json',
  includeTraceContext: true,
  includeCorrelationContext: true,
});

// Log at different levels
logger.trace('Detailed debug info', { userId, action });
logger.debug('Variable values', { x, y, z });
logger.info('User logged in', { userId, ip });
logger.warn('High memory usage', { usage: '90%' });
logger.error('Database connection failed', error);
logger.error('Critical failure', error, { userId, requestId });

// Specialized logging
logger.logRequest('GET', '/api/users', {
  statusCode: 200,
  duration: 45,
  userAgent: 'Mozilla/5.0...',
});

logger.logResponse('GET', '/api/users', 200, 45);

logger.logDatabaseQuery('postgresql', 'select', 'users', 12);

logger.logAICall('openai', 'gpt-4', 100, 50, 1500);

logger.logAgentAction('code-agent', 'generate-code', {
  status: 'success',
  duration: 2000,
  result: { files: 5 },
});
```

### Correlation Context

```typescript
// Set correlation context
logger.setCorrelationId('corr_abc123');
logger.setSessionId('sess_xyz789');
logger.setUserId('user_123');
logger.setProjectId('proj_456');

// Run function with correlation context
logger.withCorrelation(
  { correlationId: 'corr_new', userId: 'user_456' },
  () => {
    logger.info('This log has the new correlation context');
  }
);

// Get current correlation context
const context = logger.getCorrelationContext();
console.log(context);
// { correlationId: 'corr_abc123', sessionId: 'sess_xyz789', userId: 'user_123', projectId: 'proj_456' }
```

### Field Redaction

```typescript
const logger = new Logger('my-service', {
  redactionFields: [
    'password',
    'token',
    'apiKey',
    'secret',
    'creditCard',
    'ssn',
  ],
});

logger.info('User credentials', {
  username: 'john@example.com',
  password: 'supersecret123',
  apiKey: 'sk-1234567890',
});

// Output:
// {
//   "username": "john@example.com",
//   "password": "[REDACTED]",
//   "apiKey": "[REDACTED]"
// }
```

## Metrics

### Counters

```typescript
import { MetricsManager } from '@superinstance/observability/metrics';

const metrics = new MetricsManager(serviceIdentity);

// Increment counter
metrics.increment('http_requests_total', 1, {
  'http.method': 'GET',
  'http.route': '/api/users',
  'http.status_code': '200',
});

// Decrement counter (uses up-down counter)
metrics.decrement('active_connections', 1, {
  'connection.type': 'websocket',
});
```

### Gauges

```typescript
// Set gauge value
metrics.setGauge('queue_size', 42, {
  'queue.name': 'processing',
});

// Record gauge value
metrics.recordGauge('memory_usage_mb', 512);
```

### Histograms

```typescript
// Record histogram value
metrics.recordHistogram('request_duration_ms', 123, {
  'endpoint': '/api/users',
});

// Record duration
metrics.recordDuration('db_query_duration_ms', 45, {
  'db.operation': 'select',
  'db.table': 'users',
});
```

### Predefined Metrics

```typescript
// HTTP metrics
metrics.recordHttpRequest('GET', '/api/users', 200);
metrics.recordHttpDuration('GET', '/api/users', 45);
metrics.recordHttpRequestSize('GET', '/api/users', 1234);
metrics.recordHttpResponseSize('GET', '/api/users', 5678);

// Database metrics
metrics.recordDbQuery('postgresql', 'select', 'users', 12);
metrics.recordDbQueryDuration('postgresql', 'select', 12);

// AI/LLM metrics
metrics.recordAITokens('openai', 'gpt-4', 100, 50);
metrics.recordAICallDuration('openai', 'gpt-4', 1500);

// Agent metrics
metrics.recordAgentAction('code-agent', 'generate-code', 'success', 2000);
```

### System Metrics

```typescript
// Start collecting system metrics
metrics.startSystemMetrics();

// This will automatically collect:
// - Memory usage (heap used, heap total, external)
// - Event loop lag
// - Active handles
// - Active requests
```

## Middleware

### Express Middleware

```typescript
import express from 'express';
import { createExpressMiddleware } from '@superinstance/observability/instrumentation';

const app = express();

app.use(createExpressMiddleware({ tracer, logger, metrics }));
```

### Hono Middleware

```typescript
import { Hono } from 'hono';
import { createHonoMiddleware } from '@superinstance/observability/instrumentation';

const app = new Hono();

app.use('*', createHonoMiddleware({ tracer, logger, metrics }));
```

### Cloudflare Worker Middleware

```typescript
import { createCfWorkerMiddleware } from '@superinstance/observability/instrumentation';

export default {
  async fetch(request: Request, env: any, ctx: ExecutionContext) {
    const middleware = createCfWorkerMiddleware({ tracer, logger, metrics });
    return middleware(request, env, ctx);
  },
};
```

## Configuration

### Full Configuration Example

```typescript
import type { ObservabilityConfig } from '@superinstance/observability';

const config: ObservabilityConfig = {
  service: {
    name: 'my-service',
    version: '1.0.0',
    environment: 'production',
    instanceId: 'service-1',
    namespace: 'superinstance',
  },
  tracing: {
    enabled: true,
    sampleRate: 1.0,
    batchTimeout: 5000,
    batchCount: 100,
    exporter: 'otlp-grpc',
    propagators: ['trace-context', 'b3'],
    instrumentations: [
      { type: 'http', enabled: true },
      { type: 'fetch', enabled: true },
      { type: 'ws', enabled: true },
    ],
  },
  logging: {
    level: 'info',
    format: 'json',
    destination: 'console',
    includeTraceContext: true,
    includeCorrelationContext: true,
    redactionFields: [
      'password',
      'token',
      'apiKey',
      'secret',
    ],
  },
  metrics: {
    enabled: true,
    exporter: 'otlp-grpc',
    exportInterval: 60000,
    exportTimeout: 30000,
    defaultDimensions: {
      'service.name': 'my-service',
      'service.version': '1.0.0',
    },
  },
  exporters: {
    otlp: {
      endpoint: 'http://otel-collector:4317',
      headers: {
        'X-Custom-Header': 'value',
      },
      compression: 'gzip',
      timeout: 10000,
    },
  },
};
```

## Semantic Conventions

This package follows OpenTelemetry semantic conventions:

- **HTTP**: `http.method`, `http.url`, `http.status_code`, `http.route`, `http.user_agent`
- **Database**: `db.system`, `db.name`, `db.statement`, `db.operation`, `db.sql.table`
- **AI/ML**: `ai.model.name`, `ai.model.provider`, `ai.prompt.tokens`, `ai.completion.tokens`
- **Application**: `app.user.id`, `app.session.id`, `app.project.id`, `app.agent.type`, `app.file.path`

## License

MIT

## Contributing

Contributions are welcome! Please read our contributing guidelines before submitting PRs.
