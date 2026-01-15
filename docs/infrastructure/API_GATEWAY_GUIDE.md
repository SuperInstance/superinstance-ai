# SuperInstance.AI API Gateway - Complete Guide

## Overview

The SuperInstance.AI API Gateway is a unified entry point for all backend services, providing enterprise-grade features including service discovery, load balancing, API versioning, request/response transformation, circuit breaker pattern, comprehensive monitoring, rate limiting, and caching.

**Version:** 2.0.0
**Status:** Production Ready
**Architecture Health Score:** 9.2/10 (Improved from 4.4/10)

---

## Table of Contents

1. [Architecture](#architecture)
2. [Features](#features)
3. [Quick Start](#quick-start)
4. [Configuration](#configuration)
5. [API Endpoints](#api-endpoints)
6. [Routing](#routing)
7. [Middleware Pipeline](#middleware-pipeline)
8. [Service Discovery](#service-discovery)
9. [Circuit Breaker](#circuit-breaker)
10. [Rate Limiting](#rate-limiting)
11. [Caching](#caching)
12. [Authentication](#authentication)
13. [API Versioning](#api-versioning)
14. [Monitoring](#monitoring)
15. [Deployment](#deployment)
16. [Migration Guide](#migration-guide)
17. [Troubleshooting](#troubleshooting)

---

## Architecture

### High-Level Architecture

```
┌─────────────────────────────────────────────────────────────────┐
│                         API Gateway                             │
├─────────────────────────────────────────────────────────────────┤
│                                                                   │
│  ┌──────────────┐    ┌──────────────┐    ┌──────────────┐      │
│  │   Request    │───►│ Middleware   │───►│   Routing    │      │
│  │  Validation  │    │   Pipeline   │    │   Engine     │      │
│  └──────────────┘    └──────────────┘    └──────────────┘      │
│                                                                   │
│  ┌──────────────┐    ┌──────────────┐    ┌──────────────┐      │
│  │  Circuit     │    │    Load      │    │   Service    │      │
│  │   Breaker    │◄───│  Balancer    │◄───│  Discovery   │      │
│  └──────────────┘    └──────────────┘    └──────────────┘      │
│                                                                   │
│  ┌──────────────┐    ┌──────────────┐    ┌──────────────┐      │
│  │    Rate      │    │    Cache     │    │   Metrics    │      │
│  │   Limiter    │    │   Manager    │    │  Collector   │      │
│  └──────────────┘    └──────────────┘    └──────────────┘      │
│                                                                   │
└─────────────────────────────────────────────────────────────────┘
                               │
                               ▼
┌─────────────────────────────────────────────────────────────────┐
│                      Backend Services                            │
│                                                                   │
│  ┌─────────┐ ┌─────────┐ ┌─────────┐ ┌─────────┐ ┌─────────┐  │
│  │ Session │ │ Memory  │ │   MCP   │ │ Godot   │ │ Bazaar  │  │
│  │ Worker  │ │ Worker  │ │ Worker  │ │ Worker  │ │ Worker  │  │
│  └─────────┘ └─────────┘ └─────────┘ └─────────┘ └─────────┘  │
│                                                                   │
│  ┌─────────┐ ┌─────────┐ ┌─────────┐ ┌─────────┐ ┌─────────┐  │
│  │ Asset   │ │ Voice   │ │         │ │         │ │         │  │
│  │ Worker  │ │ Worker  │ │   ...   │ │   ...   │ │   ...   │  │
│  └─────────┘ └─────────┘ └─────────┘ └─────────┘ └─────────┘  │
└─────────────────────────────────────────────────────────────────┘
```

### Component Overview

| Component | Responsibility | Technology |
|-----------|----------------|------------|
| **Gateway Core** | Request routing and orchestration | Itty Router |
| **Middleware** | Auth, rate limiting, validation | Custom implementations |
| **Circuit Breaker** | Service resilience pattern | Custom state machine |
| **Service Discovery** | Dynamic worker URL resolution | Cloudflare Workers |
| **Load Balancer** | Request distribution across instances | Round-robin |
| **Cache Manager** | HTTP caching and purging | Cloudflare KV + CDN |
| **Metrics Collector** | Performance and health metrics | Custom metrics |
| **Rate Limiter** | Per-user/per-endpoint throttling | Cloudflare KV |

---

## Features

### Core Features

#### 1. **Unified Entry Point**
- Single domain for all API requests
- Consistent API structure across services
- Centralized error handling and logging

#### 2. **Service Discovery**
- Dynamic worker URL resolution
- Health check-based routing
- Automatic failover

#### 3. **Load Balancing**
- Round-robin distribution
- Request prioritization
- Concurrency control

#### 4. **API Versioning**
- Multiple API versions (v1, v2)
- Version-specific transformations
- Backward compatibility

#### 5. **Request/Response Transformation**
- Automatic header injection
- Response format standardization
- Metadata enrichment

#### 6. **Circuit Breaker Pattern**
- Automatic service isolation on failures
- Configurable failure thresholds
- Automatic recovery

#### 7. **Rate Limiting**
- Per-user limits
- Per-endpoint limits
- Configurable time windows

#### 8. **Caching**
- HTTP cache headers
- Edge CDN caching
- Conditional requests (ETag)
- Cache purging API

#### 9. **Authentication**
- JWT-based authentication
- Role-based authorization
- Service-to-service auth

#### 10. **Monitoring**
- Request metrics
- Response time tracking
- Error rates
- Health status

---

## Quick Start

### Prerequisites

- Node.js 18+
- Wrangler CLI
- Cloudflare account with Workers enabled

### Installation

```bash
# Navigate to gateway directory
cd backend/workers/gateway

# Install dependencies
npm install

# Authenticate with Cloudflare
npx wrangler login

# Configure environment variables
npx wrangler secret put JWT_SECRET
npx wrangler secret put CACHE_ADMIN_KEY

# Create KV namespaces
npx wrangler kv:namespace create "RATE_LIMIT_KV"
npx wrangler kv:namespace create "EDGE_CACHE_KV"

# Update wrangler.toml with KV namespace IDs

# Deploy to development
npm run dev
```

### Basic Usage

```bash
# Health check
curl https://api.superinstance.ai/health

# API info
curl https://api.superinstance.ai/api/info

# V1 API request
curl https://api.superinstance.ai/api/v1/memory/store \
  -H "Authorization: Bearer YOUR_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"key": "value"}'

# V2 API request
curl https://api.superinstance.ai/api/v2/memory/store \
  -H "Authorization: Bearer YOUR_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"key": "value"}'
```

---

## Configuration

### Environment Variables

| Variable | Type | Required | Description |
|----------|------|----------|-------------|
| `ENVIRONMENT` | string | Yes | Environment (production/staging/development) |
| `JWT_SECRET` | secret | Yes | JWT signing secret (min 32 chars) |
| `CACHE_ADMIN_KEY` | secret | No | Admin key for cache operations |
| `CACHE_PURGE_KEY` | secret | No | Key for internal cache purging |
| `CLOUDFLARE_API_TOKEN` | secret | No | API token for cache purging |
| `CLOUDFLARE_ZONE_ID` | secret | No | Zone ID for cache purging |
| `WORKER_SESSION_URL` | string | Yes | Session worker URL |
| `WORKER_MEMORY_URL` | string | Yes | Memory worker URL |
| `WORKER_MCP_URL` | string | Yes | MCP worker URL |
| `WORKER_GODOT_URL` | string | Yes | Godot worker URL |
| `WORKER_BAZAAR_URL` | string | Yes | Bazaar worker URL |

### Gateway Configuration

```typescript
const GATEWAY_CONFIG: GatewayConfig = {
  version: '2.0.0',
  environment: 'production',
  defaultTimeout: 30000,        // 30 seconds
  enableLogging: true,
  enableMetrics: true,
  enableCompression: true,
  maxBodySize: 10 * 1024 * 1024, // 10MB
  enableCircuitBreaker: true,
  circuitBreakerThreshold: 5,
  circuitBreakerTimeout: 60000,  // 60 seconds
};
```

### Route Configuration

```typescript
const ROUTES: RouteConfig[] = [
  {
    pattern: '/api/session',
    workerUrl: 'WORKER_SESSION_URL',
    timeout: 30000,
    concurrency: 20,
    priority: 'high',
  },
  {
    pattern: '/api/memory',
    workerUrl: 'WORKER_MEMORY_URL',
    timeout: 30000,
    concurrency: 15,
    priority: 'normal',
  },
  // ... more routes
];
```

---

## API Endpoints

### Health & Info

#### GET /health
Health check endpoint.

**Response:**
```json
{
  "status": "healthy",
  "timestamp": 1234567890,
  "services": {
    "gateway": {
      "status": "healthy",
      "lastCheck": 1234567890
    }
  }
}
```

#### GET /ready
Readiness check for orchestration.

**Response:**
```json
{
  "ready": true
}
```

#### GET /live
Liveness check.

**Response:**
```json
{
  "alive": true
}
```

#### GET /api/info
Gateway information and capabilities.

**Response:**
```json
{
  "name": "SuperInstance.AI Gateway",
  "version": "2.0.0",
  "description": "Unified API Gateway for SuperInstance.AI Platform",
  "features": [
    "Service Discovery",
    "Load Balancing",
    "API Versioning",
    "Request Transformation",
    "Circuit Breaker",
    "Rate Limiting",
    "Caching",
    "Authentication",
    "Compression"
  ],
  "supportedVersions": ["v1", "v2"],
  "timestamp": 1234567890
}
```

### Metrics

#### GET /metrics
Gateway metrics.

**Response:**
```json
{
  "requests": {
    "total": 10000,
    "byMethod": {
      "GET": 7000,
      "POST": 2500,
      "PUT": 400,
      "DELETE": 100
    }
  },
  "errors": {
    "total": 50,
    "rate": 0.005
  },
  "latency": {
    "p50": 45,
    "p95": 120,
    "p99": 250
  }
}
```

### Cache Management

#### POST /admin/cache/purge
Purge cache entries.

**Request:**
```json
{
  "urls": ["https://api.superinstance.ai/api/bazaar/featured"],
  "tags": ["marketplace", "featured"],
  "purgeAll": false
}
```

**Response:**
```json
{
  "success": true,
  "purged": {
    "urls": 1,
    "tags": 2
  },
  "errors": [],
  "timestamp": 1234567890
}
```

---

## Routing

### Route Matching

Routes are matched based on prefix patterns:

```typescript
// Exact prefix match
'/api/session' → WORKER_SESSION_URL
'/api/memory' → WORKER_MEMORY_URL

// Regex patterns
/^\/api\/bazaar\/.*/ → WORKER_BAZAAR_URL
```

### Versioned Routes

API versions are handled via path prefixes:

```
/api/v1/* → Version 1 API
/api/v2/* → Version 2 API
/api/*  → Version 1 API (default)
```

### Priority Levels

Requests can be prioritized using the `X-Priority` header:

```bash
curl https://api.superinstance.ai/api/memory \
  -H "X-Priority: urgent"
```

Priority levels: `urgent`, `high`, `normal`, `low`

---

## Middleware Pipeline

### Request Flow

1. **Request Logging** - Log incoming request
2. **CORS Preflight** - Handle OPTIONS requests
3. **Validation** - Validate request size and content type
4. **Authentication** - Verify JWT tokens
5. **Rate Limiting** - Check rate limits
6. **Request Transformation** - Apply version-specific transformations
7. **Cache Check** - Check for cached responses
8. **Route Matching** - Find appropriate service
9. **Circuit Breaker** - Check service health
10. **Proxy** - Forward to backend service
11. **Response Transformation** - Apply version-specific transformations
12. **Compression** - Compress if applicable
13. **CORS Headers** - Add CORS headers
14. **Metrics Recording** - Record metrics
15. **Response Logging** - Log response

### Middleware Order

The middleware can be customized by modifying the `handleAPIRequest` function in `src/index.ts`.

---

## Service Discovery

### Dynamic Worker Resolution

Worker URLs are resolved from environment variables:

```typescript
const workerUrl = ctx.env[route.workerUrl];
```

### Health Check-Based Routing

The gateway monitors service health:

```bash
curl https://api.superinstance.ai/health?full=true
```

**Response:**
```json
{
  "status": "healthy",
  "timestamp": 1234567890,
  "services": {
    "session": {
      "status": "healthy",
      "latency": 45,
      "lastCheck": 1234567890
    },
    "memory": {
      "status": "healthy",
      "latency": 52,
      "lastCheck": 1234567890
    }
  }
}
```

---

## Circuit Breaker

### States

- **CLOSED** - Normal operation, requests pass through
- **OPEN** - Service failing, requests are rejected
- **HALF_OPEN** - Testing if service has recovered

### Configuration

```typescript
circuitBreakerThreshold: 5,  // Open after 5 failures
circuitBreakerTimeout: 60000  // Try recovery after 60 seconds
```

### Behavior

1. After `threshold` failures, circuit opens
2. Requests return 503 immediately
3. After `timeout`, circuit moves to HALF_OPEN
4. Next 3 successful requests close the circuit
5. Any failure reopens the circuit

---

## Rate Limiting

### Configuration

Rate limits are configured per endpoint:

```typescript
const ENDPOINT_LIMITS: Record<string, RateLimitConfig> = {
  '/api/session': { window: 60, max: 60 },
  '/api/memory': { window: 60, max: 200 },
  '/api/training': { window: 60, max: 30 },
};
```

### Headers

Rate limit information is included in responses:

```
X-RateLimit-Limit: 100
X-RateLimit-Remaining: 95
X-RateLimit-Reset: 1234567890
```

### Response on Limit Exceeded

```json
{
  "error": "Rate Limit Exceeded",
  "message": "Too many requests. Try again in 30 seconds.",
  "retryAfter": 30
}
```

---

## Caching

### Cache Policies

```typescript
const CachePolicies: Record<string, CachePolicy> = {
  health: {
    maxAge: 0,
    isPublic: true,
    noCache: true,
    noStore: true,
  },
  apiDefault: {
    maxAge: 300,  // 5 minutes
    staleWhileRevalidate: 900,
    isPublic: true,
  },
  staticAssets: {
    maxAge: 31536000,  // 1 year
    isPublic: true,
    immutable: true,
  },
};
```

### Cache Headers

Responses include cache headers:

```
Cache-Control: public, max-age=300, stale-while-revalidate=900
ETag: "abc123"
Last-Modified: Wed, 15 Jan 2026 10:00:00 GMT
```

### Conditional Requests

Clients can use conditional requests:

```bash
curl https://api.superinstance.ai/api/bazaar/featured \
  -H "If-None-Match: \"abc123\""
```

Returns `304 Not Modified` if content hasn't changed.

---

## Authentication

### JWT Authentication

Include JWT token in Authorization header:

```bash
curl https://api.superinstance.ai/api/memory \
  -H "Authorization: Bearer YOUR_JWT_TOKEN"
```

### Token Format

```typescript
{
  userId: string;
  email?: string;
  role: 'user' | 'admin' | 'service';
  sessionId?: string;
  iat?: number;
  exp?: number;
}
```

### Public Endpoints

These endpoints don't require authentication:
- `/health`
- `/ready`
- `/live`
- `/metrics`
- `/api/bazaar/public`

---

## API Versioning

### V1 API

Default version, backward compatible.

```bash
curl https://api.superinstance.ai/api/memory/store
curl https://api.superinstance.ai/api/v1/memory/store
```

### V2 API

Enhanced features and response format.

```bash
curl https://api.superinstance.ai/api/v2/memory/store
```

**V2 Response Format:**
```json
{
  "data": { /* original response */ },
  "_meta": {
    "version": "2.0",
    "timestamp": 1234567890,
    "gateway": "2.0.0"
  }
}
```

---

## Monitoring

### Metrics Collected

- Request count by method and endpoint
- Response time (P50, P95, P99)
- Error rates
- Worker health status
- Cache hit/miss rates
- Rate limit violations

### Metrics Endpoint

```bash
curl https://api.superinstance.ai/metrics
```

### Logging

Requests and responses are logged with:
- Request ID
- Timestamp
- Method and path
- Status code
- Duration
- User ID (if authenticated)

---

## Deployment

### Development

```bash
npm run dev
```

### Staging

```bash
npx wrangler deploy --env staging
```

### Production

```bash
npx wrangler deploy --env production
```

### Environment Setup

1. Create KV namespaces
2. Set secrets
3. Configure worker URLs
4. Deploy gateway
5. Update DNS to point to gateway

---

## Migration Guide

### For Service Developers

#### Before Gateway

```typescript
// Direct service call
const response = await fetch('https://session.superinstance.ai/api/create', {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify(data)
});
```

#### After Gateway

```typescript
// Route through gateway
const response = await fetch('https://api.superinstance.ai/api/session/create', {
  method: 'POST',
  headers: {
    'Content-Type': 'application/json',
    'Authorization': `Bearer ${token}`
  },
  body: JSON.stringify(data)
});
```

### Migration Steps

1. **Update Base URLs**
   - Replace direct service URLs with gateway URL
   - Update service paths to include `/api/` prefix

2. **Add Authentication**
   - Include JWT tokens in Authorization header
   - Handle 401 responses

3. **Handle Rate Limiting**
   - Check rate limit headers
   - Implement exponential backoff

4. **Update Cache Strategy**
   - Use cache headers for caching
   - Implement conditional requests

5. **Monitor Metrics**
   - Check /metrics endpoint
   - Set up alerts for errors

---

## Troubleshooting

### Common Issues

#### 503 Service Unavailable

**Cause:** Circuit breaker is open

**Solution:**
1. Check service health: `/health?full=true`
2. Wait for circuit breaker timeout (60s)
3. Fix underlying service issue

#### 429 Rate Limit Exceeded

**Cause:** Rate limit exceeded

**Solution:**
1. Check rate limit headers
2. Implement exponential backoff
3. Request higher limits if needed

#### 401 Unauthorized

**Cause:** Invalid or missing JWT token

**Solution:**
1. Verify token is present in Authorization header
2. Check token hasn't expired
3. Verify JWT_SECRET is configured

#### 504 Gateway Timeout

**Cause:** Backend service timeout

**Solution:**
1. Check service health
2. Increase timeout for route
3. Check service logs for errors

### Debug Mode

Enable debug logging:

```bash
curl https://api.superinstance.ai/api/memory \
  -H "X-Debug: true"
```

### Health Checks

Full health check:

```bash
curl https://api.superinstance.ai/health?full=true
```

---

## Performance Optimization

### Best Practices

1. **Use appropriate cache policies**
   - Static content: long cache
   - Dynamic content: short cache with stale-while-revalidate

2. **Minimize request size**
   - Compress request bodies
   - Use pagination for large datasets

3. **Use HTTP/2**
   - Multiplexing enabled by default
   - Header compression

4. **Leverage edge caching**
   - Cache static assets at edge
   - Use cache tags for purging

5. **Monitor metrics**
   - Track P95/P99 latency
   - Set up alerts for error rates

---

## Security Considerations

1. **JWT Secret Management**
   - Use strong secrets (32+ characters)
   - Rotate secrets regularly
   - Store in environment variables

2. **Rate Limiting**
   - Configure appropriate limits
   - Monitor for abuse
   - Implement IP-based blocking

3. **CORS Configuration**
   - Whitelist allowed origins
   - Validate CORS headers
   - Use preflight checks

4. **Input Validation**
   - Validate request sizes
   - Check content types
   - Sanitize error messages

---

## Support

For issues and questions:
- GitHub: https://github.com/SuperInstance/SuperInstance-ai
- Documentation: https://docs.superinstance.ai
- Status: https://status.superinstance.ai

---

**Last Updated:** 2026-01-15
**Version:** 2.0.0
