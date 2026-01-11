# Metrics Reference

## Overview

This document provides a comprehensive reference for all metrics collected by the SuperInstance.AI monitoring system.

## Metric Types

### Request Metrics

| Metric | Type | Description | Labels |
|--------|------|-------------|--------|
| `worker_requests_total` | Counter | Total number of requests | worker, route, status |
| `worker_request_duration_seconds` | Histogram | Request duration in seconds | worker, route |
| `worker_request_size_bytes` | Histogram | Request size in bytes | worker |
| `worker_response_size_bytes` | Histogram | Response size in bytes | worker |

### Error Metrics

| Metric | Type | Description | Labels |
|--------|------|-------------|--------|
| `worker_errors_total` | Counter | Total number of errors | worker, error_type |
| `worker_exceptions_total` | Counter | Total number of exceptions | worker, exception_type |
| `worker_5xx_errors_total` | Counter | Total number of 5xx errors | worker, status |
| `worker_4xx_errors_total` | Counter | Total number of 4xx errors | worker, status |

### Worker Resource Metrics

| Metric | Type | Description | Labels |
|--------|------|-------------|--------|
| `worker_cpu_seconds_total` | Counter | Total CPU time used | worker |
| `worker_memory_bytes` | Gauge | Current memory usage | worker |
| `worker_memory_limit_bytes` | Gauge | Memory limit | worker |
| `worker_wall_time_seconds` | Counter | Total wall time | worker |

### Database Metrics

#### D1 Metrics

| Metric | Type | Description | Labels |
|--------|------|-------------|--------|
| `d1_queries_total` | Counter | Total number of queries | database, operation |
| `d1_query_duration_seconds` | Histogram | Query duration | database, operation |
| `d1_connection_errors_total` | Counter | Connection errors | database |
| `d1_result_rows_total` | Histogram | Number of rows returned | database |

#### KV Metrics

| Metric | Type | Description | Labels |
|--------|------|-------------|--------|
| `kv_reads_total` | Counter | Total KV reads | namespace |
| `kv_writes_total` | Counter | Total KV writes | namespace |
| `kv_deletes_total` | Counter | Total KV deletes | namespace |
| `kv_cache_hits_total` | Counter | Cache hits | namespace |
| `kv_cache_misses_total` | Counter | Cache misses | namespace |
| `kv_read_duration_seconds` | Histogram | KV read duration | namespace |

#### R2 Metrics

| Metric | Type | Description | Labels |
|--------|------|-------------|--------|
| `r2_uploads_total` | Counter | Total uploads | bucket |
| `r2_downloads_total` | Counter | Total downloads | bucket |
| `r2_deletes_total` | Counter | Total deletes | bucket |
| `r2_upload_bytes_total` | Counter | Total bytes uploaded | bucket |
| `r2_download_bytes_total` | Counter | Total bytes downloaded | bucket |
| `r2_upload_duration_seconds` | Histogram | Upload duration | bucket |
| `r2_download_duration_seconds` | Histogram | Download duration | bucket |

### Business Metrics

| Metric | Type | Description | Labels |
|--------|------|-------------|--------|
| `active_sessions_total` | Gauge | Current active sessions | product |
| `agent_training_jobs_total` | Counter | Total training jobs | status |
| `asset_generations_total` | Counter | Total asset generations | type, status |
| `bazaar_transactions_total` | Counter | Bazaar transactions | type |
| `memory_consolidations_total` | Counter | Memory consolidations | tier |
| `user_registrations_total` | Counter | User registrations | product |

### Cost Metrics

| Metric | Type | Description | Labels |
|--------|------|-------------|--------|
| `worker_cost_usd` | Gauge | Cost per worker | worker |
| `total_cost_usd` | Gauge | Total cost | environment |
| `cost_per_user_usd` | Gauge | Cost per user | product |
| `requests_per_dollar` | Gauge | Efficiency metric | environment |

## Metric Calculations

### Error Rate

```promql
sum(rate(worker_errors_total[5m])) / sum(rate(worker_requests_total[5m])) * 100
```

### P50, P95, P99 Latency

```promql
# P50
histogram_quantile(0.50, rate(worker_request_duration_seconds_bucket[5m]))

# P95
histogram_quantile(0.95, rate(worker_request_duration_seconds_bucket[5m]))

# P99
histogram_quantile(0.99, rate(worker_request_duration_seconds_bucket[5m]))
```

### Cache Hit Rate

```promql
sum(rate(kv_cache_hits_total[5m])) / (sum(rate(kv_cache_hits_total[5m])) + sum(rate(kv_cache_misses_total[5m]))) * 100
```

### Memory Usage Percentage

```promql
worker_memory_bytes / worker_memory_limit_bytes * 100
```

## Grafana Dashboards

### System Overview Dashboard

