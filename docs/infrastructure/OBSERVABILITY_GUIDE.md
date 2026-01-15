# Observability Implementation Guide

## Overview

SuperInstance.AI implements a comprehensive observability system using OpenTelemetry for distributed tracing, structured logging, and metrics collection. This guide covers implementation details, best practices, and integration patterns.

## Architecture

```
┌─────────────────────────────────────────────────────────────────┐
│                    Observability Architecture                    │
├─────────────────────────────────────────────────────────────────┤
│                                                                  │
│  ┌──────────────┐         ┌──────────────┐                     │
│  │              │  OTLP   │              │                     │
│  │  Services    │───────►│  Collector   │                     │
│  │              │ (gRPC)  │              │                     │
│  └──────────────┘         └───────┬──────┘                     │
│         │                         │                            │
│         │                         │                            │
│    Tracing/                      │                            │
│  Logging/Metrics                 │                            │
│                                 ▼                            │
│         ┌─────────────────────────────────────┐                │
│         │           Backends                  │                │
│         ├─────────────┬───────────┬───────────┤                │
│         │   Jaeger    │  Prometheus│   Loki    │                │
│         └─────────────┴───────────┴───────────┘                │
│                                                                  │
└─────────────────────────────────────────────────────────────────┘
```

## Components

### 1. @superinstance/observability Package

Location: `/packages/@superinstance/observability/`

#### Core Modules

**Tracing Module** (`src/tracing/`)
- `Tracer.ts`: Core distributed tracing with OpenTelemetry
- `TraceManager.ts`: High-level trace management and convenience methods

**Logging Module** (`src/logging/`)
- `Logger.ts`: Structured logging with correlation IDs and redaction

**Metrics Module** (`src/metrics/`)
- `Metrics.ts`: OpenTelemetry metrics collection (counters, gauges, histograms)

**Instrumentation Module** (`src/instrumentation/`)
- `autoInstrumentation.ts`: Automatic instrumentation setup
- `middleware.ts`: Request/response middleware for Hono, Express, Cloudflare Workers

### 2. Worker Integration

Each backend worker has an `observability.ts` file with:

- Service-specific initialization
- Custom tracing helpers
- Request context management
- Worker-specific metrics

**Integrated Workers:**
- `/backend/workers/memory/src/observability.ts`
- `/backend/workers/agent-director/src/observability.ts`
- `/backend/workers/gateway/src/observability.ts` (pending)
- `/backend/workers/langgraph/src/observability.ts` (pending)
- `/backend/workers/tracing/src/observability.ts` (pending)

## Usage Patterns

### 1. Basic Worker Setup

```typescript
// backend/workers/my-worker/src/observability.ts
import { createObservability } from '@superinstance/observability';
import type { ObservabilityConfig } from '@superinstance/observability';

let observability: ReturnType<typeof createObservability> | null = null;

export function initObservability(env: Env) {
  if (observability) return observability;

  const config: ObservabilityConfig = {
    service: {
      name: 'my-worker',
      version: '1.0.0',
      environment: env.ENVIRONMENT || 'development',
      instanceId: env.INSTANCE_ID || 'my-worker-1',
      namespace: 'superinstance',
    },
    tracing: {
      enabled: true,
      sampleRate: 1.0,
      exporter: 'console', // Use 'otlp-grpc' for production
    },
    logging: {
      level: 'info',
      format: 'json',
      includeTraceContext: true,
      includeCorrelationContext: true,
      redactionFields: ['apiKey', 'token', 'secret'],
    },
    metrics: {
      enabled: true,
      exporter: 'console',
    },
  };

  observability = createObservability(config.service, config);
  return observability;
}

export function getObservability() {
  if (!observability) {
    throw new Error('Observability not initialized');
  }
  return observability;
}
```

### 2. Request/Response Tracing

```typescript
// In worker handler
export default {
  async fetch(request: Request, env: Env, ctx: ExecutionContext) {
    const { tracer, logger, metrics } = getObservability();

    // Set correlation context
    const correlationId = request.headers.get('x-correlation-id') ||
                         `corr_${Date.now()}`;
    logger.setCorrelationId(correlationId);

    // Create span for request
    const url = new URL(request.url);
    const span = tracer.startSpan(`HTTP ${request.method} ${url.pathname}`, {
      'http.method': request.method,
      'http.url': request.url,
      'http.user_agent': request.headers.get('user-agent'),
    });

    try {
      // Log request
      logger.info('Processing request', {
        'http.method': request.method,
        'http.url': request.url,
      });

      // Process request
      const response = await handleRequest(request, env);

      // Record metrics
      const duration = Date.now() - startTime;
      metrics.recordHttpRequest(request.method, url.pathname, response.status);
      metrics.recordHttpDuration(request.method, url.pathname, duration);

      // Add headers
      response.headers.set('X-Trace-Id', span.spanContext().traceId);
      response.headers.set('X-Correlation-Id', correlationId);

      return response;
    } catch (error) {
      span.recordException(error);
      logger.error('Request failed', error);
      throw error;
    } finally {
      span.end();
    }
  }
};
```

