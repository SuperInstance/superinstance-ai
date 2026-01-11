# SuperInstance.AI API Gateway

Single entry point for all SuperInstance.AI backend services.

## Overview

The API Gateway handles routing, authentication, rate limiting, CORS, logging, and metrics for all backend worker services.

## Architecture

```
                    ┌─────────────────┐
                    │  Client Request │
                    └────────┬────────┘
                             │
                             ▼
                    ┌─────────────────┐
                    │   API Gateway   │
                    │  (this worker)  │
                    └────────┬────────┘
                             │
         ┌───────────────────┼───────────────────┐
         │                   │                   │
         ▼                   ▼                   ▼
  ┌─────────────┐    ┌─────────────┐    ┌─────────────┐
  │   Session   │    │   Memory    │    │  Escalation │
  │   Worker    │    │   Worker    │    │   Worker    │
  └─────────────┘    └─────────────┘    └─────────────┘
```

## Routes

All requests are routed to appropriate worker services:

| Route Pattern | Worker Service | Timeout |
|---------------|---------------|---------|
| `/api/session/*` | Session Worker | 30s |
| `/api/memory/*` | Memory Worker | 30s |
| `/api/route/*` | Escalation Worker | 15s |
| `/api/training/*` | Training Collector | 60s |
| `/api/godot/*` | Godot Integration | 30s |
| `/api/assets/3d/*` | Asset 3D Worker | 120s |
| `/api/assets/audio/*` | Asset Audio Worker | 120s |
| `/api/assets/2d/*` | Asset 2D Worker | 120s |
| `/api/bazaar/*` | Bazaar Worker | 30s |
| `/api/gamification/*` | Gamification Worker | 20s |
| `/api/godot-gen/*` | Godot Project Generator | 60s |
| `/api/mcp/*` | MCP Server Worker | 30s |

## Features

### Authentication

- JWT-based authentication (HS256)
- Role-based access control (user, admin, service)
- Service-to-service authentication via shared secrets
- Public endpoints for health checks and metrics

### Rate Limiting

- Per-user rate limiting (100 req/min default)
- Per-endpoint customization
- Configurable time windows
- KV-based distributed counting
- Automatic rate limit headers

### CORS

- Configurable allowed origins
- Preflight request handling
- Credentials support
- Per-endpoint CORS configuration

### Logging

- Request ID correlation
- Structured JSON logging
- Duration tracking
- Error logging with stack traces

### Metrics

- Prometheus-compatible metrics
- Request counters
- Duration histograms
- Error tracking
- Worker health monitoring

## Health Checks

### `/health`
Quick health check (gateway only).

### `/health?full=true`
Full health check of all worker services.

### `/health/ready`
Readiness check for orchestration.

### `/health/live`
Liveness check for Kubernetes.

## Metrics

### `/metrics`
Prometheus-format metrics endpoint.

Available metrics:
- `http_requests_total` - Total HTTP requests
- `http_request_duration_ms` - Request duration histogram
- `http_requests_active` - Active request gauge
- `rate_limit_hits_total` - Rate limit violations
- `auth_failures_total` - Authentication failures
- `worker_health` - Worker health status
- `errors_total` - Error counter

## Development

### Installation

```bash
pnpm install
```

### Local Development

```bash
pnpm dev
```

### Deployment

```bash
# Staging
pnpm deploy --env staging

# Production
pnpm deploy --env production
```

### Tail Logs

```bash
pnpm tail
```

## Configuration

### Environment Variables

Set in `wrangler.toml` or via secrets:

| Variable | Description | Example |
|----------|-------------|---------|
| `JWT_SECRET` | JWT signing secret | `your-secret-key` |
| `DEFAULT_RATE_LIMIT` | Default rate limit | `100` |
| `RATE_LIMIT_WINDOW` | Rate limit window (seconds) | `60` |

### Worker URLs

Set via secrets (use `wrangler secret put <NAME>`):

| Variable | Worker Service |
|----------|---------------|
| `WORKER_SESSION_URL` | Session Worker |
| `WORKER_MEMORY_URL` | Memory Worker |
| `WORKER_ESCALATION_URL` | Escalation Worker |
| `WORKER_TRAINING_URL` | Training Collector |
| `WORKER_GODOT_URL` | Godot Integration |
| `WORKER_ASSET_3D_URL` | Asset 3D Worker |
| `WORKER_ASSET_AUDIO_URL` | Asset Audio Worker |
| `WORKER_ASSET_2D_URL` | Asset 2D Worker |
| `WORKER_BAZAAR_URL` | Bazaar Worker |
| `WORKER_GAMIFICATION_URL` | Gamification Worker |
| `WORKER_GODOT_GEN_URL` | Godot Project Generator |
| `WORKER_MCP_URL` | MCP Server Worker |

### Setting Secrets

```bash
wrangler secret put JWT_SECRET
wrangler secret put WORKER_SESSION_URL
```

## Usage Examples

### Authenticated Request

```bash
curl -X GET https://api.superinstance.ai/api/session/abc123 \
  -H "Authorization: Bearer <your-jwt-token>"
```

### Health Check

```bash
curl https://api.superinstance.ai/health
```

### Metrics

```bash
curl https://api.superinstance.ai/metrics
```

### Rate Limit Response

When rate limited, you'll receive:

```json
{
  "error": "Rate Limit Exceeded",
  "message": "Too many requests. Try again in 30 seconds.",
  "retryAfter": 30
}
```

With headers:
```
X-RateLimit-Limit: 100
X-RateLimit-Remaining: 0
X-RateLimit-Reset: 1704067200
Retry-After: 30
```

## Testing

```bash
pnpm test
```

## Monitoring

### Cloudflare Analytics

View request metrics in Cloudflare dashboard:
- Request count
- Error rate
- Response time
- Data transfer

### Prometheus Metrics

Scrape `/metrics` endpoint for Prometheus monitoring.

### Logging

Logs are available via:
```bash
pnpm tail
```

## Architecture Decisions

1. **Single Entry Point** - Simplifies client configuration and enables centralized auth/rate limiting
2. **JWT Authentication** - Stateless auth compatible with serverless architecture
3. **KV Rate Limiting** - Distributed rate limiting across edge locations
4. **Prometheus Metrics** - Industry-standard observability format
5. **CORS by Default** - Web-first architecture with proper CORS handling

## Security

- JWT tokens expire after 24 hours
- Rate limiting prevents abuse
- CORS restricts allowed origins
- Service-to-service auth with shared secrets
- Request logging for audit trails

## Performance

- Edge deployment via Cloudflare Workers
- Sub-millisecond cold starts
- Automatic caching via CDN
- Timeout protection (15-120s per service)
- Request/response compression

## Troubleshooting

### 502 Bad Gateway

Worker service is down or misconfigured. Check worker URLs and service health.

### 504 Gateway Timeout

Worker service took too long to respond. Check timeout configuration.

### 429 Rate Limit

Too many requests. Wait and retry, or increase rate limit for your account.

### 401 Unauthorized

Missing or invalid JWT token. Ensure Authorization header is present and valid.

## Contributing

1. Create feature branch
2. Make changes
3. Test locally
4. Deploy to staging
5. Create PR

## License

MIT

## Support

For issues or questions:
- GitHub Issues: https://github.com/SuperInstance/superinstance-backend
- Discord: https://discord.gg/superinstance
