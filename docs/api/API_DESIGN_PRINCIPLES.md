# SuperInstance.AI API Design Principles

**Version:** 1.0.0
**Effective:** January 11, 2026
**Status:** Active

This document defines the API design principles that all SuperInstance.AI backend workers must follow. These principles are based on industry best practices from Stripe, GitHub, OpenAI, Vercel, and Cloudflare APIs.

---

## Table of Contents

- [Core Principles](#core-principles)
- [Endpoint Design](#endpoint-design)
- [Request/Response Format](#requestresponse-format)
- [Error Handling](#error-handling)
- [Pagination](#pagination)
- [Versioning](#versioning)
- [Authentication](#authentication)
- [Rate Limiting](#rate-limiting)
- [Idempotency](#idempotency)
- [Webhooks](#webhooks)
- [Documentation](#documentation)

---

## Core Principles

### 1. Consistency Over Convenience

All APIs should follow consistent patterns even when it means slightly more verbose requests. Developers learn patterns once and apply them everywhere.

### 2. Pragmatic RESTfulness

We follow REST principles where they make sense, but prioritize developer experience over theoretical purity. RPC-style endpoints are acceptable for complex actions.

### 3. Backward Compatibility

Once an API is released, it remains stable for at least 6 months. Breaking changes require a new version.

### 4. Explicit is Better Than Implicit

API contracts should be explicit, well-documented, and predictable. No magic behavior.

---

## Endpoint Design

### URL Structure

All worker endpoints follow this pattern:

```
https://{worker}.workers.superinstance.ai/api/v{version}/{resource}
```

**Examples:**

```
https://langgraph.workers.superinstance.ai/api/v1/workflows
https://lora-training.workers.superinstance.ai/api/v1/training/jobs
https://character-context.workers.superinstance.ai/api/v1/characters
```

### Resource Naming

| Pattern | Correct | Incorrect |
|---------|---------|-----------|
| Plural nouns | `/characters` | `/character`, `/getCharacters` |
| Lowercase kebab-case | `/training-jobs` | `/trainingJobs`, `/Training_Jobs` |
| Nesting (1-2 levels max) | `/characters/{id}/versions` | `/characters/{id}/versions/{id}/history/items` |
| Actions (when needed) | `/adapters/validate`, `/jobs/{id}/cancel` | `/validateAdapter`, `/cancelJob` |

### HTTP Methods

| Method | Usage | Idempotent | Safe |
|--------|-------|------------|------|
| GET | Retrieve resources | Yes | Yes |
| POST | Create resources, execute actions | No | No |
| PUT | Replace resources (full update) | Yes | No |
| PATCH | Partial updates | Yes* | No |
| DELETE | Remove resources | Yes | No |

\* PATCH is idempotent only if operations are additive/removing keys, not value modifications

### Endpoint Naming Rules

1. **Collections** use plural nouns with GET/POST
   - `GET /api/v1/characters` - List characters
   - `POST /api/v1/characters` - Create character

2. **Single Resource** uses plural/{id} with GET/PATCH/DELETE
   - `GET /api/v1/characters/{id}` - Get character
   - `PATCH /api/v1/characters/{id}` - Update character
   - `DELETE /api/v1/characters/{id}` - Delete character

3. **Nested Resources** follow parent/child pattern
   - `GET /api/v1/characters/{id}/versions` - List versions
   - `POST /api/v1/characters/{id}/interactions` - Log interaction

4. **Actions** use verb-based endpoints
   - `POST /api/v1/adapters/validate` - Validate adapter
   - `POST /api/v1/jobs/{id}/cancel` - Cancel job

---

## Request/Response Format

### Request Headers

All requests MUST include:

```
Authorization: Bearer {token}
Content-Type: application/json
User-Agent: {application-name}/{version}
Idempotency-Key: {uuid}  # For POST/PUT/PATCH
```

### Request Body Conventions

**Property Naming:** camelCase

```json
{
  "characterId": "char_123",
  "baseModel": "meta-llama/Llama-3.1-8B",
  "trainingConfig": {
    "rank": 16,
    "alpha": 32
  }
}
```

**Required vs Optional:**

- Required fields must be validated and return 400 if missing
- Optional fields should use `null` to clear, not omit (for PATCH)

### Response Format

All responses follow this **unified envelope**:

**Success Response (200-299):**

```json
{
  "data": {
    "id": "char_123",
    "name": "Tutorial Bot",
    "createdAt": 1704960000000
  },
  "meta": {
    "requestId": "req_abc123",
    "version": "1.0.0"
  }
}
```

**Error Response (4xx, 5xx):**

```json
{
  "error": {
    "code": "character_not_found",
    "message": "Character with ID 'char_123' not found",
    "docs": "https://docs.superinstance.ai/api/errors/character-not-found",
    "requestId": "req_abc123",
    "details": {
      "characterId": "char_123"
    }
  }
}
```

**List Response:**

```json
{
  "data": [
    { "id": "char_1", "name": "Bot 1" },
    { "id": "char_2", "name": "Bot 2" }
  ],
  "meta": {
    "total": 42,
    "page": 1,
    "pageSize": 25,
    "hasMore": true
  }
}
```

### Timestamp Format

All timestamps are **Unix milliseconds (int64)**:

```json
{
  "createdAt": 1704960000000,
  "updatedAt": 1705046400000
}
```

### Enum Values

Use **string enums**, not numeric:

```json
{
  "status": "pending"  // NOT: 0 or "0"
}
```

---

## Error Handling

### HTTP Status Codes

| Code | Category | Usage |
|------|----------|-------|
| 200 | OK | Successful GET, PUT, PATCH |
| 201 | Created | Successful POST |
| 204 | No Content | Successful DELETE (no body) |
| 400 | Bad Request | Invalid input, validation failed |
| 401 | Unauthorized | Missing/invalid authentication |
| 403 | Forbidden | Valid auth but insufficient permissions |
| 404 | Not Found | Resource doesn't exist |
| 409 | Conflict | Resource state conflict (e.g., already exists) |
| 422 | Unprocessable | Semantically invalid (e.g., invalid state transition) |
| 429 | Too Many Requests | Rate limit exceeded |
| 500 | Internal Server | Unexpected server error |
| 503 | Service Unavailable | Service temporarily down |

### Error Codes

Error codes are **snake_case strings** that uniquely identify the error:

```json
{
  "error": {
    "code": "insufficient_training_data",
    "message": "Character requires at least 100 interactions before training",
    "details": {
      "currentCount": 42,
      "requiredCount": 100
    }
  }
}
```

**Reserved Error Code Prefixes:**

| Prefix | Category |
|--------|----------|
| `validation_` | Request validation failures |
| `auth_` | Authentication/authorization |
| `rate_limit_` | Rate limiting |
| `resource_` | Resource-related (not_found, conflict, etc.) |
| `state_` | Invalid state transitions |
| `upstream_` | Third-party service failures |

---

## Pagination

### Cursor-Based Pagination (Preferred)

For large datasets and real-time feeds:

**Request:**

```
GET /api/v1/characters?limit=25&starting_after=char_123
```

**Response:**

```json
{
  "data": [...],
  "meta": {
    "hasMore": true,
    "nextCursor": "char_456",
    "previousCursor": null
  }
}
```

### Offset-Based Pagination (For Small Datasets)

**Request:**

```
GET /api/v1/workflows?page=1&pageSize=50
```

**Response:**

```json
{
  "data": [...],
  "meta": {
    "total": 142,
    "page": 1,
    "pageSize": 50,
    "totalPages": 3
  }
}
```

**Pagination Rules:**

1. Default page size: 25, max: 100
2. Include `hasMore` or `totalPages` in response
3. Use cursor-based for infinite scroll scenarios
4. Use offset-based for sortable, finite datasets

---

## Versioning

### URL-Based Versioning

All endpoints include the version in the path:

```
/api/v1/characters
/api/v2/characters
```

### Version Strategy

| Change Type | Action |
|-------------|--------|
| New optional field | PATCH version (1.0 -> 1.1) |
| New endpoint | PATCH version |
| Bug fix | PATCH version |
| Renamed field | MINOR version (deprecate old) |
| Removed field | MAJOR version (2.0) |
| Changed behavior | MAJOR version (2.0) |

### Version Headers

Responses include version information:

```
API-Version: 1.0.0
API-Stability: stable
```

Deprecated versions include:

```
API-Version: 1.0.0
API-Stability: deprecated
API-Sunset: 2026-07-01
API-Alternatives: /api/v2/
```

---

## Authentication

### JWT Bearer Tokens

All endpoints require authentication:

```
Authorization: Bearer eyJhbGciOiJIUzI1NiIs...
```

### Token Structure

```json
{
  "sub": "user_123",
  "iss": "superinstance.ai",
  "aud": "superinstance-api",
  "iat": 1704960000,
  "exp": 1705046400,
  "permissions": ["characters:read", "characters:write"]
}
```

### API Keys (Machine-to-Machine)

Alternative to JWT for service accounts:

```
Authorization: Bearer sk_live_abc123...
```

**API Key Format:** `sk_{environment}_{key}`

| Environment | Prefix |
|-------------|--------|
| Production | `sk_live_` |
| Staging | `sk_stage_` |
| Development | `sk_test_` |

---

## Rate Limiting

### Rate Limit Headers

All rate-limited endpoints return:

```
X-RateLimit-Limit: 100
X-RateLimit-Remaining: 95
X-RateLimit-Reset: 1704960600
X-RateLimit-Reset-After: 42
```

### Rate Limit Exceeded

```
HTTP/1.1 429 Too Many Requests
Retry-After: 42
X-RateLimit-Limit: 100
X-RateLimit-Reset: 1704960600

{
  "error": {
    "code": "rate_limit_exceeded",
    "message": "Rate limit exceeded. Retry in 42 seconds.",
    "retryAfter": 42
  }
}
```

### Default Limits

| Endpoint Tier | Limit | Window |
|---------------|-------|--------|
| Free | 100 | 1 minute |
| Pro | 1,000 | 1 minute |
| Enterprise | Custom | Custom |

---

## Idempotency

### Idempotency Keys

All POST/PUT/PATCH requests should support idempotency:

```
POST /api/v1/characters
Idempotency-Key: cmd_abc123xyz789
```

**Behavior:**

- First request: Process normally, store result
- Duplicate request (same key): Return stored result
- Key expires after: 24 hours

### Idempotency Key Format

`{type}_{UUID}` where type is one of:
- `cmd` - Command/action
- `req` - Request
- `job` - Job/async operation

---

## Webhooks

### Webhook Delivery

Webhooks are POST requests to user-defined URLs:

```
POST https://your-domain.com/webhooks/superinstance
X-SuperInstance-Signature: t=1704960000,v1=abc123...
X-SuperInstance-Event: training.completed
X-SuperInstance-Delivery: delivery_abc123
```

### Event Payload

```json
{
  "id": "evt_abc123",
  "event": "training.completed",
  "data": {
    "jobId": "job_456",
    "characterId": "char_123",
    "status": "completed"
  },
  "timestamp": 1704960000000
}
```

### Signature Verification

```typescript
const signature = header.get('X-SuperInstance-Signature');
const [t, v1] = signature.split(',');
const payload = `${t}.${rawBody}`;
const expected = hmac_sha256(payload, webhookSecret);

if (v1 !== expected) {
  throw new Error('Invalid signature');
}
```

---

## Documentation

### Required Documentation

Every worker MUST have:

1. **README.md** - Overview, quick start, examples
2. **OpenAPI spec** - Machine-readable API definition
3. **Error codes** - All possible error codes with resolutions
4. **Rate limits** - Per-endpoint rate limits
5. **Authentication** - Auth requirements and examples
6. **Webhook events** - Event types and payloads

### OpenAPI Specification

All workers MUST provide an OpenAPI 3.1 spec at:

```
https://{worker}.workers.superinstance.ai/openapi.yaml
```

---

## Examples

### Creating a Resource

**Request:**

```bash
curl -X POST https://character-context.workers.superinstance.ai/api/v1/characters \
  -H "Authorization: Bearer sk_live_abc123" \
  -H "Content-Type: application/json" \
  -H "Idempotency-Key: cmd_$(uuidgen)" \
  -d '{
    "name": "Tutorial Bot",
    "baseModel": "meta-llama/Llama-3.1-8B",
    "systemPrompt": "You are a helpful coding tutor..."
  }'
```

**Response:**

```json
{
  "data": {
    "id": "char_123",
    "name": "Tutorial Bot",
    "baseModel": "meta-llama/Llama-3.1-8B",
    "status": "active",
    "createdAt": 1704960000000
  },
  "meta": {
    "requestId": "req_abc123",
    "version": "1.0.0"
  }
}
```

### Error Response

**Response:**

```json
{
  "error": {
    "code": "validation_insufficient_data",
    "message": "Character requires at least 100 interactions before training",
    "docs": "https://docs.superinstance.ai/api/errors/insufficient-training-data",
    "requestId": "req_abc123",
    "details": {
      "characterId": "char_123",
      "currentCount": 42,
      "requiredCount": 100
    }
  }
}
```

---

## References

- [Stripe API Design Guide](https://stripe.com/docs/api)
- [GitHub REST API](https://docs.github.com/en/rest)
- [OpenAI API Reference](https://platform.openai.com/docs/api-reference)
- [Vercel API](https://vercel.com/docs/api)
- [Cloudflare Workers API](https://developers.cloudflare.com/workers/)

---

**Document Version:** 1.0.0
**Last Updated:** 2026-01-11
**Maintained By:** SuperInstance.AI Platform Team
