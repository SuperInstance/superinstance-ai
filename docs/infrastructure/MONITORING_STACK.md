# Monitoring Stack

**Repository**: https://github.com/SuperInstance/SuperInstance-ai
**Last Updated**: 2026-01-11
**Version**: 1.0

---

## Overview

This document defines the observability strategy for SuperInstance.AI, implementing a **unified monitoring stack** following the three pillars of observability: Metrics, Logs, and Traces. Our design prioritizes vendor neutrality through OpenTelemetry while leveraging managed services for operational excellence.

### Observability Goals

- **Full Visibility**: Every request traceable end-to-end
- **Fast MTTD**: Mean Time To Detect < 2 minutes
- **Actionable Alerts**: Only signals requiring action
- **Cost Efficiency**: $0.10 per user per month maximum
- **Developer Friendly**: Self-service dashboard creation

---

## Architecture

### The Three Pillars

```
┌─────────────────────────────────────────────────────────────────────────┐
│                      OBSERVABILITY ARCHITECTURE                         │
├─────────────────────────────────────────────────────────────────────────┤
│                                                                         │
│  APPLICATIONS                                                            │
│  ┌──────────┬──────────┬──────────┬──────────┬──────────┐              │
│  │ Workers  │ Workers  │ Workers  │ Workers  │ Workers  │              │
│  │ (Gateway)│(Session) │ (Memory) │(Escalate)│ (Train)  │              │
│  └────┬─────┴────┬─────┴────┬─────┴────┬─────┴────┬─────┘              │
│       │          │          │          │          │                      │
│       └──────────┴──────────┴──────────┴──────────┘                      │
│                      │                                                 │
│                       OpenTelemetry SDK                                 │
│                      │                                                 │
│  ┌───────────────────┴──────────────────────────────────────────┐       │
│  │                    OpenTelemetry Collector                     │       │
│  │  ┌─────────────┐ ┌─────────────┐ ┌─────────────────────────┐   │       │
│  │  │   Metrics   │ │    Logs     │ │       Traces            │   │       │
│  │  │ Processor   │ │  Processor  │ │      Processor          │   │       │
│  │  └──────┬──────┘ └──────┬──────┘ └──────────┬──────────────┘   │       │
│  └─────────┼────────────────┼───────────────────┼──────────────────┘       │
│            │                │                   │                          │
│  ┌─────────┼────────────────┼───────────────────┼──────────────────┐       │
│  │         │                │                   │                  │       │
│  │   ┌─────▼─────┐    ┌─────▼─────┐      ┌─────▼─────┐           │       │
│  │   │ Prometheus │    │   Loki    │      │   Tempo   │           │       │
│  │   │   Cloud   │    │  Cloud    │      │  Cloud    │           │       │
│  │   └───────────┘    └───────────┘      └───────────┘           │       │
│  │                                                           │       │
│  └───────────────────────────────────────────────────────────┘       │
│                          │                                            │
│                    ┌─────▼─────┐                                     │
│  GRAFANA CLOUD ───>│  Grafana  │                                     │
│                   │   Cloud   │                                     │
│                   └───────────┘                                     │
│                                                                         │
└─────────────────────────────────────────────────────────────────────────┘
```

---

## Component Selection

### Primary Stack

| Component | Technology | Purpose | Cost |
|-----------|------------|---------|------|
| **Telemetry** | OpenTelemetry | Vendor-neutral instrumentation | Open Source |
| **Metrics** | Grafana Cloud (Prometheus) | Time-series metrics storage | $12K/year |
| **Logs** | Grafana Cloud (Loki) | Aggregated log storage | Included |
| **Traces** | Grafana Cloud (Tempo) | Distributed tracing | Included |
| **Dashboards** | Grafana Cloud | Visualization | Included |
| **Alerting** | Grafana Cloud | Alert routing & notification | Included |
| **Uptime** | Checkly | Synthetic monitoring | $3K/year |
| **RUM** | Cloudflare Web Analytics | Real User Monitoring | Free |

