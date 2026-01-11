# SuperInstance.AI API Documentation

Welcome to the SuperInstance.AI API documentation. This section provides comprehensive documentation for all backend workers that power the SuperInstance.AI platform.

---

## Quick Start

### Base URL Structure

All worker APIs follow this URL pattern:

```
https://{worker}.workers.superinstance.ai/api/v{version}/{endpoint}
```

**Example:**

```bash
curl https://langgraph.workers.superinstance.ai/api/v1/workflows \
  -H "Authorization: Bearer sk_live_your_key_here"
```

### Authentication

All requests require authentication using a Bearer token:

```
Authorization: Bearer {your_jwt_token_or_api_key}
```

**Get API Keys:** Visit [https://dashboard.superinstance.ai](https://dashboard.superinstance.ai)

---

## Worker Categories

### Training Pipeline

| Worker | Description | Endpoints | Status |
|--------|-------------|-----------|--------|
| [langgraph](./workers/langgraph.md) | Stateful workflow orchestration | 18 | Stable |
| [lora-training](./workers/lora-training.md) | Training job management | 15 | Stable |
| [character-context](./workers/character-context.md) | Character CRUD & maturity | 14 | Stable |
| [semantic-memory](./workers/semantic-memory.md) | Embeddings & RAG | 12 | Stable |
| [preference-learning](./workers/preference-learning.md) | Player preference learning | 11 | Stable |

### Integration

| Worker | Description | Endpoints | Status |
|--------|-------------|-----------|--------|
| [mcp-server](./workers/mcp-server.md) | Model Context Protocol | 19 | Stable |
| [godot-integration](./workers/godot-integration.md) | Godot WebSocket bridge | 14 | Stable |

### Core Services

| Worker | Description | Endpoints | Status |
|--------|-------------|-----------|--------|
| [session](./workers/session.md) | Session lifecycle | 10 | Stable |
| [escalation](./workers/escalation.md) | Decision routing (BOT/BRAIN/HUMAN) | 12 | Stable |
| [memory](./workers/memory.md) | Hierarchical memory operations | 13 | Stable |
| [training-collector](./workers/training-collector.md) | Decision/outcome data | 11 | Stable |

### Platform Features

| Worker | Description | Endpoints | Status |
|--------|-------------|-----------|--------|
| [gamification](./workers/gamification.md) | Rewards & achievements | 16 | Stable |
| [bazaar-marketplace](./workers/bazaar-marketplace.md) | Community marketplace | 13 | Stable |
| [asset-audio](./workers/asset-audio.md) | TTS/STT with NVIDIA ACE | 18 | Beta |

**Total:** 187 endpoints across 17 workers

---

## Standard Response Format

All SuperInstance.AI APIs return responses in a consistent format.

### Success Response

```json
{
  "data": {
    "id": "char_abc123",
    "name": "Tutorial Bot",
    "status": "active"
  },
  "meta": {
    "requestId": "req_xyz789",
    "version": "1.0.0"
  }
}
```

### List Response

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

### Error Response

```json
{
  "error": {
    "code": "resource_not_found",
    "message": "Character with ID 'char_abc123' not found",
    "docs": "https://docs.superinstance.ai/api/errors/resource-not-found",
    "requestId": "req_xyz789",
    "details": {
      "characterId": "char_abc123"
    }
  }
}
```

---

## HTTP Status Codes

| Code | Meaning | Usage |
|------|---------|-------|
| 200 | OK | Successful request |
| 201 | Created | Resource created successfully |
| 204 | No Content | Successful deletion |
| 400 | Bad Request | Invalid request parameters |
| 401 | Unauthorized | Missing or invalid authentication |
| 403 | Forbidden | Insufficient permissions |
| 404 | Not Found | Resource doesn't exist |
| 409 | Conflict | Resource state conflict |
| 422 | Unprocessable | Semantic validation error |
| 429 | Too Many Requests | Rate limit exceeded |
| 500 | Internal Error | Server error |

---

## Rate Limiting

All endpoints are rate limited. Rate limit information is returned in headers:

```
X-RateLimit-Limit: 100
X-RateLimit-Remaining: 95
X-RateLimit-Reset: 1704960600
```

When rate limited, the response includes:

```json
{
  "error": {
    "code": "rate_limit_exceeded",
    "message": "Rate limit exceeded. Retry in 42 seconds.",
    "retryAfter": 42
  }
}
```

### Default Rate Limits

| Tier | Requests | Window |
|------|----------|--------|
| Free | 100 | 1 minute |
| Pro | 1,000 | 1 minute |
| Enterprise | Custom | Custom |

---

## Versioning

APIs use URL-based versioning:

```
/api/v1/workflows  # Current stable version
/api/v2/workflows  # Future version
```

Version information is included in response headers:

```
API-Version: 1.0.0
API-Stability: stable
```

For deprecated versions:

```
API-Version: 1.0.0
API-Stability: deprecated
API-Sunset: 2026-07-01
API-Alternatives: /api/v2/
```

See [API_VERSIONING.md](./API_VERSIONING.md) for complete versioning strategy.

---

## OpenAPI Specifications

Machine-readable API specifications are available for all workers:

| Worker | OpenAPI Spec |
|--------|--------------|
| lora-training | [lora-training.yaml](./openapi/lora-training.yaml) |
| mcp-server | [mcp-server.yaml](./openapi/mcp-server.yaml) |
| asset-audio | [asset-audio.yaml](./openapi/asset-audio.yaml) |

**Direct Access:**

```bash
curl https://lora-training.workers.superinstance.ai/openapi.yaml
```

---

## Code Examples

### TypeScript

```typescript
import { SuperInstanceClient } from '@superinstance/api-client';

const client = new SuperInstanceClient({
  apiKey: 'sk_live_your_key_here'
});

const workflows = await client.langgraph.workflows.list({
  phase: 'cognitive-mill'
});
```

### Python

```python
from superinstance import SuperInstanceClient

client = SuperInstanceClient(api_key='sk_live_your_key_here')
workflows = client.langgraph.workflows.list(phase='cognitive-mill')
```

### cURL

```bash
curl https://langgraph.workers.superinstance.ai/api/v1/workflows \
  -H "Authorization: Bearer sk_live_your_key_here" \
  -H "Content-Type: application/json"
```

See [examples/](./examples/) for complete code examples.

---

## Testing Guide

See [testing-guide.md](./testing-guide.md) for comprehensive testing instructions including:

- Local development setup
- Authentication
- cURL, Postman, and automated testing
- OpenAPI/Swagger UI usage

---

## Design Principles

All SuperInstance.AI APIs follow the design principles outlined in [API_DESIGN_PRINCIPLES.md](./API_DESIGN_PRINCIPLES.md):

- **Consistency** - Uniform patterns across all workers
- **Pragmatic RESTfulness** - REST where it makes sense
- **Backward Compatibility** - 6-month stability guarantee
- **Explicit Contracts** - Clear, documented APIs

---

## Standardization Roadmap

We are actively standardizing all worker APIs. See [API_STANDARDIZATION_PLAN.md](./API_STANDARDIZATION_PLAN.md) for the complete roadmap.

### Current Progress

| Metric | Progress |
|--------|----------|
| OpenAPI specs | 18% (3/17 workers) |
| Standardized responses | 47% (8/17 workers) |
| Standardized error codes | 29% (5/17 workers) |
| Rate limit headers | 35% (6/17 workers) |
| Version headers | 24% (4/17 workers) |

**Target:** 100% standardization by Q2 2026

---

## Changelog

See [API_CHANGELOG.md](./API_CHANGELOG.md) for a complete history of API changes.

### Latest Changes (v1.0.0 - 2026-01-11)

- Added 8 new workers (117 new endpoints)
- Initial OpenAPI specifications for lora-training, mcp-server, asset-audio
- Rate limiting implementation across all workers
- JWT-based authentication

---

## Support

- **Documentation:** [https://docs.superinstance.ai](https://docs.superinstance.ai)
- **API Status:** [https://status.superinstance.ai](https://status.superinstance.ai)
- **GitHub:** [https://github.com/SuperInstance/SuperInstance-ai](https://github.com/SuperInstance/SuperInstance-ai)
- **Discord:** [https://discord.gg/superinstance](https://discord.gg/superinstance)

---

## Additional Resources

- [API Design Principles](./API_DESIGN_PRINCIPLES.md)
- [API Versioning Strategy](./API_VERSIONING.md)
- [API Standardization Plan](./API_STANDARDIZATION_PLAN.md)
- [Worker Documentation](./workers/)
- [Code Examples](./examples/)
- [Migration Guides](./migration/)

---

*Last updated: 2026-01-11*
