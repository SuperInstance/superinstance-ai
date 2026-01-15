# API Gateway Migration Guide

## Overview

This guide helps you migrate your services and clients to use the new unified API Gateway. The gateway provides a single entry point for all SuperInstance.AI backend services.

**Target Audience:** Service developers, client application developers
**Prerequisites:** Read the [API Gateway Guide](./API_GATEWAY_GUIDE.md)
**Estimated Migration Time:** 2-4 hours per service

---

## Table of Contents

1. [Migration Benefits](#migration-benefits)
2. [Pre-Migration Checklist](#pre-migration-checklist)
3. [Service Migration](#service-migration)
4. [Client Migration](#client-migration)
5. [Testing](#testing)
6. [Rollback Plan](#rollback-plan)
7. [Post-Migration](#post-migration)

---

## Migration Benefits

### Before Gateway

```
Client → Session Worker (https://session.superinstance.ai)
Client → Memory Worker (https://memory.superinstance.ai)
Client → MCP Worker (https://mcp.superinstance.ai)
Client → Godot Worker (https://godot.superinstance.ai)
```

**Issues:**
- Multiple base URLs to manage
- Inconsistent authentication
- No centralized rate limiting
- No circuit breaker protection
- No unified monitoring

### After Gateway

```
Client → API Gateway (https://api.superinstance.ai)
         → Routes to appropriate worker
```

**Benefits:**
- Single base URL
- Consistent authentication
- Centralized rate limiting
- Circuit breaker protection
- Unified monitoring and metrics
- API versioning support
- Request/response transformation

---

## Pre-Migration Checklist

### 1. Assess Your Current Integration

- [ ] List all services you call directly
- [ ] Document current base URLs
- [ ] Note any custom authentication methods
- [ ] Identify rate limiting requirements
- [ ] Check for any direct worker dependencies

### 2. Prepare Your Environment

- [ ] Set up gateway access credentials
- [ ] Obtain JWT authentication tokens
- [ ] Configure rate limit monitoring
- [ ] Set up error tracking

### 3. Plan Your Migration

- [ ] Choose migration strategy (big bang vs gradual)
- [ ] Schedule migration window
- [ ] Prepare rollback plan
- [ ] Set up monitoring and alerts

---

## Service Migration

### Step 1: Register Your Service

Add your service to the gateway routing configuration in `backend/workers/gateway/src/router.ts`:

```typescript
const ROUTES: RouteConfig[] = [
  // Existing routes...
  {
    pattern: '/api/your-service',
    workerUrl: 'WORKER_YOUR_SERVICE_URL',
    timeout: 30000,
    concurrency: 10,
    priority: 'normal',
  },
];
```

### Step 2: Configure Environment Variables

Add your service URL to the gateway environment:

```bash
# In wrangler.toml or via wrangler secret
npx wrangler secret put WORKER_YOUR_SERVICE_URL
```

### Step 3: Add Health Check Endpoint

Implement a `/health` endpoint in your service:

```typescript
// In your service
app.get('/health', (req, res) => {
  res.json({
    status: 'healthy',
    service: 'your-service',
    timestamp: Date.now()
  });
});
```

### Step 4: Update CORS Configuration

Remove CORS handling from your service (gateway handles it):

```typescript
// Remove this from your service
app.use(cors());
```

### Step 5: Test Service Through Gateway

```bash
# Test health check
curl https://api.superinstance.ai/api/your-service/health

# Test with authentication
curl https://api.superinstance.ai/api/your-service/endpoint \
  -H "Authorization: Bearer YOUR_TOKEN"
```

---

## Client Migration

### Step 1: Update Base URL

**Before:**
```typescript
const BASE_URL = 'https://session.superinstance.ai';
const BASE_URL = 'https://memory.superinstance.ai';
// etc.
```

**After:**
```typescript
const BASE_URL = 'https://api.superinstance.ai';
```

### Step 2: Update Service Paths

**Before:**
```typescript
// Direct service call
const response = await fetch('https://session.superinstance.ai/create', {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify(data)
});
```

**After:**
```typescript
// Through gateway
const response = await fetch(`${BASE_URL}/api/session/create`, {
  method: 'POST',
  headers: {
    'Content-Type': 'application/json',
    'Authorization': `Bearer ${token}`
  },
  body: JSON.stringify(data)
});
```

### Step 3: Add Authentication

All requests now require JWT authentication:

```typescript
// Add authorization header
headers: {
  'Authorization': `Bearer ${jwtToken}`,
  'Content-Type': 'application/json'
}
```

### Step 4: Handle Rate Limiting

Check for rate limit headers and implement backoff:

```typescript
const response = await fetch(url, options);

// Check rate limit headers
const remaining = response.headers.get('X-RateLimit-Remaining');
const reset = response.headers.get('X-RateLimit-Reset');

if (response.status === 429) {
  const retryAfter = response.headers.get('Retry-After');
  // Implement exponential backoff
  await sleep(parseInt(retryAfter) * 1000);
  // Retry request...
}
```

### Step 5: Implement Caching

Leverage gateway caching:

```typescript
// Use conditional requests
const etag = localStorage.getItem('etag');
const headers = {};

if (etag) {
  headers['If-None-Match'] = etag;
}

const response = await fetch(url, { headers });

if (response.status === 304) {
  // Use cached data
  return cachedData;
}

// Save new ETag
const newEtag = response.headers.get('ETag');
if (newEtag) {
  localStorage.setItem('etag', newEtag);
}
```

---

## Example Migrations

### Example 1: Theia IDE Extension

**Before:**
```typescript
// In Theia extension
const SESSION_WORKER_URL = 'https://session.superinstance.ai';

async function createSession() {
  const response = await fetch(`${SESSION_WORKER_URL}/create`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ userId: 'user123' })
  });
  return response.json();
}
```

**After:**
```typescript
// Updated Theia extension
const GATEWAY_URL = 'https://api.superinstance.ai';
const JWT_TOKEN = getTokenFromStorage();

async function createSession() {
  const response = await fetch(`${GATEWAY_URL}/api/session/create`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${JWT_TOKEN}`
    },
    body: JSON.stringify({ userId: 'user123' })
  });

  // Handle rate limiting
  if (response.status === 429) {
    const retryAfter = response.headers.get('Retry-After');
    await sleep(retryAfter * 1000);
    return createSession(); // Retry
  }

  return response.json();
}
```

### Example 2: Web Application

**Before:**
```typescript
// In web app
const API_ENDPOINTS = {
  memory: 'https://memory.superinstance.ai',
  godot: 'https://godot.superinstance.ai',
  bazaar: 'https://bazaar.superinstance.ai'
};

async function storeMemory(key, value) {
  const response = await fetch(`${API_ENDPOINTS.memory}/store`, {
    method: 'POST',
    body: JSON.stringify({ key, value })
  });
  return response.json();
}
```

**After:**
```typescript
// Updated web app
const GATEWAY_URL = 'https://api.superinstance.ai';

async function storeMemory(key, value) {
  const token = await getAuthToken();

  const response = await fetch(`${GATEWAY_URL}/api/memory/store`, {
    method: 'POST',
    headers: {
      'Authorization': `Bearer ${token}`,
      'Content-Type': 'application/json'
    },
    body: JSON.stringify({ key, value })
  });

  if (!response.ok) {
    throw new Error(`Gateway error: ${response.status}`);
  }

  return response.json();
}
```

---

## Testing

### 1. Unit Tests

Test your updated client code:

```typescript
describe('Gateway Client', () => {
  it('should include authorization header', () => {
    const client = new GatewayClient('test-token');
    const headers = client.getHeaders();

    expect(headers['Authorization']).toBe('Bearer test-token');
  });

  it('should handle rate limiting', async () => {
    const client = new GatewayClient('test-token');

    // Mock 429 response
    jest.spyOn(global, 'fetch').mockResolvedValue({
      status: 429,
      headers: { get: () => '60' }
    });

    await client.makeRequest('/api/test');

    expect(global.fetch).toHaveBeenCalledTimes(2); // Initial + retry
  });
});
```

### 2. Integration Tests

Test against the gateway:

```typescript
describe('Gateway Integration', () => {
  it('should authenticate successfully', async () => {
    const response = await fetch('https://api.superinstance.ai/health');

    expect(response.ok).toBe(true);
    const data = await response.json();
    expect(data.status).toBe('healthy');
  });

  it('should route to correct service', async () => {
    const response = await fetch('https://api.superinstance.ai/api/session/health', {
      headers: { 'Authorization': `Bearer ${TEST_TOKEN}` }
    });

    expect(response.ok).toBe(true);
  });
});
```

### 3. Load Tests

Test gateway performance:

```bash
# Using artillery
artillery run gateway-load-test.yml
```

```yaml
# gateway-load-test.yml
config:
  target: 'https://api.superinstance.ai'
  phases:
    - duration: 60
      arrivalRate: 10
scenarios:
  - flow:
      - get:
          url: '/api/memory/health'
          headers:
            Authorization: 'Bearer {{ $processEnvironment.TEST_TOKEN }}'
```

---

## Rollback Plan

### If Issues Occur

1. **Immediate Rollback**
   - Switch DNS back to direct service URLs
   - Revert client code changes
   - Restore previous configuration

2. **Graceful Degradation**
   - Keep gateway running with reduced features
   - Disable rate limiting
   - Disable circuit breaker

3. **Partial Rollback**
   - Rollback affected services only
   - Keep other services on gateway
   - Monitor affected services closely

### Rollback Procedure

```bash
# 1. Update DNS
# Change CNAME from api.superinstance.ai back to individual service URLs

# 2. Revert client deployment
git revert <migration-commit>
git push

# 3. Restore service configuration
# Remove gateway-related configs from services

# 4. Verify services are accessible
curl https://session.superinstance.ai/health
curl https://memory.superinstance.ai/health
```

---

## Post-Migration

### 1. Monitor Metrics

Check gateway metrics regularly:

```bash
curl https://api.superinstance.ai/metrics
```

Watch for:
- Increased error rates
- High latency
- Rate limit violations
- Circuit breaker activations

### 2. Optimize Performance

- Adjust cache policies based on usage
- Tune rate limit thresholds
- Optimize circuit breaker settings
- Configure timeouts appropriately

### 3. Update Documentation

- Update API documentation with new URLs
- Document authentication requirements
- Add migration notes for future developers
- Update monitoring dashboards

### 4. Train Team

- Conduct training sessions on gateway usage
- Share best practices
- Document common issues and solutions
- Create runbooks for troubleshooting

---

## Migration Checklist

### Pre-Migration
- [ ] Read API Gateway Guide
- [ ] Complete pre-migration checklist
- [ ] Schedule migration window
- [ ] Prepare rollback plan

### Service Migration
- [ ] Register service in gateway
- [ ] Configure environment variables
- [ ] Add health check endpoint
- [ ] Update CORS configuration
- [ ] Test service through gateway

### Client Migration
- [ ] Update base URLs
- [ ] Update service paths
- [ ] Add authentication headers
- [ ] Handle rate limiting
- [ ] Implement caching

### Testing
- [ ] Write unit tests
- [ ] Write integration tests
- [ ] Run load tests
- [ ] Test rollback procedure

### Post-Migration
- [ ] Monitor metrics
- [ ] Optimize performance
- [ ] Update documentation
- [ ] Train team

---

## Support

For migration assistance:
- GitHub Issues: https://github.com/SuperInstance/SuperInstance-ai/issues
- Documentation: https://docs.superinstance.ai
- Support Email: support@superinstance.ai

---

**Last Updated:** 2026-01-15
**Version:** 2.0.0
