# SuperInstance.AI Worker Monitoring

Comprehensive performance monitoring, distributed tracing, and observability for all Cloudflare Workers in the SuperInstance.AI backend.

## Overview

The monitoring system provides:

1. **Distributed Tracing** - W3C trace context for request tracing across workers
2. **Request Timing** - p50, p90, p95, p99 percentiles for all endpoints
3. **Memory Usage Tracking** - Memory monitoring and alerting
4. **KV/D1 Operation Timing** - Database and cache operation metrics
5. **Custom Business Metrics** - Domain-specific metrics for each worker
6. **Error Rate Tracking** - Error categorization and alerting
7. **Health Check Endpoints** - Standardized health status across workers
8. **Performance Budgets** - Configurable alert thresholds
9. **Prometheus Export** - Metrics in Prometheus format
10. **Grafana Dashboards** - Pre-built visualization panels

## Architecture

```
┌─────────────────────────────────────────────────────────────────┐
│                    SuperInstance.AI Monitoring                  │
├─────────────────────────────────────────────────────────────────┤
│                                                                   │
│  ┌─────────────────┐    ┌─────────────────────────────────┐   │
│  │  Shared         │    │      Worker-Specific             │   │
│  │  Monitoring     │───▶│      Monitoring Modules         │   │
│  │  Library        │    │                                 │   │
│  │                 │    │  ┌─────────┐  ┌────────────┐   │   │
│  │ - Tracing       │    │  │ Gateway │  │   Session   │   │   │
│  │ - Metrics       │    │  │         │  │            │   │   │
│  │ - Percentiles   │    │  ├─────────┤  ├────────────┤   │   │
│  │ - Alerts        │    │  │Escalation│  │   Memory    │   │   │
│  │ - Prometheus    │    │  │         │  │            │   │   │
│  └─────────────────┘    │  ├─────────┤  ├────────────┤   │   │
│                         │  │Training  │  │    Godot   │   │   │
│                         │  │Collector │  │            │   │   │
│                         │  ├─────────┤  ├────────────┤   │   │
│                         │  │Audio     │  │Gamification│   │   │
│                         │  │         │  │            │   │   │
│                         │  ├─────────┤  ├────────────┤   │   │
│                         │  │Bazaar   │  │  MCP       │   │   │
│                         │  └─────────┘  └────────────┘   │   │
│                         └─────────────────────────────────┘   │
│                              │                                  │
│                              ▼                                  │
│                         ┌─────────┐                             │
│                         │ Metrics │                             │
│                         │ Endpoint│                             │
│                         └────┬────┘                             │
│                              │                                  │
│                              ▼                                  │
│              ┌───────────────────────────────┐                  │
│              │      Prometheus              │                  │
│              │   (Scraping /metrics)         │                  │
│              └───────────────┬───────────────┘                  │
│                              │                                  │
│                              ▼                                  │
│              ┌───────────────────────────────┐                  │
│              │       Grafana                │                  │
│              │   (Dashboards & Alerts)      │                  │
│              └───────────────────────────────┘                  │
└─────────────────────────────────────────────────────────────────┘
```

## Quick Start

### 1. Import the Monitoring Library

```typescript
import {
  getMonitoring,
  type MonitoringManager,
  type MonitoringConfig,
} from '@superinstance/monitoring';
```

### 2. Initialize for Your Worker

```typescript
const config: MonitoringConfig = {
  serviceName: 'my-worker',
  environment: 'production',
  enabled: true,
  sampleRate: 0.1, // Sample 10% of requests
  budgets: [
    {
      name: 'api_latency',
      budget: {
        maxLatency: 1000,
        maxErrorRate: 0.01,
        maxMemoryUsage: 80,
        maxCpuTime: 5000,
      },
      cooldown: 60000,
      handler: async (alert) => {
        console.warn(`Alert: ${alert.name}: ${alert.message}`);
      },
    },
  ],
};

const monitoring = getMonitoring(config);
```

### 3. Wrap Your Request Handler

```typescript
export default {
  async fetch(request: Request, env: Env, ctx: ExecutionContext): Promise<Response> {
    const startTime = Date.now();
    const requestId = crypto.randomUUID();

    try {
      monitoring.recordRequest(request.method, new URL(request.url).pathname, 0);

      // Your handler logic here
      const response = await handleRequest(request, env, ctx);

      const duration = Date.now() - startTime;
      monitoring.completeRequest(requestId, duration, request.method, path, response.status);

      return response;
    } catch (error) {
      if (error instanceof Error) {
        monitoring.getStore().recordError(error, {
          type: error.name,
          endpoint: new URL(request.url).pathname,
        });
      }
      throw error;
    }
  },
};
```

### 4. Add Metrics Endpoint