**Panel**: Request Rate
```promql
sum(rate(worker_requests_total[5m])) by (service)
```

**Panel**: Error Rate
```promql
sum(rate(worker_errors_total[5m])) by (service) / sum(rate(worker_requests_total[5m])) by (service) * 100
```

**Panel**: P95 Latency
```promql
histogram_quantile(0.95, rate(worker_request_duration_seconds_bucket[5m])) by (service)
```

### Worker Performance Dashboard

**Panel**: CPU Usage by Worker
```promql
rate(worker_cpu_seconds_total[1m]) by (worker)
```

**Panel**: Memory Usage by Worker
```promql
worker_memory_bytes by (worker)
```

**Panel**: Request Count (1h)
```promql
sum(increase(worker_requests_total[1h])) by (worker)
```

### Database Performance Dashboard

**Panel**: D1 Query Latency
```promql
histogram_quantile(0.95, rate(d1_query_duration_seconds_bucket[5m])) by (database)
```

**Panel**: KV Cache Hit Rate
```promql
sum(rate(kv_cache_hits_total[5m])) by (namespace) / (sum(rate(kv_cache_hits_total[5m])) by (namespace) + sum(rate(kv_cache_misses_total[5m])) by (namespace)) * 100
```

## Alert Rules

### Critical Alerts

**High Error Rate**
```promql
sum(rate(worker_errors_total[5m])) / sum(rate(worker_requests_total[5m])) > 0.05
```

**High Latency**
```promql
histogram_quantile(0.95, rate(worker_request_duration_seconds_bucket[5m])) > 0.5
```

**Service Down**
```promql
up{job=~".*worker.*"} == 0
```

**Database Connection Failures**
```promql
rate(d1_connection_errors_total[1m]) > 10
```

### Warning Alerts

**Elevated Error Rate**
```promql
sum(rate(worker_errors_total[5m])) / sum(rate(worker_requests_total[5m])) > 0.01
```

**Elevated Latency**
```promql
histogram_quantile(0.95, rate(worker_request_duration_seconds_bucket[5m])) > 0.2
```

**High Memory Usage**
```promql
worker_memory_bytes / worker_memory_limit_bytes > 0.8
```

**Low Cache Hit Rate**
```promql
sum(rate(kv_cache_hits_total[5m])) / (sum(rate(kv_cache_hits_total[5m])) + sum(rate(kv_cache_misses_total[5m]))) < 0.6
```

## Service Level Objectives (SLOs)

### Availability

| Service | Target | Measurement |
|---------|--------|-------------|
| All Services | 99.9% | Uptime monitoring |
| API Gateway | 99.95% | Request success rate |
| Critical Services | 99.99% | During business hours |

### Latency

| Service | P50 | P95 | P99 |
|---------|-----|-----|-----|
| Gateway | 50ms | 150ms | 300ms |
| Session | 30ms | 100ms | 200ms |
| Memory | 50ms | 200ms | 500ms |
| Escalation | 30ms | 100ms | 200ms |

### Error Rate

| Service | Target |
|---------|--------|
| All Services | < 1% |
| Critical Operations | < 0.1% |

## Custom Metrics

### Adding Custom Metrics

In a worker, export custom metrics:

```typescript
import { Counter } from 'prom-client';

// Create a counter
const customCounter = new Counter({
  name: 'custom_metric_total',
  help: 'Description of custom metric',
  labelNames: ['label1', 'label2'],
});

// Increment the counter
customCounter.inc({ label1: 'value1', label2: 'value2' });
```

### Exposing Metrics

Workers expose metrics at the `/metrics` endpoint:

```typescript
export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);

    if (url.pathname === '/metrics') {
      return Response.json(getMetrics());
    }

    // ... rest of handler
  },
};
```

## Metric Retention

| Metric Type | Retention |
|-------------|-----------|
| Request metrics | 90 days |
| Error metrics | 1 year |
| Resource metrics | 90 days |
| Business metrics | 1 year |
| Cost metrics | 1 year |

## Query Examples

### Find Slow Endpoints

```promql
topk(10, histogram_quantile(0.95, rate(worker_request_duration_seconds_bucket[5m])) by (route))
```

### Find Error Spikes

```promql
rate(worker_errors_total[5m]) > 0.1
```

### Compare Today vs Yesterday

```promql
# Today
sum(rate(worker_requests_total[1h] offset 0h))

# Yesterday (same time)
sum(rate(worker_requests_total[1h] offset 24h))
```

### User Growth

```promql
increase(user_registrations_total[7d])
```

## Related Documentation

- [Monitoring Setup](../scripts/ops/monitoring/)
- [Dashboards](../scripts/ops/monitoring/dashboards.json)
- [Alerts](../scripts/ops/monitoring/alerts.json)

---

Last updated: 2024-01-11
