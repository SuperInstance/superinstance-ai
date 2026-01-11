# SuperInstance.AI Workers API Documentation

This directory contains API documentation for all backend Cloudflare Workers that power SuperInstance.AI.

## Overview

SuperInstance.AI backend is composed of specialized Cloudflare Workers that handle different aspects of the platform:

| Worker | Purpose | Endpoints |
|--------|---------|-----------|
| **Gateway** | API routing, auth, rate limiting | `/health`, `/api/*` |
| **Session** | Learning session lifecycle | `/api/session/*` |
| **Memory** | 6-tier memory system | `/api/memory/*` |
| **Escalation** | Decision routing (BOT/BRAIN/HUMAN) | `/api/route/*`, `/api/analytics/*` |
| **Training Collector** | Decision/outcome data collection | `/api/training/*` |
| **Godot Integration** | Theia-Godot WebSocket bridge | `/ws`, `/api/rpc/*`, `/api/scenes/*` |
| **Bazaar Marketplace** | Asset publishing, transactions, ratings | `/api/marketplace/*` |
| **Gamification** | Achievements, badges, XP, streaks | `/profile`, `/xp`, `/leaderboard` |
| **Godot Project Gen** | Procedural Godot project generation | `/api/generate/*` |
| **Asset Audio** | Audio asset generation and TTS | `/api/audio/*` |
| **MCP Server** | Model Context Protocol server | `/api/mcp/*` |
| **GPU Orchestrator** | GPU instance management | `/api/gpu/*` |
| **Smart Scheduler** | Task scheduling and batching | `/api/schedule/*` |
| **Batch Processor** | Background job processing | `/api/batch/*` |

## Authentication

Most API endpoints require authentication via one of the following methods:

### Bearer Token
```
Authorization: Bearer <jwt_token>
```

### API Key
```
X-API-Key: <api_key>
```

### Service Account
For worker-to-worker communication:
```
X-Service-Account: <service_name>
X-Service-Signature: <hmac_signature>
```

## Rate Limiting

API requests are rate limited based on your plan:

| Plan | Requests/Minute | Requests/Day |
|------|-----------------|--------------|
| Free | 100 | 10,000 |
| Pro | 1,000 | 100,000 |
| Enterprise | 10,000 | 1,000,000 |

Rate limit headers are included in responses:
```
X-RateLimit-Limit: 100
X-RateLimit-Remaining: 95
X-RateLimit-Reset: 1704067200
```

## Response Format

All API responses follow this structure:

```json
{
  "success": true|false,
  "data": {},
  "error": {
    "code": "ERROR_CODE",
    "message": "Error description"
  },
  "meta": {
    "requestId": "uuid",
    "timestamp": 1234567890
  }
}
```

## Common Error Codes

| Code | Description |
|------|-------------|
| `UNAUTHORIZED` | Invalid or missing authentication |
| `FORBIDDEN` | Insufficient permissions |
| `NOT_FOUND` | Resource not found |
| `VALIDATION_ERROR` | Invalid request parameters |
| `RATE_LIMIT_EXCEEDED` | Too many requests |
| `INTERNAL_ERROR` | Server error |

## Quick Start

### 1. Health Check
```bash
curl https://api.superinstance.ai/health
```

### 2. Start a Session
```bash
curl -X POST https://api.superinstance.ai/api/session/start \
  -H "Authorization: Bearer <token>" \
  -H "Content-Type: application/json" \
  -d '{
    "studentIds": ["student_123"],
    "topic": "Introduction to Neural Networks",
    "difficulty": 0.5
  }'
```

### 3. Route a Decision
```bash
curl -X POST https://api.superinstance.ai/api/route/decision \
  -H "Authorization: Bearer <token>" \
  -H "Content-Type: application/json" \
  -d '{
    "studentId": "student_123",
    "situationType": "puzzle_help",
    "situationDescription": "Student is stuck on level 3",
    "stakes": 0.3
  }'
```

## Worker-Specific Documentation

- [Gateway](./gateway.md) - API Gateway
- [Session](./session.md) - Session Management
- [Memory](./memory.md) - Memory System
- [Escalation](./escalation.md) - Decision Routing
- [Training Collector](./training-collector.md) - Training Data
- [Godot Integration](./godot-integration.md) - Godot Bridge
- [Bazaar Marketplace](./bazaar-marketplace.md) - Marketplace
- [Gamification](./gamification.md) - Gamification System
- [Godot Project Generator](./godot-project-gen.md) - Project Generation
- [Asset Audio](./asset-audio.md) - Audio Assets
- [MCP Server](./mcp-server.md) - MCP Protocol
- [GPU Orchestrator](./gpu-orchestrator.md) - GPU Management
- [Smart Scheduler](./smart-scheduler.md) - Task Scheduling
- [Batch Processor](./batch-processor.md) - Batch Processing

## WebSocket Connections

Some workers support WebSocket connections for real-time updates:

### Godot Integration WebSocket
```javascript
const ws = new WebSocket('wss://api.superinstance.ai/ws');

ws.onopen = () => {
  ws.send(JSON.stringify({
    type: 'authenticate',
    token: '<your_token>'
  }));
};

ws.onmessage = (event) => {
  const message = JSON.parse(event.data);
  console.log('Received:', message);
};
```

## SDKs

Official SDKs are available for:
- [TypeScript/JavaScript](https://github.com/SuperInstance/superinstance-js)
- [Python](https://github.com/SuperInstance/superinstance-py)
- [Go](https://github.com/SuperInstance/superinstance-go)

## Support

- **Documentation**: [docs.superinstance.ai](https://docs.superinstance.ai)
- **API Status**: [status.superinstance.ai](https://status.superinstance.ai)
- **GitHub**: [github.com/SuperInstance/cognitivemill](https://github.com/SuperInstance/cognitivemill)
- **Discord**: [discord.superinstance.ai](https://discord.superinstance.ai)

---

*Last updated: 2026-01-11*