### Why This Stack

**OpenTelemetry**: CNCF-hosted, vendor-neutral, industry standard
- All major cloud providers support OTLP
- Single SDK for all telemetry types
- Future-proof against vendor lock-in

**Grafana Cloud**: Best-in-class managed observability
- Unified platform for metrics, logs, traces
- Excellent performance at scale
- Generous free tier for development
- Integrated alerting and dashboarding

**Cloudflare Analytics**: Edge-native monitoring
- Zero latency impact
- Automatic collection
- Free tier sufficient for RUM

---

## Metrics Strategy

### Metric Types

| Type | Use Case | Example |
|------|----------|---------|
| **Counter** | Events that only increase | `http_requests_total` |
| **Gauge** | Point-in-time values | `memory_usage_bytes` |
| **Histogram** | Distributions | `http_request_duration_seconds` |
| **Summary** | Pre-calculated quantiles | `response_latency_summary` |

### Key Metrics to Collect

#### Request Metrics
```promql
# Request rate by worker
sum(rate(http_requests_total{worker=~".*"}[5m])) by (worker)

# Error rate by worker
sum(rate(http_requests_total{status=~"5.."}[5m])) by (worker) /
sum(rate(http_requests_total{worker=~".*"}[5m])) by (worker)

# P95 latency by worker
histogram_quantile(0.95,
  sum(rate(http_request_duration_seconds_bucket[5m])) by (worker, le)
)
```

#### Worker Resource Metrics
```promql
# CPU usage percentage
rate(worker_cpu_seconds_total[1m]) * 100

# Memory usage percentage
worker_memory_bytes / worker_memory_limit_bytes * 100

# Wall time (execution time)
rate(worker_wall_time_seconds_total[1m])
```

#### Database Metrics
```promql
# D1 query duration
histogram_quantile(0.95,
  rate(d1_query_duration_seconds_bucket[5m]) by (database, operation)
)

# D1 query rate
sum(rate(d1_queries_total[5m])) by (database, operation)

# D1 connection errors
rate(d1_connection_errors_total[1m])
```

#### Business Metrics
```promql
# Active sessions
active_sessions_total{product="studylog"}

# Training jobs by status
sum(agent_training_jobs_total) by (status)

# Asset generation rate
sum(rate(asset_generations_total[1h])) by (type, status)
```

### Metric Naming Conventions