```typescript
router.get('/metrics', () => {
  const prometheusText = monitoring.getPrometheusMetrics();
  return new Response(prometheusText, {
    headers: { 'Content-Type': 'text/plain; version=0.0.4' },
  });
});
```

### 5. Add Health Check Endpoint

```typescript
router.get('/health', async () => {
  const health = await monitoring.performHealthCheck({
    database: async () => {
      try {
        await env.DB.prepare('SELECT 1').first();
        return { status: 'pass' };
      } catch {
        return { status: 'fail', message: 'Database unreachable' };
      }
    },
  });

  const statusCode = health.status === 'healthy' ? 200 :
                    health.status === 'degraded' ? 200 : 503;

  return Response.json(health, { status: statusCode });
});
```

## Workers with Monitoring

| Worker | Monitoring File | Status |
|--------|----------------|--------|
| Gateway | `/gateway/src/monitoring-v2.ts` | ✅ Implemented |
| Session | `/session/src/monitoring.ts` | ✅ Implemented |
| Memory | `/memory/src/monitoring.ts` | ✅ Implemented |
| Escalation | `/escalation/src/monitoring.ts` | ✅ Implemented |
| Training Collector | `/training-collector/src/monitoring.ts` | ✅ Implemented |
| Godot Integration | `/godot-integration/src/monitoring.ts` | ✅ Implemented |
| Gamification | `/gamification/src/monitoring.ts` | ✅ Implemented |
| Asset Audio | `/asset-audio/src/monitoring.ts` | ✅ Implemented |
| Bazaar Marketplace | `/bazaar-marketplace/src/monitoring.ts` | ✅ Implemented |

## Metrics Collected

### HTTP Metrics

- `http_requests_total` - Total HTTP requests by method, path, status
- `http_request_duration_ms` - Request duration with percentiles
- `http_requests_active` - Current active requests
- `http_errors_total` - Total errors by status class

### Database Metrics

- `db_query_duration_ms` - D1 query timing by table
- `db_execute_duration_ms` - D1 execute timing
- `db_batch_duration_ms` - Batch operation timing

### Cache Metrics (KV)

- `kv_get_duration_ms` - KV get timing
- `kv_put_duration_ms` - KV put timing
- `kv_delete_duration_ms` - KV delete timing
- `cache_hits_total` - Cache hits
- `cache_misses_total` - Cache misses

### Worker-Specific Metrics

#### Session Worker

- `session_created_total` - Sessions created
- `websocket_connections_total` - WebSocket connections
- `session_retrieved_total` - Session retrievals by cache hit/miss

#### Escalation Worker

- `escalation_decisions_total` - Decisions by tier (BOT/BRAIN/HUMAN)
- `escalation_triggered_total` - Escalations by tier transition
- `escalation_cache_hits_total` - Decision cache hits

#### Memory Worker

- `memory_stored_total` - Memories stored by tier
- `memory_consolidation_duration` - Consolidation timing
- `vectorize_query_duration` - Vector search timing

#### Training Collector

- `training_decisions_collected_total` - Decisions collected
- `training_exports_total` - Data exports by format
- `training_quality_score` - Overall data quality

#### Godot Integration

- `godot_websocket_connections_total` - WebSocket connections
- `godot_rpc_call_duration` - RPC call timing
- `godot_scene_load_duration` - Scene load timing

#### Gamification

- `gamification_xp_awarded_total` - XP awarded
- `gamification_level_ups_total` - Level ups
- `gamification_streak_days` - Current streaks

#### Asset Audio

- `audio_tts_requests_total` - TTS requests by provider
- `audio_stt_requests_total` - STT requests by provider
- `audio_lipsync_requests_total` - Lip sync requests

#### Bazaar Marketplace

- `marketplace_listings_published_total` - Listings published
- `marketplace_purchases_total` - Purchases completed
- `marketplace_ratings_total` - Ratings submitted

## Alert Thresholds

### Recommended Thresholds

| Metric | Warning | Critical | Cooldown |
|--------|---------|----------|----------|
| Request Latency (p95) | > 1s | > 5s | 10min |
| Error Rate | > 1% | > 5% | 5min |
| Memory Usage | > 80% | > 95% | 10min |
| KV Get Latency | > 100ms | > 500ms | 10min |
| D1 Query Latency | > 500ms | > 1s | 10min |
| Cache Hit Rate | < 70% | < 50% | 15min |
| Worker Down | - | 2min | - |

### Worker-Specific Thresholds

#### Escalation Worker

- BOT Tier Latency: 50ms (warning)
- BRAIN Tier Latency: 2s (warning)
- HUMAN Tier Latency: 5s (warning)

#### Audio Worker

- TTS Latency: 5s (warning)
- STT Latency: 10s (warning)
- TTS Failure Rate: 10% (critical)

#### Session Worker

