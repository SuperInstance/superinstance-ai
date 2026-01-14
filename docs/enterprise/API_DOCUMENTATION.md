# API Documentation - Enterprise Edition

## Overview

SuperInstance.AI provides comprehensive APIs for all platform services. This documentation covers enterprise-grade API usage including authentication, rate limiting, error handling, and best practices.

## Base URLs

- **Production**: `https://api.superinstance.ai`
- **Staging**: `https://api-staging.superinstance.ai`
- **Development**: `https://api-dev.superinstance.ai`

## Authentication

All API requests require authentication using an API key:

```bash
curl -H "Authorization: Bearer YOUR_API_KEY" \
  https://api.superinstance.ai/v1/session/status
```

### Getting an API Key

1. Navigate to https://superinstance.ai/settings/api-keys
2. Click "Generate New Key"
3. Copy the key (you won't see it again)
4. Store it securely

### API Key Security

- **Never commit API keys to version control**
- **Use environment variables** for deployment
- **Rotate keys regularly** (recommend every 90 days)
- **Revoke compromised keys immediately**

---

## Rate Limiting

API requests are rate-limited to ensure fair usage:

| Plan | Requests/Hour | Requests/Day |
|------|---------------|--------------|
| Free | 100 | 1,000 |
| Pro | 10,000 | 100,000 |
| Enterprise | 100,000 | 1,000,000 |

### Rate Limit Headers

Every response includes rate limit headers:

```http
X-RateLimit-Limit: 10000
X-RateLimit-Remaining: 9234
X-RateLimit-Reset: 1705190400
```

### Handling Rate Limits

When rate-limited, you'll receive a `429 Too Many Requests` response:

```json
{
  "error": "rate_limit_exceeded",
  "message": "Rate limit exceeded. Try again in 3600 seconds.",
  "retry_after": 3600
}
```

**Best Practice**: Implement exponential backoff:

```typescript
async function makeRequestWithBackoff(url: string, maxRetries = 3) {
  for (let i = 0; i < maxRetries; i++) {
    try {
      const response = await fetch(url, {
        headers: { 'Authorization': `Bearer ${API_KEY}` }
      });

      if (response.status === 429) {
        const retryAfter = parseInt(response.headers.get('Retry-After') || '60');
        const backoff = Math.pow(2, i) * 1000; // Exponential backoff
        await new Promise(resolve => setTimeout(resolve, Math.min(backoff, retryAfter * 1000)));
        continue;
      }

      return response;
    } catch (error) {
      if (i === maxRetries - 1) throw error;
    }
  }
}
```

---

## Error Handling

### Error Response Format

All errors follow this format:

```json
{
  "error": "error_type",
  "message": "Human-readable error message",
  "details": {
    "field": "Additional context"
  },
  "request_id": "req_abc123"
}
```

### Common Error Codes

| Status | Error Type | Description |
|--------|-----------|-------------|
| 400 | `invalid_request` | Invalid request parameters |
| 401 | `authentication_error` | Invalid API key |
| 403 | `permission_denied` | Insufficient permissions |
| 404 | `not_found` | Resource not found |
| 429 | `rate_limit_exceeded` | Rate limit exceeded |
| 500 | `internal_error` | Server error |
| 503 | `service_unavailable` | Service temporarily unavailable |

### Handling Errors

```typescript
async function handleAPIResponse(response: Response) {
  if (!response.ok) {
    const error = await response.json();

    switch (response.status) {
      case 400:
        console.error('Invalid request:', error.details);
        break;
      case 401:
        console.error('Authentication failed. Check API key.');
        break;
      case 429:
        console.error('Rate limited. Retry after:', error.retry_after);
        break;
      case 500:
        console.error('Server error. Request ID:', error.request_id);
        break;
      default:
        console.error('Unexpected error:', error.message);
    }

    throw new Error(error.message);
  }

  return response.json();
}
```

---

## Core APIs

### Session Management

#### Create Session

```http
POST /v1/session/create
```

**Request Body:**
```json
{
  "user_id": "user_abc123",
  "product": "microverse",
  "metadata": {
    "browser": "Chrome",
    "os": "Windows"
  }
}
```

**Response:**
```json
{
  "session_id": "sess_xyz789",
  "user_id": "user_abc123",
  "status": "active",
  "created_at": "2024-01-13T10:00:00Z",
  "expires_at": "2024-01-13T18:00:00Z"
}
```

#### Get Session Status

```http
GET /v1/session/:session_id/status
```

**Response:**
```json
{
  "session_id": "sess_xyz789",
  "status": "active",
  "created_at": "2024-01-13T10:00:00Z",
  "last_activity": "2024-01-13T10:30:00Z",
  "metadata": {
    "browser": "Chrome",
    "os": "Windows"
  }
}
```

---

### Memory Operations

#### Store Memory

```http
POST /v1/memory/store
```

**Request Body:**
```json
{
  "session_id": "sess_xyz789",
  "tier": "working",
  "content": "User prefers dark mode",
  "metadata": {
    "type": "preference",
    "confidence": 0.95
  }
}
```

**Response:**
```json
{
  "memory_id": "mem_def456",
  "tier": "working",
  "stored": true,
  "timestamp": "2024-01-13T10:30:00Z"
}
```

#### Retrieve Memory

```http
GET /v1/memory/:session_id/retrieve?tier=working&limit=10
```

**Response:**
```json
{
  "memories": [
    {
      "memory_id": "mem_def456",
      "tier": "working",
      "content": "User prefers dark mode",
      "metadata": {
        "type": "preference",
        "confidence": 0.95
      },
      "created_at": "2024-01-13T10:30:00Z"
    }
  ],
  "total": 1
}
```

---

### Asset Generation

#### Generate 2D Asset

```http
POST /v1/assets/generate/2d
```

**Request Body:**
```json
{
  "prompt": "A magical forest with glowing mushrooms",
  "style": "pixel-art",
  "size": "512x512",
  "provider": "rosebud"
}
```

**Response:**
```json
{
  "asset_id": "asset_ghi789",
  "status": "processing",
  "type": "2d",
  "estimated_time": 30,
  "webhook_url": "https://api.superinstance.ai/v1/assets/asset_ghi789/status"
}
```

#### Get Asset Status

```http
GET /v1/assets/:asset_id/status
```

**Response:**
```json
{
  "asset_id": "asset_ghi789",
  "status": "completed",
  "type": "2d",
  "url": "https://r2.superinstance.ai/assets/asset_ghi789.png",
  "metadata": {
    "provider": "rosebud",
    "prompt": "A magical forest with glowing mushrooms",
    "generated_at": "2024-01-13T10:35:00Z"
  }
}
```

---

### Training Operations

#### Start Training Job

```http
POST /v1/training/start
```

**Request Body:**
```json
{
  "agent_id": "agent_jkl012",
  "training_data": "s3://bucket/training-data.json",
  "hyperparameters": {
    "epochs": 10,
    "learning_rate": 0.001,
    "batch_size": 32
  },
  "webhook_url": "https://your-app.com/webhook/training"
}
```

**Response:**
```json
{
  "job_id": "job_mno345",
  "agent_id": "agent_jkl012",
  "status": "queued",
  "estimated_duration": 3600,
  "created_at": "2024-01-13T10:40:00Z"
}
```

#### Get Training Status

```http
GET /v1/training/:job_id/status
```

**Response:**
```json
{
  "job_id": "job_mno345",
  "agent_id": "agent_jkl012",
  "status": "training",
  "progress": 0.45,
  "epoch": 4,
  "loss": 0.123,
  "started_at": "2024-01-13T10:41:00Z",
  "estimated_completion": "2024-01-13T11:41:00Z"
}
```

---

## Webhooks

### Setting Up Webhooks

Webhooks allow real-time notifications for long-running operations:

1. **Create a webhook endpoint** on your server
2. **Register the webhook URL** when making API requests
3. **Handle webhook events** as they arrive

### Webhook Format

```json
{
  "event": "asset.completed",
  "timestamp": "2024-01-13T10:35:00Z",
  "data": {
    "asset_id": "asset_ghi789",
    "url": "https://r2.superinstance.ai/assets/asset_ghi789.png"
  }
}
```

### Webhook Events

| Event | Description |
|-------|-------------|
| `asset.completed` | Asset generation completed |
| `asset.failed` | Asset generation failed |
| `training.completed` | Training job completed |
| `training.failed` | Training job failed |
| `session.expired` | Session expired |

### Handling Webhooks

```typescript
import crypto from 'crypto';

function verifyWebhookSignature(payload: string, signature: string, secret: string): boolean {
  const hmac = crypto.createHmac('sha256', secret);
  const digest = hmac.update(payload).digest('hex');
  return crypto.timingSafeEqual(Buffer.from(signature), Buffer.from(digest));
}

async function handleWebhook(request: Request) {
  const signature = request.headers.get('X-SuperInstance-Signature');
  const payload = await request.text();

  if (!verifyWebhookSignature(payload, signature, WEBHOOK_SECRET)) {
    throw new Error('Invalid webhook signature');
  }

  const event = JSON.parse(payload);

  switch (event.event) {
    case 'asset.completed':
      console.log('Asset ready:', event.data.url);
      break;
    case 'asset.failed':
      console.error('Asset generation failed');
      break;
    // Handle other events...
  }

  return Response.json({ received: true });
}
```

---

## Best Practices

### Performance

1. **Use Batching**: Combine multiple operations when possible
2. **Cache Responses**: Cache static data to reduce API calls
3. **Use Webhooks**: Avoid polling for long-running operations
4. **Optimize Queries**: Use specific query parameters

### Security

1. **Rotate API Keys**: Change keys regularly
2. **Use HTTPS**: Always use encrypted connections
3. **Validate Input**: Sanitize all user input
4. **Monitor Usage**: Track API usage for anomalies

### Reliability

1. **Implement Retries**: Use exponential backoff
2. **Handle Errors**: Gracefully handle all error cases
3. **Set Timeouts**: Avoid hanging requests
4. **Monitor Rate Limits**: Track usage to avoid limits

---

## SDKs

Official SDKs are available:

- **TypeScript/JavaScript**: `@superinstance/api-client`
- **Python**: `superinstance-python`
- **Go**: `github.com/SuperInstance/superinstance-go`

### TypeScript SDK Example

```typescript
import { SuperInstanceClient } from '@superinstance/api-client';

const client = new SuperInstanceClient({
  apiKey: process.env.SUPERINSTANCE_API_KEY,
  environment: 'production'
});

// Create session
const session = await client.sessions.create({
  userId: 'user_abc123',
  product: 'microverse'
});

// Store memory
await client.memory.store({
  sessionId: session.sessionId,
  tier: 'working',
  content: 'User prefers dark mode'
});

// Generate asset
const asset = await client.assets.generate2D({
  prompt: 'A magical forest',
  style: 'pixel-art',
  size: '512x512'
});
```

---

## Support

For API support:

- **Documentation**: https://docs.superinstance.ai
- **Status Page**: https://status.superinstance.ai
- **Email**: api-support@superinstance.ai
- **Slack**: #api-support in community Slack

---

## Changelog

### Version 1.0.0 (2024-01-13)

**Added:**
- Initial API release
- Session management
- Memory operations
- Asset generation
- Training operations
- Webhook support

---

Last updated: 2026-01-13
