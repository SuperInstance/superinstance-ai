# SuperInstance.AI Observability Guide

Comprehensive guide to monitoring, logging, and observability for the SuperInstance.AI backend.

## Table of Contents

1. [Overview](#overview)
2. [Architecture](#architecture)
3. [Monitoring Library](#monitoring-library)
4. [Distributed Tracing](#distributed-tracing)
5. [Structured Logging](#structured-logging)
6. [Worker-Specific Monitoring](#worker-specific-monitoring)
7. [Metrics Export](#metrics-export)
8. [Alerting](#alerting)
9. [Dashboards](#dashboards)
10. [Best Practices](#best-practices)

---

## Overview

The SuperInstance.AI observability system provides:

- **Distributed Tracing**: W3C trace context propagation across workers
- **Structured Logging**: JSON logging with log levels and correlation IDs
- **Custom Metrics**: Domain-specific metrics for each worker
- **Prometheus Export**: Metrics in Prometheus format for Grafana
- **Cloudflare Analytics**: Integration with Workers Analytics
- **Health Checks**: Standardized health endpoints
- **Alert Rules**: Pre-configured alerting thresholds

---

## Architecture

```
┌─────────────────────────────────────────────────────────────────┐
│                    SuperInstance.AI Observability               │
├─────────────────────────────────────────────────────────────────┤
│                                                                   │
│  ┌─────────────────────────────────────────────────────────┐   │
│  │              Shared Monitoring Library                    │   │
│  │  - Tracing (W3C Trace Context)                          │   │
│  │  - Logging (Structured JSON)                             │   │
│  │  - Metrics Store (Prometheus format)                    │   │
│  │  - Health Checks                                         │   │
│  └─────────────────────────────────────────────────────────┘   │
│                              │                                  │
│                              ▼                                  │
│  ┌─────────────────────────────────────────────────────────┐   │
│  │                 Worker-Specific Modules                  │   │
│  │  ┌────────────┐  ┌────────────┐  ┌──────────────────┐  │   │
│  │  │ LangGraph  │  │ LoRA       │  │ Preference       │  │   │
│  │  │ Monitoring │  │ Training   │  │ Learning         │  │   │
│  │  └────────────┘  └────────────┘  │ Monitoring       │  │   │
│  │  ┌────────────┐  ┌────────────┐  └──────────────────┘  │   │
│  │  │Playtesting │  │   Gateway  │                          │   │
│  │  │  Agents    │  │ Monitoring │  ... and more ...        │   │
│  │  └────────────┘  └────────────┘                          │   │
│  └─────────────────────────────────────────────────────────┘   │
│                              │                                  │
│                              ▼                                  │
│  ┌─────────────────────────────────────────────────────────┐   │
│  │                    Export Layer                          │   │
│  │  - Prometheus Endpoint (/metrics)                       │   │
│  │  - Health Endpoint (/health)                            │   │
│  │  - Cloudflare Analytics Integration                      │   │
│  │  - R2/KV Log Export                                     │   │
│  └─────────────────────────────────────────────────────────┘   │
│                              │                                  │
│                              ▼                                  │
│  ┌─────────────────────────────────────────────────────────┐   │
│  │                  Visualization                           │   │
│  │  - Grafana Dashboards                                   │   │
│  │  - Cloudflare Analytics                                 │   │
│  │  - Alertmanager                                         │   │
│  └─────────────────────────────────────────────────────────┘   │
└─────────────────────────────────────────────────────────────────┘
```

---

## Monitoring Library

### Installation

The monitoring library is located at `/backend/workers/shared/monitoring/`.

```bash
cd backend/workers/shared/monitoring
pnpm install
pnpm build
```

### Basic Usage

```typescript
import {
  getMonitoring,
  type MonitoringManager,
  type MonitoringConfig,
} from '@superinstance/monitoring';

// Initialize monitoring
const config: MonitoringConfig = {
  serviceName: 'my-worker',
  environment: 'production',
  enabled: true,
  sampleRate: 0.1, // Sample 10% of requests
  budgets: [
    // Performance budgets with alerts
  ],
};

const monitoring = getMonitoring(config);

// Record a request
const requestId = monitoring.recordRequest('GET', '/api/users', 200);

// Complete the request
monitoring.completeRequest(requestId, 123, 'GET', '/api/users', 200);

// Get Prometheus metrics
const metrics = monitoring.getPrometheusMetrics();
```

### Wrapped Request Handler

```typescript
export default {
  async fetch(request: Request, env: Env, ctx: ExecutionContext) {
    const startTime = Date.now();
    const monitoring = initializeMonitoring(env);

    // Extract trace context
    const traceContext = extractTraceContext(request.headers) || {
      traceId: generateTraceId(),
      spanId: generateSpanId(),
      sampled: true,
    };

    const requestId = crypto.randomUUID();

    try {
      // Your handler logic
      const response = await handleRequest(request, env);

      // Record metrics
      const duration = Date.now() - startTime;
      monitoring.completeRequest(requestId, duration, request.method,
                                  new URL(request.url).pathname,
                                  response.status);

      // Add trace headers
      response.headers.set('X-Trace-ID', traceContext.traceId);
      response.headers.set('X-Request-ID', requestId);

      return response;
    } catch (error) {
      if (error instanceof Error) {
        monitoring.getStore().recordError(error, {
          endpoint: new URL(request.url).pathname,
          traceId: traceContext.traceId,
        });
      }
      throw error;
    }
  },
};
```

### Health Check Endpoint

```typescript
router.get('/health', async (req, env: Env) => {
  const monitoring = initializeMonitoring(env);

  const health = await monitoring.performHealthCheck({
    database: async () => {
      try {
        await env.DB.prepare('SELECT 1').first();
        return { status: 'pass' };
      } catch {
        return { status: 'fail', message: 'Database unreachable' };
      }
    },
    cache: async () => {
      try {
        await env.CACHE.put('health_check', 'ok');
        const value = await env.CACHE.get('health_check');
        return value === 'ok' ? { status: 'pass' }
                                : { status: 'fail', message: 'Cache not responding' };
      } catch {
        return { status: 'fail', message: 'Cache unreachable' };
      }
    },
  });

  const statusCode = health.status === 'healthy' ? 200 :
                    health.status === 'degraded' ? 200 : 503;

  return Response.json(health, { status: statusCode });
});
```

### Metrics Endpoint

```typescript
router.get('/metrics', (req, env: Env) => {
  const monitoring = initializeMonitoring(env);
  const prometheusText = monitoring.getPrometheusMetrics();

  return new Response(prometheusText, {
    headers: { 'Content-Type': 'text/plain; version=0.0.4' },
  });
});
```

---

## Distributed Tracing

### W3C Trace Context

The system uses W3C Trace Context for distributed tracing:

```
traceparent: 00-TRACEID-SPANID-FLAGS
baggage: key1=value1,key2=value2
```

### Extracting Trace Context

```typescript
import {
  extractTraceContext,
  createTraceHeaders,
  generateTraceId,
  generateSpanId,
} from '@superinstance/monitoring/tracing';

// Incoming request
const traceContext = extractTraceContext(request.headers);

if (!traceContext) {
  // Create new trace context
  traceContext = {
    traceId: generateTraceId(),
    spanId: generateSpanId(),
    sampled: true,
  };
}
```

### Creating Child Spans

```typescript
import { createSpan, finishSpan, createChildSpan } from '@superinstance/monitoring/tracing';

// Create root span
const rootSpan = createSpan('http_request', traceContext, {
  service: 'my-worker',
  resource: '/api/users',
});

// Create child span
const dbSpan = createChildSpan(rootSpan, 'database_query', {
  table: 'users',
});

try {
  // Execute query
  const result = await db.query('SELECT * FROM users');
  finishSpan(dbSpan, { success: true });
} catch (error) {
  finishSpan(dbSpan, { error }, error);
}

// Finish root span
finishSpan(rootSpan);
```

### Propagating Trace Context

```typescript
// Outgoing request
const headers = createTraceHeaders(traceContext);

fetch('https://another-worker.com/api', {
  headers: {
    ...headers,
    'Content-Type': 'application/json',
  },
});
```

---

## Structured Logging

### Logger Configuration

```typescript
import { getLogger } from '@superinstance/monitoring/logging';

const logger = getLogger({
  service: 'my-worker',
  environment: 'production',
  minLevel: LogLevel.INFO, // DEBUG, INFO, WARN, ERROR
  enableConsole: true,
  enableStructured: true,
  redactionEnabled: true,
});
```

### Log Levels

```typescript
import { LogLevel, getLogger } from '@superinstance/monitoring/logging';

const logger = getLogger({ service: 'my-worker' });

// Debug level (development)
logger.debug('Detailed debug information', { userId: '123', step: 1 });

// Info level (normal operation)
logger.info('User logged in', { userId: '123', ip: '192.168.1.1' });

// Warning level (potential issues)
logger.warn('High memory usage detected', { usage: '85%' });

// Error level (errors requiring attention)
logger.error('Database connection failed', error, {
  retries: 3,
  lastError: error.message,
});
```

### Sensitive Data Redaction

The logger automatically redacts sensitive data:

```typescript
// Patterns redacted by default:
// - API keys: api_key, apiKey, api-key
// - Tokens: token, authorization, bearer
// - Passwords: password, passwd
// - Email addresses
// - IP addresses
// - Credit card numbers

logger.info('User action', {
  userId: '123',
  apiKey: 'sk-1234567890abcdef', // Will be redacted
  email: 'user@example.com',     // Will be redacted
});
```

### Trace-Aware Logging

```typescript
import { createTraceLogger } from '@superinstance/monitoring/logging';

const logger = createTraceLogger(
  { service: 'my-worker' },
  traceId,    // From trace context
  correlationId
);

// Logs will include trace and correlation IDs
logger.info('Processing request', {
  path: '/api/users',
  method: 'GET',
});
```

---

## Worker-Specific Monitoring

### LangGraph Worker Metrics

```typescript
import {
  initializeMonitoring,
  recordWorkflowStart,
  recordWorkflowComplete,
  recordNodeExecution,
  recordTokenUsage,
} from './monitoring.js';

const monitoring = initializeMonitoring(env);

// Track workflow execution
const executionId = recordWorkflowStart(
  monitoring,
  workflowId,
  workflowName,
  studentId,
  'cognitive-mill'
);

// Track node execution
recordNodeExecution(
  monitoring,
  nodeId,
  'agent',
  'captain',
  1234,
  true,
  'cognitive-mill'
);

// Track token usage
recordTokenUsage(
  monitoring,
  workflowId,
  'captain',
  1000,  // prompt tokens
  500,   // completion tokens
  1500,  // total tokens
  0.003  // estimated cost
);

// Complete workflow
recordWorkflowComplete(
  monitoring,
  executionId,
  workflowId,
  'completed',
  15000, // 15 seconds
  10,    // node count
  10     // completed nodes
);
```

### LoRA Training Worker Metrics

```typescript
import {
  initializeMonitoring,
  recordJobSubmitted,
  recordJobStarted,
  recordJobCompleted,
  recordTrainingProgress,
  recordAdapterValidation,
  recordAdapterPromotion,
} from './monitoring.js';

const monitoring = initializeMonitoring(env);

// Track job submission
recordJobSubmitted(
  monitoring,
  jobId,
  characterId,
  'meta-llama/Llama-2-7b',
  'cloudflare',
  5000,  // training data count
  0      // priority
);

// Track job start
recordJobStarted(
  monitoring,
  jobId,
  characterId,
  'worker-1',
  120000 // queue wait time
);

// Track progress
recordTrainingProgress(
  monitoring,
  jobId,
  characterId,
  5,     // epoch
  10,    // total epochs
  0.45,  // current loss
  0.0001 // learning rate
);

// Track adapter validation
recordAdapterValidation(
  monitoring,
  adapterId,
  characterId,
  true,  // passed
  { loss: 0.35, perplexity: 5.2, errorRate: 0.02 },
  []
);

// Complete job
recordJobCompleted(
  monitoring,
  jobId,
  characterId,
  'completed',
  7200000, // 2 hours
  0.32     // final loss
);
```

### Preference Learning Worker Metrics

```typescript
import {
  initializeMonitoring,
  recordInteractionCaptured,
  recordAnalysisCompleted,
  recordGenerationRequested,
  recordPersonalTrainingCompleted,
} from './monitoring.js';

const monitoring = initializeMonitoring(env);

// Track interaction
recordInteractionCaptured(
  monitoring,
  playerId,
  'dwell_time',
  'asset_3d',
  'asset-123',
  15000 // 15 seconds
);

// Track analysis
recordAnalysisCompleted(
  monitoring,
  analysisId,
  playerId,
  'full',
  5000,  // duration
  100,   // interactions processed
  25     // features updated
);

// Track generation
recordGenerationRequested(
  monitoring,
  playerId,
  'asset_3d',
  true   // use personalization
);

// Track personal training
recordPersonalTrainingCompleted(
  monitoring,
  jobId,
  playerId,
  'completed',
  3600000, // 1 hour
  0.28,    // final loss
  'adapter-456'
);
```

### Playtesting Agents Worker Metrics

```typescript
import {
  initializeMonitoring,
  recordSessionStarted,
  recordAgentDecision,
  recordBugDetected,
  recordCoverageMetrics,
} from './monitoring.js';

const monitoring = initializeMonitoring(env);

// Track session
recordSessionStarted(
  monitoring,
  sessionId,
  agentConfig,
  'build-123'
);

// Track agent decision
recordAgentDecision(
  monitoring,
  sessionId,
  {
    playerType: PlayerType.EXPLORER,
    action: { type: ActionType.MOVEMENT, data: { x: 10, y: 20 } },
    confidence: 0.9,
    reasoning: 'Exploring new area',
  },
  150 // processing time
);

// Track bug detection
recordBugDetected(
  monitoring,
  sessionId,
  {
    id: 'bug-123',
    classification: BugClassification.CRASH,
    severity: BugSeverity.CRITICAL,
    description: 'Game crashes when interacting with NPC',
    reproducible: true,
    timestamp: Date.now(),
  }
);

// Track coverage
recordCoverageMetrics(
  monitoring,
  sessionId,
  {
    areasVisited: 15,
    totalAreas: 20,
    interactionsAttempted: 45,
    totalInteractions: 50,
    dialoguesTriggered: 8,
    totalDialogues: 10,
    questsCompleted: 3,
    totalQuests: 5,
  }
);
```

---

## Metrics Export

### Prometheus Format

Metrics are exported in Prometheus text format:

```
# SERVICE langgraph-worker
# ENVIRONMENT production

# HELP http_requests_total Counter metric
# TYPE http_requests_total counter
http_requests_total{method="GET",path="/api/workflows",status="200"} 1234

# HELP http_request_duration Timing metric
# TYPE http_request_duration summary
http_request_duration{quantile="0.5"} 45
http_request_duration{quantile="0.95"} 123
http_request_duration{quantile="0.99"} 256
http_request_duration_count 1234
http_request_duration_sum 56780

# HELP workflow_executions_total Total workflow executions
# TYPE workflow_executions_total counter
workflow_executions_total{workflow_id="wf-123",phase="cognitive-mill"} 456
```

### Cloudflare Analytics Integration

```typescript
import {
  generateRequestEvent,
  generateErrorEvent,
  generateMetricEvent,
  transformPrometheusToCFAnalytics,
} from '@superinstance/monitoring/cloudflare-analytics';

// Generate request event
const requestEvent = generateRequestEvent(
  request.url,
  request.method,
  response.status,
  duration,
  traceId
);

// Generate error event
const errorEvent = generateErrorEvent(
  'DatabaseError',
  error.message,
  { query: 'SELECT * FROM users' }
);

// Generate custom metric event
const metricEvent = generateMetricEvent(
  'custom_processing_time',
  1234,
  { operation: 'data_transform' }
);

// Transform Prometheus metrics
const cfEvents = transformPrometheusToCFAnalytics(
  prometheusMetrics,
  'my-worker'
);
```

### R2/KV Log Export

```typescript
import {
  createR2LogExporter,
  createKVLogExporter,
} from '@superinstance/monitoring/cloudflare-analytics';

// Export to R2
const r2Exporter = createR2LogExporter(env.METRICS_BUCKET);
await r2Exporter.exportMetrics(
  `metrics/${Date.now()}.json`,
  JSON.stringify(metrics)
);

// Export to KV
const kvExporter = createKVLogExporter(env.METRICS_KV);
await kvExporter.exportMetrics(
  `metrics:latest`,
  JSON.stringify(metrics),
  3600 // TTL in seconds
);
```

---

## Alerting

### Alert Thresholds

| Metric | Warning | Critical | Cooldown |
|--------|---------|----------|----------|
| Request Latency (p95) | > 1s | > 5s | 10min |
| Error Rate | > 1% | > 5% | 5min |
| Memory Usage | > 80% | > 95% | 10min |
| Workflow Failure Rate | > 5% | > 10% | 10min |
| Training Queue Depth | > 20 | > 50 | 15min |
| Bug Detection Rate | < 0.01/sec | - | 2h |

### Worker-Specific Alerts

#### LangGraph Worker

- **HighWorkflowFailureRate**: > 10% workflow failures
- **WorkflowExecutionTimeout**: p95 > 60 seconds
- **HighWorkflowQueueDepth**: > 50 active workflows

#### LoRA Training Worker

- **TrainingJobStuck**: Job running > 2 hours
- **HighTrainingQueue**: > 20 jobs in queue
- **HighAdapterValidationFailureRate**: > 20% validation failures

#### Preference Learning Worker

- **LowAnalysisCompletionRate**: < 50% completion
- **HighGenerationFailureRate**: > 10% failures
- **LowPersonalizationUsage**: Weight < 0.3

#### Playtesting Agents Worker

- **LowBugDetectionRate**: < 0.01 bugs/sec
- **HighAgentAnomalyRate**: > 0.5 anomalies/sec
- **LowTestCoverage**: < 50% coverage

---

## Dashboards

### Grafana Dashboard

The Grafana dashboard is located at:
`/backend/workers/shared/monitoring/dashboards/grafana.json`

Panels include:
- Request rate (RPS)
- Request latency (p50, p95, p99)
- Error rate by worker
- LangGraph workflow metrics
- LoRA training queue and jobs
- Preference learning interactions
- Playtesting sessions and coverage

### Importing the Dashboard

1. Open Grafana
2. Go to Dashboards -> Import
3. Upload the JSON file or paste the content
4. Select your Prometheus data source
5. Click Import

### Cloudflare Analytics

Metrics are also available in Cloudflare Analytics:
- Navigate to Workers -> Your Worker -> Analytics
- Custom metrics appear under the Metrics tab
- Logs appear under the Logs tab

---

## Best Practices

### 1. Always Use Trace Context

```typescript
// Extract incoming trace context
const traceContext = extractTraceContext(request.headers) || {
  traceId: generateTraceId(),
  spanId: generateSpanId(),
  sampled: true,
};

// Propagate to all outgoing requests
const headers = createTraceHeaders(traceContext);
fetch(url, { headers });
```

### 2. Record Errors with Context

```typescript
try {
  await riskyOperation();
} catch (error) {
  monitoring.getStore().recordError(error, {
    type: 'DatabaseError',
    endpoint: '/api/users',
    traceId: traceContext.traceId,
    userId: context.userId,
  });

  logger.error('Operation failed', error, {
    userId: context.userId,
    operation: 'riskyOperation',
  });
}
```

### 3. Set Appropriate Sample Rates

```typescript
const config: MonitoringConfig = {
  serviceName: 'my-worker',
  environment: 'production',
  // Sample only 10% of requests in production
  sampleRate: 0.1,
  // But sample all errors
  sampler: (level, entry) => {
    if (entry.level >= LogLevel.ERROR) return true;
    return Math.random() < 0.1;
  },
};
```

### 4. Use Custom Metrics for Business Logic

```typescript
// Domain-specific metrics
monitoring.getStore().incrementCounter('user_registrations_total', 1, {
  plan: 'premium',
  source: 'google_ads',
});

monitoring.getStore().setGauge('queue_depth', queue.length, {
  queue_name: 'email_processing',
});

monitoring.getStore().recordTiming('ml_inference_duration', duration, {
  model: 'llama-2-7b',
  quantization: '4bit',
});
```

### 5. Health Checks Should Test Dependencies

```typescript
const health = await monitoring.performHealthCheck({
  database: checkDatabase,
  cache: checkCache,
  externalAPI: async () => {
    const response = await fetch('https://api.example.com/health');
    return response.ok ? { status: 'pass' } : { status: 'fail' };
  },
});
```

### 6. Redact Sensitive Data

```typescript
// The logger automatically redacts common patterns
logger.info('API call', {
  // This gets redacted automatically
  apiKey: 'sk-live-1234567890abcdef',

  // For custom sensitive fields, use explicit redaction
  ssn: '[REDACTED]',

  // Or use the redaction helper
  secret: sanitizeSecret(actualSecret),
});
```

### 7. Use Performance Budgets

```typescript
const budgets: AlertConfig[] = [
  {
    name: 'api_performance',
    budget: {
      maxLatency: 1000,     // 1 second
      maxErrorRate: 0.01,   // 1%
      maxMemoryUsage: 80,   // 80%
      maxCpuTime: 5000,     // 5 seconds
    },
    cooldown: 60000,        // 1 minute
    handler: async (alert) => {
      // Send to PagerDuty, Slack, etc.
      await sendAlert(alert);
    },
  },
];
```

---

## File Structure

```
backend/workers/shared/monitoring/
├── src/
│   ├── index.ts              # Main monitoring library
│   ├── tracing.ts            # Distributed tracing (W3C)
│   ├── logging.ts            # Structured logging
│   └── cloudflare-analytics.ts # CF Analytics integration
├── dashboards/
│   ├── grafana.json          # Grafana dashboard
│   ├── prometheus.yml        # Prometheus config
│   └── alerts.yml            # Alert rules
└── README.md                 # This file

langgraph/src/
├── monitoring.ts             # LangGraph-specific metrics

lora-training/src/
├── monitoring.ts             # LoRA training metrics

preference-learning/src/
├── monitoring.ts             # Preference learning metrics

playtesting-agents/src/
├── monitoring.ts             # Playtesting metrics
```

---

## Quick Reference

### Common Imports

```typescript
// Shared library
import {
  getMonitoring,
  extractTraceContext,
  createTraceHeaders,
  generateTraceId,
  createMonitoredD1,
  createMonitoredKV,
} from '@superinstance/monitoring';

// Tracing
import {
  generateSpanId,
  createSpan,
  finishSpan,
} from '@superinstance/monitoring/tracing';

// Logging
import {
  getLogger,
  createTraceLogger,
  LogLevel,
} from '@superinstance/monitoring/logging';

// Cloudflare Analytics
import {
  generateRequestEvent,
  generateErrorEvent,
  createR2LogExporter,
} from '@superinstance/monitoring/cloudflare-analytics';
```

### Common Patterns

```typescript
// Initialize monitoring
const monitoring = getMonitoring({ serviceName: 'my-worker' });

// Record request
const requestId = monitoring.recordRequest('GET', '/api', 200);

// Complete request
monitoring.completeRequest(requestId, 123, 'GET', '/api', 200);

// Wrap external call
const result = await monitoring.withTiming('external_api', async () => {
  return await fetch(url);
});

// Health check
const health = await monitoring.performHealthCheck(checks);

// Get Prometheus metrics
const metrics = monitoring.getPrometheusMetrics();
```

---

## Support

For questions or issues related to observability:

- Check the monitoring README: `/backend/workers/shared/monitoring/README.md`
- Review worker-specific monitoring files
- Consult Grafana dashboard documentation
- Check Cloudflare Workers Analytics docs

---

**SuperInstance.AI** - Building the Minecraft of generative agent-based open worlds.