### 3. Agent Action Tracing

```typescript
import { traceAgentExecution } from './observability';

// Trace agent execution
const result = await traceAgentExecution(
  'code-agent',
  'agent-123',
  'generate-code',
  async (span) => {
    // Add custom attributes
    span.setAttribute('code.language', 'typescript');
    span.setAttribute('code.files.count', 5);

    // Do the work
    const code = await generateCode(prompt);

    // Log result
    logger.info('Code generated', {
      'code.lines': code.split('\n').length,
      'code.size.bytes': code.length,
    });

    return code;
  },
  { sessionId: 'sess-123', userId: 'user-456' }
);
```

### 4. Database Query Tracing

```typescript
import { traceHierarchicalMemory } from './observability';

// Trace database query
const data = await traceHierarchicalMemory(
  'episodic',
  'retrieve',
  async (span) => {
    span.setAttribute('db.operation', 'select');
    span.setAttribute('db.table', 'memories');

    const result = await db.query(
      'SELECT * FROM memories WHERE session_id = ?',
      [sessionId]
    );

    span.setAttribute('db.rows.count', result.rows.length);

    return result;
  },
  { sessionId, userId }
);
```

### 5. AI/LLM Call Tracing

```typescript
import { tracer } from './observability';

// Trace LLM call
const response = await tracer.traceLLMCall(
  'openai',
  'gpt-4',
  async (span) => {
    const result = await openai.chat.completions.create({
      model: 'gpt-4',
      messages: [{ role: 'user', content: prompt }],
    });

    // Record token usage
    span.setAttributes({
      'ai.prompt.tokens': result.usage.prompt_tokens,
      'ai.completion.tokens': result.usage.completion_tokens,
      'ai.total.tokens': result.usage.total_tokens,
    });

    // Log AI call
    logger.logAICall(
      'openai',
      'gpt-4',
      result.usage.prompt_tokens,
      result.usage.completion_tokens,
      Date.now() - startTime
    );

    return result;
  },
  promptTokens
);
```

## Semantic Conventions

### HTTP Attributes

| Attribute | Type | Description |
|-----------|------|-------------|
| `http.method` | string | HTTP method (GET, POST, etc.) |
| `http.url` | string | Full request URL |
| `http.route` | string | Route pattern (e.g., `/api/users/:id`) |
| `http.status_code` | number | HTTP status code |
| `http.user_agent` | string | User agent header |
| `http.request_content_length` | number | Request body size in bytes |
| `http.response_content_length` | number | Response body size in bytes |

### Database Attributes

| Attribute | Type | Description |
|-----------|------|-------------|
| `db.system` | string | Database system (postgresql, mysql, etc.) |
| `db.name` | string | Database name |
| `db.operation` | string | Operation type (select, insert, update, delete) |
| `db.statement` | string | Full SQL statement (use sparingly) |
| `db.sql.table` | string | Table name |
| `db.duration_ms` | number | Query duration in milliseconds |

### AI/ML Attributes

| Attribute | Type | Description |
|-----------|------|-------------|
| `ai.model.provider` | string | Model provider (openai, anthropic, etc.) |
| `ai.model.name` | string | Model name (gpt-4, claude-3, etc.) |
| `ai.prompt.tokens` | number | Number of prompt tokens |
| `ai.completion.tokens` | number | Number of completion tokens |
| `ai.total.tokens` | number | Total tokens used |
| `ai.response.time` | number | Response time in milliseconds |

### Application Attributes

| Attribute | Type | Description |
|-----------|------|-------------|
| `app.user.id` | string | User ID |
| `app.session.id` | string | Session ID |
| `app.project.id` | string | Project ID |
| `app.agent.type` | string | Agent type (code-agent, memory-agent, etc.) |
| `app.agent.action` | string | Agent action |
| `app.file.path` | string | File path |
| `app.file.operation` | string | File operation (read, write, delete) |
| `app.correlation.id` | string | Correlation ID |
| `app.request.id` | string | Request ID |

## Best Practices

### 1. Span Naming

**Good:**
- `HTTP GET /api/users`
- `agent.code-agent.generate-code`
- `db.query.select.users`
- `llm.call.openai.gpt-4`

**Bad:**
- `request`
- `doSomething`
- `query`
- `call`

### 2. Attribute Usage

**Do:**
- Use semantic conventions when available
- Add specific, meaningful attributes
- Include context (who, what, where, why)
- Record quantitative data (counts, durations)

**Don't:**
- Add sensitive data (use redaction)
- Include large payloads (use references)
- Duplicate trace info in attributes
- Add redundant attributes

### 3. Error Handling

