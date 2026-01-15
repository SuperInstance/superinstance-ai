# SuperInstance.AI API Gateway

Production-ready API Gateway for the SuperInstance.AI platform, providing unified entry point, service discovery, load balancing, API versioning, and enterprise-grade features.

## Features

- **Unified Entry Point** - Single domain for all backend services
- **Service Discovery** - Dynamic worker URL resolution with health checks
- **Load Balancing** - Request distribution with priority queuing
- **API Versioning** - Support for v1 and v2 APIs
- **Circuit Breaker** - Automatic service isolation on failures
- **Rate Limiting** - Per-user and per-endpoint throttling
- **Caching** - HTTP caching with edge CDN support
- **Authentication** - JWT-based auth with role-based access
- **Monitoring** - Comprehensive metrics and logging
- **Request Validation** - Size limits and content type checking

## Quick Start

```bash
# Install dependencies
npm install

# Set up secrets
./scripts/setup-secrets.sh development

# Deploy to development
npm run dev

# Deploy to production
./scripts/deploy.sh production
```

## Documentation

- [API Gateway Guide](../../docs/infrastructure/API_GATEWAY_GUIDE.md) - Complete documentation
- [Migration Guide](../../docs/infrastructure/GATEWAY_MIGRATION_GUIDE.md) - How to migrate services

## Architecture

```
Client Request → API Gateway → [Auth] → [Rate Limit] → [Cache] → [Circuit Breaker] → Backend Service
```

### Request Pipeline

1. Request Logging
2. CORS Preflight
3. Request Validation
4. Authentication
5. Rate Limiting
6. Request Transformation
7. Cache Check
8. Route Matching
9. Circuit Breaker
10. Proxy to Service
11. Response Transformation
12. Compression
13. CORS Headers
14. Metrics Recording
15. Response Logging

## Configuration

### Environment Variables

| Variable | Required | Description |
|----------|----------|-------------|
| `JWT_SECRET` | Yes | JWT signing secret (32+ chars) |
| `CACHE_ADMIN_KEY` | No | Admin key for cache operations |
| `WORKER_*_URL` | Yes | Backend worker URLs |

### Route Configuration

Routes are defined in `src/router.ts`:

```typescript
{
  pattern: '/api/session',
  workerUrl: 'WORKER_SESSION_URL',
  timeout: 30000,
  concurrency: 20,
  priority: 'high',
}
```

## API Endpoints

### Health & Info

- `GET /health` - Health check
- `GET /ready` - Readiness check
- `GET /live` - Liveness check
- `GET /api/info` - Gateway information

### Metrics

- `GET /metrics` - Gateway metrics

### Cache Management

- `POST /admin/cache/purge` - Purge cache entries

### API Routes

- `GET /api/*` - v1 API (default)
- `GET /api/v1/*` - v1 API
- `GET /api/v2/*` - v2 API with enhanced features

## Testing

```bash
# Run tests
npm test

# Type check
npm run typecheck

# Lint
npm run lint
```

## Development

```bash
# Start development server
npm run dev

# Watch logs
npm run tail

# Deploy to development
wrangler deploy

# Deploy to staging
wrangler deploy --env staging

# Deploy to production
wrangler deploy --env production
```

## Monitoring

### Health Check

```bash
curl https://api.superinstance.ai/health?full=true
```

### Metrics

```bash
curl https://api.superinstance.ai/metrics
```

### Logs

```bash
# Live logs
wrangler tail

# Environment-specific
wrangler tail --env production
```

## Circuit Breaker

The gateway implements a circuit breaker pattern for service resilience:

- **CLOSED** - Normal operation
- **OPEN** - Service isolated after failures
- **HALF_OPEN** - Testing service recovery

Configuration:
- Threshold: 5 failures
- Timeout: 60 seconds
- Recovery: 3 successful requests

## Rate Limiting

Per-endpoint rate limits:

- `/api/session`: 60 requests/minute
- `/api/memory`: 200 requests/minute
- `/api/training`: 30 requests/minute
- Default: 100 requests/minute

Response headers:
```
X-RateLimit-Limit: 100
X-RateLimit-Remaining: 95
X-RateLimit-Reset: 1234567890
```

## Caching

### Cache Policies

- **Health**: No cache
- **Metrics**: 15 seconds
- **API Default**: 5 minutes with stale-while-revalidate
- **Static Assets**: 1 year immutable

### Conditional Requests

Supports ETag and Last-Modified for conditional requests.

## Deployment

### Prerequisites

- Node.js 18+
- Wrangler CLI
- Cloudflare account

### Setup

1. Create KV namespaces:
```bash
wrangler kv:namespace create "RATE_LIMIT_KV"
wrangler kv:namespace create "EDGE_CACHE_KV"
```

2. Update `wrangler.toml` with namespace IDs

3. Set secrets:
```bash
./scripts/setup-secrets.sh production
```

4. Deploy:
```bash
./scripts/deploy.sh production
```

## Scripts

- `npm run dev` - Start development server
- `npm run deploy` - Deploy to production
- `npm run tail` - View logs
- `npm test` - Run tests
- `./scripts/deploy.sh [env]` - Deploy to environment
- `./scripts/setup-secrets.sh [env]` - Set up secrets

## Troubleshooting

### Common Issues

**503 Service Unavailable**
- Check service health: `/health?full=true`
- Circuit breaker may be open (wait 60s)
- Verify worker URLs are configured

**429 Rate Limit Exceeded**
- Check rate limit headers
- Implement backoff in client
- Request limit increase if needed

**401 Unauthorized**
- Verify JWT token is present
- Check token hasn't expired
- Ensure JWT_SECRET is configured

**504 Gateway Timeout**
- Check service health
- Increase timeout for route
- Check service logs

### Debug Mode

Add `X-Debug: true` header for debug information.

## Support

- Documentation: https://docs.superinstance.ai
- GitHub: https://github.com/SuperInstance/SuperInstance-ai
- Status: https://status.superinstance.ai

## License

MIT

---

**Version:** 2.0.0
**Last Updated:** 2026-01-15