Follow [Prometheus naming best practices](https://prometheus.io/docs/practices/naming/):

```
# Base metric name
<namespace>_<subsystem>_<name>_<unit>

# Examples
worker_http_requests_total
worker_request_duration_seconds
d1_query_duration_seconds
kv_read_duration_seconds
memory_consolidation_jobs_total
```

---

## Logging Strategy

### Log Levels

| Level | Use Case | Examples |
|-------|----------|----------|
| **ERROR** | Application errors | Failed requests, exceptions |
| **WARN** | Potential issues | High latency, degraded performance |
| **INFO** | Normal operations | Request completion, state changes |
| **DEBUG** | Diagnostic | Detailed execution flow |

### Log Format

```json
{
  "timestamp": "2026-01-11T10:30:45.123Z",
  "level": "INFO",
  "service": "session-worker",
  "environment": "production",
  "trace_id": "7f8c9d0e1a2b3c4d5e6f7g8h9i0j1k2l",
  "span_id": "3a4b5c6d7e8f9g0h",
  "message": "Session created successfully",
  "request_id": "req_abc123",
  "user_id": "user_456",
  "session_id": "sess_789",
  "duration_ms": 45,
  "metadata": {
    "source": "api",
    "version": "v1.2.3"
  }
}
```

### Structured Logging

```typescript
// Structured logging with correlation
import { trace, context } from '@opentelemetry/api';

interface LogContext {
  level: 'INFO' | 'WARN' | 'ERROR' | 'DEBUG';
  message: string;
  data?: Record<string, unknown>;
}

export function log(ctx: ExecutionContext, logCtx: LogContext) {
  const currentSpan = trace.getSpan(context.active());
  const traceId = currentSpan?.spanContext().traceId;
  const spanId = currentSpan?.spanContext().spanId;

  const logEntry = {
    timestamp: new Date().toISOString(),
    level: logCtx.level,
    service: env.SERVICE_NAME,
    environment: env.ENVIRONMENT,
    trace_id: traceId,
    span_id: spanId,
    message: logCtx.message,
    ...logCtx.data,
  };

  // Send to Loki via OTLP
  ctx.waitUntil(env.LOG_EXPORTER.export(logEntry));
}
```

---

## Tracing Strategy

### Trace Propagation

```typescript
// OpenTelemetry initialization for Workers
import { trace, Context, propagation } from '@opentelemetry/api';

export class WorkerTracer {
  private tracer: Tracer;

  constructor(serviceName: string) {
    this.tracer = trace.getTracer(serviceName);
  }

  async handleRequest(request: Request, env: Env): Promise<Response> {
    // Extract context from incoming headers
    const carrier = propagation.extract(context.active(), {
      traceparent: request.headers.get('traceparent'),
      tracestate: request.headers.get('tracestate'),
    });

    // Start span with extracted context
    const span = this.tracer.startSpan(
      'handle_request',
      { kind: SpanKind.SERVER },
      carrier
    );

    try {
      // Add request attributes
      span.setAttributes({
        'http.method': request.method,
        'http.url': request.url,
        'http.user_agent': request.headers.get('user-agent'),
        'http.request_content_length': request.headers.get('content-length'),
      });

      // Process request
      const response = await this.processRequest(request, env, span);

      // Add response attributes
      span.setAttributes({
        'http.status_code': response.status,
        'http.response_content_length': response.headers.get('content-length'),
      });

      return response;
    } catch (error) {
      span.recordException(error as Error);
      span.setStatus({ code: SpanStatusCode.ERROR, message: (error as Error).message });
      throw error;
    } finally {
      span.end();
    }
  }
}
```

### Trace Sampling

```typescript
// Intelligent trace sampling
interface SamplingDecision {
  sampled: boolean;
  reason?: string;
}

export function shouldTrace(request: Request): SamplingDecision {
  const url = new URL(request.url);

  // Always sample health checks (low volume)
  if (url.pathname === '/health') {
    return { sampled: true, reason: 'health_check' };
  }

  // Always sample errors
  const traceError = request.headers.get('x-trace-error');
  if (traceError === 'true') {
    return { sampled: true, reason: 'error_flag' };
  }

  // Sample authenticated users at higher rate
  const authHeader = request.headers.get('authorization');
  if (authHeader) {
    return { sampled: Math.random() < 0.1, reason: 'authenticated' };
  }

  // Sample POST/PUT/PATCH at higher rate
  if (['POST', 'PUT', 'PATCH'].includes(request.method)) {
    return { sampled: Math.random() < 0.05, reason: 'write_operation' };
  }

  // Default sampling rate
  return { sampled: Math.random() < 0.01, reason: 'default' };
}
```

---

## Dashboards

### Essential Dashboards

#### 1. System Overview Dashboard

**Purpose**: High-level view of platform health

**Panels**:
- Request rate (per worker)
- Error rate (per worker)
- P95 latency (per worker)
- Active sessions
- Worker CPU usage
- Worker memory usage
- Database query latency
- Cache hit rate

**PromQL Queries**:
```promql
# Request Rate
sum(rate(http_requests_total{environment="production"}[5m])) by (worker)

# Error Rate
sum(rate(http_requests_total{status=~"5..",environment="production"}[5m])) by (worker) /
sum(rate(http_requests_total{environment="production"}[5m])) by (worker)

# P95 Latency
histogram_quantile(0.95,
  sum(rate(http_request_duration_seconds_bucket{environment="production"}[5m])) by (worker, le)
)
```

#### 2. Worker Performance Dashboard

**Purpose**: Per-worker performance analysis

**Panels**:
- Request volume
- Response time percentiles (p50, p95, p99)
- CPU usage percentage
- Memory usage percentage
- Wall time percentage
- Error rate by type
- Cold start rate

#### 3. Database Performance Dashboard

**Purpose**: D1 and KV performance

**Panels**:
- Query rate (by database, operation)
- Query latency percentiles
- Connection errors
- Result set sizes
- KV read/write rates
- KV cache hit rate
- KV latency percentiles

#### 4. Business Metrics Dashboard

**Purpose**: Product and business KPIs

**Panels**:
- Active sessions (by product)
- User registrations (daily, weekly)
- Training jobs completed
- Asset generations (by type)
- Bazaar transactions
- Memory consolidation operations
- Agent inference count

#### 5. Cost Monitoring Dashboard

**Purpose**: Real-time cost tracking

**Panels**:
- Worker invocation count (with cost projection)
- D1 query count (with cost projection)
- KV read/write count (with cost projection)
- R2 storage and egress (with cost projection)
- Cost per user
- Cost per request

---

## Alerting Strategy

### Alert Severity Levels

| Severity | Response Time | Notification Channels | Use Cases |
|----------|---------------|----------------------|-----------|
| **P0 - Critical** | Immediate | PagerDuty, Slack, Phone | Service down, data loss |
| **P1 - High** | 15 minutes | PagerDuty, Slack | High error rate, degraded performance |
| **P2 - Medium** | 1 hour | Slack | Elevated latency, cache misses |
| **P3 - Low** | Next business day | Slack, Email | Cost anomalies, capacity planning |

### Critical Alerts

```yaml
# P0: Service Down
- alert: ServiceDown
  expr: up{job=~"worker-.*"} == 0
  for: 1m
  labels:
    severity: critical
  annotations:
    summary: "Worker {{ $labels.worker }} is down"
    runbook: "https://docs.superinstance.ai/runbooks/worker-down"

# P0: High Error Rate
- alert: HighErrorRate
  expr: |
    sum(rate(http_requests_total{status=~"5.."}[5m])) by (worker) /
    sum(rate(http_requests_total[5m])) by (worker) > 0.05
  for: 2m
  labels:
    severity: critical
  annotations:
    summary: "Error rate > 5% for {{ $labels.worker }}"
    runbook: "https://docs.superinstance.ai/runbooks/high-error-rate"

# P0: High Latency
- alert: HighLatency
  expr: |
    histogram_quantile(0.95,
      sum(rate(http_request_duration_seconds_bucket[5m])) by (worker, le)
    ) > 0.5
  for: 5m
  labels:
    severity: critical
  annotations:
    summary: "P95 latency > 500ms for {{ $labels.worker }}"
    runbook: "https://docs.superinstance.ai/runbooks/high-latency"
```

### Warning Alerts

```yaml
# P1: Elevated Error Rate
- alert: ElevatedErrorRate
  expr: |
    sum(rate(http_requests_total{status=~"5.."}[5m])) by (worker) /
    sum(rate(http_requests_total[5m])) by (worker) > 0.01
  for: 10m
  labels:
    severity: warning
  annotations:
    summary: "Error rate > 1% for {{ $labels.worker }}"

# P1: Elevated Latency
- alert: ElevatedLatency
  expr: |
    histogram_quantile(0.95,
      sum(rate(http_request_duration_seconds_bucket[5m])) by (worker, le)
    ) > 0.2
  for: 10m
  labels:
    severity: warning
  annotations:
    summary: "P95 latency > 200ms for {{ $labels.worker }}"

# P2: Low Cache Hit Rate
- alert: LowCacheHitRate
  expr: |
    sum(rate(kv_cache_hits_total[5m])) /
    (sum(rate(kv_cache_hits_total[5m])) + sum(rate(kv_cache_misses_total[5m]))) < 0.6
  for: 15m
  labels:
    severity: warning
  annotations:
    summary: "Cache hit rate < 60%"
```

---

## SLO/SLI Definitions

### Service Level Objectives

| Service | SLO | SLI | Measurement |
|---------|-----|-----|-------------|
| **API Gateway** | 99.95% availability | Successful requests / Total requests | Uptime monitoring |
| **All Workers** | 99.9% availability | Successful requests / Total requests | Request metrics |
| **API Gateway** | P95 < 100ms | 95th percentile latency | Histogram |
| **Session Worker** | P95 < 50ms | 95th percentile latency | Histogram |
| **Critical Operations** | 99.99% success | Non-5xx responses | Request metrics |

### SLO Dashboards

```promql
# Error Budget Calculation
1 - (
  sum(rate(http_requests_total{status=~"5.."}[30d])) /
  sum(rate(http_requests_total[30d]))
)

# SLO Status (30 day rolling)
(
  sum(rate(http_requests_total{status!~"5.."}[30d])) /
  sum(rate(http_requests_total[30d]))
) > 0.999

# Time to SLO breach
# Predict when error budget will be exhausted at current rate
```

---

## Synthetic Monitoring

### Uptime Checks

```yaml
# Checkly configuration for synthetic checks
checks:
  # API Gateway Health
  - name: API Gateway Health
    frequency: 1m
    locations: [us-east-1, us-west-2, eu-west-1]
    request:
      method: GET
      url: https://api.superinstance.ai/health
    assertions:
      - statusCode: 200
      - jsonResponsePath: "$.status" equals: "ok"

  # Session Worker Health
  - name: Session Worker Health
    frequency: 1m
    locations: [us-east-1, us-west-2]
    request:
      method: GET
      url: https://session.superinstance.ai/health
    assertions:
      - statusCode: 200
      - responseTime: { lessThan: 200 }

  # Critical API Endpoints
  - name: Create Session API
    frequency: 5m
    locations: [us-east-1]
    request:
      method: POST
      url: https://api.superinstance.ai/v1/sessions
      headers:
        Authorization: "Bearer ${TEST_API_KEY}"
      body: '{"user_id":"test-user"}'
    assertions:
      - statusCode: 201
      - jsonResponsePath: "$.session_id" matches: "^sess_"
```

---

## Implementation Roadmap

### Phase 1: Foundation (Q1 2026)

- [ ] Instrument all workers with OpenTelemetry
- [ ] Deploy Grafana Cloud
- [ ] Create essential dashboards
- [ ] Configure critical alerts

### Phase 2: Enhancement (Q2 2026)

- [ ] Deploy Loki for log aggregation
- [ ] Implement Tempo for distributed tracing
- [ ] Create SLO dashboards
- [ ] Deploy synthetic monitoring

### Phase 3: Optimization (Q3 2026)

- [ ] Implement intelligent sampling
- [ ] Create custom metrics exporters
- [ ] Optimize retention policies
- [ ] Implement cost-based alerting

---

## Related Documentation

- [Infrastructure 2026 Roadmap](./INFRASTRUCTURE_2026_ROADMAP.md)
- [Deployment Strategy](./DEPLOYMENT_STRATEGY.md)
- [Metrics Reference](../ops/metrics.md)
- [Disaster Recovery 2026](./DISASTER_RECOVERY_2026.md)

---

## References

- [OpenTelemetry Documentation](https://opentelemetry.io/docs/)
- [Grafana Cloud](https://grafana.com/products/cloud/)
- [Prometheus Best Practices](https://prometheus.io/docs/practices/)
- [Practical Guide to OpenTelemetry and Prometheus](https://grafana.com/blog/a-practical-guide-to-data-collection-with-opentelemetry-and-prometheus/)
- [OpenTelemetry Best Practices](https://betterstack.com/community/guides/observability/opentelemetry-best-practices/)

---

## Change History

| Version | Date | Changes | Author |
|---------|------|---------|--------|
| 1.0 | 2026-01-11 | Initial monitoring stack definition | Infrastructure Team |