```typescript
// Good: Record errors with context
try {
  await operation();
} catch (error) {
  span.recordException(error);
  span.setStatus({
    code: SpanStatusCode.ERROR,
    description: `Operation failed: ${error.message}`
  });
  logger.error('Operation failed', error, {
    'operation.type': 'critical',
    'retry.count': retries,
  });
  metrics.increment('operation_errors_total', 1, {
    'operation.type': 'critical',
    'error.type': error.constructor.name,
  });
  throw error;
}
```

### 4. Correlation IDs

```typescript
// Always set correlation context at request start
const correlationId = request.headers.get('x-correlation-id') ||
                     request.headers.get('x-request-id') ||
                     `corr_${Date.now()}`;

logger.setCorrelationContext({
  correlationId,
  sessionId: request.headers.get('x-session-id'),
  userId: request.headers.get('x-user-id'),
  projectId: request.headers.get('x-project-id'),
});

// Propagate correlation ID to downstream services
response.headers.set('X-Correlation-Id', correlationId);
```

### 5. Metrics Design

```typescript
// Counters: Monotonically increasing values
metrics.increment('requests_total', 1, {
  'endpoint': '/api/users',
  'method': 'GET',
});

// Gauges: Point-in-time values
metrics.setGauge('active_connections', 42, {
  'connection.type': 'websocket',
});

// Histograms: Distributions
metrics.recordHistogram('request_duration_ms', 123, {
  'endpoint': '/api/users',
});

// Use meaningful label names
metrics.increment('agent_tasks_total', 1, {
  'agent.type': 'code-agent',     // Good
  'agentTask': 'generate-code',   // Bad (inconsistent)
});
```

## Dashboard Queries

### Grafana Dashboard Queries

**Request Rate:**
```promql
sum(rate(http_requests_total[5m])) by (http_route, http_method)
```

**Error Rate:**
```promql
sum(rate(http_requests_total{http_status_class="5xx"}[5m])) by (http_route)
```

**Request Duration:**
```promql
histogram_quantile(0.95,
  sum(rate(http_request_duration_ms_bucket[5m])) by (le, http_route)
)
```

**Agent Execution Time:**
```promql
histogram_quantile(0.99,
  sum(rate(agent_execution_duration_ms_bucket[5m])) by (le, agent_type)
)
```

**Memory Usage:**
```promql
process_memory_heap_used{service_name="memory-worker"}
```

### Jaeger Traces Queries

**Find slow requests:**
```
operation: "HTTP GET /api/users"
duration: >1s
```

**Trace user journey:**
```
user.id: "user-123"
lookback: 1h
```

**Find errors:**
```
error.type: "*"
status: error
```

## Troubleshooting

### No traces appearing

1. Check tracing is enabled:
```typescript
console.log('Tracing enabled:', config.tracing?.enabled);
```

2. Verify exporter configuration:
```typescript
console.log('Exporter:', config.tracing?.exporter);
```

3. Check OTLP endpoint connectivity:
```bash
curl http://otel-collector:4317/health
```

### Missing logs

1. Verify log level:
```typescript
console.log('Log level:', config.logging?.level);
```

2. Check correlation context:
```typescript
console.log('Correlation:', logger.getCorrelationContext());
```

3. Verify log destination:
```typescript
console.log('Destination:', config.logging?.destination);
```

### Metrics not recorded

1. Check metrics enabled:
```typescript
console.log('Metrics enabled:', config.metrics?.enabled);
```

2. Verify export interval:
```typescript
console.log('Export interval:', config.metrics?.exportInterval);
```

3. Check for metric name conflicts:
```typescript
// Avoid duplicate metric names
metrics.increment('operations_total');  // Good
metrics.increment('operations_total');  // Bad - same name
```

## Performance Considerations

### Sampling

For high-traffic services, use sampling:

```typescript
tracing: {
  enabled: true,
  sampleRate: 0.1,  // Sample 10% of requests
}
```

### Batch Processing

```typescript
tracing: {
  batchTimeout: 5000,   // Export every 5 seconds
  batchCount: 100,      // Or after 100 spans
}
```

### Attribute Limits

- Keep attribute values under 128 characters
- Limit to 32 attributes per span
- Avoid large payloads in attributes

## Migration Guide

### From console.log to Logger

**Before:**
```typescript
console.log('User logged in:', userId);
console.error('Database error:', error);
```

**After:**
```typescript
logger.info('User logged in', { 'app.user.id': userId });
logger.error('Database error', error, { 'db.operation': 'select' });
```

### From basic counters to Metrics

**Before:**
```typescript
let requestCount = 0;
requestCount++;
```

**After:**
```typescript
metrics.increment('requests_total', 1, {
  'endpoint': '/api/users',
  'method': 'GET',
});
```

## Additional Resources

- [OpenTelemetry Specification](https://opentelemetry.io/docs/reference/specification/)
- [Semantic Conventions](https://opentelemetry.io/docs/reference/specification/overview/)
- [Jaeger Documentation](https://www.jaegertracing.io/docs/)
- [Prometheus Best Practices](https://prometheus.io/docs/practices/naming/)