- Session Creation: 500ms (warning)
- WebSocket Latency: 50ms (warning)

## Dashboard Configuration

### Grafana Dashboard

Located at: `/backend/workers/shared/monitoring/dashboards/grafana.json`

Panels include:
- Request rate (RPS)
- Request latency (p50, p95, p99)
- Error rate by worker
- Active requests
- Memory usage
- KV operation latency
- D1 query latency
- Cache hit rate
- Worker-specific metrics

### Prometheus Configuration

Located at: `/backend/workers/shared/monitoring/dashboards/prometheus.yml`

Scrape configs for all workers at 15-second intervals.

### Alert Rules

Located at: `/backend/workers/shared/monitoring/dashboards/alerts.yml`

Pre-configured alerts for:
- High error rates
- High latency
- Worker down
- High memory usage
- Slow database queries
- Slow cache operations
- Worker-specific issues

## Distributed Tracing

### W3C Trace Context

All requests include trace context headers:

```
traceparent: 00-TRACEID-SPANID-FLAGS
baggage: key1=value1,key2=value2
```

### Traced Requests

- HTTP requests across workers
- KV/D1 operations
- External API calls
- Background jobs

### Reading Trace Headers

```typescript
import { extractTraceContext, createTraceHeaders };

// Incoming request
const traceContext = extractTraceContext(request.headers);

// Outgoing request
const headers = createTraceHeaders(traceContext);
fetch(url, { headers });
```

## Performance Budgets

### Defining Budgets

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
    cooldown: 60000,        // 1 minute between alerts
    handler: async (alert) => {
      // Send to PagerDuty, Slack, etc.
      await sendAlert(alert);
    },
  },
];
```

## Health Check Format

All workers return standardized health checks:

```json
{
  "status": "healthy",
  "timestamp": 1699876543210,
  "uptime": 86400000,
  "checks": {
    "database": { "status": "pass" },
    "cache": { "status": "pass" },
    "external_api": { "status": "pass" }
  },
  "metrics": {
    "requestCount": 1000,
    "errorRate": 0.001,
    "avgLatency": 50
  }
}
```

Status values: `healthy`, `degraded`, `unhealthy`

## File Structure

```
backend/workers/
├── shared/monitoring/
│   ├── src/
│   │   └── index.ts              # Core monitoring library
│   ├── package.json
│   ├── tsconfig.json
│   └── dashboards/
│       ├── grafana.json          # Grafana dashboard
│       ├── prometheus.yml        # Prometheus config
│       └── alerts.yml            # Alert rules
├── gateway/src/
│   └── monitoring-v2.ts          # Gateway monitoring
├── session/src/
│   └── monitoring.ts             # Session monitoring
├── escalation/src/
│   └── monitoring.ts             # Escalation monitoring
├── memory/src/
│   └── monitoring.ts             # Memory monitoring
├── training-collector/src/
│   └── monitoring.ts             # Training monitoring
├── godot-integration/src/
│   └── monitoring.ts             # Godot monitoring
├── gamification/
│   └── monitoring.ts             # Gamification monitoring
├── asset-audio/
│   └── monitoring.ts             # Audio monitoring
└── bazaar-marketplace/
    └── monitoring.ts             # Marketplace monitoring
```

## Usage Examples

### Tracking Custom Metrics

```typescript
// Counter (always increments)
monitoring.getStore().incrementCounter('custom_events_total', 1, {
  event_type: 'user_action',
});

// Gauge (can go up or down)
monitoring.getStore().setGauge('queue_size', 42);

// Timing (with percentiles)
monitoring.getStore().recordTiming('custom_operation_duration', 123, {
  operation_type: 'process',
});
```

### Wrapping External Calls

```typescript
const result = await monitoring.withTiming(
  'external_api_call',
  async () => {
    return await fetch('https://api.example.com');
  },
  { api: 'example' },
  (error) => {
    console.error('API call failed:', error);
  }
);
```

### Wrapping Database Operations

```typescript
import { createMonitoredD1 } from '@superinstance/monitoring';

const monitoredDB = createMonitoredD1(env.DB, monitoring, 'my_table');

// All queries are now timed automatically
const result = await monitoredDB
  .prepare('SELECT * FROM my_table WHERE id = ?')
  .bind(id)
  .first();
```

## Deployment

1. Build the shared monitoring library:
   ```bash
   cd backend/workers/shared/monitoring
   pnpm install
   pnpm build
   ```

2. Update worker wrangler.toml to include monitoring:
   ```toml
   [build]
   command = "pnpm build"

   [[build.upload.rules]]
   type = "ESModule"
   globs = ["**/*.ts"]
   ```

3. Deploy with metrics endpoint enabled

## License

MIT

---

SuperInstance.AI - Building the Minecraft of generative agent-based open worlds.
